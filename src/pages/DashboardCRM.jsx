import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';
import { createPageUrl } from '@/utils';
import {
  CheckCircle2, Clock, AlertTriangle, Building2, FileCheck,
  Mail, Users, ChevronRight, UserCheck, Send
} from 'lucide-react';

import { format, differenceInDays } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { Button } from '@/components/ui/button';
import CreateProjectModal from '@/components/admin/CreateProjectModal';
import useCRMScope from '@/hooks/useCRMScope';

export default function DashboardCRM() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const [actionLoading, setActionLoading] = useState(null);
  const [showCreateProject, setShowCreateProject] = useState(false);

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 200) });
  const { data: documents = [] } = useQuery({ queryKey: ['documents'], queryFn: () => base44.entities.Document.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 100) });
  const { data: allParties = [] } = useQuery({ queryKey: ['parties'], queryFn: () => base44.entities.Party.list('-created_date', 500) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: auditEvents = [] } = useQuery({ queryKey: ['escalation-events'], queryFn: () => base44.entities.AuditEvent.filter({ action: 'ESCALATED_TO_CRM' }) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });

  const { scopedProjects, scopedClientIds, isCRM } = useCRMScope(allProjects);
  const projects = scopedProjects;
  const myClients = organizations.filter(o => o.type === 'client' && (isCRM ? scopedClientIds.has(o.id) : true));
  const myClientIds = myClients.map(c => c.id);

  // DEBUG: temporary console output for CRM dashboard diagnosis
  if (isCRM && user) {
    console.log('[CRM_DASHBOARD_DEBUG]', {
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      totalProjectsFetched: allProjects.length,
      scopedProjectsCount: projects.length,
      scopedClientIds: [...scopedClientIds],
      myClientsCount: myClients.length,
      myClientNames: myClients.map(c => c.name),
    });
  }

  // Pending CRM Review = files where work is complete and CRM must review for accuracy/completion
  const pendingApprovals = projects.filter(p => p.workflow_status === 'pending_crm_review');
  // Escalations = files manually flagged by an agency team member via ESCALATED_TO_CRM audit event
  const escalatedProjectIds = new Set(auditEvents.map(e => e.entity_id));
  const escalatedProjects = projects.filter(p =>
    escalatedProjectIds.has(p.id) && p.workflow_status !== 'pending_crm_review'
  );
  const ACTIVE_RESEARCH_STATUSES = ['research_in_progress', 'in_research_queue', 'in_research', 'pending_team_lead_review'];
  const inResearch = projects.filter(p => p.workflow_status === 'in_research');
  const inProcessing = allProjects.filter(p => p.workflow_status === 'ready_for_compliance' && myClientIds.includes(p.organization_id) && p.status !== 'cancelled' && p.status !== 'completed');
  const inMailing = projects.filter(p => p.workflow_status === 'ready_to_mail');

  const today = new Date();
  const myProjectIds = projects.map(p => p.id);
  const overdueDeadlines = deadlines.filter(d => {
    const diff = differenceInDays(new Date(d.due_date), today);
    return diff < 0 && d.status !== 'completed' && myProjectIds.includes(d.project_id);
  });

  const getPrimaryCustomerName = (projectId) => {
    const pp = allProjectParties.find(x => x.project_id === projectId && x.is_primary_customer);
    if (!pp) return '—';
    const party = allParties.find(x => x.id === pp.party_id);
    return party?.company_name || '—';
  };

  // Researcher Queues: find researchers and their active files
  const researchers = allUsers.filter(u => u.role === 'researcher');
  const activeResearchProjects = projects.filter(p => ACTIVE_RESEARCH_STATUSES.includes(p.workflow_status));

  const researcherQueues = researchers.map(r => {
    const files = activeResearchProjects
      .filter(p => p.assigned_researcher === r.email)
      .sort((a, b) => {
        // oldest assigned_at first
        const aDate = a.assigned_at ? new Date(a.assigned_at).getTime() : 0;
        const bDate = b.assigned_at ? new Date(b.assigned_at).getTime() : 0;
        return aDate - bDate;
      });
    return { researcher: r, files, count: files.length };
  }).sort((a, b) => b.count - a.count);

  const handleApprove = async (project) => {
    setActionLoading(project.id);
    const projectDocs = documents.filter(d => d.project_id === project.id && d.status !== 'draft');
    const nextStatus = projectDocs.length === 0 ? 'client_document_creation' : 'ready_for_compliance';
    await base44.entities.Project.update(project.id, { workflow_status: nextStatus });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RESEARCH_APPROVED',
      user_email: user?.email || 'unknown',
      details: `Research approved by CRM ${user?.full_name || user?.email}. Project unlocked for compliance.`,
    });
    try {
      await base44.integrations.Core.SendEmail({
        to: project.created_by || '',
        subject: `Your project "${project.name}" is ready`,
        body: `Your project research is complete. You can now access compliance documents for ${project.name}.`,
      });
    } catch {}
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Operations Control Center</h1>
          <p className="text-xs text-gray-400">Client management, workflow control & team oversight</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setShowCreateProject(true)} className="bg-teal-600 hover:bg-teal-700 text-white">
            + New Project
          </Button>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-teal-50 text-teal-700 border-teal-200">
            CRM / Team Lead
          </span>
        </div>
      </div>
      
      <CreateProjectModal open={showCreateProject} onOpenChange={setShowCreateProject} />

      <div className="p-8 max-w-[1400px]">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8">
          {[
            { label: 'Pending My Approval', value: pendingApprovals.length, color: 'bg-orange-50 border-orange-200 text-orange-700', icon: FileCheck, page: 'CRMApprovals' },
            { label: 'Escalations', value: escalatedProjects.length, color: 'bg-red-50 border-red-200 text-red-700', icon: AlertTriangle, page: 'CRMEscalations' },
            { label: 'In Research', value: inResearch.length, color: 'bg-purple-50 border-purple-200 text-purple-700', icon: Users, page: 'CRMTeamPerformance' },
            { label: 'In Processing', value: inProcessing.length, color: 'bg-blue-50 border-blue-200 text-blue-700', icon: Mail, page: 'CRMProjects?workflow=ready_for_compliance' },
            { label: 'In Mailing', value: inMailing.length, color: 'bg-teal-50 border-teal-200 text-teal-700', icon: Send, page: 'CRMMailingQueue' },
            { label: 'Overdue Deadlines', value: overdueDeadlines.length, color: 'bg-red-50 border-red-200 text-red-700', icon: Clock, page: 'Compliance' },
          ].map(s => (
            <button
              key={s.label}
              onClick={() => navigate(createPageUrl(s.page))}
              className={`${s.color} border rounded-xl p-5 text-left hover:shadow-md transition-all`}
            >
              <div className="flex items-center gap-2 mb-2">
                <s.icon className="w-4 h-4" />
                <p className="text-xs font-medium uppercase tracking-wide">{s.label}</p>
              </div>
              <p className="text-2xl font-bold">{s.value}</p>
            </button>
          ))}
        </div>

        {/* WIDGETS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Escalation Queue */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" /> Escalation Queue
              </h3>
              <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('CRMEscalations'))}>
                View All <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {escalatedProjects.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-6 h-6 text-green-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">No escalations</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                {escalatedProjects.slice(0, 5).map(project => {
                  const clientOrg = organizations.find(o => o.id === project.organization_id);
                  const escalationEvent = auditEvents.filter(e => e.entity_id === project.id).sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
                  const isCRMReview = project.workflow_status === 'pending_crm_review';
                  const tag = isCRMReview ? 'CRM Review' : (escalationEvent?.details?.toLowerCase().includes('compliance') ? 'Compliance' : 'Research');
                  const tagColor = isCRMReview ? 'bg-orange-50 text-orange-600 border-orange-200' : 'bg-blue-50 text-blue-600 border-blue-200';
                  return (
                    <div key={project.id} className="px-5 py-3 hover:bg-gray-50">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <ProjectTitle
                          jobNumber={project.job_number}
                          projectName={project.name || 'Unknown Project'}
                          onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                          size="sm"
                        />
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${tagColor}`}>{tag}</span>
                      </div>
                      {clientOrg && <p className="text-[10px] text-teal-600 font-medium mb-0.5">{clientOrg.name}</p>}
                      <p className="text-xs text-gray-500 mb-1 line-clamp-2">
                        {project.crm_review_reason || escalationEvent?.details || 'CRM review requested'}
                      </p>
                      {escalationEvent?.created_date && (
                        <p className="text-[10px] text-gray-400">{format(new Date(escalationEvent.created_date), 'MMM d, h:mm a')}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Approvals Widget */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-orange-500" /> Pending Approvals
              </h3>
              <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('CRMApprovals'))}>
                View All <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {pendingApprovals.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-6 h-6 text-green-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">All caught up</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                {pendingApprovals.slice(0, 5).map(p => {
                  const isDocAssignment = p.crm_review_tag === 'document_assignment';
                  return (
                    <div key={p.id} className="px-5 py-3 hover:bg-gray-50 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <ProjectTitle
                            jobNumber={p.job_number}
                            projectName={p.name}
                            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                            size="sm"
                          />
                          {isDocAssignment ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200">
                              📋 Review &amp; Assign
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200">
                              Research Review
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {getPrimaryCustomerName(p.id)} · {p.state}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Clients Snapshot */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-500" /> My Clients
              </h3>
              <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('CRMClients'))}>
                View All <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {myClients.length === 0 ? (
              <div className="py-8 text-center">
                <Building2 className="w-6 h-6 text-gray-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">No clients assigned</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                {myClients.slice(0, 6).map(client => {
                  const clientProjects = projects.filter(p => p.organization_id === client.id);
                  const activeCount = clientProjects.filter(p => p.status === 'active').length;
                  return (
                    <div key={client.id} className="px-5 py-3 hover:bg-gray-50">
                      <button
                        onClick={() => navigate(createPageUrl(`CRMProjects?client=${client.id}`))}
                        className="text-sm font-semibold text-gray-900 hover:text-teal-700 hover:underline text-left block mb-1"
                      >
                        {client.name}
                      </button>
                      <p className="text-xs text-gray-400">
                        {clientProjects.length} project{clientProjects.length !== 1 ? 's' : ''}
                        {activeCount > 0 && <span className="text-teal-600 font-medium"> • {activeCount} active</span>}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Researcher Queues Widget */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-purple-500" /> Researcher Queues
              </h3>
              <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('AdminAssignmentCenter'))}>
                Manage <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {researchers.length === 0 ? (
              <div className="py-8 text-center">
                <Users className="w-6 h-6 text-gray-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">No researchers linked to your team</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                {researcherQueues.map(({ researcher, files, count }) => (
                  <div key={researcher.id} className="px-5 py-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-gray-800">{researcher.full_name || researcher.email}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        count === 0 ? 'bg-gray-100 text-gray-400' :
                        count >= 5 ? 'bg-red-50 text-red-600 border border-red-200' :
                        count >= 3 ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        'bg-purple-50 text-purple-700 border border-purple-200'
                      }`}>
                        {count} {count === 1 ? 'file' : 'files'}
                      </span>
                    </div>
                    {count === 0 ? (
                      <p className="text-[11px] text-gray-400 italic">No active research files</p>
                    ) : (
                      <div className="space-y-1">
                        {files.slice(0, 3).map(p => (
                          <button
                            key={p.id}
                            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                            className="w-full text-left text-[11px] text-gray-600 hover:text-purple-700 truncate block"
                          >
                            <span className="font-mono font-semibold text-gray-700">{p.job_number || '—'}</span>
                            {p.job_number && <span className="text-gray-400 mx-1">—</span>}
                            {p.name}
                          </button>
                        ))}
                        {count > 3 && (
                          <p className="text-[10px] text-gray-400 mt-0.5">+{count - 3} more</p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* In Mailing Widget */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Send className="w-4 h-4 text-teal-500" /> In Mailing
              </h3>
              <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('CRMProjects?workflow=ready_to_mail'))}>
                View All <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {inMailing.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-6 h-6 text-green-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">No projects in mailing</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                {inMailing.map(p => {
                  const client = organizations.find(o => o.id === p.organization_id);
                  return (
                    <div key={p.id} className="px-5 py-3 hover:bg-gray-50">
                      <ProjectTitle
                        jobNumber={p.job_number}
                        projectName={p.name}
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                        size="sm"
                      />
                      {client && <p className="text-[10px] text-teal-600 font-medium mt-0.5">{client.name}</p>}
                      <p className="text-xs text-gray-400">{p.state}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Deadlines */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" /> Upcoming Deadlines
              </h3>
              <span className="text-[10px] text-gray-400">Next 7-14 days</span>
            </div>
            {deadlines.filter(d => {
              const diff = differenceInDays(new Date(d.due_date), today);
              return diff >= 0 && diff <= 14 && d.status !== 'completed';
            }).length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-6 h-6 text-green-300 mx-auto mb-2" />
                <p className="text-xs text-gray-400">No upcoming deadlines</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                {deadlines.filter(d => {
                  const diff = differenceInDays(new Date(d.due_date), today);
                  return diff >= 0 && diff <= 14 && d.status !== 'completed';
                }).slice(0, 6).map(d => {
                  const daysLeft = differenceInDays(new Date(d.due_date), today);
                  const project = projects.find(p => p.id === d.project_id);
                  return (
                    <div key={d.id} className="px-5 py-3 hover:bg-gray-50">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-medium text-gray-700 capitalize">{d.type?.replace(/_/g, ' ')}</p>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          daysLeft <= 3 ? 'bg-red-50 text-red-600' : 
                          daysLeft <= 7 ? 'bg-amber-50 text-amber-600' : 
                          'bg-blue-50 text-blue-600'
                        }`}>
                          {daysLeft}d
                        </span>
                      </div>
                      {project && (
                        <ProjectTitle
                          jobNumber={project.job_number}
                          projectName={project.name}
                          onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                          size="sm"
                        />
                      )}
                      <p className="text-[10px] text-gray-400">{format(new Date(d.due_date), 'MMM d, yyyy')}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}