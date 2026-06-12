/**
 * Agency Scope Utility
 *
 * Provides the current user's agency context and scoped filtering helpers.
 *
 * Rules:
 * - Agency users → their own org is the agency
 * - Client users → their org has an agency_id field pointing to the agency
 * - ALL operational data is scoped to one agency ecosystem
 * - Only Party master records are platform-wide / unscoped
 */

import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const AGENCY_ROLES = ['master_admin', 'admin', 'crm', 'researcher', 'compliance', 'processing'];
const CLIENT_ROLES = ['owner', 'staff'];

export function isAgencyRole(role) {
  return AGENCY_ROLES.includes(role);
}

export function isClientRole(role) {
  return CLIENT_ROLES.includes(role);
}

/**
 * Core hook — returns everything needed to scope data to the current agency.
 *
 * Returns:
 *   agencyId         — the agency org ID for the current user
 *   agencyOrg        — the agency Organization record
 *   clientOrgIds     — all client org IDs that belong to this agency
 *   clientOrgs       — all client Organization records under this agency
 *   isAgencyUser     — true if user is an internal agency staff member
 *   isClientUser     — true if user is a client-side user
 *   isReady          — true when all data has loaded
 *
 * Usage:
 *   const { agencyId, clientOrgIds, isReady } = useAgencyScope();
 *   // Filter projects: projects.filter(p => clientOrgIds.includes(p.organization_id))
 */
export function useAgencyScope() {
  const { data: currentUser } = useQuery({
    queryKey: ['me'],
    queryFn: () => base44.auth.me(),
    staleTime: 60_000,
  });

  const { data: allOrgs = [], isLoading: orgsLoading } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list(),
    enabled: !!currentUser,
    staleTime: 60_000,
  });

  if (!currentUser || orgsLoading) {
    return {
      agencyId: null,
      agencyOrg: null,
      clientOrgIds: [],
      clientOrgs: [],
      isAgencyUser: false,
      isClientUser: false,
      isReady: false,
      currentUser: null,
    };
  }

  const userRole = currentUser.role;
  const userIsAgency = isAgencyRole(userRole);
  const userIsClient = isClientRole(userRole);

  let agencyOrg = null;

  if (userIsAgency) {
    // Agency user — find the agency org they belong to (type='agency')
    agencyOrg = allOrgs.find(o => o.type === 'agency') || null;
  } else if (userIsClient) {
    // Client user — find their org, then its parent agency
    const userOrg = allOrgs.find(o => o.id === currentUser.organization_id);
    if (userOrg?.agency_id) {
      agencyOrg = allOrgs.find(o => o.id === userOrg.agency_id) || null;
    }
  }

  const agencyId = agencyOrg?.id || null;

  // All client orgs tied to this agency
  const clientOrgs = agencyId
    ? allOrgs.filter(o => o.type === 'client' && o.agency_id === agencyId)
    : [];

  const clientOrgIds = clientOrgs.map(o => o.id);

  const enabledModules = agencyOrg?.enabled_modules || [];

  return {
    agencyId,
    agencyOrg,
    clientOrgIds,
    clientOrgs,
    enabledModules,
    isAgencyUser: userIsAgency,
    isClientUser: userIsClient,
    isReady: true,
    currentUser,
  };
}

/**
 * Filter a list of records to only those belonging to this agency's ecosystem.
 * Uses organization_id (client org) to derive agency membership.
 *
 * @param {Array} records - Array of records with an organization_id field
 * @param {Array} clientOrgIds - From useAgencyScope()
 * @returns {Array} Filtered records
 */
export function scopeToAgency(records, clientOrgIds) {
  if (!clientOrgIds || clientOrgIds.length === 0) return [];
  return records.filter(r => clientOrgIds.includes(r.organization_id));
}

/**
 * Filter records that have a direct agency_id field.
 */
export function scopeByAgencyId(records, agencyId) {
  if (!agencyId) return [];
  return records.filter(r => r.agency_id === agencyId);
}