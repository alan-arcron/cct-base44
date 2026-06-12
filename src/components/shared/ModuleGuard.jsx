import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { isInternalUser } from '@/lib/rbac';
import { ShieldOff } from 'lucide-react';

/**
 * MODULE_KEYS maps module page identifiers to the enabled_modules key used in Organization.
 */
export const MODULE_KEYS = {
  Accounting: 'accounting',
  Collections: 'collections',
  Legal: 'legal',
  CctComplete: 'cct_complete',
  Compliance: 'compliance',
  StateRightsLibrary: 'compliance',
  CollectionsQueue: 'collections',
  LegalQueue: 'legal',
  ComplianceReview: 'compliance',
  DocumentReviewQueue: 'compliance',
};

/**
 * Wraps a page and blocks access if the module is not enabled for the client's org.
 * Agency/internal users bypass this check entirely.
 *
 * Usage: <ModuleGuard moduleKey="compliance"><YourPage /></ModuleGuard>
 * Or provide a pageName to auto-resolve: <ModuleGuard pageName="Accounting"><Accounting /></ModuleGuard>
 */
export default function ModuleGuard({ children, moduleKey, pageName }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'allowed' | 'blocked'

  const resolvedKey = moduleKey || MODULE_KEYS[pageName];

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const user = await base44.auth.me();
        // Internal/agency users always have access
        if (isInternalUser(user)) {
          if (!cancelled) setStatus('allowed');
          return;
        }
        if (!user?.organization_id) {
          if (!cancelled) setStatus('blocked');
          return;
        }
        const orgs = await base44.entities.Organization.filter({ id: user.organization_id });
        const org = Array.isArray(orgs) ? orgs[0] : orgs;
        const enabled = org?.enabled_modules || [];
        if (!resolvedKey || enabled.includes(resolvedKey)) {
          if (!cancelled) setStatus('allowed');
        } else {
          if (!cancelled) setStatus('blocked');
        }
      } catch {
        if (!cancelled) setStatus('allowed'); // fail open for errors
      }
    }
    check();
    return () => { cancelled = true; };
  }, [resolvedKey]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (status === 'blocked') {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-8">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 max-w-md text-center shadow-sm">
          <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldOff className="w-7 h-7 text-gray-400" />
          </div>
          <h2 className="text-lg font-bold text-gray-800 mb-2">Module Not Enabled</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            This module is not currently enabled for your organization. Please contact your agency administrator to request access.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}