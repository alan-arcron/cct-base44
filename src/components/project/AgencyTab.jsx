import React, { useState } from 'react';
import { format } from 'date-fns';
import { Clock, StickyNote, Send, Activity, Pencil, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import ResearchWorkflowPanel from './ResearchWorkflowPanel';
import CRMReviewPanel from './CRMReviewPanel';

// ── Role-based tab label + visibility config ────────────────────────────────
export const WORKFLOW_TAB_CONFIG = {
  researcher: {
    label: 'Research',
    visibleTo: ['researcher', 'crm', 'admin', 'master_admin'],
  },
  crm: {
    label: 'CRM Review',
    visibleTo: ['crm', 'admin', 'master_admin'],
  },
  compliance: {
    label: 'Compliance',
    visibleTo: ['compliance', 'crm', 'admin', 'master_admin'],
  },
};

// Returns the tab label to display based on viewing role
export function getWorkflowTabLabel(role) {
  if (!role) return null;
  if (role === 'researcher') return 'Research';
  if (role === 'crm') return 'CRM Review';
  if (['compliance', 'processing'].includes(role)) return 'Compliance';
  if (['admin', 'master_admin'].includes(role)) return 'CRM Review';
  return null;
}

// Returns true if the role should see a workflow tab at all
export function shouldShowWorkflowTab(role) {
  return ['researcher', 'crm', 'compliance', 'processing', 'admin', 'master_admin'].includes(role);
}

// ── Internal Notes ─────────────────────────────────────────────────────────
function NotesSection({ project, auditEvents, currentUser, onProjectUpdated }) {
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const notes = (auditEvents || []).filter(e => e.action === 'NOTE_ADDED');

  const handleSave = async () => {
    if (!noteText.trim()) return;
    setSaving(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'NOTE_ADDED',
      user_email: currentUser?.full_name || currentUser?.email || 'unknown',
      details: noteText.trim(),
      organization_id: project.organization_id,
    });
    setNoteText('');
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
    onProjectUpdated?.();
    toast.success('Note saved.');
  };

  return (
    <div className="border border-gray-100 rounded-xl p-4">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
        <StickyNote className="w-3.5 h-3.5" /> Internal Notes
      </p>
      {notes.length > 0 && (
        <div className="space-y-2 mb-4">
          {notes.map(note => (
            <div key={note.id} className="bg-yellow-50 border border-yellow-100 rounded-lg p-3">
              <p className="text-sm text-gray-800">{note.details}</p>
              <p className="text-xs text-gray-400 mt-1.5">
                {note.user_email} · {note.created_date ? format(new Date(note.created_date), 'MMM d, yyyy h:mm a') : ''}
              </p>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <textarea
          className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-200"
          rows={2} placeholder="Add an internal note…"
          value={noteText} onChange={e => setNoteText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) handleSave(); }}
        />
        <button onClick={handleSave} disabled={saving || !noteText.trim()}
          className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white text-xs font-medium rounded-lg self-end">
          <Send className="w-3.5 h-3.5" />
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

// ── Activity Log ───────────────────────────────────────────────────────────
function AuditLogSection({ auditEvents }) {
  const log = (auditEvents || []).filter(e => e.action !== 'NOTE_ADDED');
  if (log.length === 0) return null;
  return (
    <div className="border border-gray-100 rounded-xl p-4">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5" /> Activity Log
      </p>
      <div className="space-y-2.5 max-h-64 overflow-y-auto">
        {log.slice(0, 20).map(evt => (
          <div key={evt.id} className="flex items-start gap-2.5">
            <div className="w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center mt-0.5 flex-shrink-0">
              <div className="w-1.5 h-1.5 rounded-full bg-gray-400" />
            </div>
            <div>
              <p className="text-sm text-gray-700">{evt.details || evt.action}</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {evt.user_email || 'System'} · {evt.created_date ? format(new Date(evt.created_date), 'MMM d, h:mm a') : ''}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const WORKFLOW_STATUS_CONFIG = {
  in_research: { label: 'In Research', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  pending_crm_review: { label: 'Pending CRM Review', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  client_document_creation: { label: 'Client Document Creation', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  ready_to_mail: { label: 'Ready to Mail', color: 'bg-teal-50 text-teal-700 border-teal-200' },

  in_compliance: { label: 'In Compliance', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  pending_client_review: { label: 'Pending Client Review', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  compliance_post_signature: { label: 'Compliance Post Signature', color: 'bg-indigo-50 text-indigo-800 border-indigo-300' },
  submitted_for_recording: { label: 'Submitted for Recording', color: 'bg-blue-50 text-blue-800 border-blue-300' },
  recording_complete: { label: 'Recording Complete', color: 'bg-green-50 text-green-700 border-green-200' },
  completed: { label: 'Completed', color: 'bg-green-50 text-green-800 border-green-300' },
};

// ── Status & Queue Edit Modal (CRM/Admin only) ────────────────────────
function StatusQueueEditModal({ project, currentUser, onProjectUpdated, open, onClose }) {
  const queryClient = useQueryClient();
  const [newStatus, setNewStatus] = useState(project.workflow_status || '');
  const [newAssignee, setNewAssignee] = useState(project.assigned_researcher || '');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list('-created_date', 200),
    enabled: open,
  });

  const agencyUsers = allUsers.filter(u =>
    ['master_admin', 'admin', 'crm', 'researcher', 'compliance'].includes(u.role)
  );

  const statusChanged = newStatus !== project.workflow_status;
  const assigneeChanged = newAssignee !== (project.assigned_researcher || '');
  const hasChanges = statusChanged || assigneeChanged;

  const handleSave = async () => {
    if (!note.trim() || !hasChanges) return;
    setSaving(true);
    const updates = {};
    if (statusChanged) updates.workflow_status = newStatus;
    if (assigneeChanged) {
      const newUser = allUsers.find(u => u.email === newAssignee);
      updates.assigned_researcher = newAssignee || null;
      updates.assigned_researcher_name = newUser?.full_name || newAssignee || null;
      updates.assigned_at = new Date().toISOString();
    }
    await base44.entities.Project.update(project.id, updates);
    const changeParts = [];
    if (statusChanged) changeParts.push(`Status: "${(WORKFLOW_STATUS_CONFIG[project.workflow_status]?.label || project.workflow_status)}" → "${WORKFLOW_STATUS_CONFIG[newStatus]?.label || newStatus}"`);
    if (assigneeChanged) {
      const prevName = project.assigned_researcher_name || project.assigned_researcher || 'Unassigned';
      const newUser = allUsers.find(u => u.email === newAssignee);
      const newName = newUser?.full_name || newAssignee || 'Unassigned';
      changeParts.push(`Queue: ${prevName} → ${newName}`);
    }
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'QUEUE_UPDATED',
      user_email: currentUser?.email || 'unknown',
      details: `${changeParts.join('. ')}. Note: ${note.trim()}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
    onProjectUpdated?.();
    setSaving(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-600" /> Edit Status & Queue
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-600 space-y-1">
            <div><span className="font-medium">Current Status:</span> {WORKFLOW_STATUS_CONFIG[project.workflow_status]?.label || project.workflow_status}</div>
            <div><span className="font-medium">Current Queue:</span> {project.assigned_researcher_name || project.assigned_researcher || 'Unassigned'}</div>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block mb-1">Workflow Status</label>
            <Select value={newStatus} onValueChange={setNewStatus}>
              <SelectTrigger className="w-full text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(WORKFLOW_STATUS_CONFIG).map(([val, cfg]) => (
                  <SelectItem key={val} value={val} className="text-xs">{cfg.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block mb-1">Assign Queue To <span className="text-gray-400 font-normal normal-case">(optional)</span></label>
            <Select value={newAssignee || '__unassigned__'} onValueChange={v => setNewAssignee(v === '__unassigned__' ? '' : v)}>
              <SelectTrigger className="w-full text-sm"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__unassigned__" className="text-xs text-gray-400">Unassigned</SelectItem>
                {agencyUsers.map(u => (
                  <SelectItem key={u.email} value={u.email} className="text-xs">
                    {u.full_name || u.email} <span className="text-gray-400 capitalize ml-1">({u.role})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block mb-1">Note <span className="text-red-500">*</span> <span className="text-gray-400 font-normal normal-case">required to save changes</span></label>
            <textarea
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-200 h-20"
              placeholder="Explain the reason for this change…"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={!hasChanges || !note.trim() || saving}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main AgencyTab ─────────────────────────────────────────────────────────
export default function AgencyTab({ project, projectParties, allParties, auditEvents, currentUser, onProjectUpdated }) {
  const role = currentUser?.role;
  const status = project.workflow_status;
  const isDocAssignment = status === 'pending_crm_review' && project.crm_review_tag === 'document_assignment';
  const statusCfg = isDocAssignment
    ? { label: '📋 Review & Assign Document', color: 'bg-cyan-50 text-cyan-800 border-cyan-300' }
    : (WORKFLOW_STATUS_CONFIG[status] || { label: status?.replace(/_/g, ' ') || 'Unknown', color: 'bg-gray-50 text-gray-700 border-gray-200' });
  const [showEditModal, setShowEditModal] = useState(false);

  const canEdit = ['crm', 'admin', 'master_admin'].includes(role);

  // Show CRM Review panel for CRM, admin, master_admin
  const showCRMReviewPanel = ['crm', 'admin', 'master_admin'].includes(role);

  // Show research panel for researchers always; admins/CRM see it alongside CRM Review
  const showResearchPanel = ['researcher'].includes(role) || (['admin', 'master_admin'].includes(role) && !showCRMReviewPanel);

  return (
    <div className="space-y-4">
      {/* Status & Queue Card — agency only */}
      <div className={`border rounded-xl px-4 py-3 ${statusCfg.color}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Activity className="w-4 h-4 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70 mb-0.5">Workflow Status</p>
              <p className="text-sm font-bold">{statusCfg.label}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70 mb-0.5">Current Queue</p>
              <p className="text-sm font-bold">{project.assigned_researcher_name || project.assigned_researcher || 'Unassigned'}</p>
            </div>
            {canEdit && (
              <button
                onClick={() => setShowEditModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-current bg-white/60 hover:bg-white/90 transition-colors"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            )}
          </div>
        </div>
      </div>

      {showResearchPanel && (
        <ResearchWorkflowPanel
          project={project}
          projectParties={projectParties}
          allParties={allParties}
          currentUser={currentUser}
          onProjectUpdated={onProjectUpdated}
          adminView={['admin', 'master_admin'].includes(role)}
        />
      )}

      {showCRMReviewPanel && (
        <CRMReviewPanel
          project={project}
          projectParties={projectParties}
          allParties={allParties}
          documents={[]}
          auditEvents={auditEvents}
          currentUser={currentUser}
          onProjectUpdated={onProjectUpdated}
        />
      )}

      {!showResearchPanel && !showCRMReviewPanel && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-center">
          <p className="text-sm text-gray-500">
            This file is currently in <span className="font-semibold text-gray-700">{statusCfg.label}</span> stage.
          </p>
          <p className="text-xs text-gray-400 mt-1">Role-specific execution panel coming for this stage.</p>
        </div>
      )}

      <NotesSection
        project={project} auditEvents={auditEvents}
        currentUser={currentUser} onProjectUpdated={onProjectUpdated}
      />
      <AuditLogSection auditEvents={auditEvents} />

      {showEditModal && (
        <StatusQueueEditModal
          project={project}
          currentUser={currentUser}
          onProjectUpdated={onProjectUpdated}
          open={showEditModal}
          onClose={() => setShowEditModal(false)}
        />
      )}
    </div>
  );
}