import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { canonicalRole } from '@/lib/rbac';
import { getDashboardForRoleAndAgency, getAgencyType } from '@/lib/agencyModules';
import DashboardMasterAdmin from './DashboardMasterAdmin';
import DashboardAdmin from './DashboardAdmin';
import DashboardCRM from './DashboardCRM';
import DashboardResearcher from './DashboardResearcher';
import DashboardCompliance from './DashboardCompliance';
import DashboardCollections from './DashboardCollections';
import DashboardAccounting from './DashboardAccounting';
import DashboardLegal from './DashboardLegal';

export default function InternalDashboard() {
  const [user, setUser] = useState(null);
  const [enabledModules, setEnabledModules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [u, orgs] = await Promise.all([base44.auth.me(), base44.entities.Organization.list()]);
        setUser(u);
        const agencyOrg = orgs.find(o => o.type === 'agency');
        setEnabledModules(agencyOrg?.enabled_modules || []);
      } catch {}
      setLoading(false);
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-purple-600 rounded-full animate-spin" />
      </div>
    );
  }

  const role = canonicalRole(user?.role);
  const agencyType = getAgencyType(enabledModules);
  const dashboardKey = getDashboardForRoleAndAgency(role, agencyType);

  // Specialized agency dashboards
  if (dashboardKey === 'COLLECTIONS') return <DashboardCollections />;
  if (dashboardKey === 'ACCOUNTING') return <DashboardAccounting />;
  if (dashboardKey === 'LEGAL') return <DashboardLegal />;

  // CCT Complete / Compliance agency — role-based dashboards
  if (role === 'master_admin') return <DashboardMasterAdmin />;
  if (role === 'admin') return <DashboardAdmin />;
  if (role === 'crm') return <DashboardCRM />;
  if (role === 'compliance' || role === 'processing') return <DashboardCompliance />;
  if (role === 'researcher') return <DashboardResearcher />;

  return <DashboardResearcher />;
}