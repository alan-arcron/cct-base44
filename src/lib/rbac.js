/**
 * Role-Based Access Control (RBAC)
 *
 * USER TYPES:
 *   agency  - Internal staff belonging to an agency organization
 *   client  - Client-side users belonging to a client organization
 *
 * AGENCY ROLES (user_type = "agency"):
 *   master_admin  - Full control over entire agency
 *   admin         - Operations management
 *   crm           - Client Manager / Team Lead (assigned specific clients)
 *   researcher    - Researches assigned projects (requires CRM supervisor)
 *   compliance    - Compliance team (requires CRM supervisor)
 *
 * CLIENT ROLES (user_type = "client"):
 *   client_admin  - Full control over their client account
 *   client_user   - Limited access (requires client_admin supervisor)
 *
 * APPROVED ROLES (7 total — no others should exist):
 *   master_admin, admin, crm, researcher, compliance, client_admin, client_user
 */

export const ROLES = {
  // Agency roles
  MASTER_ADMIN: 'master_admin',
  ADMIN:        'admin',
  CRM:          'crm',
  RESEARCHER:   'researcher',
  COMPLIANCE:   'compliance',
  // Client roles
  CLIENT_ADMIN: 'client_admin',
  CLIENT_USER:  'client_user',
};

/** All 7 approved role values — anything outside this list is invalid */
export const APPROVED_ROLES = [
  'master_admin', 'admin', 'crm', 'researcher', 'compliance',
  'client_admin', 'client_user',
];

export const AGENCY_ROLES = ['master_admin', 'admin', 'crm', 'researcher', 'compliance'];
export const CLIENT_ROLES_LIST = ['client_admin', 'client_user'];

export const INTERNAL_ROLES = [ROLES.MASTER_ADMIN, ROLES.ADMIN, ROLES.CRM, ROLES.RESEARCHER, ROLES.COMPLIANCE];
export const CLIENT_ROLES = [ROLES.CLIENT_ADMIN, ROLES.CLIENT_USER];

/** Returns true if the given role string is within the approved 7-role whitelist */
export function isApprovedRole(role) {
  return APPROVED_ROLES.includes(role);
}

/** Returns true if the role is an agency role */
export function isAgencyRole(role) {
  return AGENCY_ROLES.includes(role);
}

/** Returns true if the role is a client role */
export function isClientRole(role) {
  return CLIENT_ROLES_LIST.includes(role);
}

/** Maps any legacy role string to a canonical approved role.
 *  Legacy roles (processing, user, owner, staff, internal_*) are migrated to their nearest valid equivalent.
 *  Returns null if the role is completely unknown. */
export function canonicalRole(role) {
  if (!role) return null;
  // Already valid
  if (APPROVED_ROLES.includes(role)) return role;
  // Legacy agency mappings
  if (role === 'internal_admin')      return ROLES.ADMIN;
  if (role === 'team_lead' || role === 'internal_staff') return ROLES.CRM;
  if (role === 'internal_researcher' || role === 'internal_readonly') return ROLES.RESEARCHER;
  if (role === 'processing' || role === 'internal_processing') return ROLES.COMPLIANCE;
  // Legacy client mappings
  if (role === 'user' || role === 'owner' || role === 'staff') return ROLES.CLIENT_USER;
  // Unknown — return null so callers can flag/reject
  return null;
}

/** Returns the display label for a role */
export function roleLabel(role) {
  const r = canonicalRole(role) || role;
  const labels = {
    master_admin: 'Master Admin',
    admin:        'Admin (Operations)',
    crm:          'CRM / Team Lead',
    researcher:   'Researcher',
    compliance:   'Compliance',
    client_admin: 'Client Admin',
    client_user:  'Client User',
  };
  return labels[r] || r;
}

/** Returns the badge color classes for a role */
export function roleBadgeColor(role) {
  const r = canonicalRole(role) || role;
  const colors = {
    master_admin: 'bg-red-50 text-red-700 border-red-200',
    admin:        'bg-purple-50 text-purple-700 border-purple-200',
    crm:          'bg-teal-50 text-teal-700 border-teal-200',
    researcher:   'bg-blue-50 text-blue-700 border-blue-200',
    compliance:   'bg-amber-50 text-amber-700 border-amber-200',
    client_admin: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    client_user:  'bg-gray-50 text-gray-700 border-gray-200',
  };
  return colors[r] || 'bg-gray-100 text-gray-600 border-gray-200';
}

// ─── Role category checks ─────────────────────────────────────────────────────

/** Returns true for any agency/internal role */
export function isInternalUser(user) {
  return INTERNAL_ROLES.includes(canonicalRole(user?.role));
}

/** Returns true for any client role */
export function isClientUser(user) {
  return CLIENT_ROLES.includes(canonicalRole(user?.role));
}

