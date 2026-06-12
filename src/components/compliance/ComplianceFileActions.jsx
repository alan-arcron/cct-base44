import React from 'react';
import { CheckCircle2, Send, AlertTriangle, Lock, Clock, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Sticky right-panel / bottom file-level action controls.
 * Depends entirely on document-level review statuses.
 */
export default function ComplianceFileActions({
  fileLevelStatus,
  counts,
  blockingReasons,
  isExecutionPhase,
  actionLoading,
  onMoveToExecution,
  onSendBackToCRM,
}) {
  if (isExecutionPhase) {
    return (
      <div className="border border-gray-200 rounded-xl bg-gray-50 p-4">
        <div className="flex items-center gap-2.5 mb-2">
          <Lock className="w-4 h-4 text-gray-400" />
          <p className="text-sm font-semibold text-gray-600">Execution Phase</p>
        </div>
        <p className="text-xs text-gray-500">Documents approved and in the execution pipeline. Read-only tracking.</p>
      </div>
    );
  }

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">File Actions</p>
      </div>

      <div className="p-4 space-y-3">
        {/* File readiness indicator */}
        <div className={`rounded-lg px-3 py-2.5 border ${
          fileLevelStatus === 'ready' ? 'bg-green-50 border-green-200' :
          fileLevelStatus === 'needs_revision' ? 'bg-red-50 border-red-200' :
          'bg-amber-50 border-amber-200'
        }`}>
          <div className="flex items-center gap-2 mb-1">
            {fileLevelStatus === 'ready' ? (
              <CheckCircle2 className="w-4 h-4 text-green-600" />
            ) : fileLevelStatus === 'needs_revision' ? (
              <AlertTriangle className="w-4 h-4 text-red-600" />
            ) : (
              <Clock className="w-4 h-4 text-amber-600" />
            )}
            <p className={`text-xs font-bold ${
              fileLevelStatus === 'ready' ? 'text-green-800' :
              fileLevelStatus === 'needs_revision' ? 'text-red-800' :
              'text-amber-800'
            }`}>
              {fileLevelStatus === 'ready' ? 'All Requirements Met' :
               fileLevelStatus === 'needs_revision' ? 'Revision Required' :
               'Review Incomplete'}
            </p>
          </div>
          <p className="text-[11px] text-gray-600 ml-6">
            {fileLevelStatus === 'ready'
              ? `${counts.approved} of ${counts.required} required documents approved.`
              : fileLevelStatus === 'needs_revision'
              ? `${counts.revision} document${counts.revision !== 1 ? 's' : ''} flagged for revision.`
              : `${counts.pending} document${counts.pending !== 1 ? 's' : ''} still pending review.`
            }
          </p>
        </div>

        {/* Blocking reasons */}
        {blockingReasons.length > 0 && fileLevelStatus !== 'ready' && (
          <div className="space-y-1">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Blocking Issues</p>
            {blockingReasons.map((reason, i) => (
              <p key={i} className="text-xs text-red-600 flex items-start gap-1.5">
                <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                {reason}
              </p>
            ))}
          </div>
        )}

        {/* Action buttons */}
        <div className="space-y-2 pt-1">
          <Button
            onClick={onMoveToExecution}
            disabled={fileLevelStatus !== 'ready' || actionLoading}
            className="w-full bg-green-600 hover:bg-green-700 text-white h-9 font-semibold text-xs disabled:opacity-40"
          >
            <ArrowRight className="w-3.5 h-3.5 mr-1.5" />
            Move to Execution
          </Button>
          <Button
            onClick={onSendBackToCRM}
            disabled={fileLevelStatus !== 'needs_revision' || actionLoading}
            variant="outline"
            className="w-full border-red-200 text-red-600 hover:bg-red-50 h-9 font-semibold text-xs disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5 mr-1.5" />
            Send Back for Revision
          </Button>
        </div>
      </div>
    </div>
  );
}