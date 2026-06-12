import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  ArrowLeft, Building2, MapPin, ShieldCheck, DollarSign,
  FileText, AlertTriangle, ShieldOff, ShieldX, XCircle, RotateCcw, ChevronDown
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getApplicableDocuments } from '../components/compliance/complianceRules';

import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { isInternalUser as checkInternalUser, isCRM, isAdmin, isMasterAdmin } from '@/lib/rbac';
import ProjectOverviewTab from '../components/project/ProjectOverviewTab';
import ProjectJobsiteTab from '../components/project/ProjectJobsiteTab';
import ProjectPeopleTab from '../components/project/ProjectPeopleTab';
import ProjectComplianceTab from '../components/project/ProjectComplianceTab';
import ProjectFinancialsTab from '../components/project/ProjectFinancialsTab';
import ProjectDocumentsTab from '../components/project/ProjectDocumentsTab';
import ProjectPhasesTab from '../components/project/ProjectPhasesTab';
import ProjectContactsTab from '../components/project/ProjectContactsTab';
import ProjectWorkflowBanner from '../components/project/ProjectWorkflowBanner';
import AgencyTab, { getWorkflowTabLabel, shouldShowWorkflowTab } from '../components/project/AgencyTab';
import ApprovedResearchTab from '../components/project/ApprovedResearchTab';
import RecordingTab from '../components/recording/RecordingTab';
import { ProjectTitle } from '../components/shared/FileNumberBadge';
import ClientApprovalPanel from '../components/project/ClientApprovalPanel';
import ReassignResearcherModal from '../components/project/ReassignResearcherModal';
import { CancelProjectModal, ReopenProjectModal } from '../components/project/CancelProjectModal';
import { canCancelProject, isInternalUser as checkIsInternal } from '@/lib/rbac';

const AT_RISK_DAYS = 14;

const PROJECT_TYPE_LABELS = {
  private: 'Private / Commercial',
  public: 'Public / Government',
  dot: 'DOT / Transportation',
  federal: 'Federal',
  residential: 'Residential',
};

