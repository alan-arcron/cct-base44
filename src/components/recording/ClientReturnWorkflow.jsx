import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CheckCircle2, Lock, Upload, Package, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function ClientReturnWorkflow({ project, countyRecorder, stepStatuses, currentUser, canAct, onRefresh }) {
  const { docApproved, countyReviewComplete, clientReturnComplete } = stepStatuses;
  const isLocked = !docApproved || !countyReviewComplete;
  const [loading, setLoading] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState('');

  // Determine branch: eFiling vs mailing
  const isEFiling = ['simplifile', 'efile'].includes(project.recording_method);
  const isMailing = !isEFiling;

  const handleMarkComplete = async () => {
    const details = isEFiling
      ? `Client return complete (eFiling). Client uploaded signed docs. By: ${currentUser?.full_name || currentUser?.email}`
      : `Client return complete (Mailing). Tracking: ${trackingNumber || 'N/A'}. By: ${currentUser?.full_name || currentUser?.email}`;

    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_CLIENT_RETURN_COMPLETE',
      user_email: currentUser?.email || 'unknown',
      details,
      organization_id: project.organization_id,
    });
    toast.success('Client return marked complete.');
    setLoading(false);
    setTrackingNumber('');
    onRefresh();
  };

  const handleReset = async () => {
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_CLIENT_RETURN_RESET',
      user_email: currentUser?.email || 'unknown',
      details: `Client return reset by: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('Client return reset.');
    setLoading(false);
    onRefresh();
  };

  const statusColor = isLocked ? 'bg-gray-50 border-gray-200' : clientReturnComplete ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200';
  const statusIcon = isLocked ? <Lock className="w-5 h-5 text-gray-400" /> : clientReturnComplete ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : (isEFiling ? <Monitor className="w-5 h-5 text-amber-500" /> : <Package className="w-5 h-5 text-amber-500" />);

  return (
    <div className={`bg-white border border-gray-200 rounded-xl overflow-hidden ${isLocked ? 'opacity-60' : ''}`}>
      <div className={`px-4 py-3 border-b flex items-center justify-between ${statusColor}`}>
        <div className="flex items-center gap-2">
          {statusIcon}
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Step 4 — Client Signature / Return</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {isLocked ? 'Locked — complete previous steps first' :
               clientReturnComplete ? 'Complete' :
               isEFiling ? 'Awaiting client eFiling upload' : 'Awaiting client mailing'}
            </p>
          </div>
        </div>
        {!isLocked && !clientReturnComplete && (
          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
            isEFiling ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'
          }`}>
            {isEFiling ? <Monitor className="w-3 h-3" /> : <Package className="w-3 h-3" />}
            {isEFiling ? 'eFiling' : 'Mailing'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div className="px-4 py-6 text-center">
          <Lock className="w-6 h-6 text-gray-300 mx-auto mb-1.5" />
          <p className="text-sm text-gray-400">Complete Document Review and County Filing Review first.</p>
        </div>
      ) : clientReturnComplete ? (
        <div className="p-4">
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="w-4 h-4" /> Client return complete.
            </div>
            {canAct && (
              <Button size="sm" variant="outline" onClick={handleReset} disabled={loading}
                className="border-amber-300 text-amber-700 hover:bg-amber-50 text-xs h-7">
                Reset
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-3">
          {isEFiling ? (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
              <div className="flex items-center gap-2 mb-2">
                <Upload className="w-4 h-4 text-blue-600" />
                <p className="text-sm font-semibold text-blue-800">eFiling Return</p>
              </div>
              <p className="text-xs text-blue-700">
                Client must upload signed documents to the portal. Once confirmed received, mark this step complete.
              </p>
            </div>
          ) : (
            <div className="bg-orange-50 border border-orange-200 rounded-lg px-4 py-3">
              <div className="flex items-center gap-2 mb-2">
                <Package className="w-4 h-4 text-orange-600" />
                <p className="text-sm font-semibold text-orange-800">Mailing Return</p>
              </div>
              <p className="text-xs text-orange-700 mb-2">
                Client must mail the signed package to our office. Enter tracking information once provided.
              </p>
              <input
                type="text"
                className="w-full px-3 py-2 text-sm border border-orange-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-200"
                placeholder="Tracking number (optional)"
                value={trackingNumber}
                onChange={e => setTrackingNumber(e.target.value)}
              />
            </div>
          )}

          {canAct && (
            <Button onClick={handleMarkComplete} disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-9 font-semibold text-xs">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Mark Client Return Complete
            </Button>
          )}
        </div>
      )}
    </div>
  );
}