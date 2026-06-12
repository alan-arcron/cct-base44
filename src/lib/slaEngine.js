/**
 * SLA Engine — business-hours calculations, severity scoring, priority ordering.
 * Business hours: Mon–Fri 8am–5pm (9 hrs/day).
 */

// SLA windows per workflow status (business hours). 1 day = 9h.
const SLA_WINDOWS = {
  in_research:               { total: 18, rush: 4,  label: '2 business days' },
  pending_crm_review:        { total: 9,            label: '1 business day'  },
  client_document_creation:  { total: 27,           label: '3 business days' },
  ready_to_mail:             { total: 9,            label: '1 business day'  },
  in_compliance:             { total: 18,           label: '2 business days' },
  pending_client_review:     { total: 63,           label: '7 business days' },
  compliance_post_signature: { total: 9,            label: '1 business day'  },
  submitted_for_recording:   { total: null,         label: 'Awaiting county' },
  recording_complete:        { total: 9,            label: '1 business day'  },
  mailed:                    { total: null,         label: 'Complete'        },
};

function isBusinessHour(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun 6=Sat
  const h = d.getHours();
  return day >= 1 && day <= 5 && h >= 8 && h < 17;
}

function addBusinessHours(from, hours) {
  let remaining = hours;
  let cur = new Date(from);
  while (remaining > 0) {
    cur = new Date(cur.getTime() + 3_600_000);
    if (isBusinessHour(cur)) remaining--;
  }
  return cur;
}

function businessHoursElapsed(fromDate) {
  const start = new Date(fromDate);
  const now = new Date();
  if (start >= now) return 0;
  let count = 0;
  let cur = new Date(start);
  cur.setMinutes(0, 0, 0);
  const cap = new Date(start.getTime() + 90 * 24 * 3_600_000);
  const end = now < cap ? now : cap;
  while (cur < end) {
    const next = new Date(cur.getTime() + 3_600_000);
    const checkTo = next < end ? next : end;
    if (isBusinessHour(cur)) count += (checkTo - cur) / 3_600_000;
    cur = next;
  }
  return count;
}

export function computeSLA(project) {
  const status = project.workflow_status;

  // Client document preparation is client-side — SLA not tracked
  if (status === 'client_document_creation') {
    return {
      severity: 'tracking', label: 'Client Prep',
      color: 'bg-gray-100 text-gray-500 border-gray-200',
      ageHours: 0, hoursRemaining: null, percentUsed: null, dueAt: null,
      isOverdue: false, hoursOverdue: 0, isRush: !!project.is_rush,
      slaWindowLabel: 'Not tracked',
    };
  }

  const win = SLA_WINDOWS[status];
  const enteredAt = project.status_entered_at || project.assigned_at || project.updated_date || project.created_date;
  const ageHours = enteredAt ? businessHoursElapsed(enteredAt) : 0;

  if (!win || !win.total) {
    return {
      severity: 'tracking', label: 'Tracking',
      color: 'bg-gray-100 text-gray-500 border-gray-200',
      ageHours, hoursRemaining: null, percentUsed: null, dueAt: null,
      isOverdue: false, hoursOverdue: 0, isRush: !!project.is_rush,
      slaWindowLabel: win?.label || '',
    };
  }

  const isRush = !!project.is_rush;
  const slaTotal = (isRush && win.rush) ? win.rush : win.total;
  const dueAt = enteredAt ? addBusinessHours(new Date(enteredAt), slaTotal) : null;
  const hoursRemaining = Math.max(0, slaTotal - ageHours);
  const percentUsed = Math.min(100, (ageHours / slaTotal) * 100);
  const isOverdue = dueAt ? new Date() > dueAt : false;
  const hoursOverdue = (isOverdue && dueAt) ? businessHoursElapsed(dueAt) : 0;

  let severity, label, color;
  if (isOverdue && hoursOverdue >= 9) {
    severity = 'critical'; label = 'Critical'; color = 'bg-red-100 text-red-800 border-red-300';
  } else if (isOverdue) {
    severity = 'overdue'; label = 'Overdue'; color = 'bg-red-50 text-red-700 border-red-200';
  } else if (percentUsed >= 75) {
    severity = 'due_soon'; label = 'Due Soon'; color = 'bg-amber-50 text-amber-700 border-amber-200';
  } else {
    severity = isRush ? 'rush' : 'on_track';
    label = isRush ? 'Rush' : 'On Track';
    color = isRush ? 'bg-orange-50 text-orange-700 border-orange-200' : 'bg-green-50 text-green-700 border-green-200';
  }

  return {
    severity, label, color, dueAt, ageHours, hoursRemaining, percentUsed,
    isOverdue, hoursOverdue, isRush, slaWindowLabel: win.label,
  };
}

export function formatSLATime(sla) {
  if (sla.hoursRemaining === null) return null;
  if (sla.isOverdue) {
    if (sla.hoursOverdue >= 9) return `${Math.round(sla.hoursOverdue / 9)}d overdue`;
    return `${Math.round(sla.hoursOverdue)}h overdue`;
  }
  if (sla.hoursRemaining < 1) return 'Due now';
  if (sla.hoursRemaining < 9) return `${Math.round(sla.hoursRemaining)}h left`;
  return `${Math.round(sla.hoursRemaining / 9)}d left`;
}

export function computePriorityScore(project) {
  const sla = computeSLA(project);
  let score = 0;
  if (project.is_rush) score += 1000;
  if (sla.severity === 'critical')  score += 800;
  else if (sla.severity === 'overdue')   score += 600;
  else if (sla.severity === 'rush')      score += 900;
  else if (sla.severity === 'due_soon')  score += 400;
  score += (sla.ageHours || 0) * 2;
  return score;
}

export function sortByPriority(projects) {
  return [...projects].sort((a, b) => computePriorityScore(b) - computePriorityScore(a));
}

export function getPriorityLabel(project) {
  const sla = computeSLA(project);
  if (project.is_rush) return { label: 'Rush', color: 'bg-orange-100 text-orange-700 border-orange-300' };
  if (sla.severity === 'critical') return { label: 'Critical', color: 'bg-red-100 text-red-800 border-red-300' };
  if (sla.severity === 'overdue')  return { label: 'Overdue',  color: 'bg-red-50 text-red-700 border-red-200' };
  if (sla.severity === 'due_soon') return { label: 'Due Soon', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  return null;
}