function ProjectTypeSelector({ project, onSaved }) {
  const [saving, setSaving] = useState(false);
  const handleChange = async (val) => {
    setSaving(true);
    await base44.entities.Project.update(project.id, { project_type: val });
    setSaving(false);
    onSaved();
  };
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Project Type</span>
      <Select value={project.project_type || 'private'} onValueChange={handleChange} disabled={saving}>
        <SelectTrigger className="h-7 text-xs border-gray-200 bg-gray-50 w-auto min-w-[160px] font-medium">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(PROJECT_TYPE_LABELS).map(([val, label]) => (
            <SelectItem key={val} value={val} className="text-xs">{label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const APPROVED_WORKFLOW_STATUSES = new Set([
  'research_approved',
  'ready_for_compliance',
  'client_document_creation',
  'in_compliance',
  'pending_client_review',
  'compliance_post_signature',
  'submitted_for_recording',
  'recording_complete',
  'completed',
]);

function computeComplianceStatus(project, projectParties, deadlines, documents) {
  // Not yet research-approved — show as pending
  if (!APPROVED_WORKFLOW_STATUSES.has(project?.workflow_status)) {
    return 'pending';
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Derive isPublic from project data (same logic as ProjectComplianceTab)
  const isPublic = ['public', 'dot', 'federal', 'Public', 'DOT', 'Federal'].includes(project?.project_type)
    || (projectParties || []).some(pp => pp.role_on_project === 'surety');

  // Get applicable docs from rules engine
  let applicableDocs;
  try {
    applicableDocs = getApplicableDocuments(project, projectParties, isPublic);
  } catch {
    applicableDocs = [];
  }

  // If no applicable docs, no rights scenario
  if (!applicableDocs || applicableDocs.length === 0) {
    return 'no_rights';
  }

  // Build a set of doc types that have been completed (sent/served/recorded/completed)
  const completedDocTypes = new Set(
    (documents || [])
      .filter(d => ['sent', 'served', 'recorded', 'completed'].includes(d.status))
      .map(d => d.type)
  );

  // Also consider deadline records that are marked completed/waived
  const completedDeadlineTypes = new Set(
    (deadlines || [])
      .filter(d => ['completed', 'waived'].includes(d.status))
      .map(d => d.type)
  );

  // Evaluate only required docs with deadlines
  const requiredWithDeadlines = applicableDocs.filter(doc => doc.required && doc.deadline);

  // If no required docs with deadlines exist, check if project state is unsupported → no_rights
  if (requiredWithDeadlines.length === 0) {
    // Non-required scenario — rights exist but nothing required; treat as compliant
    return 'compliant';
  }

  let worstStatus = 'compliant';

  const statusPriority = { no_rights: 4, rights_lost: 3, at_risk: 2, compliant: 1 };

  for (const doc of requiredWithDeadlines) {
    const deadline = new Date(doc.deadline);
    deadline.setHours(0, 0, 0, 0);

    const isCompleted =
      completedDocTypes.has(doc.id) ||
      completedDeadlineTypes.has(doc.id) ||
      completedDeadlineTypes.has(doc.type);

    let docStatus;
    if (isCompleted) {
      docStatus = 'compliant';
    } else if (deadline < today) {
      docStatus = 'rights_lost';
    } else {
      const daysUntil = Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));
      docStatus = daysUntil <= AT_RISK_DAYS ? 'at_risk' : 'compliant';
    }

    if (statusPriority[docStatus] > statusPriority[worstStatus]) {
      worstStatus = docStatus;
    }
  }

  return worstStatus;
}

function ComplianceBadge({ status }) {
  const cfg = {
    pending: {
      bg: 'bg-gray-50 border-gray-200',
      icon: <ShieldOff className="w-4 h-4 text-gray-400" />,
      label: 'Pending Review',
      labelColor: 'text-gray-500',
      headerColor: 'text-gray-400',
    },
    compliant: {
      bg: 'bg-green-50 border-green-200',
      icon: <ShieldCheck className="w-4 h-4 text-green-600" />,
      label: 'Compliant',
      labelColor: 'text-green-700',
      headerColor: 'text-green-600',
    },
    at_risk: {
      bg: 'bg-amber-50 border-amber-200',
      icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
      label: 'At Risk',
      labelColor: 'text-amber-700',
      headerColor: 'text-amber-600',
    },
    rights_lost: {
      bg: 'bg-red-50 border-red-200',
      icon: <ShieldX className="w-4 h-4 text-red-600" />,
      label: 'Rights Lost',
      labelColor: 'text-red-700',
      headerColor: 'text-red-600',
    },
    no_rights: {
      bg: 'bg-gray-100 border-gray-200',
      icon: <ShieldOff className="w-4 h-4 text-gray-500" />,
      label: 'No Rights',
      labelColor: 'text-gray-600',
      headerColor: 'text-gray-500',
    },
  };
  const c = cfg[status] || cfg.pending;
  return (
    <div className={`${c.bg} border rounded-xl px-4 py-3 text-center min-w-[110px]`}>
      <div className="flex items-center justify-center gap-1.5 mb-1">
        {c.icon}
        <span className={`text-[10px] font-semibold ${c.headerColor} uppercase tracking-wide`}>Compliance</span>
      </div>
      <p className={`text-sm font-bold ${c.labelColor}`}>{c.label}</p>
    </div>
  );
}

function fmt(n) {
  if (n == null || n === '') return '—';
  return `$${Number(n).toLocaleString()}`;
}

const WORKFLOW_LABELS = {
  research_in_progress: 'Research in Progress',
  in_research_queue: 'In Research Queue',
  in_research: 'In Research',
  pending_team_lead_review: 'Pending Review',
  research_approved: 'Research Approved',
  ready_for_compliance: 'Ready for Compliance',
};

const WORKFLOW_STYLES = {
  research_in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
  in_research_queue: 'bg-blue-50 text-blue-700 border-blue-200',
  in_research: 'bg-purple-50 text-purple-700 border-purple-200',
  pending_team_lead_review: 'bg-orange-50 text-orange-700 border-orange-200',
  research_approved: 'bg-teal-50 text-teal-700 border-teal-200',
  ready_for_compliance: 'bg-green-50 text-green-700 border-green-200',
};

function StatusBadge({ status }) {
  const cfg = {
    active: 'bg-teal-50 text-teal-700 border-teal-200',
    completed: 'bg-blue-50 text-blue-700 border-blue-200',
    on_hold: 'bg-amber-50 text-amber-700 border-amber-200',
    cancelled: 'bg-gray-100 text-gray-500 border-gray-200',
  };
  const label = status === 'on_hold' ? 'On Hold' : status ? status.charAt(0).toUpperCase() + status.slice(1) : '';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg[status] || cfg.cancelled}`}>
      {label}
    </span>
  );
}

export default function ProjectProfile() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get('id');
  const [activeTab, setActiveTab] = useState('overview');
  const [currentUser, setCurrentUser] = useState(null);
  const [showCancel, setShowCancel] = useState(false);
  const [showReopen, setShowReopen] = useState(false);

  useEffect(() => {
    if (currentUser?.role === 'researcher') setActiveTab('agency');
  }, [currentUser?.role]);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const isInternalUser = checkInternalUser(currentUser);
  const canReassign = isCRM(currentUser) || isAdmin(currentUser) || isMasterAdmin(currentUser);

  const { data: project, refetch: refetchProject } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => base44.entities.Project.filter({ id: projectId }),
    enabled: !!projectId,
    select: (res) => Array.isArray(res) ? res[0] : res,
  });

  const { data: projectParties = [] } = useQuery({
    queryKey: ['project_parties_for_project', projectId],
    queryFn: () => base44.entities.ProjectParty.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices_for_project', projectId],
    queryFn: () => base44.entities.Invoice.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: deadlines = [], refetch: refetchDeadlinesData } = useQuery({
    queryKey: ['deadlines_for_project', projectId],
    queryFn: () => base44.entities.Deadline.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents_for_project', projectId],
    queryFn: () => base44.entities.Document.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: auditEvents = [], refetch: refetchAudit } = useQuery({
    queryKey: ['audit_events_for_project', projectId],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: projectId }),
    enabled: !!projectId,
  });

  const { data: projectAddresses = [] } = useQuery({
    queryKey: ['project_addresses', projectId],
    queryFn: () => base44.entities.Address.filter({ owner_id: projectId, owner_type: 'project' }),
    enabled: !!projectId,
  });
  const siteAddr = projectAddresses.find(a => a.type === 'site') || projectAddresses[0] || null;

  // Fetch PartyAddress records for all parties linked to this project
  const partyIds = useMemo(() => projectParties.map(pp => pp.party_id).filter(Boolean), [projectParties]);
  const { data: partyAddresses = [] } = useQuery({
    queryKey: ['party_addresses_for_project', partyIds.join(',')],
    queryFn: async () => {
      if (partyIds.length === 0) return [];
      const results = await Promise.all(partyIds.map(id => base44.entities.PartyAddress.filter({ party_id: id })));
      return results.flat();
    },
    enabled: partyIds.length > 0,
  });

  const handleProjectUpdated = () => {
    refetchProject();
    refetchAudit();
    refetchDeadlinesData();
  };

  if (!project) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <p className="text-gray-400">Loading project...</p>
      </div>
    );
  }

  // Resolve linked parties
  const primaryPP = projectParties.find(pp => pp.is_primary_customer);
  const primaryParty = primaryPP ? allParties.find(p => p.id === primaryPP.party_id) : null;

  const totalInvoiced = invoices.reduce((s, i) => s + (i.amount || 0), 0);

  const isAgencyUser = isInternalUser || ['researcher','crm','compliance','processing','admin','master_admin'].includes(currentUser?.role);
  const isCanceled = project.status === 'cancelled';
  const userCanCancel = canCancelProject(currentUser) && !(isAgencyUser && ['researcher','compliance'].includes(currentUser?.role));
  const workflowTabLabel = getWorkflowTabLabel(currentUser?.role);
  const showWorkflowTab = shouldShowWorkflowTab(currentUser?.role);

  const TABS = [
    { value: 'overview', label: 'Overview' },
    ...(showWorkflowTab ? [{ value: 'agency', label: 'Research' }] : []),
    { value: 'jobsite', label: 'Jobsite' },
    { value: 'people', label: 'People & Parties' },
    { value: 'contacts', label: 'Contacts & Addresses' },
    { value: 'compliance', label: 'Compliance' },
    ...(isAgencyUser ? [{ value: 'recording', label: 'Recording' }] : []),
    { value: 'financials', label: 'Financials' },
    { value: 'documents', label: 'Documents' },
    { value: 'phases', label: 'Phases' },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      {/* Top bar */}
      <div className="bg-white border-b border-gray-200 px-8 h-11 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-semibold text-gray-500">{project.name}</span>
      </div>

      <div className="px-8 py-6 max-w-[1100px] space-y-5">
        {/* ── Canceled Banner ── */}
        {isCanceled && (
          <div className="bg-red-50 border border-red-300 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <XCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-red-800">Project Canceled</p>
                <p className="text-xs text-red-600">This project is operationally frozen. No deadlines, documents, or workflow actions are active.</p>
              </div>
            </div>
            {userCanCancel && (
              <Button size="sm" variant="outline" onClick={() => setShowReopen(true)}
                className="border-teal-300 text-teal-700 hover:bg-teal-50 flex items-center gap-1.5 flex-shrink-0">
                <RotateCcw className="w-3.5 h-3.5" /> Re-Open Project
              </Button>
            )}
          </div>
        )}

        {/* ── Header Card ── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <div className="flex items-start justify-between gap-4">
            {/* Left: Name + meta */}
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">
                  <ProjectTitle jobNumber={project.job_number} projectName={project.name} size="lg" />
                </h1>
                <StatusBadge status={project.status} />
                {project.workflow_status && project.workflow_status !== 'ready_for_compliance' && (
                  project.workflow_status === 'pending_crm_review' && project.crm_review_tag === 'document_assignment' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-cyan-50 text-cyan-800 border-cyan-300">
                      📋 Needs Review &amp; Assignment
                    </span>
                  ) : (
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${WORKFLOW_STYLES[project.workflow_status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                      {WORKFLOW_LABELS[project.workflow_status] || project.workflow_status}
                    </span>
                  )
                )}
              </div>



              {/* Primary customer */}
              {primaryParty && (
                <div className="flex items-center gap-2 mb-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-1.5 w-fit">
                  <Building2 className="w-3.5 h-3.5 text-blue-500" />
                  <button
                    onClick={() => navigate(createPageUrl(`PartyProfile?id=${primaryParty.id}`))}
                    className="text-sm font-semibold text-blue-600 hover:underline"
                  >
                    {primaryParty.company_name}
                  </button>
                  {primaryPP?.role_on_project && (
                    <span className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full font-medium capitalize">
                      {primaryPP.role_on_project.replace('_', ' ')}
                    </span>
                  )}
                  <button
                    onClick={() => navigate(createPageUrl(`PartyProfile?id=${primaryParty.id}`))}
                    className="text-xs text-gray-400 hover:text-[#7C3AED] border border-gray-200 rounded px-2 py-0.5 ml-1"
                  >
                    View Profile →
                  </button>
                </div>
              )}

              {/* Project type + state */}
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                {isInternalUser ? (
                  <ProjectTypeSelector project={project} onSaved={handleProjectUpdated} />
                ) : (
                  <span className="text-sm text-gray-500">
                    {project.project_type ? PROJECT_TYPE_LABELS[project.project_type] || project.project_type : 'Private / Commercial'}
                  </span>
                )}
                {project.state && <span className="text-sm text-gray-400">· {project.state}</span>}
              </div>

              {/* Client Job Number */}
              {project.client_job_number && (
                <div className="flex items-center gap-1.5 text-sm text-gray-500 mb-1">
                  <FileText className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs font-semibold text-gray-400 uppercase">Client Ref:</span>
                  <span className="font-medium text-gray-700">{project.client_job_number}</span>
                </div>
              )}

              {/* Address — prefer Address entity, fallback to legacy project fields */}
              {(siteAddr?.street || project.address) && (
                <div className="flex items-center gap-1.5 text-sm text-gray-500">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  {siteAddr
                    ? [siteAddr.street, siteAddr.city, siteAddr.state, siteAddr.zip].filter(Boolean).join(', ')
                    : [project.address, project.city, project.state, project.zip].filter(Boolean).join(', ')
                  }
                </div>
              )}
            </div>

            {/* Right: Compliance badge */}
            <div className="flex-shrink-0">
              <ComplianceBadge status={computeComplianceStatus(project, projectParties, deadlines, documents)} />
            </div>
          </div>

          {/* Cancel / Re-open actions */}
          {!isCanceled && userCanCancel && (
            <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">
              <Button size="sm" variant="outline" onClick={() => setShowCancel(true)}
                className="border-red-200 text-red-600 hover:bg-red-50 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5" /> Cancel Project
              </Button>
            </div>
          )}

          {/* Financial summary row */}
          <div className="flex items-center gap-8 mt-5 pt-5 border-t border-gray-100">
            {[
              { label: 'Contract Amount', value: fmt(project.total_contract_value), icon: DollarSign },
              { label: 'Balance Due', value: fmt(project.balance_due), icon: FileText },
              { label: 'Payments', value: fmt(project.payments_received), icon: DollarSign },
              { label: 'Invoiced', value: totalInvoiced ? fmt(totalInvoiced) : '—', icon: FileText },
            ].map(f => (
              <div key={f.label}>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1 mb-1">
                  <f.icon className="w-3 h-3" /> {f.label}
                </p>
                <p className="text-base font-bold text-gray-900">{f.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Tabbed content ── */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="border-b border-gray-100 px-6">
            <div className="flex">
              {TABS.map(t => (
                <button
                  key={t.value}
                  onClick={() => setActiveTab(t.value)}
                  className={`h-12 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === t.value
                      ? 'border-gray-900 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            <ProjectWorkflowBanner project={project} documents={documents} isInternalUser={isInternalUser} onProjectUpdated={handleProjectUpdated} projectParties={projectParties} allParties={allParties} partyAddresses={partyAddresses} />
            {!isInternalUser && <ClientApprovalPanel projectId={project.id} />}
            {activeTab === 'overview' && (
              <ProjectOverviewTab
                project={project}
                invoices={invoices}
                auditEvents={auditEvents}
                deadlines={deadlines}
                onProjectUpdated={handleProjectUpdated}
              />
            )}
            {activeTab === 'jobsite' && (
              <ProjectJobsiteTab project={project} deadlines={deadlines} onProjectUpdated={handleProjectUpdated} />
            )}
            {activeTab === 'people' && (
              <ProjectPeopleTab projectParties={projectParties} allParties={allParties} onProjectUpdated={handleProjectUpdated} />
            )}
            {activeTab === 'contacts' && (
              <ProjectContactsTab project={project} projectParties={projectParties} allParties={allParties} />
            )}
            {activeTab === 'compliance' && (
              <ProjectComplianceTab
                project={project}
                projectParties={projectParties}
                allParties={allParties}
                deadlines={deadlines}
                documents={documents}
                isResearchApproved={['research_approved', 'ready_for_compliance'].includes(project.workflow_status) || isInternalUser}
              />
            )}
            {activeTab === 'financials' && (
              <ProjectFinancialsTab project={project} invoices={invoices} onProjectUpdated={handleProjectUpdated} />
            )}
            {activeTab === 'documents' && (() => {
              const COMPLIANCE_TYPES = new Set(['preliminary_notice', 'notice_of_intent', 'mechanics_lien', 'bond_claim', 'lien_release', 'demand_letter']);
              const projectDocuments = documents.filter(d => !COMPLIANCE_TYPES.has(d.type) || d.status === 'sent' || d.status === 'completed');
              return <ProjectDocumentsTab project={project} documents={projectDocuments} />;
            })()}
            {activeTab === 'agency' && isAgencyUser && (
              <ApprovedResearchTab
                project={project}
                projectParties={projectParties}
                allParties={allParties}
                deadlines={deadlines}
                auditEvents={auditEvents}
              />
            )}
            {activeTab === 'recording' && isAgencyUser && (
              <RecordingTab
                project={project}
                projectParties={projectParties}
                allParties={allParties}
                documents={documents}
                deadlines={deadlines}
                currentUser={currentUser}
                onProjectUpdated={handleProjectUpdated}
              />
            )}
            {activeTab === 'phases' && (
              <ProjectPhasesTab project={project} />
            )}
          </div>
        </div>
      </div>

      {showCancel && (
        <CancelProjectModal
          project={project}
          currentUser={currentUser}
          isAgencyUser={!!isAgencyUser}
          onClose={() => setShowCancel(false)}
          onDone={handleProjectUpdated}
        />
      )}
      {showReopen && (
        <ReopenProjectModal
          project={project}
          currentUser={currentUser}
          isAgencyUser={!!isAgencyUser}
          onClose={() => setShowReopen(false)}
          onDone={handleProjectUpdated}
        />
      )}

    </div>
  );
}