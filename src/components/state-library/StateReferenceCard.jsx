import React from 'react';
import { ChevronRight, AlertCircle, CheckCircle2, Clock } from 'lucide-react';

export default function StateReferenceCard({ state, onClick }) {
  const complexityColors = {
    simple: 'bg-green-50 text-green-700 border-green-200',
    moderate: 'bg-amber-50 text-amber-700 border-amber-200',
    complex: 'bg-red-50 text-red-700 border-red-200',
  };

  const statusIcons = {
    draft: <Clock className="w-4 h-4" />,
    in_review: <AlertCircle className="w-4 h-4" />,
    complete: <CheckCircle2 className="w-4 h-4" />,
  };

  const statusColors = {
    draft: 'text-amber-500',
    in_review: 'text-blue-500',
    complete: 'text-green-600',
  };

  return (
    <button
      onClick={onClick}
      className="bg-white border border-gray-200 rounded-lg p-5 hover:shadow-lg hover:border-gray-300 transition-all text-left"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{state.state_name}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{state.state_code}</p>
        </div>
        <div className="flex gap-2">
          <div className={`flex items-center justify-center w-7 h-7 rounded-full bg-gray-100 ${statusColors[state.completion_status]}`}>
            {statusIcons[state.completion_status || 'draft']}
          </div>
        </div>
      </div>

      {/* Quick summary */}
      {state.quick_summary && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{state.quick_summary}</p>
      )}

      {/* Quick reference badges */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {state.prelim_notice_required && (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
            Prelim Notice Req.
          </span>
        )}
        {state.noi_required && (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
            NOI Req.
          </span>
        )}
        {state.lien_on_funds_available && (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-orange-50 text-orange-700 border border-orange-200">
            Lien on Funds
          </span>
        )}
      </div>

      {/* Key deadlines */}
      <div className="space-y-1.5 mb-4 text-xs">
        {state.prelim_notice_deadline && (
          <div className="flex gap-2">
            <span className="font-medium text-gray-600 min-w-fit">Prelim Notice:</span>
            <span className="text-gray-500">{state.prelim_notice_deadline}</span>
          </div>
        )}
        {state.mechanics_lien_deadline && (
          <div className="flex gap-2">
            <span className="font-medium text-gray-600 min-w-fit">Lien Deadline:</span>
            <span className="text-gray-500">{state.mechanics_lien_deadline}</span>
          </div>
        )}
      </div>

      {/* Footer action */}
      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
        <span className="text-xs text-gray-400">
          {state.linked_templates?.length || 0} template{state.linked_templates?.length !== 1 ? 's' : ''}
        </span>
        <ChevronRight className="w-4 h-4 text-gray-400" />
      </div>
    </button>
  );
}