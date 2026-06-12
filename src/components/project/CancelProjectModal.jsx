import React, { useState } from 'react';
import { XCircle, RotateCcw, AlertTriangle, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

const BILLING_NOTICE = "This project will be billed for work performed to date. By continuing, you acknowledge and agree to complete this cancellation.";
const REOPEN_NOTICE = "Re-opening this project may result in additional billing. The project will be billed accordingly. By continuing, you confirm you want to re-activate this project.";

// ── Cancel Modal ───────────────────────────────────────────────────────────────
export function CancelProjectModal({ project, currentUser, isAgencyUser, onClose, onDone }) {
  const queryClient = useQueryClient();
  const [billingAck, setBillingAck] = useState(false);
  const [clientRepName, setClientRepName] = useState('');
  const [internalOverride, setInternalOverride] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const canSubmit = billingAck && (
    !isAgencyUser || internalOverride || clientRepName.trim()
  );

  const handleConfirm = async () => {
    if (!canSubmit) return;
    setSaving(true);

    await base44.entities.Project.update(project.id, {
      status: 'cancelled',
      workflow_status: 'cancelled',
    });

    const auditDetails = [
      `Project canceled by: ${currentUser?.full_name || currentUser?.email}`,
      `Canceled by: ${isAgencyUser ? 'Agency' : 'Client'}`,
      `Billing acknowledged: Yes`,
      isAgencyUser && clientRepName.trim() ? `Client rep authorized: ${clientRepName.trim()}` : null,
      isAgencyUser && internalOverride ? `Internal override used: Yes` : null,
      notes.trim() ? `Notes: ${notes.trim()}` : null,
    ].filter(Boolean).join(' | ');

    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'PROJECT_CANCELED',
      user_email: currentUser?.email || 'unknown',
      organization_id: project.organization_id,
      details: auditDetails,
    });

    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setSaving(false);
    toast.success('Project has been canceled.');
    onDone?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
            <XCircle className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">Cancel Project</h3>
            <p className="text-xs text-gray-500">{project.job_number ? `${project.job_number} — ` : ''}{project.name}</p>
          </div>
        </div>

        {/* Billing notice */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800">{BILLING_NOTICE}</p>
          </div>
        </div>

        {/* Billing acknowledgment */}
        <label className="flex items-start gap-2.5 cursor-pointer mb-4">
          <input type="checkbox" checked={billingAck} onChange={e => setBillingAck(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-gray-300 text-red-600 cursor-pointer" />
          <span className="text-sm text-gray-700 font-medium">I acknowledge the billing terms above and confirm this cancellation.</span>
        </label>

        {/* Agency-only: client rep authorization */}
        {isAgencyUser && (
          <div className="border border-gray-200 rounded-xl p-4 mb-4 space-y-3">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" /> Agency Authorization Required
            </p>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Client Representative Name (who authorized this cancellation)</label>
              <input
                type="text"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-200 disabled:opacity-50 disabled:bg-gray-50"
                placeholder="e.g. John Smith"
                value={clientRepName}
                onChange={e => setClientRepName(e.target.value)}
                disabled={internalOverride}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={internalOverride} onChange={e => { setInternalOverride(e.target.checked); if (e.target.checked) setClientRepName(''); }}
                className="w-4 h-4 rounded border-gray-300 cursor-pointer" />
              <span className="text-sm text-gray-600">Use internal override (no client rep required)</span>
            </label>
          </div>
        )}

        {/* Optional notes */}
        <div className="mb-5">
          <label className="text-xs text-gray-500 block mb-1">Notes (optional)</label>
          <textarea
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-200 resize-none"
            rows={2}
            placeholder="Reason for cancellation..."
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Back</Button>
          <Button
            onClick={handleConfirm}
            disabled={!canSubmit || saving}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {saving ? 'Canceling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Re-open Modal ──────────────────────────────────────────────────────────────
export function ReopenProjectModal({ project, currentUser, isAgencyUser, onClose, onDone }) {
  const queryClient = useQueryClient();
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    if (!confirmed) return;
    setSaving(true);

    await base44.entities.Project.update(project.id, {
      status: 'active',
      workflow_status: 'in_research',
    });

    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'PROJECT_REOPENED',
      user_email: currentUser?.email || 'unknown',
      organization_id: project.organization_id,
      details: `Project re-opened by: ${currentUser?.full_name || currentUser?.email} | Re-opened by: ${isAgencyUser ? 'Agency' : 'Client'} | Billing acknowledged: Yes`,
    });

    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setSaving(false);
    toast.success('Project has been re-opened.');
    onDone?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
            <RotateCcw className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">Re-Open Project</h3>
            <p className="text-xs text-gray-500">{project.job_number ? `${project.job_number} — ` : ''}{project.name}</p>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4">
          <p className="text-sm text-blue-800">{REOPEN_NOTICE}</p>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer mb-5">
          <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-gray-300 cursor-pointer" />
          <span className="text-sm text-gray-700 font-medium">I understand and confirm I want to re-open this project.</span>
        </label>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Back</Button>
          <Button
            onClick={handleConfirm}
            disabled={!confirmed || saving}
            className="bg-teal-600 hover:bg-teal-700 text-white"
          >
            {saving ? 'Re-opening...' : 'Re-Open Project'}
          </Button>
        </div>
      </div>
    </div>
  );
}