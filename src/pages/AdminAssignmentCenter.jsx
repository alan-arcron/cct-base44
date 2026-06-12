import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAgencyScope } from '@/lib/agencyScope';
import { Users, UserCheck, Search, ChevronRight, AlertTriangle, Briefcase, Filter } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { differenceInDays } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { Input } from '@/components/ui/input';
import UserDetailPanel from '@/components/admin/UserDetailPanel';

const ACTIVE_RESEARCH = ['research_in_progress', 'in_research_queue', 'in_research', 'pending_team_lead_review'];
const COMPLETED_RESEARCH = ['research_approved', 'ready_for_compliance'];

const ROLE_GROUPS = [
  { label: 'CRM / Team Lead', roles: ['crm'], color: 'teal', icon: UserCheck },
  { label: 'Research', roles: ['researcher'], color: 'purple', icon: Search },
  { label: 'Compliance', roles: ['compliance', 'processing'], color: 'blue', icon: Briefcase },
  { label: 'Admin', roles: ['admin'], color: 'gray', icon: Users },
  { label: 'Master Admin', roles: ['master_admin'], color: 'gray', icon: Users },
];

const COLOR = {
  teal: { header: 'bg-teal-50 border-teal-200 text-teal-700' },
  purple: { header: 'bg-purple-50 border-purple-200 text-purple-700' },
  blue: { header: 'bg-blue-50 border-blue-200 text-blue-700' },
  gray: { header: 'bg-gray-50 border-gray-200 text-gray-700' },
};

function KpiCell({ label, value, color = 'text-gray-900' }) {
  return (
    <div className="bg-gray-50 rounded-lg px-3 py-2 text-center">
      <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide mb-1 leading-tight">{label}</p>
      <p className={`text-base font-bold ${color}`}>{value}</p>
    </div>
  );
}

