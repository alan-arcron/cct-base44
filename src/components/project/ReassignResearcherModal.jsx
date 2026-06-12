import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserCheck } from 'lucide-react';
import { toast } from 'sonner';

const WORKFLOW_STATUSES = [
  { value: 'in_research', label: 'In Research' },
  { value: 'pending_crm_review', label: 'Pending CRM Review' },
  { value: 'client_document_creation', label: 'Client Document Creation' },
  { value: 'ready_to_mail', label: 'Ready to Mail' },
  { value: 'in_compliance', label: 'In Compliance' },
  { value: 'pending_client_review', label: 'Pending Client Review' },
  { value: 'compliance_post_signature', label: 'Compliance Post Signature' },
  { value: 'submitted_for_recording', label: 'Submitted for Recording' },
  { value: 'recording_complete', label: 'Recording Complete' },
  { value: 'completed', label: 'Completed' },
];

export default function ReassignResearcherModal({ project, open, onOpenChange, currentUser }) {
  const queryClient = useQueryClient();
  const [selectedEmail, setSelectedEmail] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list('-created_date', 200),
  });

  const agencyUsers = allUsers.filter(u => ['master_admin','admin','crm','researcher','compliance'].includes(u.role));

  const handleSave = async () => {
    if (!note.trim()) return;
    if (!selectedEmail && !selectedStatus) return;
    setSaving(true);

    const newResearcher = selectedEmail ? allUsers.find(r => r.email === selectedEmail) : null;
    const prevName = project.assigned_researcher_name || project.assigned_researcher || 'Unassigned';
    const newName = newResearcher?.full_name || selectedEmail || prevName;

    const updates = { assigned_at: new Date().toISOString() };
    if (selectedEmail) {
      updates.assigned_researcher = selectedEmail;
      updates.assigned_researcher_name = newName;
      if (!selectedStatus) updates.workflow_status = 'in_research';
    }
    if (selectedStatus) {
      updates.workflow_status = selectedStatus;
    }

    await base44.entities.Project.update(project.id, updates);

    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'QUEUE_UPDATED',
      user_email: currentUser?.email || 'unknown',
      details: [
        selectedEmail ? `Assigned to ${newName} (was ${prevName})` : null,
        selectedStatus ? `Status changed to "${WORKFLOW_STATUSES.find(s => s.value === selectedStatus)?.label || selectedStatus}"` : null,
        `Note: ${note.trim()}`,
        `By: ${currentUser?.full_name || currentUser?.email}`,
      ].filter(Boolean).join('. '),
      organization_id: project.organization_id,
    });

    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });

    toast.success('Queue updated successfully');
    setSaving(false);
    setSelectedEmail('');
    setSelectedStatus('');
    setNote('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-purple-600" />
            Update Queue Assignment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-600 space-y-0.5">
            <div><span className="font-medium">Current Assignee:</span>{' '}{project.assigned_researcher_name || project.assigned_researcher || 'Unassigned'}</div>
            <div><span className="font-medium">Current Status:</span>{' '}{WORKFLOW_STATUSES.find(s => s.value === project.workflow_status)?.label || project.workflow_status || '—'}</div>
          </div>

          <div>
            <Label>Assign to User <span className="text-gray-400 font-normal">(optional)</span></Label>
            <Select value={selectedEmail} onValueChange={setSelectedEmail}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select user..." />
              </SelectTrigger>
              <SelectContent>
                {agencyUsers.map(r => (
                  <SelectItem key={r.email} value={r.email}>
                    <span>{r.full_name || r.email}</span>
                    <span className="ml-2 text-xs text-gray-400 capitalize">{r.role}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Change Workflow Status <span className="text-gray-400 font-normal">(optional)</span></Label>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Keep current status" />
              </SelectTrigger>
              <SelectContent>
                {WORKFLOW_STATUSES.map(s => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Note <span className="text-red-500">*</span></Label>
            <Textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Required — explain the reason for this change..."
              className={`mt-1 h-20 ${!note.trim() && note.length > 0 ? 'border-red-400' : ''}`}
            />
            {!note.trim() && note.length > 0 && (
              <p className="text-xs text-red-500 mt-1">A note is required.</p>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={(!selectedEmail && !selectedStatus) || !note.trim() || saving}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}