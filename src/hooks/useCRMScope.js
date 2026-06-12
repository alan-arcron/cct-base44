import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { canonicalRole } from '@/lib/rbac';

/**
 * Central hook for CRM-scoped visibility.
 *
 * CRM users only see:
 *   - Projects belonging to clients assigned to them (via OrganizationUser)
 *   - Projects directly assigned to them (via project.assigned_crm_email)
 *
 * Admin / master_admin / compliance / researcher see everything.
 *
 * Returns:
 *  - scopedProjects: filtered project list
 *  - scopedClientIds: Set of org IDs visible to this user
 *  - isCRM: true when the user is a pure CRM (scoped)
 *  - isLoading: true while user data loads
 */
export default function useCRMScope(allProjects = []) {
  const { user, isLoading } = useCurrentUser();

  const isCRM = canonicalRole(user?.role) === 'crm';

  // Fetch OrganizationUser records to determine client assignment
  const { data: orgUsers = [], isLoading: orgUsersLoading } = useQuery({
    queryKey: ['organization_users_for_scope'],
    queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200),
    staleTime: 60_000,
  });

  // Build the set of client org IDs assigned to this CRM user via OrganizationUser
  const assignedClientIds = useMemo(() => {
    if (!user || !isCRM) return new Set();
    const ids = new Set();
    orgUsers.forEach(ou => {
      if (ou.user_id === user.id && ou.is_active !== false) {
        ids.add(ou.organization_id);
      }
    });
    return ids;
  }, [orgUsers, user, isCRM]);

  // DEBUG: temporary console output for diagnosing CRM scope issues
  if (isCRM && user && !isLoading && !orgUsersLoading) {
    console.log('[CRM_SCOPE_DEBUG]', {
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      canonicalRole: canonicalRole(user.role),
      assignedClientIdsFromOrgUser: [...assignedClientIds],
      orgUserRecords: orgUsers.filter(ou => ou.user_id === user.id),
      totalProjects: allProjects.length,
      projectsWithAssignedCrmEmail: allProjects.filter(p => p.assigned_crm_email === user.email).length,
      projectsInAssignedClients: allProjects.filter(p => assignedClientIds.has(p.organization_id)).length,
    });
  }

  const scopedProjects = useMemo(() => {
    if (!user || isLoading || orgUsersLoading) return [];
    // Non-CRM agency roles see everything
    if (!isCRM) return allProjects;
    // CRM users see projects in their assigned clients (OrganizationUser)
    // OR projects directly assigned to them via assigned_crm_email
    return allProjects.filter(
      p => assignedClientIds.has(p.organization_id) || p.assigned_crm_email === user.email
    );
  }, [allProjects, user, isLoading, orgUsersLoading, isCRM, assignedClientIds]);

  const scopedClientIds = useMemo(() => {
    // Start with client IDs from OrganizationUser (direct assignment)
    const ids = new Set(assignedClientIds);
    // Also add any client IDs from projects assigned via assigned_crm_email
    scopedProjects.forEach(p => {
      if (p.organization_id) ids.add(p.organization_id);
    });
    return ids;
  }, [scopedProjects, assignedClientIds]);

  return { scopedProjects, scopedClientIds, isCRM, isLoading: isLoading || orgUsersLoading, user };
}