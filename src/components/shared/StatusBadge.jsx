import React from 'react';

const STATUS_CONFIG = {
  // Project statuses
  active: { label: 'Active', className: 'badge-success' },
  on_hold: { label: 'On Hold', className: 'badge-warning' },
  completed: { label: 'Completed', className: 'badge-info' },
  cancelled: { label: 'Cancelled', className: 'badge-neutral' },

  // Document statuses
  draft: { label: 'Draft', className: 'badge-neutral' },
  ready: { label: 'Ready', className: 'badge-info' },
  sent: { label: 'Sent', className: 'badge-teal' },
  served: { label: 'Served', className: 'badge-purple' },
  recorded: { label: 'Recorded', className: 'badge-success' },

  // Deadline statuses
  upcoming: { label: 'Upcoming', className: 'badge-info' },
  due_soon: { label: 'Due Soon', className: 'badge-warning' },
  overdue: { label: 'Overdue', className: 'badge-danger' },
  waived: { label: 'Waived', className: 'badge-neutral' },

  // Collection statuses
  open: { label: 'Open', className: 'badge-info' },
  demand_sent: { label: 'Demand Sent', className: 'badge-warning' },
  in_collections: { label: 'In Collections', className: 'badge-purple' },
  negotiation: { label: 'Negotiation', className: 'badge-teal' },
  settled: { label: 'Settled', className: 'badge-success' },
  escalated_legal: { label: 'Legal Escalation', className: 'badge-danger' },
  closed: { label: 'Closed', className: 'badge-neutral' },

  // Legal statuses
  pre_legal: { label: 'Pre-Legal', className: 'badge-neutral' },
  attorney_assigned: { label: 'Attorney Assigned', className: 'badge-info' },
  filed: { label: 'Filed', className: 'badge-purple' },

  // Invoice statuses
  paid: { label: 'Paid', className: 'badge-success' },
  partial: { label: 'Partial', className: 'badge-warning' },
  written_off: { label: 'Written Off', className: 'badge-neutral' },

  // Aging buckets
  current: { label: 'Current', className: 'badge-success' },
  '1_30': { label: '1-30 days', className: 'badge-info' },
  '31_60': { label: '31-60 days', className: 'badge-warning' },
  '61_90': { label: '61-90 days', className: 'badge-danger' },
  '90_plus': { label: '90+ days', className: 'badge-danger' },
};

export default function StatusBadge({ status, customLabel }) {
  const config = STATUS_CONFIG[status] || { label: status, className: 'badge-neutral' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {customLabel || config.label}
    </span>
  );
}