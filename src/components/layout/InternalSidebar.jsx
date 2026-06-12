import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  LayoutDashboard, Search, FolderKanban, ShieldCheck,
  TrendingDown, Scale, Users, Settings, Menu, X, Eye, LogOut,
  FileCheck, FileText, Building2, ChevronDown, ChevronRight,
  Landmark, ClipboardList, Activity, Inbox, BookOpen, Wrench, BarChart3, DollarSign
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { roleLabel, roleBadgeColor, canonicalRole } from '@/lib/rbac';
import { getGroupedNavItems, getAgencyTypeLabel, getAgencyType } from '@/lib/agencyModules';

const ICON_MAP = {
  dashboard: LayoutDashboard,
  projects: FolderKanban,
  parties: Users,
  compliance: ShieldCheck,
  collections: TrendingDown,
  accounting: FileCheck,
  legal: Scale,
  admin: Settings,
  // sub-items
  client_management: Building2,
  workflow_queue: ClipboardList,
  assignment_center: Users,
  activity_log: Activity,
  admin_reports: BarChart3,
  reporting: ShieldCheck,
  processing_queue: Wrench,
  county_library: Landmark,
  compliance_library: BookOpen,
  research_toolkit: Search,
  my_clients: Users,
  escalations: Inbox,
  approvals: FileCheck,
  mailing: FileText,
  team_performance: Users,
  agency_accounting: DollarSign,
};

function NavItem({ item, collapsed, isActive }) {
  const navigate = useNavigate();
  const Icon = ICON_MAP[item.key] || FolderKanban;
  const active = isActive(item.page);

  return (
    <button
      onClick={() => navigate(createPageUrl(item.page))}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
        collapsed ? 'justify-center' : ''
      } ${active
        ? 'bg-[#7C3AED]/10 text-[#7C3AED] font-semibold'
        : 'hover:bg-gray-100 text-gray-600 hover:text-[#7C3AED]'
      }`}
      title={collapsed ? item.label : ''}
    >
      <Icon className="w-4 h-4 flex-shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </button>
  );
}

function NavGroup({ group, collapsed, isActive, defaultOpen }) {
  const location = useLocation();
  // Auto-expand if any child is active
  const hasActiveChild = group.items.some(i => location.pathname === `/${i.page}` || location.pathname === `/${i.page}/`);
  const [open, setOpen] = useState(defaultOpen || hasActiveChild);
  const GroupIcon = ICON_MAP[group.key] || FolderKanban;

  if (collapsed) {
    // In collapsed mode, just show the group icon (no dropdown)
    return (
      <div className="mb-1">
        <button
          className={`w-full flex items-center justify-center px-3 py-2.5 rounded-lg text-sm transition-colors ${
            hasActiveChild ? 'bg-[#7C3AED]/10 text-[#7C3AED]' : 'text-gray-400 hover:bg-gray-100'
          }`}
          title={group.label}
        >
          <GroupIcon className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="mb-1">
      <button
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
          hasActiveChild ? 'text-[#7C3AED] font-semibold' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
        }`}
      >
        <GroupIcon className="w-4 h-4 flex-shrink-0" />
        <span className="flex-1 text-left truncate">{group.label}</span>
        {open
          ? <ChevronDown className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
          : <ChevronRight className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
        }
      </button>

      {open && (
        <div className="ml-4 pl-3 border-l border-gray-100 mt-0.5 space-y-0.5">
          {group.items.map(item => {
            const Icon = ICON_MAP[item.key] || FolderKanban;
            const active = isActive(item.page);
            return (
              <NavItem key={item.key} item={item} collapsed={false} isActive={isActive} />
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function InternalSidebar({ collapsed, setCollapsed, user, viewState, enabledModules = [] }) {
  const location = useLocation();
  const { currentView, toggleView } = viewState || {};
  const canSwitchView = false;

  const navGroups = getGroupedNavItems(user, enabledModules);
  const agencyType = getAgencyType(enabledModules);
  const agencyTypeLabel = getAgencyTypeLabel(agencyType);

  const handleLogout = () => base44.auth.logout('/login');

  const isActive = (page) =>
    location.pathname === `/${page}` || location.pathname === `/${page}/`;

  return (
    <div className={`fixed left-0 top-0 h-screen bg-white border-r border-gray-200 transition-all duration-300 z-40 flex flex-col ${
      collapsed ? 'w-[72px]' : 'w-[260px]'
    }`}>
      {/* Header */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-gray-200 flex-shrink-0">
        {!collapsed && (
          <div className="min-w-0">
            <span className="text-sm font-bold text-[#7C3AED]">CCT Portal</span>
            {user && (
              <span className={`inline-flex items-center ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${roleBadgeColor(user.role)}`}>
                {roleLabel(user.role)}
              </span>
            )}
            {agencyType !== 'cct_complete' && (
              <div className="text-[9px] text-gray-400 mt-0.5 truncate">{agencyTypeLabel}</div>
            )}
          </div>
        )}
        <button onClick={() => setCollapsed(!collapsed)} className="p-1.5 hover:bg-gray-100 rounded ml-auto flex-shrink-0">
          {collapsed ? <Menu className="w-4 h-4 text-gray-500" /> : <X className="w-4 h-4 text-gray-500" />}
        </button>
      </div>

      {/* Collapsed user avatar */}
      {collapsed && user && (
        <div className="flex justify-center py-3 border-b border-gray-100 flex-shrink-0">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${roleBadgeColor(user.role)}`}>
            {(user.full_name || user.email)?.[0]?.toUpperCase()}
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {navGroups.map(entry => {
          if (entry.type === 'group') {
            return (
              <NavGroup
                key={entry.key}
                group={entry}
                collapsed={collapsed}
                isActive={isActive}
                defaultOpen={false}
              />
            );
          }
          return (
            <div key={entry.key} className="mb-1">
              <NavItem item={entry} collapsed={collapsed} isActive={isActive} />
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 p-3 space-y-1 flex-shrink-0">
        {!collapsed && user && (
          <div className="px-3 py-2 mb-1">
            <p className="text-xs font-semibold text-gray-700 truncate">{user.full_name || user.email}</p>
            <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
          </div>
        )}

        <button
          onClick={handleLogout}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-gray-500 hover:bg-red-50 hover:text-red-500 transition-colors ${
            collapsed ? 'justify-center' : ''
          }`}
          title={collapsed ? 'Logout' : ''}
        >
          <LogOut className="w-3.5 h-3.5 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
}