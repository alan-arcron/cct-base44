import React, { useState } from 'react';
import { XCircle, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { isInternalUser } from '@/lib/rbac';
import { cancelDocumentCharges } from '@/lib/workflowBillingBridge';

export default function CancelMailingDocModal({ doc, project, currentUser, onClose, onDone }) {
  const queryClient = useQueryClient();
  const { data: billingProducts = [] } = useQuery({
    queryKey: ['billing-products-active'],
    queryFn: () => base44.entities.BillingProduct.filter({ is_active: true }),
    staleTime: 60_000,
  });
  const [notes, setNotes] = useState('');
  const [clientRepName, setClientRepName] = useState('');
  const [internalOverride, setInternalOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  const agencyUser = isInternalUser(currentUser);

  const canSubmit = notes.trim().length > 0 && (
    !agencyUser || internalOverride || clientRepName.trim().length > 0
  );

  const handleConfirm = async () => {
    if (!canSubmit) return;
    setSaving(true);

    // Cancel billing charges using product-level cancellation rules
    await cancelDocumentCharges({
      documentId: doc.id,
      reason: `Mailing canceled: ${notes.trim()}`,
      userEmail: currentUser?.email || 'unknown',
      billingProducts,
    });

    // Delete the document record so it doesn't linger in the Documents tab
    await base44.entities.Document.delete(doc.id);

    // Revert project workflow status back to client document creation
    await base44.entities.Project.update(project.id, {
      workflow_status: 'client_document_creation',
    });

    const auditDetails = [
      `Mailing canceled for document: "${doc.title}"`,
      `Canceled by: ${currentUser?.full_name || currentUser?.email} (${agencyUser ? 'Agency' : 'Client'})`,
      agencyUser && clientRepName.trim() ? `Client rep authorized: ${clientRepName.trim()}` : null,
      agencyUser && internalOverride ? `Internal override used: Yes` : null,
      `Reason: ${notes.trim()}`,
    ].filter(Boolean).join(' | ');

    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'MAILING_CANCELED',
      user_email: currentUser?.email || 'unknown',
      organization_id: project.organization_id,
      details: auditDetails,
    });

    // Notify client via email
    try {
      const clientContact = project.client_email || '';
      if (clientContact) {
        await base44.integrations.Core.SendEmail({
          to: clientContact,
          subject: `Document Removed from Mailing Queue — ${project.name}`,
          body: `Hello,\n\nThe document "${doc.title}" for project "${project.name}" has been removed from the mailing queue.\n\nReason: ${notes.trim()}\n\nYour project has been returned to the Client Document Creation stage. Please contact your CCT representative if you have questions.\n\nThank you,\nCCT Team`,
        });
      }
    } catch {
      // Email failure is non-blocking
    }

    queryClient.invalidateQueries({ queryKey: ['documents'] });
    queryClient.invalidateQueries({ queryKey: ['documents_admin_mailing'] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    queryClient.invalidateQueries({ queryKey: ['billing-charges'] });
    setSaving(false);
    toast.success('Document removed from mailing queue.');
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
            <h3 className="text-base font-bold text-gray-900">Cancel from Mailing Queue</h3>
            <p className="text-xs text-gray-500">{doc.title} — {project?.name}</p>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4 text-sm text-amber-800">
          This will remove the document from the mailing queue and return the project to <strong>Client Document Creation</strong> status. The client will be notified.
        </div>

        {/* Agency authorization */}
        {agencyUser && (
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
              <input
                type="checkbox"
                checked={internalOverride}
                onChange={e => { setInternalOverride(e.target.checked); if (e.target.checked) setClientRepName(''); }}
                className="w-4 h-4 rounded border-gray-300 cursor-pointer"
              />
              <span className="text-sm text-gray-600">Use internal override (no client rep required)</span>
            </label>
          </div>
        )}

        {/* Required note */}
        <div className="mb-5">
          <label className="text-xs text-gray-500 block mb-1">
            Reason for cancellation <span className="text-red-500">*</span>
          </label>
          <textarea
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-200 resize-none"
            rows={3}
            placeholder="Describe why this document is being removed from the mailing queue..."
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
            {saving ? 'Canceling...' : 'Cancel from Queue'}
          </Button>
        </div>
      </div>
    </div>
  );
}