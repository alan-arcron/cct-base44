import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  Search, UserCheck, CheckCircle2, RefreshCw, Lock,
  ChevronRight, Clock, AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';
import {
  canSendToQueue, canAssignResearcher, canMarkResearchComplete,
  canApproveResearch, canReturnForRevision, canonicalRole
} from '@/lib/rbac';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';

const WORKFLOW_LABELS = {
  research_in_progress: 'Needs Review',
  in_research_queue: 'In Queue',
  in_research: 'In Research',
  pending_team_lead_review: 'Pending CRM Review',
  research_approved: 'Approved',
  ready_for_compliance: 'Ready',
};

const WORKFLOW_STYLES = {
  research_in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
  in_research_queue: 'bg-blue-50 text-blue-700 border-blue-200',
  in_research: 'bg-purple-50 text-purple-700 border-purple-200',
  pending_team_lead_review: 'bg-orange-50 text-orange-700 border-orange-200',
  research_approved: 'bg-teal-50 text-teal-700 border-teal-200',
  ready_for_compliance: 'bg-green-50 text-green-700 border-green-200',
};

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'research_in_progress', label: 'Needs Review' },
  { key: 'in_research_queue', label: 'In Queue' },
  { key: 'in_research', label: 'In Research' },
  { key: 'pending_team_lead_review', label: 'Pending CRM' },
  { key: 'ready_for_compliance', label: 'Ready' },
];

