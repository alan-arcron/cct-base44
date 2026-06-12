import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getAvailableTransitions, getStatusConfig, CRM_REVIEW_TAGS, WORKFLOW_STATUSES } from '@/lib/workflowStatuses';
import { useQueryClient } from '@tanstack/react-query';

const TRANSITION_LABELS = {
  in_research: 'Return to Research',
  pending_crm_review: 'Send to CRM Review',
  client_document_creation: 'Send to Client (Document Creation)',
  in_compliance: 'Send to Compliance',
  ready_to_mail: 'Mark Ready to Mail',
  pending_client_review: 'Send to Client Review',
  compliance_post_signature: 'Client Signed — Return to Compliance',
  submitted_for_recording: 'Submit for Recording',
  recording_complete: 'Recording Complete',
  completed: 'Mark Complete',
};

const RECORDING_TYPES = [
  { value: 'mail_to_county', label: 'Mail to County' },
  { value: 'simplifile', label: 'Simplifile' },
  { value: 'efile', label: 'eFile' },
  { value: 'in_person', label: 'In Person' },
];

export default function WorkflowTransitionModal({ open, onOpenChange, project, userRole, onSuccess }) {
  const queryClient = useQueryClient();
  const [toStatus, setToStatus] = useState('');
  const [reason, setReason] = useState('');
  const [reviewTag, setReviewTag] = useState('escalation');
  const [recordingType, setRecordingType] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [recordingDate, setRecordingDate] = useState('');
  const [recordingFees, setRecordingFees] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fromStatus = project?.workflow_status || 'in_research';
  const available = getAvailableTransitions(fromStatus, userRole);

  const needsReviewTag = toStatus === 'pending_crm_review';
  const needsRecordingType = toStatus === 'submitted_for_recording';
  const needsRecordingDetails = toStatus === 'recording_complete';

  const handleTransition = async () => {
    if (!toStatus) return;
    setSaving(true);
    setError('');
    try {
      await base44.functions.invoke('transitionWorkflow', {
        project_id: project.id,
        to_status: toStatus,
        reason: reason || undefined,
        review_tag: needsReviewTag ? reviewTag : undefined,
        recording_type: needsRecordingType ? recordingType : undefined,
        document_number: needsRecordingDetails ? documentNumber : undefined,
        recording_date: needsRecordingDetails ? recordingDate : undefined,
        recording_fees: needsRecordingDetails ? recordingFees : undefined,
      });
      queryClient.invalidateQueries({ queryKey: ['all-projects'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-events', project.id] });
      onSuccess?.();
      onOpenChange(false);
    } catch (e) {
      setError(e?.response?.data?.error || e.message || 'Transition failed');
    }
    setSaving(false);
  };

  const reset = () => {
    setToStatus(''); setReason(''); setReviewTag('escalation');
    setRecordingType(''); setDocumentNumber(''); setRecordingDate(''); setRecordingFees('');
    setError('');
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move File — Workflow Transition</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div>
            <p className="text-xs text-gray-500 mb-1">Current Status</p>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusConfig(fromStatus).color}`}>
              {getStatusConfig(fromStatus).label}
            </span>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Move To *</label>
            {available.length === 0 ? (
              <p className="text-sm text-gray-400 italic">No transitions available for your role from this status.</p>
            ) : (
              <Select value={toStatus} onValueChange={setToStatus}>
                <SelectTrigger><SelectValue placeholder="Select next stage..." /></SelectTrigger>
                <SelectContent>
                  {available.map(s => (
                    <SelectItem key={s} value={s}>{TRANSITION_LABELS[s] || WORKFLOW_STATUSES[s]?.label || s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {needsReviewTag && (
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1.5">Review Type *</label>
              <Select value={reviewTag} onValueChange={setReviewTag}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CRM_REVIEW_TAGS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {k === 'document_assignment' ? '📋 ' : ''}{v.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {needsRecordingType && (
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1.5">Recording Method *</label>
              <Select value={recordingType} onValueChange={setRecordingType}>
                <SelectTrigger><SelectValue placeholder="Select method..." /></SelectTrigger>
                <SelectContent>
                  {RECORDING_TYPES.map(r => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {needsRecordingDetails && (
            <>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1.5">Document / Instrument Number *</label>
                <input type="text" value={documentNumber} onChange={e => setDocumentNumber(e.target.value)}
                  placeholder="e.g. 2024-123456"
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1.5">Recording Date *</label>
                  <input type="date" value={recordingDate} onChange={e => setRecordingDate(e.target.value)}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1.5">Recording Fees</label>
                  <input type="text" value={recordingFees} onChange={e => setRecordingFees(e.target.value)}
                    placeholder="$0.00"
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400" />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Reason / Note</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              placeholder="Optional — add context or notes for this transition..."
              rows={3}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400 resize-none" />
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              onClick={handleTransition}
              disabled={!toStatus || saving || (needsRecordingType && !recordingType) || (needsRecordingDetails && (!documentNumber || !recordingDate))}
              className="bg-gray-900 hover:bg-gray-700 text-white"
            >
              {saving ? 'Moving...' : 'Confirm Transition'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}