// ─── Internal role checks ─────────────────────────────────────────────────────

export function isMasterAdmin(user) {
  return canonicalRole(user?.role) === ROLES.MASTER_ADMIN;
}

export function isAdmin(user) {
  const r = canonicalRole(user?.role);
  return r === ROLES.ADMIN || r === ROLES.MASTER_ADMIN;
}

export function isCRM(user) {
  const r = canonicalRole(user?.role);
  return r === ROLES.CRM || r === ROLES.MASTER_ADMIN;
}

export function isResearcher(user) {
  return canonicalRole(user?.role) === ROLES.RESEARCHER;
}

export function isCompliance(user) {
  return canonicalRole(user?.role) === ROLES.COMPLIANCE;
}

// ─── Client role checks ───────────────────────────────────────────────────────

export function isClientAdmin(user) {
  return canonicalRole(user?.role) === ROLES.CLIENT_ADMIN;
}

export function isClientUserRole(user) {
  return canonicalRole(user?.role) === ROLES.CLIENT_USER;
}

/** client_admin can approve and send documents; client_user cannot */
export function canClientApproveDocuments(user) {
  return isClientAdmin(user);
}

// ─── Workflow action permissions ──────────────────────────────────────────────

/** Master Admin, Admin, and CRM can cancel or re-open projects (agency side).
 *  Client Admin and Client User can also cancel/re-open on the client side. */
export function canCancelProject(user) {
  const r = canonicalRole(user?.role);
  return [
    ROLES.MASTER_ADMIN, ROLES.ADMIN, ROLES.CRM,
    ROLES.CLIENT_ADMIN, ROLES.CLIENT_USER,
  ].includes(r);
}

/** Master Admin, Admin, and CRM can create new projects from the agency side */
export function canCreateProject(user) {
  const r = canonicalRole(user?.role);
  return r === ROLES.MASTER_ADMIN || r === ROLES.ADMIN || r === ROLES.CRM;
}

/** Admin (Ops) can send new projects to the research queue */
export function canSendToQueue(user) {
  return isAdmin(user);
}

/** Admin (Ops) can assign/reassign researchers */
export function canAssignResearcher(user) {
  return isAdmin(user);
}

/** Researcher can mark their assigned project as complete */
export function canMarkResearchComplete(user, project) {
  if (canonicalRole(user?.role) !== ROLES.RESEARCHER) return false;
  return project?.assigned_researcher === user?.email;
}

/** CRM (Team Lead) is the ONLY role that can approve research for client readiness */
export function canApproveResearch(user) {
  return isCRM(user);
}

/** CRM can view processing queue but cannot execute processing actions */
export function canViewProcessingQueue(user) {
  return isCRM(user) || isAdmin(user) || isMasterAdmin(user);
}

/** Only Compliance role can execute mailing/recording actions */
export function canExecuteProcessing(user) {
  return isCompliance(user);
}

/** Compliance can send documents to client for approval */
export function canSendForClientApproval(user) {
  return isCompliance(user) || isAdmin(user);
}

/** Compliance can manage document preparation and execution */
export function canManageCompliance(user) {
  return isCompliance(user) || isAdmin(user) || isMasterAdmin(user);
}

/** Researcher can escalate projects to CRM */
export function canEscalateProject(user) {
  return isResearcher(user);
}

/** Researcher can edit limited project fields (property, ownership, county info) */
export function canEditProjectDetails(user) {
  return isResearcher(user) || isCRM(user) || isAdmin(user) || isMasterAdmin(user);
}

/** Researcher cannot edit financials */
export function canEditProjectFinancials(user) {
  return !isResearcher(user);
}

/** CRM and above can return projects for revision */
export function canReturnForRevision(user) {
  return isCRM(user) || isAdmin(user);
}

/** Master Admin or CRM can override assignments */
export function canOverrideAssignment(user) {
  return isMasterAdmin(user) || isCRM(user);
}

/** Visibility: Admin/Master see all; CRM sees all; Researcher sees assigned; Compliance sees ready; Clients see own org */
export function projectVisibilityFilter(user, projects, allProjectParties = []) {
  const r = canonicalRole(user?.role);
  if (r === ROLES.MASTER_ADMIN || r === ROLES.ADMIN || r === ROLES.CRM) return projects;
  if (r === ROLES.RESEARCHER) return projects.filter(p => p.assigned_researcher === user?.email);
  if (r === ROLES.COMPLIANCE) return projects.filter(p => p.workflow_status === 'ready_for_compliance');
  // Clients see projects belonging to their organization
  if (r === ROLES.CLIENT_ADMIN || r === ROLES.CLIENT_USER) {
    return projects.filter(p => p.organization_id === user?.organization_id);
  }
  return projects;
}

