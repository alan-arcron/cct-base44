import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { useAgencyScope } from '@/lib/agencyScope';
import { WORKFLOW_STATUSES, CRM_REVIEW_TAGS, getStatusConfig } from '@/lib/workflowStatuses';
import { sortByPriority, computeSLA, getPriorityLabel, formatSLATime } from '@/lib/slaEngine';
import WorkflowStatusBadge from '@/components/workflow/WorkflowStatusBadge';
import WorkflowTransitionModal from '@/components/workflow/WorkflowTransitionModal';
import SLABadge from '@/components/workflow/SLABadge';
import { Search, ChevronRight, ArrowRight, Filter, Zap, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, differenceInDays } from 'date-fns';
import { Input } from '@/components/ui/input';
import CompletedFilesSection from '@/components/researcher/CompletedFilesSection';

// Which workflow statuses each role sees in their queue
const ROLE_QUEUES = {
  researcher: ['in_research'],
  crm: ['pending_crm_review', 'ready_to_mail', 'mailed', 'mailing_canceled'],
  compliance: ['in_compliance', 'pending_client_review', 'compliance_post_signature', 'submitted_for_recording', 'recording_complete'],
  processing: ['in_compliance', 'pending_client_review', 'compliance_post_signature', 'submitted_for_recording', 'recording_complete'],
  admin: Object.keys(WORKFLOW_STATUSES),
  master_admin: Object.keys(WORKFLOW_STATUSES),
  client_admin: ['client_document_creation', 'pending_client_review'],
  client_user: ['client_document_creation', 'pending_client_review'],
};

const PRIORITY_SORT_ORDER = ['critical', 'overdue', 'rush', 'due_soon', 'on_track', 'tracking'];

function PriorityChip({ project }) {
  const p = getPriorityLabel(project);
  if (!p) return null;
  return (
    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${p.color}`}>{p.label}</span>
  );
}

function ProjectRow({ project, org, onTransition }) {
  const navigate = useNavigate();
  const sla = computeSLA(project);

  return (
    <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-50 last:border-0 hover:bg-gray-50/60 transition-colors">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          {project.is_rush && (
            <span className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
              <Zap className="w-2.5 h-2.5" /> RUSH
            </span>
          )}
          {project.job_number && (
            <span className="font-mono text-xs font-bold text-gray-600">{project.job_number}</span>
          )}
          <button
            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
            className="text-sm font-semibold text-gray-900 hover:text-purple-700 hover:underline truncate max-w-[200px]"
          >
            {project.name}
          </button>
          <WorkflowStatusBadge status={project.workflow_status} reviewTag={project.crm_review_tag} />
          <PriorityChip project={project} />
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400 flex-wrap">
          {org && <span>{org.name}</span>}
          {project.state && <><span>·</span><span>{project.state}</span></>}
          {project.assigned_researcher_name && <><span>·</span><span className="text-purple-600">{project.assigned_researcher_name}</span></>}
        </div>
      </div>

      {/* SLA indicator */}
      <div className="flex-shrink-0">
        <SLABadge project={project} showTime={true} />
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}>
          Open <ChevronRight className="w-3 h-3 ml-0.5" />
        </Button>
        <Button size="sm" variant="outline" onClick={() => onTransition(project)} className="text-xs">
          Move <ArrowRight className="w-3 h-3 ml-0.5" />
        </Button>
      </div>
    </div>
  );
}

function QueueSection({ label, statusKeys, projects, organizations, onTransition, statusFilter }) {
  const filtered = sortByPriority(
    projects.filter(p => {
      if (statusFilter && statusFilter !== 'all' && p.workflow_status !== statusFilter) return false;
      return statusKeys.includes(p.workflow_status);
    })
  );
  if (filtered.length === 0) return null;

  const cfg = getStatusConfig(statusKeys[0]);
  const criticalCount = filtered.filter(p => {
    const s = computeSLA(p); return s.severity === 'critical' || s.severity === 'overdue';
  }).length;

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-4">
      <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-gray-800">{label}</h3>
          <span className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{filtered.length}</span>
          {criticalCount > 0 && (
            <span className="text-[10px] font-bold bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 rounded-full">
              {criticalCount} overdue/critical
            </span>
          )}
        </div>
        <div className="flex gap-1 flex-wrap justify-end">
          {statusKeys.map(s => (
            <span key={s} className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${getStatusConfig(s).color}`}>
              {getStatusConfig(s).label} ({projects.filter(p => p.workflow_status === s).length})
            </span>
          ))}
        </div>
      </div>
      <div>
        {filtered.map(p => (
          <ProjectRow
            key={p.id}
            project={p}
            org={organizations.find(o => o.id === p.organization_id)}
            onTransition={onTransition}
          />
        ))}
      </div>
    </div>
  );
}

