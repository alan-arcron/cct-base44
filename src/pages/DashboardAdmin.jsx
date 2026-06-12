import React, { useMemo, useState } from 'react';
import PriorityActionModal from '@/components/admin/PriorityActionModal';
import { computeSLA, sortByPriority } from '@/lib/slaEngine';
import SLABadge from '@/components/workflow/SLABadge';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import {
  AlertCircle, Clock, Users, Building2, ChevronRight, FileText,
  AlertTriangle, Zap, UserPlus, FolderX, Activity
} from 'lucide-react';
import { differenceInDays, differenceInHours, format, startOfMonth } from 'date-fns';
import { Button } from '@/components/ui/button';
import CreateProjectModal from '@/components/admin/CreateProjectModal';
import CreateClientModal from '@/components/admin/CreateClientModal';
import AssignCRMTeamModal from '@/components/admin/AssignCRMTeamModal';

const ACTIVE_RESEARCH = ['research_in_progress', 'in_research_queue', 'in_research', 'pending_team_lead_review'];
const COMPLETED_RESEARCH = ['research_approved', 'ready_for_compliance'];
const SLA_DAYS = 5;
const OVERLOAD_THRESHOLD = 10;

const PRIORITY_CONFIG = {
  High: { color: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
  Medium: { color: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  Low: { color: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-400' },
};

function ageLabel(dateStr) {
  if (!dateStr) return '—';
  const hours = differenceInHours(new Date(), new Date(dateStr));
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function PriorityBadge({ level }) {
  const cfg = PRIORITY_CONFIG[level] || PRIORITY_CONFIG.Low;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {level}
    </span>
  );
}

function SectionHeader({ title, linkLabel, linkPath, navigate }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
      <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
      {linkLabel && (
        <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl(linkPath))}>
          {linkLabel} <ChevronRight className="w-3 h-3 ml-1" />
        </Button>
      )}
    </div>
  );
}

