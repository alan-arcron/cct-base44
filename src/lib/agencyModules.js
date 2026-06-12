/**
 * Agency Module System
 *
 * Controls the agency-side experience based on which modules an agency org has enabled.
 *
 * Module keys (stored in Organization.enabled_modules array):
 *   compliance   — Document prep / compliance agency
 *   collections  — Collections agency
 *   accounting   — Accounting / AR agency
 *   legal        — Attorney / legal agency
 *   cct_complete — Full platform access (overrides all module checks)
 *
 * Agency type is derived from enabled_modules.
 * CCT Complete agencies get the full multi-function experience.
 * Specialized agencies only see what's relevant to their module(s).
 */

import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { canonicalRole } from '@/lib/rbac';

// ─── Module Constants ─────────────────────────────────────────────────────────

export const MODULE_KEYS = {
  COMPLIANCE: 'compliance',
  COLLECTIONS: 'collections',
  ACCOUNTING: 'accounting',
  LEGAL: 'legal',
  CCT_COMPLETE: 'cct_complete',
};

export const AGENCY_TYPES = {
  CCT_COMPLETE: 'cct_complete',
  COMPLIANCE: 'compliance',
  COLLECTIONS: 'collections',
  ACCOUNTING: 'accounting',
  LEGAL: 'legal',
  UNKNOWN: 'unknown',
};

// ─── Module Checks ────────────────────────────────────────────────────────────

export function hasModule(enabledModules, key) {
  if (!enabledModules || !Array.isArray(enabledModules)) return false;
  return enabledModules.includes(key);
}

export function isCCTComplete(enabledModules) {
  return hasModule(enabledModules, MODULE_KEYS.CCT_COMPLETE);
}

/**
 * Derive the primary agency type from its enabled modules.
 * CCT Complete takes precedence. If multiple non-CCT modules are enabled,
 * the first match in priority order wins.
 */
export function getAgencyType(enabledModules) {
  if (!enabledModules || enabledModules.length === 0) return AGENCY_TYPES.COMPLIANCE; // default
  if (isCCTComplete(enabledModules)) return AGENCY_TYPES.CCT_COMPLETE;
  if (hasModule(enabledModules, MODULE_KEYS.COMPLIANCE)) return AGENCY_TYPES.COMPLIANCE;
  if (hasModule(enabledModules, MODULE_KEYS.COLLECTIONS)) return AGENCY_TYPES.COLLECTIONS;
  if (hasModule(enabledModules, MODULE_KEYS.ACCOUNTING)) return AGENCY_TYPES.ACCOUNTING;
  if (hasModule(enabledModules, MODULE_KEYS.LEGAL)) return AGENCY_TYPES.LEGAL;
  return AGENCY_TYPES.COMPLIANCE; // default fallback
}

export function getAgencyTypeLabel(agencyType) {
  const labels = {
    cct_complete: 'CCT Complete',
    compliance: 'Document Prep & Compliance',
    collections: 'Collections Agency',
    accounting: 'Accounting & AR',
    legal: 'Legal / Attorney Agency',
    unknown: 'Agency',
  };
  return labels[agencyType] || 'Agency';
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * useAgencyModules — reads the agency org's enabled_modules and returns
 * module-aware context for the current user.
 *
 * Returns:
 *   enabledModules   — raw array from Organization
 *   agencyType       — derived AGENCY_TYPES value
 *   agencyTypeLabel  — human-readable label
 *   isCCTComplete    — shortcut boolean
 *   hasModule(key)   — shortcut fn
 *   isReady          — true when loaded
 */
export function useAgencyModules() {
  const { data: currentUser } = useQuery({
    queryKey: ['me'],
    queryFn: () => base44.auth.me(),
    staleTime: 60_000,
  });

  const { data: allOrgs = [], isLoading } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list(),
    enabled: !!currentUser,
    staleTime: 60_000,
  });

  if (!currentUser || isLoading) {
    return {
      enabledModules: [],
      agencyType: AGENCY_TYPES.COMPLIANCE,
      agencyTypeLabel: 'Agency',
      isCCTComplete: false,
      hasModule: () => false,
      isReady: false,
    };
  }

  // Find the agency org
  const agencyOrg = allOrgs.find(o => o.type === 'agency') || null;
  const enabledModules = agencyOrg?.enabled_modules || [];

  const agencyType = getAgencyType(enabledModules);
  const cctComplete = isCCTComplete(enabledModules);

  return {
    enabledModules,
    agencyType,
    agencyTypeLabel: getAgencyTypeLabel(agencyType),
    isCCTComplete: cctComplete,
    hasModule: (key) => cctComplete || hasModule(enabledModules, key),
    isReady: true,
    agencyOrg,
  };
}

