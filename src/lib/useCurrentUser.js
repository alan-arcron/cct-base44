import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { canonicalRole, isMasterAdmin, isAdmin, isCRM, isResearcher, isInternalUser, isClientUser, isClientAdmin, isClientUserRole } from './rbac';

/**
 * Hook that returns the current authenticated user plus convenience role flags.
 */
export function useCurrentUser() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.auth.me()
      .then(u => { setUser(u); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const role = canonicalRole(user?.role);

  return {
    user,
    loading,
    role,
    isMasterAdmin: isMasterAdmin(user),
    isAdmin: isAdmin(user),
    isCRM: isCRM(user),
    isResearcher: isResearcher(user),
    isInternal: isInternalUser(user),
    isClient: isClientUser(user),
    isClientAdmin: isClientAdmin(user),
    isClientUser: isClientUserRole(user),
  };
}