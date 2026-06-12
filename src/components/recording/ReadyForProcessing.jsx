import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CheckCircle2, AlertTriangle, ArrowRight, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function ReadyForProcessing({ project, stepStatuses, readyForProcessing, currentUser, canAct, onRefresh }) {
  const [loading, setLoading] = useState(false);

  const blockers = [];
  if (!stepStatuses.docApproved) blockers.push('Active prep document not yet approved');
  if (!stepStatuses.countyReviewComplete) blockers.push('County filing review not complete');
  if (!stepStatuses.clientReturnComplete) blockers.push('Client return not complete');

  const handleMoveForward = async () => {
    if (!readyForProcessing) return;
    setLoading(true);
    await base44.entities.Project.update(project.id, {
      workflow_status: 'submitted_for_recording',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_MOVED_TO_PROCESSING',
      user_email: currentUser?.email || 'unknown',
      details: `File moved to processing/recording. All prerequisites met. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('File moved to processing.');
    setLoading(false);
    onRefresh();
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className={`px-4 py-3 border-b flex items-center gap-2 ${readyForProcessing ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
        {readyForProcessing ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <Lock className="w-5 h-5 text-gray-400" />}
        <div>
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Step 5 — Ready for Processing</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {readyForProcessing ? 'All prerequisites met — file can move forward' : 'Prerequisites not yet met'}
          </p>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {blockers.length > 0 && (
          <div className="space-y-1">
            {blockers.map((b, i) => (
              <p key={i} className="text-xs text-red-600 flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3 flex-shrink-0" /> {b}
              </p>
            ))}
          </div>
        )}

        {readyForProcessing && (
          <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-green-700 mb-1">
              <CheckCircle2 className="w-4 h-4" /> All requirements met.
            </div>
            <ul className="text-xs text-green-600 ml-6 space-y-0.5">
              <li>✓ Active prep document approved</li>
              <li>✓ County filing review complete</li>
              <li>✓ Client return complete</li>
            </ul>
          </div>
        )}

        {canAct && (
          <Button onClick={handleMoveForward} disabled={!readyForProcessing || loading}
            className="w-full bg-green-600 hover:bg-green-700 text-white h-10 font-semibold text-sm disabled:opacity-40">
            <ArrowRight className="w-4 h-4 mr-1.5" /> Move File to Processing
          </Button>
        )}
      </div>
    </div>
  );
}