import React from 'react';
import { Shield, CheckCircle2, AlertTriangle, Clock, Lock, Zap } from 'lucide-react';

const WORKFLOW_LABELS = {
  in_compliance: 'In Compliance',
  ready_to_mail: 'Ready to Mail',
  submitted_for_recording: 'Submitted for Recording',
  recording_complete: 'Recording Complete',
  completed: 'Completed',
};

export default function ComplianceStatusStrip({ project, sla, counts, fileLevelStatus }) {
  const statusColors = {
    ready: 'bg-green-600',
    needs_revision: 'bg-red-600',
    not_ready: 'bg-amber-500',
    locked: 'bg-gray-400',
  };

  const statusLabels = {
    ready: 'Ready for Execution',
    needs_revision: 'Needs Revision',
    not_ready: 'Not Ready',
    locked: 'Execution Phase',
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      {/* Top bar: file status + SLA */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-gray-900 text-white">
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full text-white ${statusColors[fileLevelStatus]}`}>
            {fileLevelStatus === 'ready' && <CheckCircle2 className="w-3 h-3" />}
            {fileLevelStatus === 'needs_revision' && <AlertTriangle className="w-3 h-3" />}
            {fileLevelStatus === 'not_ready' && <Clock className="w-3 h-3" />}
            {fileLevelStatus === 'locked' && <Lock className="w-3 h-3" />}
            {statusLabels[fileLevelStatus]}
          </span>
          <span className="text-xs text-gray-400">
            {WORKFLOW_LABELS[project.workflow_status] || project.workflow_status}
          </span>
        </div>
        {sla && (
          <div className="flex items-center gap-2">
            {sla.severity === 'critical' || sla.severity === 'overdue' ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400 animate-pulse">
                <Zap className="w-3 h-3" /> {sla.label}
              </span>
            ) : sla.severity === 'due_soon' ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400">
                <Clock className="w-3 h-3" /> {sla.label}
              </span>
            ) : sla.severity === 'rush' ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-400">
                <Zap className="w-3 h-3" /> Rush
              </span>
            ) : (
              <span className="text-xs text-gray-400">{sla.label}</span>
            )}
          </div>
        )}
      </div>

      {/* Metadata row */}
      <div className="px-4 py-2.5 flex items-center gap-4 flex-wrap text-xs border-b border-gray-100">
        <MetaItem label="Queue" value={project.assigned_compliance_name || project.assigned_compliance_email || 'Unassigned'} />
        <MetaItem label="State" value={project.state || '—'} />
        <MetaItem label="Type" value={(project.project_type || 'private').replace(/_/g, ' ')} capitalize />
        <MetaItem label="Sold To" value={counts.soldToLabel || '—'} capitalize />
      </div>

      {/* Counts row */}
      <div className="px-4 py-2 flex items-center gap-3 flex-wrap">
        <CountBadge label="Required" value={counts.required} bg="bg-gray-100 text-gray-700" />
        <CountBadge label="Approved" value={counts.approved} bg="bg-green-100 text-green-700" />
        <CountBadge label="Pending" value={counts.pending} bg="bg-amber-100 text-amber-700" />
        {counts.revision > 0 && <CountBadge label="Revision" value={counts.revision} bg="bg-red-100 text-red-700" />}
        {counts.optional > 0 && <CountBadge label="Optional" value={counts.optional} bg="bg-blue-100 text-blue-600" />}
      </div>
    </div>
  );
}

function MetaItem({ label, value, capitalize }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="font-semibold text-gray-400 uppercase tracking-wide text-[10px]">{label}</span>
      <span className={`font-medium text-gray-700 ${capitalize ? 'capitalize' : ''}`}>{value}</span>
    </div>
  );
}

function CountBadge({ label, value, bg }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${bg}`}>
      {value} {label}
    </span>
  );
}