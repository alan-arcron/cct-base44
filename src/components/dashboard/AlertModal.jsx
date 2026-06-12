import React, { useState, useRef } from 'react';
import ReactDOM from 'react-dom';
import { base44 } from '@/api/base44Client';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { X, AlertTriangle, AlertCircle, Info, Upload, CheckCircle2 } from 'lucide-react';

const ALERT_CONFIGS = {
  balance_no_invoices: {
    severity: 'critical',
    title: 'Balance Due — No Invoices',
    explanation: 'This project shows an outstanding balance, but there are no invoices currently linked to it in the system.',
    why: 'Without a linked invoice, this receivable cannot be properly tracked, escalated for collections, or used as evidence in legal proceedings.',
    action: 'Create an invoice within CCT or upload an invoice that was generated outside the platform to associate it with this balance.',
    primaryActions: [
      { id: 'go_accounting', label: 'Create Invoice' },
      { id: 'upload_invoice', label: 'Upload Existing Invoice' },
    ],
    secondary: 'Mark as Reviewed',
  },
  overdue_invoice: {
    severity: 'critical',
    title: 'Overdue Invoice',
    explanation: 'One or more invoices on this project have passed their due date and remain unpaid.',
    why: 'Late payments affect cash flow and may require collections follow-up or legal action to recover the outstanding amount.',
    action: 'Send a payment reminder, open a collections case, or review the customer account.',
    primaryActions: [
      { id: 'go_accounting', label: 'Go to Accounting' },
      { id: 'go_collections', label: 'Open Collections' },
    ],
    secondary: 'Dismiss',
  },
  no_last_date: {
    severity: 'warning',
    title: 'No Last Date of Work',
    explanation: 'This project does not have a last furnishing date recorded.',
    why: 'Statutory deadlines for lien filing and preliminary notices are calculated from the last date of furnishing. Without this date, your compliance deadlines may be inaccurate.',
    action: 'Update the project with the date materials or labor were last furnished on the jobsite.',
    primaryActions: [
      { id: 'go_project', label: 'Update Project' },
    ],
    secondary: 'Dismiss',
  },
  missing_customer: {
    severity: 'warning',
    title: 'Missing Customer',
    explanation: 'This project does not have a customer or debtor assigned to it.',
    why: 'Without an assigned customer, this project cannot be fully tracked for accounts receivable, collections workflows, or legal escalation.',
    action: 'Assign an existing customer to this project, or create a new customer record.',
    primaryActions: [
      { id: 'go_project', label: 'Assign Customer' },
    ],
    secondary: 'Dismiss',
  },
  missing_contract: {
    severity: 'warning',
    title: 'Missing Contract Amount',
    explanation: 'This project does not have a contract value entered.',
    why: 'Project financial reporting, balance tracking, and AR calculations may be incomplete without a contract amount.',
    action: 'Update the project with the total contract value.',
    primaryActions: [
      { id: 'go_project', label: 'Update Contract Amount' },
    ],
    secondary: 'Dismiss',
  },
  slow_pay_risk: {
    severity: 'warning',
    title: 'Slow Pay Risk',
    explanation: 'This customer has repeated overdue invoices or a history of slow payment behavior.',
    why: 'Customers with a pattern of late payments present elevated credit risk and may require tighter payment terms or active monitoring.',
    action: 'Review the customer credit profile, consider tightening payment terms, or escalate to collections monitoring.',
    primaryActions: [
      { id: 'go_collections', label: 'Open Collections' },
    ],
    secondary: 'Dismiss',
  },
  in_collections: {
    severity: 'critical',
    title: 'In Collections',
    explanation: 'This account has been moved into the collections workflow.',
    why: 'Active collection cases require ongoing tracking and prompt action to maximize recovery.',
    action: 'Open the collections record and review the current status and next steps.',
    primaryActions: [
      { id: 'go_collections', label: 'Open Collections' },
    ],
    secondary: 'Dismiss',
  },
  deadline_approaching: {
    severity: 'critical',
    title: 'Deadline Approaching',
    explanation: 'A statutory lien, bond, or notice deadline is approaching for this project.',
    why: 'Missing a statutory deadline may permanently eliminate your right to file a lien or bond claim on this project.',
    action: 'Review the deadline and proceed into the appropriate compliance workflow immediately.',
    primaryActions: [
      { id: 'go_project', label: 'View Compliance' },
    ],
    secondary: 'Dismiss',
  },
};

