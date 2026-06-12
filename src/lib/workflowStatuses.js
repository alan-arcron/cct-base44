/**
 * Canonical workflow status registry.
 * STATUS = QUEUE. Each status has an owner role and display config.
 */

export const WORKFLOW_STATUSES = {
  // ── Research Path ──
  in_research: {
    label: 'In Research',
    owner: 'researcher',
    queue: 'research',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  pending_crm_review: {
    label: 'Pending CRM Review',
    owner: 'crm',
    queue: 'crm_review',
    color: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  // ── Client Doc Path (types #2,3,6,7,8) ──
  client_document_creation: {
    label: 'Client Document Creation',
    owner: 'client',
    queue: 'client',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  ready_to_mail: {
    label: 'Ready to Mail',
    owner: 'crm',
    queue: 'mailing',
    color: 'bg-teal-50 text-teal-700 border-teal-200',
  },

  // ── Compliance Path (types #1,4,REL) ──
  in_compliance: {
    label: 'In Compliance',
    owner: 'compliance',
    queue: 'compliance',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  pending_client_review: {
    label: 'Pending Client Review',
    owner: 'client',
    queue: 'client',
    color: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  compliance_post_signature: {
    label: 'In Compliance (Post-Signature)',
    owner: 'compliance',
    queue: 'compliance',
    color: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  submitted_for_recording: {
    label: 'Submitted for Recording',
    owner: 'compliance',
    queue: 'compliance',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  recording_complete: {
    label: 'Recording Complete',
    owner: 'compliance',
    queue: 'mailing',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  // ── Terminal ──
  cancelled: {
    label: 'Cancelled',
    owner: null,
    queue: null,
    color: 'bg-red-50 text-red-700 border-red-200',
  },
  completed: {
    label: 'Completed',
    owner: null,
    queue: 'completed',
    color: 'bg-green-50 text-green-700 border-green-200',
  },
};

/** CRM review tags */
export const CRM_REVIEW_TAGS = {
  escalation: { label: 'Escalation', color: 'bg-red-50 text-red-700 border-red-200' },
  compliance_review: { label: 'Compliance Review', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  client_review_request: { label: 'Client Review', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  document_assignment: { label: 'Review & Assign', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
};

/** Which roles can trigger each transition FROM a given status */
export const ALLOWED_TRANSITIONS = {
  in_research: {
    pending_crm_review: ['researcher', 'crm', 'admin', 'master_admin'],
    client_document_creation: ['researcher', 'crm', 'admin', 'master_admin'],
    in_compliance: ['researcher', 'crm', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  pending_crm_review: {
    in_research: ['crm', 'admin', 'master_admin'],
    in_compliance: ['crm', 'admin', 'master_admin'],
    client_document_creation: ['crm', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  client_document_creation: {
    ready_to_mail: ['client', 'crm', 'admin', 'master_admin'],
    pending_crm_review: ['client', 'crm', 'admin', 'master_admin'],
  },
  ready_to_mail: {
    client_document_creation: ['crm', 'admin', 'master_admin'],
    completed: ['crm', 'admin', 'master_admin'],
  },
  in_compliance: {
    pending_crm_review: ['compliance', 'processing', 'crm', 'admin', 'master_admin'],
    pending_client_review: ['compliance', 'processing', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  pending_client_review: {
    compliance_post_signature: ['client', 'compliance', 'processing', 'admin', 'master_admin'],
    in_compliance: ['compliance', 'processing', 'admin', 'master_admin'],
  },
  compliance_post_signature: {
    submitted_for_recording: ['compliance', 'processing', 'admin', 'master_admin'],
    pending_crm_review: ['compliance', 'processing', 'admin', 'master_admin'],
  },
  submitted_for_recording: {
    recording_complete: ['compliance', 'processing', 'admin', 'master_admin'],
    compliance_post_signature: ['compliance', 'processing', 'admin', 'master_admin'],
  },
  recording_complete: {
    ready_to_mail: ['compliance', 'processing', 'crm', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },

};

export function getStatusConfig(status) {
  return WORKFLOW_STATUSES[status] || { label: status?.replace(/_/g, ' ') || '—', color: 'bg-gray-100 text-gray-600 border-gray-200' };
}

export function canTransition(fromStatus, toStatus, userRole) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus]?.[toStatus] || [];
  return allowed.includes(userRole);
}

export function getAvailableTransitions(fromStatus, userRole) {
  const map = ALLOWED_TRANSITIONS[fromStatus] || {};
  return Object.keys(map).filter(to => map[to].includes(userRole));
}