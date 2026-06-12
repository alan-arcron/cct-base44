import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { base44 } from '@/api/base44Client';

export default function EscalationButton({ project, onEscalated }) {
  const [showDialog, setShowDialog] = useState(false);
  const [escalationNote, setEscalationNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleEscalate = async () => {
    if (!escalationNote.trim()) return;
    
    setSubmitting(true);
    const user = await base44.auth.me().catch(() => null);
    
    await base44.entities.Project.update(project.id, { workflow_status: 'research_in_progress' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'ESCALATED_TO_CRM',
      user_email: user?.email || 'unknown',
      details: escalationNote.trim(),
    });
    
    setSubmitting(false);
    setShowDialog(false);
    setEscalationNote('');
    onEscalated && onEscalated();
  };

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setShowDialog(true)}
        className="text-red-600 border-red-200 hover:bg-red-50"
      >
        <AlertTriangle className="w-3.5 h-3.5 mr-1.5" /> Escalate to CRM
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Escalate to CRM</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Project: {project.name}</p>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-amber-800 mb-1">What is an Escalation?</p>
                <p className="text-xs text-amber-700">
                  Use this when you need a CRM to review something specific — a question, concern, or issue you've encountered while working the file. Your note will be shown directly to the CRM.
                </p>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Escalation Reason <span className="text-red-600">*</span>
              </label>
              <Textarea
                value={escalationNote}
                onChange={(e) => setEscalationNote(e.target.value)}
                placeholder="Describe the issue requiring CRM review..."
                rows={4}
                className="resize-none"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowDialog(false);
                  setEscalationNote('');
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleEscalate}
                disabled={!escalationNote.trim() || submitting}
                className="flex-1 bg-red-600 hover:bg-red-700"
              >
                {submitting ? 'Escalating...' : 'Escalate'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}