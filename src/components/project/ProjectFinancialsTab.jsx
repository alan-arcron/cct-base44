import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Pencil, X, Check, Upload, FileText, Trash2, ChevronDown, Send } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const CREDIT_TERMS_OPTIONS = ['Net 30', 'Net 45', 'Net 60', 'Due Upon Receipt', 'Progress Billing', 'COD', 'Other'];

function fmt(n) {
  if (n == null || n === '') return '—';
  return `$${Number(n).toLocaleString()}`;
}

function parseDollar(str) {
  const cleaned = String(str).replace(/[$,\s]/g, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
}

const CATEGORY_LABELS = {
  statement: 'Statement',
  proof_of_payment: 'Proof of Payment',
  invoice: 'Invoice',
  change_order: 'Change Order',
  other: 'Other',
};

const CATEGORY_COLORS = {
  statement: 'bg-blue-50 text-blue-700 border-blue-200',
  proof_of_payment: 'bg-green-50 text-green-700 border-green-200',
  invoice: 'bg-purple-50 text-purple-700 border-purple-200',
  change_order: 'bg-amber-50 text-amber-700 border-amber-200',
  other: 'bg-gray-100 text-gray-500 border-gray-200',
};

function EditableField({ label, value, editing, draftValues, fieldKey, onChange }) {
  if (!editing) {
    return (
      <div className="bg-gray-50 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
        <p className={`text-xl font-bold ${fieldKey === 'balance_due' && value > 0 ? 'text-red-600' : 'text-gray-900'}`}>
          {fmt(value)}
        </p>
      </div>
    );
  }
  return (
    <div className="bg-white border-2 border-[#7C3AED]/30 rounded-xl p-4 shadow-sm">
      <p className="text-xs font-semibold text-[#7C3AED] uppercase tracking-wide mb-1">{label}</p>
      <div className="flex items-center gap-1.5">
        <span className="text-gray-400 font-semibold">$</span>
        <input
          type="number"
          min="0"
          step="0.01"
          value={draftValues[fieldKey] ?? ''}
          onChange={e => onChange(fieldKey, e.target.value)}
          className="w-full text-xl font-bold text-gray-900 bg-transparent border-none outline-none focus:outline-none"
          placeholder="0"
        />
      </div>
    </div>
  );
}

export default function ProjectFinancialsTab({ project, invoices, onProjectUpdated }) {
  const fileInputRef = useRef(null);

  const [editing, setEditing] = useState(false);
  const [draftValues, setDraftValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('other');

  // Credit Terms
  const rawCreditTerms = project.credit_terms || '';
  const isOtherInit = rawCreditTerms && !CREDIT_TERMS_OPTIONS.slice(0, -1).includes(rawCreditTerms);
  const [ctSelection, setCtSelection] = useState(isOtherInit ? 'Other' : rawCreditTerms);
  const [ctCustom, setCtCustom] = useState(isOtherInit ? rawCreditTerms : '');
  const [savingCt, setSavingCt] = useState(false);
  const [ctSaved, setCtSaved] = useState(false);

  const handleSaveCreditTerms = async () => {
    const value = ctSelection === 'Other' ? ctCustom.trim() : ctSelection;
    if (!value) return;
    setSavingCt(true);
    await base44.entities.Project.update(project.id, { credit_terms: value });
    const user = await base44.auth.me().catch(() => null);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'CREDIT_TERMS_UPDATED',
      user_email: user?.email || 'unknown',
      details: `Updated Credit Terms: "${value}"`,
    });
    setSavingCt(false);
    setCtSaved(true);
    setTimeout(() => setCtSaved(false), 2500);
    onProjectUpdated && onProjectUpdated();
  };

  const { data: financialDocs = [], refetch: refetchDocs } = useQuery({
    queryKey: ['financial_docs', project.id],
    queryFn: () => base44.entities.FinancialDocument.filter({ project_id: project.id }),
    enabled: !!project.id,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.FinancialDocument.delete(id),
    onSuccess: () => refetchDocs(),
  });

  const totalContract = project.total_contract_value || 0;
  const balanceDue = project.balance_due || 0;
  const paymentsReceived = project.payments_received || 0;
  const retainage = project.retainage || 0;
  const changeOrders = project.change_orders || 0;
  const invoiced = invoices.reduce((s, i) => s + (i.amount || 0), 0);
  const progressPct = totalContract > 0 ? Math.round((paymentsReceived / totalContract) * 100) : 0;

  const FIELDS = [
    { key: 'total_contract_value', label: 'Contract Amount', value: totalContract },
    { key: 'balance_due', label: 'Balance Due', value: balanceDue },
    { key: 'payments_received', label: 'Payments Received', value: paymentsReceived },
    { key: 'invoiced', label: 'Invoiced', value: invoiced, readOnly: true },
    { key: 'change_orders', label: 'Change Orders', value: changeOrders },
    { key: 'retainage', label: 'Retainage', value: retainage },
  ];

  const startEdit = () => {
    setDraftValues({
      total_contract_value: totalContract,
      balance_due: balanceDue,
      payments_received: paymentsReceived,
      change_orders: changeOrders,
      retainage: retainage,
    });
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraftValues({});
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const user = await base44.auth.me().catch(() => null);
      const updates = {};
      const auditParts = [];

      const fieldLabels = {
        total_contract_value: 'Contract Amount',
        balance_due: 'Balance Due',
        payments_received: 'Payments Received',
        change_orders: 'Change Orders',
        retainage: 'Retainage',
      };

      for (const [key, label] of Object.entries(fieldLabels)) {
        const oldVal = project[key] || 0;
        const newVal = parseDollar(draftValues[key]);
        if (newVal !== null && newVal !== oldVal) {
          updates[key] = newVal;
          auditParts.push(`${label}: ${fmt(oldVal)} → ${fmt(newVal)}`);
        }
      }

      if (Object.keys(updates).length === 0) {
        cancelEdit();
        setSaving(false);
        return;
      }

      await base44.entities.Project.update(project.id, updates);

      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'FINANCIALS_UPDATED',
        user_email: user?.email || 'unknown',
        details: `Financial values updated — ${auditParts.join(' | ')}`,
        organization_id: project.organization_id,
      });

      setEditing(false);
      setDraftValues({});
      if (onProjectUpdated) onProjectUpdated();
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const user = await base44.auth.me().catch(() => null);
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      await base44.entities.FinancialDocument.create({
        project_id: project.id,
        organization_id: project.organization_id,
        file_name: file.name,
        file_url,
        file_type: file.type || 'application/octet-stream',
        category: uploadCategory,
        uploaded_by: user?.email || 'unknown',
      });

      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'FINANCIAL_DOCUMENT_UPLOADED',
        user_email: user?.email || 'unknown',
        details: `Uploaded financial document: ${file.name} (${CATEGORY_LABELS[uploadCategory]})`,
        organization_id: project.organization_id,
      });

      refetchDocs();
      if (onProjectUpdated) onProjectUpdated();
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Financial Values Card */}
      <div className="border border-gray-200 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
          <div>
            <p className="text-sm font-semibold text-gray-800">Financial Summary</p>
            <p className="text-xs text-gray-400 mt-0.5">Project financial record</p>
          </div>
          {!editing ? (
            <button
              onClick={startEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#7C3AED] border border-[#7C3AED]/30 rounded-lg hover:bg-[#7C3AED]/5 transition-colors"
            >
              <Pencil className="w-3 h-3" /> Edit Values
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={cancelEdit}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <X className="w-3 h-3" /> Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded-lg transition-colors disabled:opacity-50"
              >
                <Check className="w-3 h-3" /> {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>

        <div className="p-5">
          <div className="grid grid-cols-2 gap-4">
            {FIELDS.map(field =>
              field.readOnly ? (
                <div key={field.key} className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">
                    {field.label} <span className="normal-case font-normal">(from invoices)</span>
                  </p>
                  <p className="text-xl font-bold text-gray-900">{fmt(field.value)}</p>
                </div>
              ) : (
                <EditableField
                  key={field.key}
                  label={field.label}
                  value={field.value}
                  editing={editing}
                  draftValues={draftValues}
                  fieldKey={field.key}
                  onChange={(k, v) => setDraftValues(prev => ({ ...prev, [k]: v }))}
                />
              )
            )}
          </div>
          {editing && (
            <p className="mt-3 text-xs text-gray-400 flex items-center gap-1">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
              Changes will be saved to the project record and tracked in the activity log.
            </p>
          )}
        </div>
      </div>

      {/* Credit Terms */}
      <div className="border border-gray-200 rounded-xl p-5">
        <p className="text-sm font-semibold text-gray-700 mb-1">Credit Terms</p>
        <p className="text-xs text-gray-400 mb-3">Populates the "Credit Terms" field in compliance document templates.</p>
        <div className="flex gap-2 flex-wrap items-end">
          <Select value={ctSelection} onValueChange={v => { setCtSelection(v); if (v !== 'Other') setCtCustom(''); }}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select credit terms" />
            </SelectTrigger>
            <SelectContent>
              {CREDIT_TERMS_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
            </SelectContent>
          </Select>
          {ctSelection === 'Other' && (
            <input
              className="flex-1 min-w-[160px] px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              placeholder="e.g. Net 15, 2% 10 Net 30"
              value={ctCustom}
              onChange={e => setCtCustom(e.target.value)}
            />
          )}
          <button
            onClick={handleSaveCreditTerms}
            disabled={savingCt || (!ctSelection || (ctSelection === 'Other' && !ctCustom.trim()))}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white text-xs font-medium rounded-lg"
          >
            <Send className="w-3.5 h-3.5" />
            {ctSaved ? 'Saved ✓' : savingCt ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Invoice Table */}
      {invoices.length > 0 && (
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-5 py-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Invoices / AR</p>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                {['Invoice #', 'Amount', 'Paid', 'Balance', 'Due Date', 'Status'].map(h => (
                  <th key={h} className="text-left px-5 py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoices.map(inv => {
                const bal = (inv.amount || 0) - (inv.amount_paid || 0);
                return (
                  <tr key={inv.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                    <td className="px-5 py-3 text-sm font-medium text-gray-800">{inv.invoice_number}</td>
                    <td className="px-5 py-3 text-sm font-semibold text-gray-800">{fmt(inv.amount)}</td>
                    <td className="px-5 py-3 text-sm text-gray-600">{fmt(inv.amount_paid)}</td>
                    <td className={`px-5 py-3 text-sm font-medium ${bal > 0 ? 'text-red-600' : 'text-green-600'}`}>{fmt(bal)}</td>
                    <td className="px-5 py-3 text-sm text-gray-500">{inv.due_date ? format(new Date(inv.due_date), 'MMM d, yyyy') : '—'}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${
                        inv.status === 'paid' ? 'bg-green-50 text-green-700 border-green-200' :
                        inv.status === 'overdue' ? 'bg-red-50 text-red-700 border-red-200' :
                        'bg-gray-100 text-gray-500 border-gray-200'
                      }`}>{inv.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Supporting Financial Documents */}
      <div className="border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-semibold text-gray-800">Supporting Financial Documents</p>
          <p className="text-xs text-gray-400 mt-0.5">Statements, proof of payment, invoices, change orders</p>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">Category</label>
              <div className="relative">
                <select
                  value={uploadCategory}
                  onChange={e => setUploadCategory(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 text-sm border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 cursor-pointer"
                >
                  {Object.entries(CATEGORY_LABELS).map(([val, lbl]) => (
                    <option key={val} value={val}>{lbl}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded-lg transition-colors disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading…' : 'Upload File'}
            </button>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} accept="*/*" />
          </div>

          {financialDocs.length === 0 ? (
            <div className="border-2 border-dashed border-gray-200 rounded-xl py-10 flex flex-col items-center gap-2 text-gray-400">
              <FileText className="w-8 h-8 opacity-40" />
              <p className="text-sm font-medium">No financial documents uploaded yet</p>
              <p className="text-xs">Upload statements, proof of payment, invoices, and more</p>
            </div>
          ) : (
            <div className="space-y-2">
              {financialDocs.map(doc => (
                <div key={doc.id} className="flex items-center justify-between p-3.5 border border-gray-100 rounded-xl hover:border-gray-200 hover:bg-gray-50/50 transition-colors group">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4 text-gray-400" />
                    </div>
                    <div className="min-w-0">
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-gray-800 hover:text-[#7C3AED] truncate block max-w-[320px]"
                      >
                        {doc.file_name}
                      </a>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-semibold ${CATEGORY_COLORS[doc.category] || CATEGORY_COLORS.other}`}>
                          {CATEGORY_LABELS[doc.category] || 'Other'}
                        </span>
                        <span className="text-xs text-gray-400">
                          {doc.uploaded_by} · {doc.created_date ? format(new Date(doc.created_date), 'MMM d, yyyy') : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => { if (window.confirm('Delete this document?')) deleteMutation.mutate(doc.id); }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-500 rounded-lg transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}