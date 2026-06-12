import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { isInternalUser } from '@/lib/rbac';
import {
  LayoutDashboard,
  Building2,
  FolderKanban,
  MessageSquare,
  Users,
  DollarSign,
  FileText,
  Banknote,
  Scale,
  Zap,
  ChevronDown,
  ChevronRight,
  LogOut,
} from 'lucide-react';

const TOP_NAV = [
  { label: 'Dashboard', icon: LayoutDashboard, page: 'Dashboard' },
  { label: 'Company Profile', icon: Building2, page: 'Settings', hasArrow: true },
  { label: 'Projects', icon: FolderKanban, page: 'Projects' },
  { label: 'Clients', icon: Users, page: 'PartyDirectory' },
  { label: 'Collaboration', icon: MessageSquare, page: 'Parties' },
];

const SETTINGS_NAV = [
  { label: 'Account Settings', page: 'UserSettings' },
  { label: 'Team Members', page: 'OrganizationUsers' },
];

// module key must match Organization.enabled_modules values
const MODULE_NAV = [
  { label: 'Accounting', icon: DollarSign, page: 'Accounting', hasArrow: true, moduleKey: 'accounting' },
  { label: 'Collections', icon: Banknote, page: 'Collections', hasArrow: true, moduleKey: 'collections' },
  { label: 'Legal', icon: Scale, page: 'Legal', hasArrow: true, moduleKey: 'legal' },
  { label: 'CCT Complete', icon: Zap, page: 'CctComplete', hasArrow: true, moduleKey: 'cct_complete' },
];

const COMPLIANCE_SUBMENU = [
  { label: 'Compliance Dashboard', page: 'Compliance' },
  { label: 'State Compliance Library', page: 'StateRightsLibrary' },
];