// ─── Module-Aware Navigation ──────────────────────────────────────────────────

/**
 * Returns flat nav items (legacy, kept for compatibility).
 */
export function getModuleNavItems(user, enabledModules) {
  return getGroupedNavItems(user, enabledModules)
    .flatMap(entry => entry.type === 'group' ? entry.items : [entry]);
}

/**
 * Returns grouped nav entries. Each entry is either:
 *   { type: 'item', key, label, page }  — standalone nav item
 *   { type: 'group', key, label, items: [...] } — collapsible group
 */
export function getGroupedNavItems(user, enabledModules) {
  const r = canonicalRole(user?.role);
  const fullAccess = isCCTComplete(enabledModules);
  const has = (key) => fullAccess || hasModule(enabledModules, key);

  const hasCompliance = has(MODULE_KEYS.COMPLIANCE);
  const hasCollections = has(MODULE_KEYS.COLLECTIONS);
  const hasAccounting = has(MODULE_KEYS.ACCOUNTING);
  const hasLegal = has(MODULE_KEYS.LEGAL);

  const item = (key, label, page) => ({ type: 'item', key, label, page });
  const group = (key, label, items) => ({ type: 'group', key, label, items });

  // ── Researcher ──────────────────────────────────────────────────────────
  if (r === 'researcher') {
    if (!hasCompliance) return [item('dashboard', 'My Assigned Work', 'InternalDashboard')];
    return [
      item('dashboard', 'My Assigned Work', 'InternalDashboard'),
      item('workflow_queue', 'My Queue', 'WorkflowQueue'),
      item('compliance_library', 'Compliance Library', 'InternalComplianceLibrary'),
      item('research_toolkit', 'Research Toolkit', 'ResearchToolkit'),
      item('county_library', 'County Library', 'CountyLibrary'),
    ];
  }

  // ── Compliance / Processing ─────────────────────────────────────────────
  if (r === 'compliance' || r === 'processing') {
    if (!hasCompliance) return [item('dashboard', 'Dashboard', 'InternalDashboard')];
    return [
      item('dashboard', 'Dashboard', 'InternalDashboard'),
      item('workflow_queue', 'Workflow Queue', 'WorkflowQueue'),
      item('processing_queue', 'Processing Queues', 'ComplianceProcessing'),
      item('county_library', 'County Library', 'CountyLibrary'),
      item('compliance_library', 'Compliance Library', 'InternalComplianceLibrary'),
    ];
  }

  // ── CRM / Team Lead ─────────────────────────────────────────────────────
  if (r === 'crm') {
    const entries = [
      item('dashboard', 'Dashboard', 'InternalDashboard'),
      item('my_clients', 'My Clients', 'CRMClients'),
    ];
    if (hasCompliance) {
      entries.push(item('projects', 'Projects', 'CRMProjects'));
      entries.push(group('compliance', 'Compliance', [
        item('workflow_queue', 'Workflow Queue', 'WorkflowQueue'),
        item('escalations', 'Escalations', 'CRMEscalations'),
        item('approvals', 'Approvals', 'CRMApprovals'),
        item('mailing', 'Mailing Queue', 'CRMMailingQueue'),
        item('compliance_library', 'Compliance Library', 'InternalComplianceLibrary'),
        item('county_library', 'County Library', 'CountyLibrary'),
      ]));
    }
    if (hasCollections) entries.push(item('collections', 'Collections', 'Collections'));
    if (hasAccounting) entries.push(item('accounting', 'Accounting & AR', 'Accounting'));
    if (hasLegal) entries.push(item('legal', 'Legal Hub', 'Legal'));
    if (fullAccess) entries.push(item('team_performance', 'Team Performance', 'CRMTeamPerformance'));
    return entries;
  }

  // ── Admin (Operations) ──────────────────────────────────────────────────
  if (r === 'admin') {
    const entries = [
      item('dashboard', 'Dashboard', 'InternalDashboard'),
    ];
    entries.push(group('admin', 'Admin', [
      item('client_management', 'Client Management', 'AdminClientManagement'),
      item('workflow_queue', 'Workflow Queue', 'WorkflowQueue'),
      item('assignment_center', 'Assignment Center', 'AdminAssignmentCenter'),
      item('activity_log', 'Activity Log', 'AdminActivityLog'),
      item('admin_reports', 'Reports', 'AdminReports'),
      item('agency_accounting', 'Agency Accounting', 'AgencyAccounting'),
    ]));
    entries.push(item('projects', 'Projects', 'AdminProjects'));
    entries.push(item('parties', 'Parties', 'AdminParties'));
    if (hasCompliance) {
      entries.push(group('compliance', 'Compliance', [
        item('reporting', 'Reporting', 'AdminComplianceReview'),
        item('processing_queue', 'Processing Queue', 'AdminProcessingQueue'),
        item('mailing', 'Mailing Queue', 'AdminMailingQueue'),
        item('county_library', 'County Library', 'CountyLibrary'),
        item('compliance_library', 'Compliance Library', 'InternalComplianceLibrary'),
      ]));
    }
    if (hasCollections) entries.push(item('collections', 'Collections', 'Collections'));
    if (hasAccounting) entries.push(item('accounting', 'Accounting & AR', 'Accounting'));
    if (hasLegal) entries.push(item('legal', 'Legal Hub', 'Legal'));
    return entries;
  }

  // ── Master Admin
  if (r === 'master_admin') {
    const entries = [
      item('dashboard', 'Dashboard', 'InternalDashboard'),
    ];
    entries.push(group('admin', 'Admin', [
      item('client_management', 'Client Management', 'AdminClientManagement'),
      item('workflow_queue', 'Workflow Queue', 'WorkflowQueue'),
      item('assignment_center', 'Assignment Center', 'AdminAssignmentCenter'),
      item('activity_log', 'Activity Log', 'AdminActivityLog'),
      item('admin_reports', 'Reports', 'AdminReports'),
      item('agency_accounting', 'Agency Accounting', 'AgencyAccounting'),
    ]));
    entries.push(item('projects', 'Projects', 'AdminProjects'));
    entries.push(item('parties', 'Parties', 'AdminParties'));
    if (hasCompliance) {
      entries.push(group('compliance', 'Compliance', [
        item('reporting', 'Reporting', 'AdminComplianceReview'),
        item('processing_queue', 'Processing Queue', 'AdminProcessingQueue'),
        item('mailing', 'Mailing Queue', 'AdminMailingQueue'),
        item('county_library', 'County Library', 'CountyLibrary'),
        item('compliance_library', 'Compliance Library', 'InternalComplianceLibrary'),
      ]));
    }
    if (hasCollections) entries.push(item('collections', 'Collections', 'Collections'));
    if (hasAccounting) entries.push(item('accounting', 'Accounting & AR', 'Accounting'));
    if (hasLegal) entries.push(item('legal', 'Legal Hub', 'Legal'));
    return entries;
  }

  return [];
}

