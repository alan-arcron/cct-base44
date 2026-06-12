import React from 'react';
import { AlertTriangle, MapPin, ChevronRight, Clock, Zap } from 'lucide-react';
import { computeSLA, formatSLATime } from '@/lib/slaEngine';
import { getWorkflowGuidance } from '@/lib/workflowGuidance';

const HEADER_BG = {
  critical:  'bg-red-50 border-red-100',
  overdue:   'bg-red-50 border-red-100',
  due_soon:  'bg-amber-50 border-amber-100',
  rush:      'bg-orange-50 border-orange-100',
  on_track:  'bg-gray-50 border-gray-100',
  tracking:  'bg-gray-50 border-gray-100',
};

const BAR_COLOR = {
  critical: 'bg-red-500',
  overdue:  'bg-red-400',
  due_soon: 'bg-amber-400',
  rush:     'bg-orange-400',
  on_track: 'bg-green-400',
};

export default function WorkflowGuidancePanel({ project, role, documents = [] }) {
  const sla = computeSLA(project);
  const timeStr = formatSLATime(sla);
  const guidance = getWorkflowGuidance(project.workflow_status, role, project, documents);

  if (!guidance) return null;
  if (project.workflow_status === 'client_document_creation') return null;

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mb-4 bg-white">
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-2.5 border-b ${HEADER_BG[sla.severity] || 'bg-gray-50 border-gray-100'}`}>
        <span className="text-sm font-semibold text-gray-900">{guidance.title}</span>
        <div className="flex items-center gap-2 flex-shrink-0">
          {project.is_rush && (
            <span className="flex items-center gap-0.5 text-[9px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200 uppercase tracking-wide">
              <Zap className="w-2.5 h-2.5" /> Rush
            </span>
          )}
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${sla.color}`}>
            <Clock className="w-3 h-3 flex-shrink-0" />
            {sla.label}{timeStr ? ` · ${timeStr}` : ''}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Description */}
        <p className="text-sm text-gray-600">{guidance.description}</p>

        {/* SLA progress bar */}
        {sla.percentUsed !== null && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                SLA · {sla.slaWindowLabel}
              </span>
              <span className="text-[10px] text-gray-400">{Math.round(sla.percentUsed)}% elapsed</span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${BAR_COLOR[sla.severity] || 'bg-gray-300'}`}
                style={{ width: `${Math.min(100, sla.percentUsed)}%` }}
              />
            </div>
          </div>
        )}

        {/* Blockers — shown first if present */}
        {guidance.blockers && guidance.blockers.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <div className="flex items-center gap-1.5 mb-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
              <span className="text-xs font-semibold text-red-700">
                Blocking Issues — File Cannot Be Advanced ({guidance.blockers.length})
              </span>
            </div>
            <ul className="space-y-1">
              {guidance.blockers.map((b, i) => (
                <li key={i} className="text-xs text-red-600 flex items-start gap-1.5">
                  <span className="font-bold mt-0.5 flex-shrink-0">·</span>{b}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Steps */}
        {guidance.steps && guidance.steps.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Required Steps</p>
            <ol className="space-y-1.5">
              {guidance.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center text-[9px] font-bold text-gray-500 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* State-specific guidance */}
        {guidance.stateNote && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <MapPin className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
              <span className="text-xs font-semibold text-blue-700">
                {project.state} State-Specific Requirements
              </span>
            </div>
            <p className="text-xs text-blue-700 leading-relaxed">{guidance.stateNote}</p>
          </div>
        )}

        {/* Next action hint */}
        {guidance.nextAction && (
          <div className="flex items-start gap-1.5 pt-1 border-t border-gray-100">
            <ChevronRight className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-gray-500">
              <span className="font-semibold text-gray-700">Next: </span>{guidance.nextAction}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}