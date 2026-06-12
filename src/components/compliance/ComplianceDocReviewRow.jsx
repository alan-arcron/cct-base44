import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Clock, RotateCcw, ChevronDown, ChevronUp, Check, X, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { format, differenceInDays, parseISO } from 'date-fns';

const STATUS_CONFIG = {
  pending: { label: 'Pending Review', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: Clock },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle2 },
  revision_required: { label: 'Revision Required', color: 'bg-red-100 text-red-700 border-red-200', icon: AlertTriangle },
};

function ValidationCheck({ pass, label }) {
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${pass ? 'text-green-600' : 'text-red-500'}`}>
      {pass ? <Check className="w-2.5 h-2.5" /> : <X className="w-2.5 h-2.5" />}
      {label}
    </span>
  );
}

export default function ComplianceDocReviewRow({ doc, project, reviewStatus, reviewEvents, currentUser, onStatusChange, sequenceNumber, validations, readOnly }) {
  const [loading, setLoading] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [showRevisionInput, setShowRevisionInput] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const cfg = STATUS_CONFIG[reviewStatus] || STATUS_CONFIG.pending;
  const StatusIcon = cfg.icon;

  const docEvents = (reviewEvents || []).filter(e =>
    e.details?.includes(`doc_type:${doc.id}`) &&
    ['COMPLIANCE_DOC_APPROVED', 'COMPLIANCE_DOC_REVISION_REQUIRED', 'COMPLIANCE_DOC_NOTE', 'COMPLIANCE_DOC_RESET'].includes(e.action)
  ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  // Deadline urgency
  const today = new Date();
  let deadlineDays = null;
  let deadlineUrgency = null;
  if (doc.deadline) {
    deadlineDays = differenceInDays(parseISO(doc.deadline), today);
    if (deadlineDays < 0) deadlineUrgency = 'overdue';
    else if (deadlineDays <= 7) deadlineUrgency = 'urgent';
    else if (deadlineDays <= 21) deadlineUrgency = 'soon';
  }

  const handleApprove = async () => {
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'COMPLIANCE_DOC_APPROVED',
      user_email: currentUser?.email || 'unknown',
      details: `doc_type:${doc.id} | Compliance approved: ${doc.title}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    onStatusChange(doc.id, 'approved');
    toast.success(`${doc.title} approved.`);
    setLoading(false);
  };

  const handleRequestRevision = async () => {
    if (!revisionNote.trim()) { toast.error('Please describe what needs revision.'); return; }
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'COMPLIANCE_DOC_REVISION_REQUIRED',
      user_email: currentUser?.email || 'unknown',
      details: `doc_type:${doc.id} | Revision required: ${doc.title}. Note: ${revisionNote.trim()}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    onStatusChange(doc.id, 'revision_required');
    toast.success(`${doc.title} sent back for revision.`);
    setRevisionNote('');
    setShowRevisionInput(false);
    setLoading(false);
  };

  const handleReset = async () => {
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'COMPLIANCE_DOC_RESET',
      user_email: currentUser?.email || 'unknown',
      details: `doc_type:${doc.id} | Reset to pending: ${doc.title}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    onStatusChange(doc.id, 'pending');
    toast.success(`${doc.title} reset to pending.`);
    setLoading(false);
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'COMPLIANCE_DOC_NOTE',
      user_email: currentUser?.email || 'unknown',
      details: `doc_type:${doc.id} | Note on ${doc.title}: ${noteText.trim()}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('Note added.');
    setNoteText('');
    setShowNoteInput(false);
    onStatusChange(doc.id, reviewStatus); // trigger refetch
    setLoading(false);
  };

  const borderColor = reviewStatus === 'revision_required' ? 'border-red-300' : reviewStatus === 'approved' ? 'border-green-300' : 'border-gray-200';
  const bgColor = reviewStatus === 'revision_required' ? 'bg-red-50/50' : reviewStatus === 'approved' ? 'bg-green-50/40' : 'bg-white';
  const leftAccent = reviewStatus === 'approved' ? 'border-l-green-500' : reviewStatus === 'revision_required' ? 'border-l-red-500' : 'border-l-amber-400';

  return (
    <div className={`border rounded-lg ${borderColor} ${bgColor} border-l-4 ${leftAccent}`}>
      {/* Main row */}
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          {/* Left: doc info */}
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-500 mt-0.5">
              {sequenceNumber || '—'}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-gray-800">{doc.title}</span>
                {doc.code && <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200 text-gray-500">{doc.code}</span>}
                {doc.required ? (
                  <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded">REQUIRED</span>
                ) : (
                  <span className="text-[10px] font-semibold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">OPTIONAL</span>
                )}
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${cfg.color}`}>
                  <StatusIcon className="w-3 h-3" /> {cfg.label}
                </span>
              </div>

              {/* Deadline */}
              {doc.deadline && (
                <p className={`text-xs mt-1 flex items-center gap-1 font-medium ${
                  deadlineUrgency === 'overdue' ? 'text-red-600' :
                  deadlineUrgency === 'urgent' ? 'text-amber-600' :
                  deadlineUrgency === 'soon' ? 'text-amber-500' : 'text-gray-500'
                }`}>
                  <Clock className="w-3 h-3" />
                  {format(parseISO(doc.deadline), 'MMM d, yyyy')}
                  {deadlineDays !== null && (
                    <span className="ml-1">
                      ({deadlineDays < 0 ? `${Math.abs(deadlineDays)}d overdue` : `${deadlineDays}d remaining`})
                    </span>
                  )}
                </p>
              )}

              {/* Validation indicators */}
              {validations && (
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <ValidationCheck pass={validations.typeCorrect} label="Type" />
                  <ValidationCheck pass={validations.sequenceCorrect} label="Sequence" />
                  <ValidationCheck pass={validations.deadlineValid} label="Deadline" />
                  <ValidationCheck pass={validations.projectTypeCorrect} label="Project Type" />
                  <ValidationCheck pass={validations.soldToCorrect} label="Sold-To" />
                  <ValidationCheck pass={validations.requiredCorrect} label="Req/Opt" />
                </div>
              )}
            </div>
          </div>

          {/* Right: actions */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {!readOnly && (
              <>
                {reviewStatus !== 'approved' && (
                  <Button size="sm" onClick={handleApprove} disabled={loading} className="h-7 text-[11px] bg-green-600 hover:bg-green-700 text-white px-2.5">
                    <CheckCircle2 className="w-3 h-3 mr-1" /> Approve
                  </Button>
                )}
                {reviewStatus !== 'revision_required' && (
                  <Button size="sm" variant="outline" onClick={() => setShowRevisionInput(!showRevisionInput)} disabled={loading} className="h-7 text-[11px] border-red-200 text-red-600 hover:bg-red-50 px-2.5">
                    <AlertTriangle className="w-3 h-3 mr-1" /> Revision
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setShowNoteInput(!showNoteInput)} disabled={loading} className="h-7 text-[11px] text-gray-500 px-2">
                  <MessageSquare className="w-3 h-3" />
                </Button>
                {reviewStatus !== 'pending' && (
                  <Button size="sm" variant="ghost" onClick={handleReset} disabled={loading} className="h-7 text-[11px] text-gray-400 px-1.5">
                    <RotateCcw className="w-3 h-3" />
                  </Button>
                )}
              </>
            )}
            {docEvents.length > 0 && (
              <button onClick={() => setExpanded(!expanded)} className="text-gray-400 hover:text-gray-600 p-1">
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Revision input */}
      {showRevisionInput && !readOnly && (
        <div className="px-4 pb-3 border-t border-gray-100">
          <textarea autoFocus value={revisionNote} onChange={e => setRevisionNote(e.target.value)}
            placeholder="Describe what needs to be revised..."
            className="w-full mt-2 px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-red-200 h-16"
          />
          <div className="flex justify-end gap-2 mt-2">
            <Button size="sm" variant="outline" onClick={() => { setShowRevisionInput(false); setRevisionNote(''); }}>Cancel</Button>
            <Button size="sm" onClick={handleRequestRevision} disabled={!revisionNote.trim() || loading} className="bg-red-600 hover:bg-red-700 text-white">
              Send Back
            </Button>
          </div>
        </div>
      )}

      {/* Note input */}
      {showNoteInput && !readOnly && (
        <div className="px-4 pb-3 border-t border-gray-100">
          <textarea autoFocus value={noteText} onChange={e => setNoteText(e.target.value)}
            placeholder="Add a compliance review note..."
            className="w-full mt-2 px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-200 h-16"
          />
          <div className="flex justify-end gap-2 mt-2">
            <Button size="sm" variant="outline" onClick={() => { setShowNoteInput(false); setNoteText(''); }}>Cancel</Button>
            <Button size="sm" onClick={handleAddNote} disabled={!noteText.trim() || loading} className="bg-blue-600 hover:bg-blue-700 text-white">
              Add Note
            </Button>
          </div>
        </div>
      )}

      {/* Audit history */}
      {expanded && docEvents.length > 0 && (
        <div className="px-4 pb-3 border-t border-gray-100">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mt-2 mb-1.5">Review History</p>
          <div className="space-y-1.5">
            {docEvents.slice(0, 8).map(evt => {
              const isApproved = evt.action === 'COMPLIANCE_DOC_APPROVED';
              const isRevision = evt.action === 'COMPLIANCE_DOC_REVISION_REQUIRED';
              const isNote = evt.action === 'COMPLIANCE_DOC_NOTE';
              const isReset = evt.action === 'COMPLIANCE_DOC_RESET';
              const noteMatch = evt.details?.match(/Note:\s*(.+?)\.\s*By:/);
              return (
                <div key={evt.id} className="flex items-start gap-2 text-xs">
                  <span className="text-[10px] text-gray-400 w-24 flex-shrink-0 mt-0.5">{format(new Date(evt.created_date), 'MMM d, h:mm a')}</span>
                  <div className="flex-1">
                    <span className={`font-medium ${isApproved ? 'text-green-700' : isRevision ? 'text-red-700' : isNote ? 'text-blue-700' : 'text-gray-500'}`}>
                      {isApproved ? '✅ Approved' : isRevision ? '🔄 Revision required' : isNote ? '📝 Note' : '↩ Reset'}
                    </span>
                    <span className="text-gray-400 ml-1">by {evt.user_email}</span>
                    {noteMatch && <p className="text-gray-600 mt-0.5 text-[11px] italic">"{noteMatch[1]}"</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}