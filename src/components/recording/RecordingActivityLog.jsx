import React, { useMemo } from 'react';
import { History } from 'lucide-react';
import { format } from 'date-fns';

const ACTION_LABELS = {
  RECORDING_DOC_APPROVED: { label: '✅ Document approved', color: 'text-green-700' },
  RECORDING_DOC_REVISION_REQUIRED: { label: '🔄 Revision requested', color: 'text-red-700' },
  RECORDING_DOC_APPROVAL_REVOKED: { label: '↩ Approval revoked', color: 'text-amber-700' },
  RECORDING_DOC_NOTE: { label: '📝 Note added', color: 'text-blue-700' },
  RECORDING_COUNTY_REVIEW_COMPLETE: { label: '✅ County review complete', color: 'text-green-700' },
  RECORDING_COUNTY_REVIEW_RESET: { label: '↩ County review reset', color: 'text-amber-700' },
  RECORDING_CLIENT_RETURN_COMPLETE: { label: '✅ Client return complete', color: 'text-green-700' },
  RECORDING_CLIENT_RETURN_RESET: { label: '↩ Client return reset', color: 'text-amber-700' },
  RECORDING_MOVED_TO_PROCESSING: { label: '🚀 Moved to processing', color: 'text-green-800' },
  RECORDING_OCR_VERIFICATION: { label: '🔍 OCR verification run', color: 'text-indigo-700' },
  RECORDING_FEE_SAVED: { label: '💰 Recording fee saved', color: 'text-indigo-700' },
};

export default function RecordingActivityLog({ auditEvents }) {
  const events = useMemo(() => {
    return (auditEvents || [])
      .filter(e => e.action?.startsWith('RECORDING_'))
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
      .slice(0, 20);
  }, [auditEvents]);

  if (events.length === 0) return null;

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
        <History className="w-4 h-4 text-gray-500" />
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Recording Activity Log</p>
      </div>
      <div className="divide-y divide-gray-50 max-h-64 overflow-y-auto">
        {events.map(evt => {
          const cfg = ACTION_LABELS[evt.action] || { label: evt.action, color: 'text-gray-600' };
          return (
            <div key={evt.id} className="px-4 py-2.5 flex items-start gap-2.5 text-xs">
              <span className="text-gray-400 w-28 flex-shrink-0 mt-0.5">
                {format(new Date(evt.created_date), 'MMM d, h:mm a')}
              </span>
              <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>
              <span className="text-gray-400 flex-shrink-0">{evt.user_email}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}