const severityConfig = {
  critical: {
    headerBg: 'bg-red-50',
    headerBorder: 'border-red-200',
    Icon: AlertCircle,
    iconColor: 'text-red-600',
    badge: 'bg-red-100 text-red-700',
    actionBg: 'bg-red-50',
    actionBorder: 'border-red-200',
  },
  warning: {
    headerBg: 'bg-amber-50',
    headerBorder: 'border-amber-200',
    Icon: AlertTriangle,
    iconColor: 'text-amber-600',
    badge: 'bg-amber-100 text-amber-700',
    actionBg: 'bg-amber-50',
    actionBorder: 'border-amber-200',
  },
  info: {
    headerBg: 'bg-blue-50',
    headerBorder: 'border-blue-200',
    Icon: Info,
    iconColor: 'text-blue-600',
    badge: 'bg-blue-100 text-blue-700',
    actionBg: 'bg-blue-50',
    actionBorder: 'border-blue-200',
  },
};

export default function AlertModal({ alert, project, onClose, onResolved }) {
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef();
  const navigate = useNavigate();

  if (!alert || !ALERT_CONFIGS[alert]) return null;

  const cfg = ALERT_CONFIGS[alert];
  const sev = severityConfig[cfg.severity];
  const SevIcon = sev.Icon;

  const handleAction = async (actionId) => {
    if (actionId === 'go_accounting') {
      onClose();
      navigate(createPageUrl('Accounting'));
    } else if (actionId === 'go_collections') {
      onClose();
      navigate(createPageUrl('Collections'));
    } else if (actionId === 'go_project') {
      onClose();
      navigate(createPageUrl(`ProjectProfile?id=${project?.id}`));
    } else if (actionId === 'upload_invoice') {
      fileRef.current?.click();
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !project) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.FinancialDocument.create({
        project_id: project.id,
        organization_id: project.organization_id || null,
        file_name: file.name,
        file_url,
        file_type: file.type,
        category: 'invoice',
        uploaded_by: 'dashboard_alert',
      });
      setDone(true);
      onResolved?.();
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">

        {/* Header */}
        <div className={`${sev.headerBg} border-b ${sev.headerBorder} px-6 py-4 flex items-start justify-between gap-3`}>
          <div className="flex items-start gap-3">
            <SevIcon className={`w-5 h-5 ${sev.iconColor} flex-shrink-0 mt-0.5`} />
            <div>
              <span className={`inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${sev.badge} mb-1.5`}>
                {cfg.severity}
              </span>
              <h3 className="text-base font-bold text-gray-900">{cfg.title}</h3>
              {project && <p className="text-xs text-gray-500 mt-0.5">{project.name}</p>}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {done ? (
            <div className="text-center py-6">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <p className="text-sm font-semibold text-gray-900">Document uploaded successfully</p>
              <p className="text-xs text-gray-500 mt-1">The invoice has been attached to this project record.</p>
              <button onClick={onClose} className="mt-4 px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800">
                Done
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5">What happened</p>
                <p className="text-sm text-gray-700 leading-relaxed">{cfg.explanation}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5">Why it matters</p>
                <p className="text-sm text-gray-600 leading-relaxed">{cfg.why}</p>
              </div>
              <div className={`${sev.actionBg} border ${sev.actionBorder} rounded-xl px-4 py-3`}>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Suggested Action</p>
                <p className="text-sm text-gray-700 leading-relaxed">{cfg.action}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {cfg.primaryActions.map(a => (
                  <button
                    key={a.id}
                    onClick={() => handleAction(a.id)}
                    disabled={uploading}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors"
                  >
                    {a.id === 'upload_invoice' && <Upload className="w-3.5 h-3.5" />}
                    {uploading && a.id === 'upload_invoice' ? 'Uploading...' : a.label}
                  </button>
                ))}
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  {cfg.secondary}
                </button>
              </div>

              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={handleFileUpload}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
              />
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}