export default function DashboardAdmin() {
  const navigate = useNavigate();
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [showCreateClient, setShowCreateClient] = useState(false);
  const [priorityModal, setPriorityModal] = useState(null);
  const [dismissedKeys, setDismissedKeys] = useState(new Set());
  const [crmTeamModal, setCrmTeamModal] = useState(null);

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 300) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: async () => { try { return await base44.entities.User.list('-created_date', 200); } catch { return []; } } });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 200) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: organizationUsers = [] } = useQuery({ queryKey: ['organization_users'], queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200) });
  const { data: escalations = [] } = useQuery({ queryKey: ['escalation-events'], queryFn: () => base44.entities.AuditEvent.filter({ action: 'ESCALATED_TO_CRM' }) });

  const today = new Date();
  const monthStart = startOfMonth(today);
  const clients = organizations.filter(o => o.type === 'client');
  const internalUsers = allUsers.filter(u => ['crm', 'researcher', 'compliance', 'processing'].includes(u.role));
  const researchers = allUsers.filter(u => u.role === 'researcher');
  const crms = allUsers.filter(u => u.role === 'crm');
  const complianceUsers = allUsers.filter(u => ['compliance', 'processing'].includes(u.role));

  const getCRMForClient = (orgId) => {
    const ou = organizationUsers.find(x => x.organization_id === orgId && x.role === 'owner');
    return ou ? allUsers.find(u => u.id === ou.user_id) : null;
  };

  // ── Operational Priorities (Admin-owned tasks only) ──────────────────────
  const priorities = useMemo(() => {
    const items = [];

    // 1. Client Assignment Required
    clients.forEach(c => {
      if (!getCRMForClient(c.id)) {
        const key = `assign_crm_${c.id}`;
        items.push({
          key, priority: 'High', type: 'Client Assignment Required', entity: c.name,
          reason: 'No CRM assigned to this client', age: ageLabel(c.created_date),
          icon: Building2, actionLabel: 'Assign CRM',
          onAction: () => setPriorityModal({ actionType: 'assign_crm', entityData: { orgId: c.id, orgName: c.name }, key }),
        });
      }
    });

    // 2. Staff Assignment Required
    internalUsers.filter(u => u.role !== 'crm').forEach(u => {
      if (!u.assigned_crm_email) {
        const key = `assign_team_${u.id}`;
        items.push({
          key, priority: 'High', type: 'Staff Assignment Required',
          entity: u.full_name || u.email,
          reason: `${u.role.charAt(0).toUpperCase() + u.role.slice(1)} has no CRM/team assigned`,
          age: ageLabel(u.created_date), icon: UserPlus, actionLabel: 'Assign Team Lead',
          onAction: () => setPriorityModal({ actionType: 'assign_team', entityData: { userId: u.id, userName: u.full_name || u.email, userEmail: u.email, userRole: u.role, currentTeam: u.assigned_crm_name || null }, key }),
        });
      }
    });

    // 3. Unassigned Files
    allProjects.filter(p => !p.assigned_researcher && ACTIVE_RESEARCH.includes(p.workflow_status)).forEach(p => {
      const key = `assign_file_${p.id}`;
      items.push({
        key, priority: 'High', type: 'Unassigned File',
        entity: `${p.job_number ? p.job_number + ' — ' : ''}${p.name}`,
        reason: 'File in queue with no assigned researcher', age: ageLabel(p.created_date),
        icon: FolderX, actionLabel: 'Assign File',
        onAction: () => setPriorityModal({ actionType: 'assign_file', entityData: { projectId: p.id, projectName: `${p.job_number ? p.job_number + ' — ' : ''}${p.name}` }, key }),
      });
    });

    // 4. Project Setup Incomplete
    allProjects.filter(p => p.status === 'active').forEach(p => {
      const hasParties = allProjectParties.some(pp => pp.project_id === p.id);
      const missing = [];
      if (!p.state) missing.push('state');
      if (!hasParties) missing.push('parties');
      if (missing.length > 0) {
        items.push({
          priority: 'Medium', type: 'Project Setup Incomplete',
          entity: `${p.job_number ? p.job_number + ' — ' : ''}${p.name}`,
          reason: `Missing: ${missing.join(', ')}`, age: ageLabel(p.created_date),
          icon: FileText, actionLabel: 'Complete Setup',
          onAction: () => navigate(createPageUrl(`ProjectProfile?id=${p.id}`)),
        });
      }
    });

    // 5. Stalled Files
    allProjects.filter(p => ACTIVE_RESEARCH.includes(p.workflow_status)).forEach(p => {
      const daysStalled = differenceInDays(today, new Date(p.assigned_at || p.created_date));
      if (daysStalled >= SLA_DAYS) {
        items.push({
          priority: 'Medium', type: 'Stalled File',
          entity: `${p.job_number ? p.job_number + ' — ' : ''}${p.name}`,
          reason: `In "${p.workflow_status?.replace(/_/g, ' ')}" for ${daysStalled} days (SLA: ${SLA_DAYS}d)`,
          age: `${daysStalled}d stalled`, icon: Clock, actionLabel: 'Open File',
          onAction: () => navigate(createPageUrl(`ProjectProfile?id=${p.id}`)),
        });
      }
    });

    // 6. Capacity Issues
    researchers.forEach(r => {
      const active = allProjects.filter(p => p.assigned_researcher === r.email && ACTIVE_RESEARCH.includes(p.workflow_status)).length;
      if (active > OVERLOAD_THRESHOLD) {
        items.push({
          priority: 'Medium', type: 'Capacity Issue', entity: r.full_name || r.email,
          reason: `Researcher has ${active} active files (threshold: ${OVERLOAD_THRESHOLD})`,
          age: '—', icon: Activity, actionLabel: 'Manage Assignment',
          onAction: () => navigate(createPageUrl('AdminAssignmentCenter')),
        });
      }
    });
    crms.forEach(crm => {
      const teamMembers = internalUsers.filter(u => u.assigned_crm_email === crm.email);
      if (teamMembers.length === 0) {
        const key = `crm_no_team_${crm.id}`;
        items.push({
          key, priority: 'Low', type: 'Capacity Issue', entity: crm.full_name || crm.email,
          reason: 'CRM has no team members assigned', age: ageLabel(crm.created_date),
          icon: Users, actionLabel: 'Assign Team',
          onAction: () => setCrmTeamModal({ crmUser: crm, key }),
        });
      }
    });

    const order = { High: 0, Medium: 1, Low: 2 };
    return items.filter(item => !dismissedKeys.has(item.key)).sort((a, b) => order[a.priority] - order[b.priority]);
  }, [allProjects, allUsers, organizations, organizationUsers, allProjectParties, dismissedKeys]);

  // ── KPI counts ──────────────────────────────────────────────────────────
  const unassignedFiles = allProjects.filter(p => !p.assigned_researcher && ACTIVE_RESEARCH.includes(p.workflow_status));
  const unassignedClients = clients.filter(c => !getCRMForClient(c.id));
  // All CRM review types combined: pending_team_lead_review + escalations
  const escalatedProjectIds = new Set(escalations.map(e => e.entity_id));
  const allCRMReviews = allProjects.filter(p =>
    p.workflow_status === 'pending_team_lead_review' || escalatedProjectIds.has(p.id)
  );
  const overdueDeadlines = deadlines.filter(d => differenceInDays(new Date(d.due_date), today) < 0 && d.status !== 'completed');
  const stalledFiles = allProjects.filter(p =>
    ACTIVE_RESEARCH.includes(p.workflow_status) &&
    differenceInDays(today, new Date(p.assigned_at || p.created_date)) >= SLA_DAYS
  );

  // ── CRM widget data ──────────────────────────────────────────────────────
  const crmRows = useMemo(() => {
    return crms.map(crm => {
      const crmClientIds = organizationUsers.filter(ou => ou.role === 'owner' && ou.user_id === crm.id).map(ou => ou.organization_id);
      const crmClients = organizations.filter(o => crmClientIds.includes(o.id));
      const crmProjects = allProjects.filter(p => crmClientIds.includes(p.organization_id));
      const activeProjects = crmProjects.filter(p => p.status === 'active').length;
      const pendingApprovals = crmProjects.filter(p => p.workflow_status === 'pending_team_lead_review').length;
      const inResearch = crmProjects.filter(p => ACTIVE_RESEARCH.includes(p.workflow_status)).length;
      const escalationCount = escalations.filter(e => {
        const proj = allProjects.find(p => p.id === e.entity_id);
        return proj && crmClientIds.includes(proj.organization_id);
      }).length;
      const generalFileReviews = pendingApprovals + escalationCount;
      return { crm, crmClients, activeProjects, pendingApprovals, inResearch, generalFileReviews };
    });
  }, [crms, organizationUsers, organizations, allProjects, escalations]);

  // ── Research widget data ─────────────────────────────────────────────────
  const researchRows = useMemo(() => {
    return researchers.map(r => {
      const active = allProjects.filter(p => p.assigned_researcher === r.email && ACTIVE_RESEARCH.includes(p.workflow_status));
      const completed = allProjects.filter(p => p.assigned_researcher === r.email && COMPLETED_RESEARCH.includes(p.workflow_status));
      const completedMonth = completed.filter(p => p.updated_date && new Date(p.updated_date) >= monthStart);
      const rush = active.filter(p => {
        const pd = deadlines.filter(d => d.project_id === p.id && d.status !== 'completed');
        const next = pd.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
        return next && differenceInDays(new Date(next.due_date), today) <= 7;
      });
      const backlog = active.filter(p => p.workflow_status === 'pending_team_lead_review');
      const efficiency = completed.length + active.length > 0
        ? Math.round((completed.length / (completed.length + active.length)) * 100) : 0;
      return { user: r, active: active.length, rush: rush.length, completed: completed.length, completedMonth: completedMonth.length, efficiency, backlog: backlog.length };
    }).sort((a, b) => b.active - a.active);
  }, [researchers, allProjects, deadlines]);

  // ── Compliance widget data ───────────────────────────────────────────────
  const complianceRows = useMemo(() => {
    return complianceUsers.map(u => {
      // Use audit events as a proxy for compliance activity
      const active = allProjects.filter(p => ACTIVE_RESEARCH.includes(p.workflow_status)).length;
      return { user: u };
    });
  }, [complianceUsers]);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Operations Control Center</h1>
          <p className="text-xs text-gray-400">Assignment gaps · onboarding · workflow bottlenecks · staffing</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setShowCreateClient(true)} variant="outline">+ New Client</Button>
          <Button size="sm" onClick={() => setShowCreateProject(true)} className="bg-purple-600 hover:bg-purple-700 text-white">+ New Project</Button>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-purple-50 text-purple-700 border-purple-200">Admin</span>
        </div>
      </div>

      <CreateProjectModal open={showCreateProject} onOpenChange={setShowCreateProject} />
      <CreateClientModal open={showCreateClient} onOpenChange={setShowCreateClient} />
      {crmTeamModal && (
        <AssignCRMTeamModal
          open={!!crmTeamModal}
          onClose={() => setCrmTeamModal(null)}
          onDismiss={() => {
            if (crmTeamModal?.key) setDismissedKeys(prev => new Set([...prev, crmTeamModal.key]));
            setCrmTeamModal(null);
          }}
          crmUser={crmTeamModal.crmUser}
          allUsers={allUsers}
          allProjects={allProjects}
        />
      )}
      {priorityModal && (
        <PriorityActionModal
          open={!!priorityModal}
          onClose={() => setPriorityModal(null)}
          onDismiss={() => {
            if (priorityModal?.key) setDismissedKeys(prev => new Set([...prev, priorityModal.key]));
          }}
          actionType={priorityModal.actionType}
          entityData={priorityModal.entityData}
          allUsers={allUsers}
        />
      )}

      <div className="p-8 max-w-[1600px]">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
          {[
            { label: 'Open Priorities', value: priorities.length, color: priorities.length > 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-200 text-gray-500', icon: AlertCircle },
            { label: 'Unassigned Files', value: unassignedFiles.length, color: unassignedFiles.length > 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-200 text-gray-500', icon: FolderX },
            { label: 'Unassigned Clients', value: unassignedClients.length, color: unassignedClients.length > 0 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-gray-50 border-gray-200 text-gray-500', icon: Building2 },
            { label: 'CRM Review Queue', value: allCRMReviews.length, color: allCRMReviews.length > 0 ? 'bg-orange-50 border-orange-200 text-orange-700' : 'bg-gray-50 border-gray-200 text-gray-500', icon: FileText },
            { label: 'Stalled Files', value: stalledFiles.length, color: stalledFiles.length > 0 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-gray-50 border-gray-200 text-gray-500', icon: Clock },
            { label: 'Overdue Deadlines', value: overdueDeadlines.length, color: overdueDeadlines.length > 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-200 text-gray-500', icon: AlertTriangle },
          ].map(s => (
            <div key={s.label} className={`${s.color} border rounded-xl p-4`}>
              <div className="flex items-center gap-2 mb-1">
                <s.icon className="w-4 h-4" />
                <p className="text-[10px] font-medium uppercase tracking-wide leading-tight">{s.label}</p>
              </div>
              <p className="text-2xl font-bold">{s.value}</p>
            </div>
          ))}
        </div>

        {/* ── Operational Priorities ── */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-6">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Zap className="w-4 h-4 text-red-500" /> Operational Priorities
            </h3>
            <span className="text-xs text-gray-400">{priorities.length} item{priorities.length !== 1 ? 's' : ''} requiring action</span>
          </div>
          {priorities.length === 0 ? (
            <div className="py-10 text-center">
              <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-2">
                <span className="text-green-500 text-lg">✓</span>
              </div>
              <p className="text-sm font-medium text-gray-500">No active priorities</p>
              <p className="text-xs text-gray-400 mt-1">All assignments, onboarding, and workflows are up to date.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50 max-h-[400px] overflow-y-auto">
              <div className="grid grid-cols-12 gap-2 px-5 py-2 bg-gray-50 border-b border-gray-100">
                {['Priority', 'Issue Type', 'Entity', 'Reason', 'Age', 'Action'].map((h, i) => (
                  <p key={h} className={`text-[10px] font-semibold text-gray-400 uppercase tracking-wide ${
                    i === 0 ? 'col-span-1' : i === 1 ? 'col-span-2' : i === 2 ? 'col-span-2' : i === 3 ? 'col-span-4' : i === 4 ? 'col-span-1' : 'col-span-2 text-right'
                  }`}>{h}</p>
                ))}
              </div>
              {priorities.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 px-5 py-3 items-center hover:bg-gray-50/70 transition-colors">
                    <div className="col-span-1"><PriorityBadge level={item.priority} /></div>
                    <div className="col-span-2 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                      <span className="text-xs font-medium text-gray-700 leading-tight">{item.type}</span>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs font-semibold text-gray-900 truncate" title={item.entity}>{item.entity}</p>
                    </div>
                    <div className="col-span-4">
                      <p className="text-xs text-gray-500 leading-tight">{item.reason}</p>
                    </div>
                    <div className="col-span-1">
                      <p className="text-[10px] text-gray-400 font-medium">{item.age}</p>
                    </div>
                    <div className="col-span-2 flex justify-end">
                      <button onClick={item.onAction} className="text-xs px-3 py-1.5 bg-gray-900 hover:bg-gray-700 text-white rounded-lg font-medium whitespace-nowrap transition-colors">
                        {item.actionLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── SLA Oversight Strip ── */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-6">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> SLA Oversight — At Risk Files
            </h3>
            <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('WorkflowQueue'))}>
              View All <ChevronRight className="w-3 h-3 ml-1" />
            </Button>
          </div>
          {(() => {
            const atRisk = sortByPriority(
              allProjects.filter(p => {
                if (!p.workflow_status || p.workflow_status === 'completed') return false;
                const sla = computeSLA(p);
                return ['critical','overdue','due_soon'].includes(sla.severity);
              })
            ).slice(0, 8);
            return atRisk.length === 0 ? (
              <div className="px-5 py-6 text-center">
                <p className="text-sm text-gray-400">✓ No at-risk files — all queues within SLA</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {atRisk.map(p => {
                  const org = organizations.find(o => o.id === p.organization_id);
                  const sla = computeSLA(p);
                  return (
                    <div key={p.id} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <SLABadge project={p} showTime={true} />
                        {p.job_number && <span className="font-mono text-xs text-gray-500">{p.job_number}</span>}
                        <button onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))} className="text-sm font-medium text-gray-800 hover:text-purple-700 hover:underline truncate">{p.name}</button>
                        {org && <span className="text-xs text-gray-400 truncate">· {org.name}</span>}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          {'in_research':'bg-purple-50 text-purple-700 border-purple-200','pending_crm_review':'bg-orange-50 text-orange-700 border-orange-200','in_compliance':'bg-indigo-50 text-indigo-700 border-indigo-200','pending_client_review':'bg-sky-50 text-sky-700 border-sky-200'}[p.workflow_status] || 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}>{p.workflow_status?.replace(/_/g,' ')}</span>
                        <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))} className="h-7 text-xs">Open</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* ── 3 Role Widgets Row ── */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" /> Upcoming Deadlines
            </h3>
            <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('AdminComplianceReview'))}>
              View All <ChevronRight className="w-3 h-3 ml-1" />
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-gray-50 max-h-[260px] overflow-y-auto">
            {deadlines.filter(d => {
              const diff = differenceInDays(new Date(d.due_date), today);
              return diff >= 0 && diff <= 14 && d.status !== 'completed';
            }).length === 0 ? (
              <p className="px-5 py-6 text-sm text-center text-gray-400 col-span-3">No upcoming deadlines in the next 14 days</p>
            ) : (
              deadlines.filter(d => {
                const diff = differenceInDays(new Date(d.due_date), today);
                return diff >= 0 && diff <= 14 && d.status !== 'completed';
              }).slice(0, 12).map(d => {
                const daysLeft = differenceInDays(new Date(d.due_date), today);
                const project = allProjects.find(p => p.id === d.project_id);
                return (
                  <div key={d.id} className="px-5 py-3 hover:bg-gray-50 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-gray-700 capitalize">{d.type?.replace(/_/g, ' ')}</p>
                      {project && (
                        <button onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))} className="text-[10px] text-gray-400 hover:text-purple-700 hover:underline truncate block">
                          {project.job_number ? `${project.job_number} — ` : ''}{project.name}
                        </button>
                      )}
                      <p className="text-[10px] text-gray-400">{format(new Date(d.due_date), 'MMM d, yyyy')}</p>
                    </div>
                    <span className={`flex-shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      daysLeft <= 3 ? 'bg-red-50 text-red-600' : daysLeft <= 7 ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'
                    }`}>{daysLeft}d</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}