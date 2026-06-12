import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CheckCircle2, AlertCircle, XCircle, Send, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { format } from 'date-fns';
import OCRVerificationTool from './OCRVerificationTool';

export default function DocumentAccuracyReview({ activePrepDoc, project, stepStatuses, currentUser, canAct, onRefresh }) {
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [ocrResults, setOcrResults] = useState(null);

  const { docApproved, docRevisionRequired } = stepStatuses;

  const handleApprove = async () => {
    if (!activePrepDoc) { toast.error('No active prep document to review.'); return; }
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_DOC_APPROVED',
      user_email: currentUser?.email || 'unknown',
      details: `Active prep document approved. Doc: ${activePrepDoc.title || activePrepDoc.type}. Reviewer: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('Document approved.');
    setLoading(false);
    onRefresh();
  };

  const handleRequestRevision = async () => {
    if (!note.trim()) { toast.error('Please add a note explaining the revision.'); return; }
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_DOC_REVISION_REQUIRED',
      user_email: currentUser?.email || 'unknown',
      details: `Revision requested for ${activePrepDoc?.title || 'prep document'}. Note: ${note.trim()}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('Revision requested.');
    setNote('');
    setLoading(false);
    onRefresh();
  };

  const handleAddNote = async () => {
    if (!note.trim()) return;
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_DOC_NOTE',
      user_email: currentUser?.email || 'unknown',
      details: `Internal note: ${note.trim()}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('Note saved.');
    setNote('');
    setLoading(false);
    onRefresh();
  };

  const handleRevokeApproval = async () => {
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_DOC_APPROVAL_REVOKED',
      user_email: currentUser?.email || 'unknown',
      details: `Document approval revoked by: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('Approval revoked.');
    setLoading(false);
    onRefresh();
  };

  const statusIcon = docApproved
    ? <CheckCircle2 className="w-5 h-5 text-green-600" />
    : docRevisionRequired
    ? <XCircle className="w-5 h-5 text-red-500" />
    : <AlertCircle className="w-5 h-5 text-amber-500" />;

  const statusLabel = docApproved ? 'Approved' : docRevisionRequired ? 'Revision Required' : 'Pending Review';
  const statusColor = docApproved ? 'bg-green-50 border-green-200' : docRevisionRequired ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200';

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className={`px-4 py-3 border-b flex items-center justify-between ${statusColor}`}>
        <div className="flex items-center gap-2">
          {statusIcon}
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Step 2 — Document Accuracy Review</p>
            <p className="text-xs text-gray-500 mt-0.5">Status: <span className="font-semibold">{statusLabel}</span></p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* OCR Verification Tool */}
        {activePrepDoc && !docApproved && (
          <OCRVerificationTool
            activePrepDoc={activePrepDoc}
            project={project}
            currentUser={currentUser}
            canAct={canAct}
            onVerificationComplete={setOcrResults}
          />
        )}

        {!activePrepDoc ? (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <Lock className="w-4 h-4" /> No active prep document to review.
          </div>
        ) : docApproved ? (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="w-4 h-4" /> Document approved and ready for next step.
            </div>
            {canAct && (
              <Button size="sm" variant="outline" onClick={handleRevokeApproval} disabled={loading}
                className="border-amber-300 text-amber-700 hover:bg-amber-50 text-xs h-7">
                Revoke Approval
              </Button>
            )}
          </div>
        ) : (
          <>
            {canAct && (
              <div className="flex gap-2">
                <Button onClick={handleApprove} disabled={loading}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white h-9 font-semibold text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Approve Document
                </Button>
                <Button onClick={handleRequestRevision} disabled={loading || !note.trim()} variant="outline"
                  className="flex-1 border-red-200 text-red-600 hover:bg-red-50 h-9 font-semibold text-xs">
                  <Send className="w-3.5 h-3.5 mr-1.5" /> Request Revision
                </Button>
              </div>
            )}
          </>
        )}

        {/* Note input */}
        {canAct && !docApproved && (
          <div className="space-y-2">
            <textarea
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-200 h-20"
              placeholder="Add a review note or revision details..."
              value={note} onChange={e => setNote(e.target.value)}
            />
            <Button size="sm" variant="outline" onClick={handleAddNote} disabled={loading || !note.trim()}
              className="text-xs h-7">
              Save Note
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}