export default function Sidebar({ collapsed, setCollapsed }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [expandedMenu, setExpandedMenu] = useState('compliance');
  const [enabledModules, setEnabledModules] = useState(null); // null = loading

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      // Internal users skip module filtering
      if (isInternalUser(u)) {
        setEnabledModules('all');
        return;
      }
      try {
        const orgs = await base44.entities.Organization.list();
        const orgList = Array.isArray(orgs) ? orgs : [orgs];
        const org = u.organization_id
          ? orgList.find(o => o.id === u.organization_id) || orgList[0]
          : orgList[0];
        setEnabledModules(org?.enabled_modules || []);
      } catch {
        setEnabledModules([]);
      }
    }).catch(() => {});
  }, []);

  const isModuleEnabled = (moduleKey) => {
    if (enabledModules === 'all') return true;
    if (!Array.isArray(enabledModules)) return false;
    return enabledModules.includes(moduleKey);
  };

  const currentPath = location.pathname;

  return (
    <aside
      className="fixed left-0 top-0 h-screen z-40 flex flex-col overflow-hidden"
      style={{
        width: collapsed ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)',
        background: 'linear-gradient(180deg, #0D1B2A 0%, #0A1628 100%)',
        transition: 'width 0.3s',
      }}
    >
      {/* Logo area */}
      <div className="px-3 py-4">
        <div className="flex items-center justify-center bg-white rounded-xl px-2 py-2">
          {collapsed ? (
            <img
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/69ab180ae0f8ae0d4a5aa29c/7e13aa2d9_CC-logo-web-H.jpg"
              alt="CCT Logo"
              className="h-8 w-8 object-contain"
            />
          ) : (
            <img
              src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/69ab180ae0f8ae0d4a5aa29c/7e13aa2d9_CC-logo-web-H.jpg"
              alt="Construct Collect Technologies"
              className="h-14 w-full object-contain"
            />
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 pb-2 min-h-0">
        {/* Top nav items */}
        {TOP_NAV.map(item => {
          const isActive = currentPath === createPageUrl(item.page);

          return (
            <Link
              key={item.label}
              to={createPageUrl(item.page)}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm mb-0.5 transition-all duration-150 ${
                isActive
                  ? 'bg-[#2DD4BF] text-[#0A1628] font-semibold'
                  : 'text-white/60 hover:text-white hover:bg-white/8'
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.hasArrow && <ChevronDown className="w-3.5 h-3.5 opacity-40" />}
                </>
              )}
            </Link>
          );
        })}

        {/* Modules section label */}
        {!collapsed && (
          <div className="px-3 pt-5 pb-2">
            <p className="text-white/25 text-[9px] font-bold tracking-[0.18em] uppercase">MODULES</p>
          </div>
        )}
        {collapsed && <div className="my-3 mx-2 border-t border-white/10" />}

        {/* Compliance Section (Collapsible) — only if module enabled */}
        {isModuleEnabled('compliance') && (
        <div className="mb-0.5">
          <button
            onClick={() => setExpandedMenu(expandedMenu === 'compliance' ? null : 'compliance')}
            title={collapsed ? 'Compliance' : undefined}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 text-white/60 hover:text-white hover:bg-white/8"
          >
            <FileText className="w-4 h-4 flex-shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 truncate text-left">Compliance</span>
                <ChevronRight className={`w-3.5 h-3.5 opacity-40 transition-transform ${expandedMenu === 'compliance' ? 'rotate-90' : ''}`} />
              </>
            )}
          </button>
          
          {/* Compliance Submenu */}
          {!collapsed && expandedMenu === 'compliance' && (
            <div className="pl-4 mt-1 space-y-0.5">
              {COMPLIANCE_SUBMENU.map(item => {
                const isActive = currentPath === createPageUrl(item.page);
                return (
                  <Link
                    key={item.label}
                    to={createPageUrl(item.page)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                      isActive
                        ? 'bg-white/10 text-white font-medium'
                        : 'text-white/50 hover:text-white/70 hover:bg-white/5'
                    }`}
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span className="truncate text-xs">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        )}

        {MODULE_NAV.filter(item => isModuleEnabled(item.moduleKey)).map(item => {
          const isActive = currentPath === createPageUrl(item.page);
          return (
            <Link
              key={item.label}
              to={createPageUrl(item.page)}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm mb-0.5 transition-all duration-150 ${
                isActive
                  ? 'bg-white/10 text-white font-medium'
                  : 'text-white/60 hover:text-white hover:bg-white/8'
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.hasArrow && <ChevronDown className="w-3.5 h-3.5 opacity-40" />}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User footer - Settings & Logout */}
      <div className="border-t border-white/10 px-2 py-2 space-y-1">
        {!collapsed && (
          <div className="px-3 py-2.5 space-y-1">
            <div className="flex items-center gap-2.5 mb-2">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold"
                style={{ background: '#2DD4BF', color: '#0A1628' }}
              >
                {user?.full_name?.[0]?.toUpperCase() || 'B'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate leading-tight">
                  {user?.full_name?.split(' ')[0] || 'user'}
                </p>
                <p className="text-white/35 text-[10px]">{user?.role || 'staff'}</p>
              </div>
            </div>
            
            {/* Settings links */}
            <div className="space-y-0.5">
              <Link
                to={createPageUrl('UserSettings')}
                className="block px-3 py-2 text-xs text-white/60 hover:text-white hover:bg-white/8 rounded-lg transition-colors"
              >
                Account Settings
              </Link>
              <Link
                to={createPageUrl('OrganizationUsers')}
                className="block px-3 py-2 text-xs text-white/60 hover:text-white hover:bg-white/8 rounded-lg transition-colors"
              >
                Team Members
              </Link>
            </div>

            {/* Logout button */}
            <button
              onClick={() => base44.auth.logout('/login')}
              className="w-full px-3 py-2 text-xs text-white/60 hover:text-white hover:bg-white/8 rounded-lg transition-colors flex items-center gap-2 justify-start"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}
        {collapsed && (
          <button
            onClick={() => base44.auth.logout('/login')}
            className="w-full p-2 text-white/30 hover:text-white/70 transition-colors"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
}