export default function WorkflowQueue() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const { clientOrgIds, isReady } = useAgencyScope();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [slaFilter, setSlaFilter] = useState('all');
  const [foiaFilter, setFoiaFilter] = useState(false);
  const [transitionProject, setTransitionProject] = useState(null);
  const [activeTab, setActiveTab] = useState('queue');

  const { data: allProjects = [], refetch } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 300),
  });
  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });
  const { data: orgUsers = [] } = useQuery({
    queryKey: ['organization_users'],
    queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200),
  });
  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 500),
    enabled: user?.role === 'researcher',
  });
  const { data: allProjectParties = [] } = useQuery({
    queryKey: ['all_project_parties'],
    queryFn: () => base44.entities.ProjectParty.list('-created_date', 500),
    enabled: user?.role === 'researcher',
  });

  if (!user) return null;

  const role = user.role;
  const myStatuses = ROLE_QUEUES[role] || Object.keys(WORKFLOW_STATUSES);

  const isCRM = role === 'crm';
  const myClientIds = isCRM
    ? orgUsers.filter(ou => ou.role === 'owner' && ou.user_id === user.id).map(ou => ou.organization_id)
    : null;
  const isResearcher = role === 'researcher';

  const visibleProjects = allProjects.filter(p => {
    // Agency scope: only show projects belonging to this agency's client orgs
    if (clientOrgIds.length > 0 && !clientOrgIds.includes(p.organization_id)) return false;
    if (!myStatuses.includes(p.workflow_status)) return false;
    if (isCRM && myClientIds && myClientIds.length > 0 && !myClientIds.includes(p.organization_id)) return false;
    if (isResearcher && p.assigned_researcher !== user.email) return false;
    if (search) {
      const q = search.toLowerCase();
      const org = organizations.find(o => o.id === p.organization_id);
      if (!(p.job_number || '').toLowerCase().includes(q) &&
          !(p.name || '').toLowerCase().includes(q) &&
          !(org?.name || '').toLowerCase().includes(q)) return false;
    }
    if (tagFilter !== 'all' && p.crm_review_tag !== tagFilter) return false;
    if (foiaFilter && p.bond_info_status !== 'foia_requested') return false;
    if (slaFilter !== 'all') {
      const sla = computeSLA(p);
      if (slaFilter === 'overdue_critical' && !['overdue', 'critical'].includes(sla.severity)) return false;
      if (slaFilter === 'due_soon' && sla.severity !== 'due_soon') return false;
      if (slaFilter === 'rush' && !p.is_rush) return false;
    }
    return true;
  });

  const sections = [
    { key: 'research',      label: 'Research Queue',         statuses: ['in_research'] },
    { key: 'crm_review',   label: 'CRM Review Queue',       statuses: ['pending_crm_review'] },
    { key: 'client_doc',   label: 'Client Document Creation', statuses: ['client_document_creation'] },
    { key: 'mailing',      label: 'Mailing Queue',          statuses: ['ready_to_mail', 'mailed', 'mailing_canceled'] },
    { key: 'compliance',   label: 'Compliance Queue',       statuses: ['in_compliance', 'compliance_post_signature', 'submitted_for_recording', 'recording_complete'] },
    { key: 'client_review', label: 'Pending Client Review', statuses: ['pending_client_review'] },
    { key: 'completed',    label: 'Completed',              statuses: ['completed'] },
  ].filter(s => s.statuses.some(st => myStatuses.includes(st)));

  // SLA summary bar
  const totalActive = visibleProjects.filter(p => p.workflow_status !== 'completed').length;
  const criticalCount = visibleProjects.filter(p => { const s = computeSLA(p); return s.severity === 'critical'; }).length;
  const overdueCount = visibleProjects.filter(p => { const s = computeSLA(p); return s.severity === 'overdue'; }).length;
  const dueSoonCount = visibleProjects.filter(p => { const s = computeSLA(p); return s.severity === 'due_soon'; }).length;
  const rushCount = visibleProjects.filter(p => p.is_rush).length;

  const COMPLETED_RESEARCH_STATUSES = [
    'pending_crm_review', 'ready_for_compliance',
    'client_document_creation', 'ready_to_mail', 'in_compliance',
    'pending_client_review', 'compliance_post_signature',
    'submitted_for_recording', 'recording_complete', 'completed',
  ];
  const completedProjects = isResearcher
    ? allProjects
        .filter(p => p.assigned_researcher === user.email && COMPLETED_RESEARCH_STATUSES.includes(p.workflow_status))
        .sort((a, b) => new Date(b.updated_date || b.created_date) - new Date(a.updated_date || a.created_date))
    : [];

  const roleLabel = {
    researcher: 'Researcher', crm: 'CRM', compliance: 'Compliance',
    processing: 'Processing', admin: 'Admin', master_admin: 'Master Admin',
  }[role] || role;

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Workflow Queue</h1>
          <p className="text-xs text-gray-400">{roleLabel} view · {totalActive} active file{totalActive !== 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="p-6 max-w-[1200px]">

        {/* Tab toggle for researchers */}
        {isResearcher && (
          <div className="flex items-center gap-1 mb-6 bg-gray-100 rounded-lg p-1 w-fit">
            <button
              onClick={() => setActiveTab('queue')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeTab === 'queue' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              My Queue ({visibleProjects.length})
            </button>
            <button
              onClick={() => setActiveTab('completed')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${activeTab === 'completed' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Archive className="w-3.5 h-3.5" />
              Completed Files ({completedProjects.length})
            </button>
          </div>
        )}

        {(!isResearcher || activeTab === 'queue') && <>
        {/* SLA Summary Strip */}
        {(criticalCount + overdueCount + dueSoonCount + rushCount) > 0 && (
          <div className="grid grid-cols-4 gap-3 mb-5">
            {[
              { label: 'Critical', count: criticalCount, color: 'bg-red-50 border-red-200 text-red-700', filter: 'overdue_critical' },
              { label: 'Overdue', count: overdueCount, color: 'bg-red-50 border-red-200 text-red-600', filter: 'overdue_critical' },
              { label: 'Due Soon', count: dueSoonCount, color: 'bg-amber-50 border-amber-200 text-amber-700', filter: 'due_soon' },
              { label: 'Rush', count: rushCount, color: 'bg-orange-50 border-orange-200 text-orange-700', filter: 'rush' },
            ].map(s => s.count > 0 && (
              <button
                key={s.label}
                onClick={() => setSlaFilter(slaFilter === s.filter ? 'all' : s.filter)}
                className={`${s.color} border rounded-xl px-4 py-3 text-left hover:opacity-80 transition-opacity ${slaFilter === s.filter ? 'ring-2 ring-offset-1 ring-current' : ''}`}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">{s.label}</p>
                <p className="text-xl font-bold">{s.count}</p>
              </button>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-5 flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <Input
              placeholder="Search by file #, project name, or client..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="border-0 shadow-none focus-visible:ring-0 p-0 h-auto text-sm"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-gray-400" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-44 h-8 text-xs"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {myStatuses.map(s => (
                  <SelectItem key={s} value={s}>{getStatusConfig(s).label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={slaFilter} onValueChange={setSlaFilter}>
              <SelectTrigger className="w-40 h-8 text-xs"><SelectValue placeholder="All SLA" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All SLA Status</SelectItem>
                <SelectItem value="overdue_critical">Overdue / Critical</SelectItem>
                <SelectItem value="due_soon">Due Soon</SelectItem>
                <SelectItem value="rush">Rush Only</SelectItem>
              </SelectContent>
            </Select>
            {(isCRM || ['admin', 'master_admin'].includes(role)) && (
              <Select value={tagFilter} onValueChange={setTagFilter}>
                <SelectTrigger className="w-44 h-8 text-xs"><SelectValue placeholder="All Review Types" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Review Types</SelectItem>
                  {Object.entries(CRM_REVIEW_TAGS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <button
              onClick={() => setFoiaFilter(f => !f)}
              className={`h-8 px-3 text-xs font-semibold rounded-md border transition-colors ${
                foiaFilter
                  ? 'bg-orange-100 text-orange-700 border-orange-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'
              }`}
            >
              📋 FOIA Pending{foiaFilter ? ' ✓' : ''}
            </button>
            {(search || statusFilter !== 'all' || tagFilter !== 'all' || slaFilter !== 'all' || foiaFilter) && (
              <button onClick={() => { setSearch(''); setStatusFilter('all'); setTagFilter('all'); setSlaFilter('all'); setFoiaFilter(false); }}
                className="text-xs text-gray-400 hover:text-gray-700 underline">Clear</button>
            )}
          </div>
        </div>

        {/* Queue Sections */}
        {sections.map(section => (
          <QueueSection
            key={section.key}
            label={section.label}
            statusKeys={section.statuses}
            projects={visibleProjects}
            organizations={organizations}
            onTransition={setTransitionProject}
            statusFilter={statusFilter}
          />
        ))}

        {visibleProjects.length === 0 && (
          <div className="bg-white border border-gray-200 rounded-xl py-12 text-center">
            <p className="text-sm font-medium text-gray-500">No files in queue</p>
            <p className="text-xs text-gray-400 mt-1">Your queue is clear — check back later.</p>
          </div>
        )}
        </>}

        {isResearcher && activeTab === 'completed' && (
          <CompletedFilesSection projects={completedProjects} navigate={navigate} allProjectParties={allProjectParties} allParties={allParties} />
        )}
      </div>

      {transitionProject && (
        <WorkflowTransitionModal
          open={!!transitionProject}
          onOpenChange={(v) => { if (!v) setTransitionProject(null); }}
          project={transitionProject}
          userRole={role}
          onSuccess={() => { refetch(); setTransitionProject(null); }}
        />
      )}
    </div>
  );
}