function UserCard({ user, onOpen, allProjects, deadlines, orgUsers, organizations, auditEvents }) {
  const role = user.role;
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const isResearcher = role === 'researcher';
  const isCRM = role === 'crm';
  const isCompliance = role === 'compliance' || role === 'processing';

  // Researcher metrics
  const activeFiles = allProjects.filter(p =>
    p.assigned_researcher === user.email && ACTIVE_RESEARCH.includes(p.workflow_status)
  );
  const completedFiles = allProjects.filter(p =>
    p.assigned_researcher === user.email && COMPLETED_RESEARCH.includes(p.workflow_status)
  );
  const thisMonthFiles = completedFiles.filter(p => p.updated_date && new Date(p.updated_date) >= monthStart);
  const pendingReview = allProjects.filter(p =>
    p.assigned_researcher === user.email && p.workflow_status === 'pending_team_lead_review'
  );
  const rushFiles = activeFiles.filter(p => {
    const pd = deadlines.filter(d => d.project_id === p.id && d.status !== 'completed');
    const next = pd.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
    return next && differenceInDays(new Date(next.due_date), now) <= 7;
  });
  const efficiencyPct = completedFiles.length + activeFiles.length > 0
    ? Math.round((completedFiles.length / (completedFiles.length + activeFiles.length)) * 100)
    : 0;

  // CRM metrics
  const crmClientIds = orgUsers
    .filter(ou => ou.role === 'owner' && ou.user_id === user.id)
    .map(ou => ou.organization_id);
  const crmClients = organizations.filter(o => crmClientIds.includes(o.id));
  const crmActiveProjects = allProjects.filter(p => crmClientIds.includes(p.organization_id) && p.status === 'active');
  const crmPendingApprovals = allProjects.filter(p => crmClientIds.includes(p.organization_id) && p.workflow_status === 'pending_team_lead_review');
  const crmInResearch = allProjects.filter(p => crmClientIds.includes(p.organization_id) && ACTIVE_RESEARCH.includes(p.workflow_status));
  const crmEscalations = (auditEvents || []).filter(e => {
    const proj = allProjects.find(p => p.id === e.entity_id);
    return proj && crmClientIds.includes(proj.organization_id);
  });

  const workloadLabel = activeFiles.length === 0 ? 'Available' :
    activeFiles.length <= 5 ? 'Normal' :
    activeFiles.length <= 10 ? 'Moderate' : 'Heavy';
  const workloadColor = activeFiles.length === 0 ? 'bg-green-50 text-green-700 border-green-200' :
    activeFiles.length <= 5 ? 'bg-blue-50 text-blue-700 border-blue-200' :
    activeFiles.length <= 10 ? 'bg-amber-50 text-amber-700 border-amber-200' :
    'bg-red-50 text-red-700 border-red-200';

  return (
    <div
      className="p-5 hover:bg-gray-50/60 cursor-pointer border-b border-gray-100 last:border-0 transition-colors"
      onClick={() => onOpen(user)}
    >
      {/* Identity row */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-bold text-gray-500">
              {(user.full_name || user.email || '?')[0].toUpperCase()}
            </span>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900">{user.full_name || user.email}</p>
            <p className="text-xs text-gray-400">{user.email}</p>
            {isResearcher && user.assigned_crm_name && (
              <p className="text-[10px] text-teal-600 font-medium mt-0.5">Team: {user.assigned_crm_name}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isResearcher && (
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${workloadColor}`}>
              {workloadLabel}
            </span>
          )}
          <ChevronRight className="w-4 h-4 text-gray-300" />
        </div>
      </div>

      {/* KPI Grid */}
      {isResearcher && (
        <div className="grid grid-cols-6 gap-2">
          <KpiCell label="Active" value={activeFiles.length}
            color={activeFiles.length >= 10 ? 'text-red-600' : activeFiles.length >= 5 ? 'text-amber-600' : 'text-gray-900'} />
          <KpiCell label="Rush" value={rushFiles.length}
            color={rushFiles.length > 0 ? 'text-red-600' : 'text-gray-400'} />
          <KpiCell label="Completed" value={completedFiles.length} color="text-teal-700" />
          <KpiCell label="This Month" value={thisMonthFiles.length} color="text-teal-600" />
          <KpiCell label="Efficiency" value={`${efficiencyPct}%`}
            color={efficiencyPct >= 70 ? 'text-green-600' : efficiencyPct >= 40 ? 'text-amber-600' : 'text-gray-500'} />
          <KpiCell label="Backlog" value={pendingReview.length}
            color={pendingReview.length > 0 ? 'text-orange-600' : 'text-gray-400'} />
        </div>
      )}

      {isCRM && (
        <div className="grid grid-cols-5 gap-2">
          <KpiCell label="Clients" value={crmClients.length} />
          <KpiCell label="Active Files" value={crmActiveProjects.length} />
          <KpiCell label="In Research" value={crmInResearch.length} color="text-purple-600" />
          <KpiCell label="Approvals" value={crmPendingApprovals.length}
            color={crmPendingApprovals.length > 0 ? 'text-orange-600' : 'text-gray-400'} />
          <KpiCell label="Escalations" value={crmEscalations.length}
            color={crmEscalations.length > 0 ? 'text-red-600' : 'text-gray-400'} />
        </div>
      )}

      {isCompliance && (
        <div className="grid grid-cols-3 gap-2">
          <KpiCell label="Role" value={role?.toUpperCase()} />
          <KpiCell label="Active" value="—" />
          <KpiCell label="Completed" value="—" />
        </div>
      )}
    </div>
  );
}

export default function AdminAssignmentCenter() {
  const { user: currentUser } = useCurrentUser();
  const { clientOrgIds, agencyId } = useAgencyScope();
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [roleFilter, setRoleFilter] = useState('all');
  const [assignmentFilter, setAssignmentFilter] = useState('all');
  const [capacityFilter, setCapacityFilter] = useState('all');
  const [crmFilter, setCrmFilter] = useState('all');

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 300) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 200) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: orgUsers = [] } = useQuery({ queryKey: ['organization_users'], queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200) });
  const { data: auditEvents = [] } = useQuery({ queryKey: ['escalation-events'], queryFn: () => base44.entities.AuditEvent.filter({ action: 'ESCALATED_TO_CRM' }) });

  // Scope projects to this agency's client orgs
  const scopedProjects = clientOrgIds.length > 0
    ? allProjects.filter(p => clientOrgIds.includes(p.organization_id))
    : allProjects;

  const internalUsers = allUsers.filter(u => ['crm', 'researcher', 'compliance', 'processing', 'admin', 'master_admin'].includes(u.role));
  const unassignedStaff = internalUsers.filter(u => !['crm', 'admin', 'master_admin'].includes(u.role) && !u.assigned_crm_email);

  const crms = allUsers.filter(u => u.role === 'crm');

  const getActiveFiles = (email) =>
    allProjects.filter(p => p.assigned_researcher === email && ACTIVE_RESEARCH.includes(p.workflow_status)).length;

  const getCapacityStatus = (u) => {
    if (!['researcher'].includes(u.role)) return 'n/a';
    const active = getActiveFiles(u.email);
    if (active === 0) return 'available';
    if (active <= 10) return 'busy';
    return 'overloaded';
  };

  const filteredUsers = internalUsers.filter(u => {
    if (search) {
      const q = search.toLowerCase();
      if (!(u.full_name || '').toLowerCase().includes(q) && !(u.email || '').toLowerCase().includes(q)) return false;
    }
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (assignmentFilter === 'assigned' && !u.assigned_crm_email) return false;
    if (assignmentFilter === 'unassigned' && u.assigned_crm_email) return false;
    if (capacityFilter !== 'all') {
      const cap = getCapacityStatus(u);
      if (cap !== capacityFilter) return false;
    }
    if (crmFilter !== 'all' && u.assigned_crm_email !== crmFilter) return false;
    return true;
  });

  const researchers = allUsers.filter(u => u.role === 'researcher');

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Assignment Center</h1>
          <p className="text-xs text-gray-400">Team operations hub — users, assignments, workloads, KPIs</p>
        </div>
      </div>

      <div className="p-8 max-w-[1200px]">
        {/* Top stats */}
        <div className="grid grid-cols-5 gap-4 mb-6">
          {[
            { label: 'Internal Users', value: internalUsers.length, icon: Users, color: 'text-gray-700' },
            { label: 'CRM / Team Leads', value: crms.length, icon: UserCheck, color: 'text-teal-700' },
            { label: 'Researchers', value: researchers.length, icon: Search, color: 'text-purple-700' },
            { label: 'Compliance', value: allUsers.filter(u => ['compliance','processing'].includes(u.role)).length, icon: Briefcase, color: 'text-blue-700' },
            { label: 'Unassigned Staff', value: unassignedStaff.length, icon: AlertTriangle, color: unassignedStaff.length > 0 ? 'text-red-600' : 'text-gray-400' },
          ].map(s => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <s.icon className={`w-4 h-4 ${s.color}`} />
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{s.label}</p>
              </div>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Search + Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6 space-y-3">
          <div className="flex items-center gap-3">
            <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <Input
              placeholder="Search users by name or email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="border-0 p-0 h-auto shadow-none focus-visible:ring-0 text-sm flex-1"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-gray-100">
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <Filter className="w-3.5 h-3.5" />
              <span className="font-medium">Filter by:</span>
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-36 h-7 text-xs"><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="crm">CRM</SelectItem>
                <SelectItem value="researcher">Researcher</SelectItem>
                <SelectItem value="compliance">Compliance</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="master_admin">Master Admin</SelectItem>
              </SelectContent>
            </Select>
            <Select value={assignmentFilter} onValueChange={setAssignmentFilter}>
              <SelectTrigger className="w-44 h-7 text-xs"><SelectValue placeholder="Assignment Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignments</SelectItem>
                <SelectItem value="assigned">Assigned to CRM</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
              </SelectContent>
            </Select>
            <Select value={capacityFilter} onValueChange={setCapacityFilter}>
              <SelectTrigger className="w-40 h-7 text-xs"><SelectValue placeholder="Capacity Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Capacity</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="busy">Busy</SelectItem>
                <SelectItem value="overloaded">Overloaded</SelectItem>
              </SelectContent>
            </Select>
            <Select value={crmFilter} onValueChange={setCrmFilter}>
              <SelectTrigger className="w-44 h-7 text-xs"><SelectValue placeholder="Team / CRM" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Teams</SelectItem>
                {crms.map(c => (
                  <SelectItem key={c.email} value={c.email}>{c.full_name || c.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(roleFilter !== 'all' || assignmentFilter !== 'all' || capacityFilter !== 'all' || crmFilter !== 'all' || search) && (
              <button
                onClick={() => { setRoleFilter('all'); setAssignmentFilter('all'); setCapacityFilter('all'); setCrmFilter('all'); setSearch(''); }}
                className="text-xs text-gray-400 hover:text-gray-700 underline underline-offset-2"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Role Groups */}
        <div className="space-y-6">
          {ROLE_GROUPS.map(group => {
            const groupUsers = filteredUsers.filter(u => group.roles.includes(u.role));
            if (groupUsers.length === 0 && !search && roleFilter === 'all') return null;
            const c = COLOR[group.color];
            const Icon = group.icon;
            return (
              <div key={group.label} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className={`flex items-center gap-2 px-5 py-3 border-b ${c.header}`}>
                  <Icon className="w-4 h-4" />
                  <h3 className="text-sm font-semibold">{group.label}</h3>
                  <span className="ml-auto text-xs font-bold">{groupUsers.length} users</span>
                </div>
                {groupUsers.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-sm text-gray-400">No users found</p>
                  </div>
                ) : (
                  <div>
                    {groupUsers.map(u => (
                       <UserCard
                         key={u.id}
                         user={u}
                         onOpen={setSelectedUser}
                         allProjects={scopedProjects}
                         deadlines={deadlines}
                         orgUsers={orgUsers}
                         organizations={organizations}
                         auditEvents={auditEvents}
                       />
                     ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {selectedUser && (
        <UserDetailPanel
          selectedUser={selectedUser}
          allUsers={allUsers}
          allProjects={allProjects}
          organizations={organizations}
          deadlines={deadlines}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </div>
  );
}