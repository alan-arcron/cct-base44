import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { canonicalRole } from '@/lib/rbac';
import { ShieldX } from 'lucide-react';

/**
 * RoleGuard — blocks access to a page if the current user's role is not in `allowedRoles`.
 * Shows a clean "Access Denied" screen instead of the page content.
 *
 * Usage:
 *   <RoleGuard allowedRoles={['master_admin','admin','crm']}>
 *     <SomePage />
 *   </RoleGuard>
 */
export default function RoleGuard({ children, allowedRoles = [] }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'allowed' | 'denied'

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const user = await base44.auth.me();
        const role = canonicalRole(user?.role);
        if (allowedRoles.length === 0 || allowedRoles.includes(role)) {
          if (!cancelled) setStatus('allowed');
        } else {
          if (!cancelled) setStatus('denied');
        }
      } catch {
        if (!cancelled) setStatus('denied');
      }
    }
    check();
    return () => { cancelled = true; };
  }, [allowedRoles.join(',')]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (status === 'denied') {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-8">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 max-w-md text-center shadow-sm">
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldX className="w-7 h-7 text-red-400" />
          </div>
          <h2 className="text-lg font-bold text-gray-800 mb-2">Access Denied</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            You do not have permission to view this page. If you believe this is an error, please contact your administrator.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}