export default function ResearchQueue() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [actionLoading, setActionLoading] = useState(null);
  const [assigningProject, setAssigningProject] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const role = canonicalRole(currentUser?.role);
  const isResearcherRole = role === 'researcher';

  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => { try { return await base44.entities.User.list('-created_date', 100); } catch { return []; } },
  });

  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 500),
  });

  const { data: allProjectParties = [] } = useQuery({
    queryKey: ['all_project_parties'],
    queryFn: () => base44.entities.ProjectParty.list('-created_date', 500),
  });

  const researchers = allUsers.filter(u => {
    const r = canonicalRole(u.role);
    return r === 'researcher' || r === 'admin';
  });

  // Visibility: researcher only sees their own assigned projects
  const visibleProjects = isResearcherRole
    ? allProjects.filter(p => p.assigned_researcher === currentUser?.email)
    : allProjects;

  const filtered = visibleProjects
    .filter(p => activeFilter === 'all' || p.workflow_status === activeFilter)
    .filter(p => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return p.name?.toLowerCase().includes(q) || p.state?.toLowerCase().includes(q) || p.job_number?.toLowerCase().includes(q);
    });

  const getPrimaryCustomerName = (projectId) => {
    const pp = allProjectParties.find(x => x.project_id === projectId && x.is_primary_customer);
    if (!pp) return '—';
    const party = allParties.find(x => x.id === pp.party_id);
    return party?.company_name || '—';
  };

  const handleSendToQueue = async (project) => {
    setActionLoading(project.id + '_queue');
    await base44.entities.Project.update(project.id, { workflow_status: 'in_research_queue' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'SENT_TO_RESEARCH_QUEUE',
      user_email: currentUser?.email || '',
      details: `Project sent to research queue by ${currentUser?.full_name || currentUser?.email}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  const handleAssign = async (project, researcherEmail, researcherName) => {
    setActionLoading(project.id + '_assign');
    await base44.entities.Project.update(project.id, {
      workflow_status: 'in_research',
      assigned_researcher: researcherEmail,
      assigned_researcher_name: researcherName,
      assigned_at: new Date().toISOString(),
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RESEARCHER_ASSIGNED',
      user_email: currentUser?.email || '',
      details: `Assigned to researcher: ${researcherName || researcherEmail}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
    setAssigningProject(null);
  };

  const handleMarkComplete = async (project) => {
    setActionLoading(project.id + '_complete');
    await base44.entities.Project.update(project.id, { workflow_status: 'pending_team_lead_review' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RESEARCH_COMPLETED',
      user_email: currentUser?.email || '',
      details: `Research marked complete by ${currentUser?.full_name || currentUser?.email}. Awaiting CRM review.`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  const handleApprove = async (project) => {
    setActionLoading(project.id + '_approve');
    await base44.entities.Project.update(project.id, { workflow_status: 'ready_for_compliance' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RESEARCH_APPROVED',
      user_email: currentUser?.email || '',
      details: `Research approved by CRM ${currentUser?.full_name || currentUser?.email}. Project unlocked for compliance.`,
    });
    try {
      await base44.integrations.Core.SendEmail({
        to: project.created_by || '',
        subject: `Your project "${project.name}" is ready`,
        body: `Your project research is complete and compliance documents are now available for ${project.name}.`,
      });
    } catch {}
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  const handleReturn = async (project) => {
    setActionLoading(project.id + '_return');
    await base44.entities.Project.update(project.id, { workflow_status: 'in_research' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RETURNED_FOR_REVISION',
      user_email: currentUser?.email || '',
      details: `Returned for revision by ${currentUser?.full_name || currentUser?.email}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Research Queue</h1>
          <p className="text-xs text-gray-400">
            {isResearcherRole ? 'Your assigned projects' : 'Project research workflow management'}
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by file #, project..."
            className="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-gray-400 bg-white w-64"
          />
        </div>
      </div>

      <div className="px-8 py-6 max-w-[1200px]">
        {/* Filter tabs */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1 mb-6 w-fit flex-wrap">
          {FILTER_TABS.map(tab => {
            const count = tab.key === 'all' ? visibleProjects.length : visibleProjects.filter(p => p.workflow_status === tab.key).length;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeFilter === tab.key
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                }`}
              >
                {tab.label}
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  activeFilter === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                }`}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Project list */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-16 text-center">
              <AlertCircle className="w-8 h-8 text-gray-200 mx-auto mb-3" />
              <p className="text-sm text-gray-400">No projects found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map(project => {
                const primaryCustomer = getPrimaryCustomerName(project.id);
                const isLoading = (key) => actionLoading === project.id + key;

                return (
                  <div key={project.id} className="px-5 py-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      {/* Project info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <ProjectTitle
                            jobNumber={project.job_number}
                            projectName={project.name}
                            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                          />
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${WORKFLOW_STYLES[project.workflow_status] || 'bg-gray-50 text-gray-500 border-gray-200'}`}>
                            {WORKFLOW_LABELS[project.workflow_status] || project.workflow_status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {primaryCustomer} · {project.state}
                          {project.assigned_researcher_name && ` · Researcher: ${project.assigned_researcher_name}`}
                          {project.assigned_at && ` · ${format(new Date(project.assigned_at), 'MMM d')}`}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
                        {/* View */}
                        <button
                          onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                          className="text-xs px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg font-medium flex items-center gap-1"
                        >
                          <ChevronRight className="w-3 h-3" /> View
                        </button>

                        {/* Send to Queue — Admin only */}
                        {canSendToQueue(currentUser) && project.workflow_status === 'research_in_progress' && (
                          <button
                            onClick={() => handleSendToQueue(project)}
                            disabled={isLoading('_queue')}
                            className="text-xs px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50"
                          >
                            {isLoading('_queue') ? '...' : 'Send to Queue'}
                          </button>
                        )}

                        {/* Assign Researcher — Admin only */}
                        {canAssignResearcher(currentUser) && project.workflow_status === 'in_research_queue' && (
                          assigningProject === project.id ? (
                            <div className="flex items-center gap-1">
                              <select
                                className="text-xs border border-gray-200 rounded px-2 py-1 bg-white"
                                onChange={e => {
                                  const r = researchers.find(r => r.email === e.target.value);
                                  if (r) handleAssign(project, r.email, r.full_name || r.email);
                                }}
                                defaultValue=""
                              >
                                <option value="" disabled>Pick researcher…</option>
                                {researchers.map(r => (
                                  <option key={r.id} value={r.email}>{r.full_name || r.email}</option>
                                ))}
                              </select>
                              <button onClick={() => setAssigningProject(null)} className="text-xs text-gray-400 hover:text-gray-600 px-1">✕</button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setAssigningProject(project.id)}
                              disabled={isLoading('_assign')}
                              className="text-xs px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium flex items-center gap-1 disabled:opacity-50"
                            >
                              <UserCheck className="w-3 h-3" /> Assign
                            </button>
                          )
                        )}

                        {/* Mark Complete — Researcher only (their own project) */}
                        {canMarkResearchComplete(currentUser, project) && project.workflow_status === 'in_research' && (
                          <button
                            onClick={() => handleMarkComplete(project)}
                            disabled={isLoading('_complete')}
                            className="text-xs px-2.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-medium flex items-center gap-1 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {isLoading('_complete') ? '...' : 'Mark Complete'}
                          </button>
                        )}

                        {/* Approve — CRM only */}
                        {canApproveResearch(currentUser) && project.workflow_status === 'pending_team_lead_review' && (
                          <button
                            onClick={() => handleApprove(project)}
                            disabled={isLoading('_approve')}
                            className="text-xs px-2.5 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium flex items-center gap-1 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {isLoading('_approve') ? '...' : 'Approve'}
                          </button>
                        )}

                        {/* Return for Revision — CRM or Admin */}
                        {canReturnForRevision(currentUser) && project.workflow_status === 'pending_team_lead_review' && (
                          <button
                            onClick={() => handleReturn(project)}
                            disabled={isLoading('_return')}
                            className="text-xs px-2.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg font-medium flex items-center gap-1 disabled:opacity-50"
                          >
                            <RefreshCw className="w-3 h-3" />
                            {isLoading('_return') ? '...' : 'Return'}
                          </button>
                        )}

                        {/* Lock icon for restricted actions */}
                        {!canSendToQueue(currentUser) && project.workflow_status === 'research_in_progress' && (
                          <span title="Admin only" className="text-gray-300"><Lock className="w-3.5 h-3.5" /></span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}