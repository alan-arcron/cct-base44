import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { isInternalUser, isClientAdmin } from '@/lib/rbac';

/**
 * Returns subsidiaries accessible to the current user under their client org.
 *
 * For internal/agency users and client_admins: all active subsidiaries.
 * For client_users: filtered by subsidiary_access_scope + allowed_subsidiary_ids.
 */
export function useSubsidiaries(user, organizationId) {
  const orgId = organizationId || user?.organization_id;

  const { data: allSubsidiaries = [], isLoading } = useQuery({
    queryKey: ['subsidiaries', orgId],
    queryFn: () => base44.entities.Subsidiary.filter({ organization_id: orgId }),
    enabled: !!orgId,
    select: (data) => data.filter(s => s.is_active !== false),
  });

  // Internal users and client_admins see everything
  const isAdmin = isInternalUser(user) || isClientAdmin(user) || user?.role === 'admin' || user?.role === 'owner';

  if (isAdmin) {
    return { subsidiaries: allSubsidiaries, allSubsidiaries, isLoading, includesParent: true };
  }

  // Client users: apply scope
  const scope = user?.subsidiary_access_scope || 'all';
  const allowedIds = user?.allowed_subsidiary_ids || [];

  let accessible = [];
  let includesParent = false;

  if (scope === 'all') {
    accessible = allSubsidiaries;
    includesParent = true;
  } else if (scope === 'parent_only') {
    accessible = [];
    includesParent = true;
  } else if (scope === 'specific') {
    accessible = allSubsidiaries.filter(s => allowedIds.includes(s.id));
    includesParent = false;
  } else if (scope === 'parent_and_specific') {
    accessible = allSubsidiaries.filter(s => allowedIds.includes(s.id));
    includesParent = true;
  }

  return { subsidiaries: accessible, allSubsidiaries, isLoading, includesParent };
}

/**
 * Returns true if a project is visible to a user based on subsidiary access.
 */
export function isProjectVisible(project, user, accessibleSubsidiaryIds, includesParent) {
  if (isInternalUser(user) || isClientAdmin(user) || user?.role === 'admin') return true;
  const scope = user?.subsidiary_access_scope || 'all';
  if (scope === 'all') return true;

  if (!project.subsidiary_id) {
    // Parent company project
    return includesParent;
  }
  return accessibleSubsidiaryIds.includes(project.subsidiary_id);
}