// ─── Dashboard Routing ────────────────────────────────────────────────────────

/**
 * Returns the correct dashboard page path for a given role + agency type combo.
 * Used by InternalDashboard to render the right dashboard.
 */
export function getDashboardForRoleAndAgency(role, agencyType) {
  const r = canonicalRole(role);

  // CCT Complete — use existing full-featured dashboards by role
  if (agencyType === AGENCY_TYPES.CCT_COMPLETE) {
    return _roleDefaultDashboard(r);
  }

  // Compliance-only agency — use existing compliance-workflow dashboards
  if (agencyType === AGENCY_TYPES.COMPLIANCE) {
    return _roleDefaultDashboard(r);
  }

  // Collections-only agency — collections dashboard for admin-tier, generic for others
  if (agencyType === AGENCY_TYPES.COLLECTIONS) {
    if (r === 'master_admin' || r === 'admin' || r === 'crm') return 'COLLECTIONS';
    return 'COLLECTIONS';
  }

  // Accounting-only agency
  if (agencyType === AGENCY_TYPES.ACCOUNTING) {
    return 'ACCOUNTING';
  }

  // Legal-only agency
  if (agencyType === AGENCY_TYPES.LEGAL) {
    return 'LEGAL';
  }

  return _roleDefaultDashboard(r);
}

function _roleDefaultDashboard(r) {
  if (r === 'master_admin') return 'MASTER_ADMIN';
  if (r === 'admin') return 'ADMIN';
  if (r === 'crm') return 'CRM';
  if (r === 'compliance' || r === 'processing') return 'COMPLIANCE';
  if (r === 'researcher') return 'RESEARCHER';
  return 'RESEARCHER';
}