/** ProcessingRequest visibility for Compliance */
export function processingRequestVisibilityFilter(user, requests) {
  const r = canonicalRole(user?.role);
  // Admin and Master Admin see all
  if (r === ROLES.MASTER_ADMIN || r === ROLES.ADMIN) return requests;
  // Compliance sees only requests in their workflow statuses
  if (r === ROLES.COMPLIANCE) {
    const allowedStatuses = [
      'in_compliance_prep', 
      'waiting_client_approval', 
      'revision_requested',
      'approved_for_execution',
      'mailed_to_county',
      'submitted_simplifile',
      'submitted_efile',
      'submitted_for_service',
      'rejected',
      'recorded_completed'
    ];
    return requests.filter(req => allowedStatuses.includes(req.status));
  }
  return [];
}

// ─── Navigation visibility ────────────────────────────────────────────────────

export function getNavItemsForRole(user) {
  const r = canonicalRole(user?.role);

  // Client navigation — never exposes internal pages
  if (r === ROLES.CLIENT_ADMIN || r === ROLES.CLIENT_USER) {
    return []; // Client sidebar handles its own nav
  }

  // Master Admin sees everything
  if (r === 'master_admin') {
    return [
      { key: 'dashboard', label: 'Master Admin', page: 'DashboardMasterAdmin' },
      { key: 'workflow_queue', label: 'Workflow Queue', page: 'WorkflowQueue' },
      { key: 'projects', label: 'All Projects', page: 'Projects' },
      { key: 'compliance', label: 'Compliance', page: 'Compliance' },
      { key: 'parties', label: 'Parties', page: 'PartyDirectory' },
      { key: 'admin', label: 'System Admin', page: 'InternalAdmin' },
    ];
  }

  // Admin (Operations)
  if (r === 'admin') {
    return [
      { key: 'dashboard', label: 'Dashboard', page: 'DashboardAdmin' },
      { key: 'workflow_queue', label: 'Workflow Queue', page: 'WorkflowQueue' },
      { key: 'processing_queue', label: 'Processing Queue', page: 'AdminProcessingQueue' },
      { key: 'client_management', label: 'Client Management', page: 'AdminClientManagement' },
      { key: 'assignment_center', label: 'Assignment Center', page: 'AdminAssignmentCenter' },
      { key: 'projects', label: 'Projects', page: 'AdminProjects' },
      { key: 'compliance_review', label: 'Compliance Review', page: 'AdminComplianceReview' },
      { key: 'parties', label: 'Parties', page: 'AdminParties' },
      { key: 'county_library', label: 'County Library', page: 'CountyLibrary' },
      { key: 'activity_log', label: 'Activity Log', page: 'AdminActivityLog' },
    ];
  }

  // CRM / Team Lead
  if (r === 'crm') {
    return [
      { key: 'dashboard', label: 'Dashboard', page: 'DashboardCRM' },
      { key: 'workflow_queue', label: 'Workflow Queue', page: 'WorkflowQueue' },
      { key: 'my_clients', label: 'My Clients', page: 'CRMClients' },
      { key: 'projects', label: 'Projects', page: 'CRMProjects' },
      { key: 'escalations', label: 'Escalations', page: 'CRMEscalations' },
      { key: 'approvals', label: 'Approvals', page: 'CRMApprovals' },
      { key: 'mailing', label: 'Mailing Queue', page: 'CRMMailingQueue' },
      { key: 'team_performance', label: 'Team Performance', page: 'CRMTeamPerformance' },
      { key: 'compliance_library', label: 'Compliance Library', page: 'InternalComplianceLibrary' },
      { key: 'county_library', label: 'County Library', page: 'CountyLibrary' },
    ];
  }

  // Researcher — focused, task-driven interface
  if (r === 'researcher') {
    return [
      { key: 'dashboard', label: 'My Assigned Work', page: 'DashboardResearcher' },
      { key: 'workflow_queue', label: 'My Queue', page: 'WorkflowQueue' },
      { key: 'compliance_library', label: 'Compliance Library', page: 'InternalComplianceLibrary' },
      { key: 'research_toolkit', label: 'Research Toolkit', page: 'ResearchToolkit' },
      { key: 'county_library', label: 'County Library', page: 'CountyLibrary' },
    ];
  }

  // Compliance — two-phase workflow: prep + execution
  if (r === 'compliance' || r === 'processing') {
    return [
      { key: 'dashboard', label: 'Compliance Dashboard', page: 'DashboardCompliance' },
      { key: 'workflow_queue', label: 'Workflow Queue', page: 'WorkflowQueue' },
      { key: 'compliance_processing', label: 'Processing Queues', page: 'ComplianceProcessing' },
      { key: 'county_library', label: 'County Library', page: 'CountyLibrary' },
      { key: 'compliance_library', label: 'Compliance Library', page: 'InternalComplianceLibrary' },
    ];
  }

  return [];
}