import React, { useState, useMemo } from 'react';
import ComplianceProductionReport from '@/components/compliance/ComplianceProductionReport';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { getApplicableDocuments } from '@/components/compliance/complianceRules';
import { createPageUrl } from '@/utils';
import {
  Clock, ChevronRight, AlertCircle, Search, ShieldAlert, Download,
  Filter, X, FileText, CheckCircle2, AlertTriangle, Calendar, ChevronDown, ChevronUp
} from 'lucide-react';
import { format, differenceInDays, isToday, isThisWeek, isThisMonth } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const PROJECT_TYPE_LABELS = { private:'Private/Commercial', public:'Public/Govt', dot:'DOT', federal:'Federal', residential:'Residential' };

const WORKFLOW_LABELS = {
  in_research:'In Research', pending_crm_review:'Pending CRM', client_document_creation:'Doc Creation',
  ready_to_mail:'Ready to Mail', mailed:'Mailed', mailing_canceled:'Mailing Canceled',
  in_compliance:'In Compliance', pending_client_review:'Pending Client Review',
  compliance_post_signature:'Post Signature', submitted_for_recording:'Submitted for Recording',
  recording_complete:'Recording Complete', completed:'Completed',
};
const WORKFLOW_COLORS = {
  in_research:'bg-purple-50 text-purple-700 border-purple-200',
  pending_crm_review:'bg-orange-50 text-orange-700 border-orange-200',
  client_document_creation:'bg-blue-50 text-blue-700 border-blue-200',
  ready_to_mail:'bg-teal-50 text-teal-700 border-teal-200',
  mailed:'bg-indigo-50 text-indigo-700 border-indigo-200',
  in_compliance:'bg-green-50 text-green-700 border-green-200',
  pending_client_review:'bg-amber-50 text-amber-700 border-amber-200',
  compliance_post_signature:'bg-cyan-50 text-cyan-700 border-cyan-200',
  submitted_for_recording:'bg-violet-50 text-violet-700 border-violet-200',
  recording_complete:'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const DOC_TYPE_LABELS = {
  preliminary_notice: 'Preliminary Notice',
  notice_of_intent: 'Notice of Intent',
  mechanics_lien: 'Mechanics Lien',
  bond_claim: 'Bond Claim',
  lien_release: 'Lien Release',
  demand_letter: 'Demand Letter',
  other: 'Other',
};

function DeadlinePill({ daysLeft, isOverdue }) {
  if (isOverdue) return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200">
      <AlertTriangle className="w-3 h-3" />{Math.abs(daysLeft)}d overdue
    </span>
  );
  if (daysLeft === 0) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-600 border border-red-200">Due Today</span>;
  if (daysLeft <= 7) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700 border border-amber-200">{daysLeft}d left</span>;
  if (daysLeft <= 30) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">{daysLeft}d left</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-600 border border-gray-200">{daysLeft}d left</span>;
}

function DocStatusPill({ status }) {
  const cfg = {
    not_generated: { cls: 'bg-gray-100 text-gray-500 border-gray-200', label: 'Not Generated' },
    generated: { cls: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Generated' },
    sent: { cls: 'bg-teal-50 text-teal-700 border-teal-200', label: 'Sent' },
    served: { cls: 'bg-teal-50 text-teal-700 border-teal-200', label: 'Served' },
    recorded: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Recorded' },
    completed: { cls: 'bg-green-100 text-green-700 border-green-200', label: 'Completed' },
    draft: { cls: 'bg-purple-50 text-purple-700 border-purple-200', label: 'Draft' },
  };
  const c = cfg[status] || cfg.not_generated;
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${c.cls}`}>{c.label}</span>;
}

function exportCSV(rows) {
  const headers = ['File #','Project','Client','State','Project Type','Next Action','Template Code','Doc Type','Deadline','Days Left','Doc Status','Workflow','Assigned CRM','Last Activity'];
  const csv = [headers.join(','), ...rows.map(r => [
    r.job_number || '',
    `"${r.name || ''}"`,
    `"${r.clientName || ''}"`,
    r.state || '',
    PROJECT_TYPE_LABELS[r.project_type] || r.project_type || '',
    `"${r.nextDeadline?.title || 'N/A'}"`,
    r.nextDeadline?.code || '',
    DOC_TYPE_LABELS[r.nextDeadline?.type] || r.nextDeadline?.type || '',
    r.nextDeadline ? format(new Date(r.nextDeadline.due_date), 'yyyy-MM-dd') : '',
    r.nextDeadline ? (r.nextDeadline.isOverdue ? `${r.nextDeadline.daysLeft}d overdue` : `${r.nextDeadline.daysLeft}d`) : 'No deadline',
    r.nextDocStatus || 'not_generated',
    WORKFLOW_LABELS[r.workflow_status] || r.workflow_status || '',
    `"${r.crm?.full_name || r.crm?.email || ''}"`,
    r.updated_date ? format(new Date(r.updated_date), 'yyyy-MM-dd') : '',
  ].join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `compliance-report-${format(new Date(), 'yyyy-MM-dd')}.csv`; a.click();
}

export default function AdminComplianceReview() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('deadlines');
  const [searchTerm, setSearchTerm] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [clientFilter, setClientFilter] = useState('all');
  const [crmFilter, setCrmFilter] = useState('all');
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [docStatusFilter, setDocStatusFilter] = useState('all');
  const [workflowFilter, setWorkflowFilter] = useState('all');
  const [daysFilter, setDaysFilter] = useState('all'); // all | today | week | month | 0-7 | 8-30 | 30plus | overdue
  const [urgency, setUrgency] = useState('all'); // top tab
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [includeCanceled, setIncludeCanceled] = useState(false);

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 500) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: organizationUsers = [] } = useQuery({ queryKey: ['organization_users'], queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 2000) });
  const { data: allDocuments = [] } = useQuery({ queryKey: ['all-documents'], queryFn: () => base44.entities.Document.list('-created_date', 2000) });

  const today = new Date();

  const getCRMForClient = (orgId) => {
    const orgUser = organizationUsers.find(ou => ou.organization_id === orgId && ou.role === 'owner');
    if (!orgUser) return null;
    return allUsers.find(u => u.id === orgUser.user_id);
  };
  const getClientName = (orgId) => organizations.find(o => o.id === orgId)?.name || '—';

  const getNextDeadline = (project, projectPPs) => {
    const isPublic = ['public', 'dot', 'federal'].includes(project.project_type) || projectPPs.some(pp => pp.role_on_project === 'surety');
    let docs = [];
    try { docs = getApplicableDocuments(project, projectPPs, isPublic); } catch { return null; }
    const withDeadlines = docs
      .filter(d => d.deadline)
      .map(d => ({ ...d, daysLeft: differenceInDays(new Date(d.deadline), today), isOverdue: differenceInDays(new Date(d.deadline), today) < 0, due_date: d.deadline }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
    return withDeadlines[0] || null;
  };

  const getAllDeadlines = (project, projectPPs) => {
    const isPublic = ['public', 'dot', 'federal'].includes(project.project_type) || projectPPs.some(pp => pp.role_on_project === 'surety');
    let docs = [];
    try { docs = getApplicableDocuments(project, projectPPs, isPublic); } catch { return []; }
    return docs.filter(d => d.deadline).map(d => ({
      ...d,
      daysLeft: differenceInDays(new Date(d.deadline), today),
      isOverdue: differenceInDays(new Date(d.deadline), today) < 0,
      due_date: d.deadline,
    }));
  };

  const getDocStatus = (projectId, docType) => {
    const doc = allDocuments.find(d => d.project_id === projectId && d.type === docType);
    if (!doc) return 'not_generated';
    return doc.status || 'draft';
  };

  const enrichedProjects = useMemo(() => {
    const base = allProjects.filter(p => includeCanceled ? true : p.status !== 'cancelled' && p.workflow_status !== 'completed');
    return base.map(p => {
      const pps = allProjectParties.filter(pp => pp.project_id === p.id);
      const nextDeadline = getNextDeadline(p, pps);
      const allDls = getAllDeadlines(p, pps);
      const nextDocStatus = nextDeadline ? getDocStatus(p.id, nextDeadline.type) : null;
      const crm = getCRMForClient(p.organization_id);
      return { ...p, nextDeadline, allDeadlines: allDls, nextDocStatus, crm, clientName: getClientName(p.organization_id) };
    });
  }, [allProjects, allProjectParties, allDocuments, organizationUsers, allUsers, organizations, includeCanceled]);

  // Counts for summary cards
  const counts = useMemo(() => ({
    total: enrichedProjects.length,
    overdue: enrichedProjects.filter(p => p.nextDeadline?.isOverdue).length,
    dueToday: enrichedProjects.filter(p => p.nextDeadline && p.nextDeadline.daysLeft === 0).length,
    dueWeek: enrichedProjects.filter(p => p.nextDeadline && !p.nextDeadline.isOverdue && p.nextDeadline.daysLeft <= 7).length,
    dueMonth: enrichedProjects.filter(p => p.nextDeadline && !p.nextDeadline.isOverdue && p.nextDeadline.daysLeft <= 30).length,
    upcoming: enrichedProjects.filter(p => p.nextDeadline && !p.nextDeadline.isOverdue && p.nextDeadline.daysLeft > 30).length,
    noDeadline: enrichedProjects.filter(p => !p.nextDeadline).length,
    atRisk: enrichedProjects.filter(p => p.nextDeadline && !p.nextDeadline.isOverdue && p.nextDeadline.daysLeft <= 7 && p.nextDocStatus === 'not_generated').length,
  }), [enrichedProjects]);

  const clientOrgs = useMemo(() => organizations.filter(o => o.type === 'client'), [organizations]);
  const internalUsers = useMemo(() => allUsers.filter(u => ['master_admin','admin','crm','researcher','compliance'].includes(u.role)), [allUsers]);

  const filtered = useMemo(() => enrichedProjects.filter(p => {
    const matchesSearch = !searchTerm ||
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.job_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.clientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.address?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesState = stateFilter === 'all' || p.state === stateFilter;
    const matchesClient = clientFilter === 'all' || p.organization_id === clientFilter;
    const matchesCRM = crmFilter === 'all' || p.crm?.id === crmFilter || p.assigned_crm_email === crmFilter;
    const matchesDocType = docTypeFilter === 'all' || p.nextDeadline?.type === docTypeFilter;
    const matchesDocStatus = docStatusFilter === 'all' || p.nextDocStatus === docStatusFilter;
    const matchesWorkflow = workflowFilter === 'all' || p.workflow_status === workflowFilter;

    // Urgency (top tabs)
    const matchesUrgency = urgency === 'all' || (() => {
      const d = p.nextDeadline;
      if (urgency === 'overdue') return d?.isOverdue;
      if (urgency === 'week') return d && !d.isOverdue && d.daysLeft <= 7;
      if (urgency === 'month') return d && !d.isOverdue && d.daysLeft <= 30;
      if (urgency === 'none') return !d;
      if (urgency === 'at_risk') return d && !d.isOverdue && d.daysLeft <= 7 && p.nextDocStatus === 'not_generated';
      return true;
    })();

    // Days filter (advanced)
    const matchesDays = daysFilter === 'all' || (() => {
      const d = p.nextDeadline;
      if (daysFilter === 'overdue') return d?.isOverdue;
      if (daysFilter === 'today') return d && d.daysLeft === 0;
      if (daysFilter === 'week') return d && !d.isOverdue && d.daysLeft <= 7;
      if (daysFilter === 'month') return d && !d.isOverdue && d.daysLeft <= 30;
      if (daysFilter === '0-7') return d && !d.isOverdue && d.daysLeft <= 7;
      if (daysFilter === '8-30') return d && !d.isOverdue && d.daysLeft > 7 && d.daysLeft <= 30;
      if (daysFilter === '30plus') return d && d.daysLeft > 30;
      return true;
    })();

    return matchesSearch && matchesState && matchesClient && matchesCRM && matchesDocType && matchesDocStatus && matchesWorkflow && matchesUrgency && matchesDays;
  }).sort((a, b) => {
    const da = a.nextDeadline ? (a.nextDeadline.isOverdue ? -99999 + a.nextDeadline.daysLeft : a.nextDeadline.daysLeft) : 9999;
    const db = b.nextDeadline ? (b.nextDeadline.isOverdue ? -99999 + b.nextDeadline.daysLeft : b.nextDeadline.daysLeft) : 9999;
    return da - db;
  }), [enrichedProjects, searchTerm, stateFilter, clientFilter, crmFilter, docTypeFilter, docStatusFilter, workflowFilter, urgency, daysFilter]);

  const URGENCY_TABS = [
    { key: 'all', label: 'All Active', count: counts.total, color: 'blue' },
    { key: 'overdue', label: 'Overdue', count: counts.overdue, color: 'red' },
    { key: 'at_risk', label: 'At Risk (no doc)', count: counts.atRisk, color: 'orange' },
    { key: 'week', label: 'Due This Week', count: counts.dueWeek, color: 'amber' },
    { key: 'month', label: 'Due This Month', count: counts.dueMonth, color: 'teal' },
    { key: 'none', label: 'No Deadline', count: counts.noDeadline, color: 'gray' },
  ];

  const TAB_STYLES = {
    red: { active: 'bg-red-600 text-white border-red-600', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-red-300', count: 'text-red-600' },
    orange: { active: 'bg-orange-500 text-white border-orange-500', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-orange-300', count: 'text-orange-600' },
    amber: { active: 'bg-amber-500 text-white border-amber-500', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-amber-300', count: 'text-amber-600' },
    teal: { active: 'bg-teal-600 text-white border-teal-600', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-teal-300', count: 'text-teal-600' },
    blue: { active: 'bg-blue-600 text-white border-blue-600', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-blue-300', count: 'text-blue-600' },
    gray: { active: 'bg-gray-600 text-white border-gray-600', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-gray-400', count: 'text-gray-500' },
  };

  const hasActiveFilters = stateFilter !== 'all' || clientFilter !== 'all' || crmFilter !== 'all' || docTypeFilter !== 'all' || docStatusFilter !== 'all' || workflowFilter !== 'all' || daysFilter !== 'all';

  const clearFilters = () => {
    setStateFilter('all'); setClientFilter('all'); setCrmFilter('all');
    setDocTypeFilter('all'); setDocStatusFilter('all'); setWorkflowFilter('all'); setDaysFilter('all');
    setSearchTerm(''); setUrgency('all');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Compliance Command Center</h1>
          <p className="text-xs text-gray-400">Deadline monitoring, document tracking &amp; compliance reporting</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-gray-500 cursor-pointer mr-2">
            <input type="checkbox" checked={includeCanceled} onChange={e => setIncludeCanceled(e.target.checked)} className="rounded" />
            Include Canceled
          </label>
          <Button variant="outline" size="sm" onClick={() => exportCSV(filtered)} className="gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="bg-white border-b border-gray-200 px-8">
        <div className="flex">
          {[
            { key: 'deadlines', label: 'Deadline Monitoring' },
            { key: 'production', label: 'Production Reporting' },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`h-11 px-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === t.key
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'production' && (
        <div className="p-6 max-w-[1800px]"><ComplianceProductionReport /></div>
      )}
      {activeTab === 'deadlines' && (
      <div className="p-6 max-w-[1800px]">

        {/* Summary Cards */}
        <div className="grid grid-cols-4 lg:grid-cols-8 gap-3 mb-5">
          {[
            { label: 'Active', value: counts.total, color: 'text-gray-900', bg: 'bg-white' },
            { label: 'Overdue', value: counts.overdue, color: 'text-red-700', bg: 'bg-red-50 border-red-200' },
            { label: 'Due Today', value: counts.dueToday, color: 'text-red-600', bg: 'bg-white' },
            { label: 'Due This Week', value: counts.dueWeek, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
            { label: 'Due This Month', value: counts.dueMonth, color: 'text-blue-700', bg: 'bg-white' },
            { label: 'Upcoming 30+', value: counts.upcoming, color: 'text-teal-700', bg: 'bg-white' },
            { label: 'At Risk', value: counts.atRisk, color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200', title: 'Due soon with no document generated' },
            { label: 'No Deadline', value: counts.noDeadline, color: 'text-gray-500', bg: 'bg-white' },
          ].map(c => (
            <div key={c.label} title={c.title} className={`${c.bg} border border-gray-200 rounded-xl p-3 text-center`}>
              <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
              <p className="text-[10px] text-gray-400 font-medium mt-0.5 uppercase tracking-wide">{c.label}</p>
            </div>
          ))}
        </div>


        {/* Search + Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input placeholder="Search file #, project name, client, or address..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9" />
            </div>
            <Button variant="outline" size="sm" onClick={() => setShowAdvanced(a => !a)} className="gap-1.5 flex-shrink-0">
              <Filter className="w-3.5 h-3.5" />
              {showAdvanced ? 'Hide' : 'Advanced'} Filters
              {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-gray-500 flex-shrink-0">
                <X className="w-3.5 h-3.5" /> Clear
              </Button>
            )}
          </div>

          {/* Basic filters always visible */}
          <div className="grid grid-cols-3 gap-3">
            <Select value={clientFilter} onValueChange={setClientFilter}>
              <SelectTrigger><SelectValue placeholder="All Clients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clients</SelectItem>
                {clientOrgs.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger><SelectValue placeholder="All States" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={daysFilter} onValueChange={setDaysFilter}>
              <SelectTrigger><SelectValue placeholder="Deadline Range" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Deadline</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="today">Due Today</SelectItem>
                <SelectItem value="week">Due This Week</SelectItem>
                <SelectItem value="month">Due This Month</SelectItem>
                <SelectItem value="0-7">0–7 Days</SelectItem>
                <SelectItem value="8-30">8–30 Days</SelectItem>
                <SelectItem value="30plus">30+ Days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Advanced filters */}
          {showAdvanced && (
            <div className="grid grid-cols-4 gap-3 mt-3 pt-3 border-t border-gray-100">
              <Select value={docTypeFilter} onValueChange={setDocTypeFilter}>
                <SelectTrigger><SelectValue placeholder="Document Type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Document Types</SelectItem>
                  {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={docStatusFilter} onValueChange={setDocStatusFilter}>
                <SelectTrigger><SelectValue placeholder="Document Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any Doc Status</SelectItem>
                  <SelectItem value="not_generated">Not Generated</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="generated">Generated</SelectItem>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="served">Served</SelectItem>
                  <SelectItem value="recorded">Recorded</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={workflowFilter} onValueChange={setWorkflowFilter}>
                <SelectTrigger><SelectValue placeholder="Workflow Stage" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Workflow Stages</SelectItem>
                  {Object.entries(WORKFLOW_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={crmFilter} onValueChange={setCrmFilter}>
                <SelectTrigger><SelectValue placeholder="Assigned CRM" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All CRM Users</SelectItem>
                  {internalUsers.map(u => <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Results count */}
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-gray-500">
            Showing <span className="font-semibold text-gray-800">{filtered.length}</span> compliance item{filtered.length !== 1 ? 's' : ''}
            {hasActiveFilters && <span className="text-purple-600 ml-1">(filtered)</span>}
          </p>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <ShieldAlert className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No compliance items match the current filters</p>
              <p className="text-xs mt-1 text-gray-300">Try adjusting your filters or clearing search</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>Clear All Filters</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">File #</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Project / Client</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide">State / Type</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Next Required Action</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">Template</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">Deadline</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">Days Left</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">Doc Status</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Workflow</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide">CRM</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">Last Activity</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map(p => {
                    const isAtRisk = p.nextDeadline && !p.nextDeadline.isOverdue && p.nextDeadline.daysLeft <= 7 && p.nextDocStatus === 'not_generated';
                    const rowBg = p.nextDeadline?.isOverdue ? 'bg-red-50/40' : isAtRisk ? 'bg-amber-50/30' : 'hover:bg-gray-50/60';
                    return (
                      <tr key={p.id} className={`transition-colors ${rowBg}`}>
                        <td className="px-4 py-3.5">
                          <span className="text-xs font-bold font-mono text-gray-800">{p.job_number || '—'}</span>
                        </td>
                        <td className="px-4 py-3.5 max-w-[180px]">
                          <p className="text-sm font-semibold text-teal-700 hover:underline truncate cursor-pointer" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}>{p.name}</p>
                          <p className="text-[11px] text-gray-400 truncate mt-0.5">{p.clientName}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-semibold text-gray-700">{p.state || '—'}</p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{PROJECT_TYPE_LABELS[p.project_type] || '—'}</p>
                        </td>
                        <td className="px-4 py-3.5 max-w-[200px]">
                          {p.nextDeadline ? (
                            <div>
                              <p className="text-xs font-semibold text-gray-800 truncate">{p.nextDeadline.title || p.nextDeadline.id?.replace(/_/g, ' ')}</p>
                              <p className="text-[10px] text-gray-400 mt-0.5">{DOC_TYPE_LABELS[p.nextDeadline.type] || p.nextDeadline.type}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-300 italic">No compliance docs due</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {p.nextDeadline?.code ? (
                            <span className="inline-flex px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200 uppercase">{p.nextDeadline.code}</span>
                          ) : <span className="text-xs text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {p.nextDeadline ? (
                            <span className="text-xs font-medium text-gray-700">{format(new Date(p.nextDeadline.due_date), 'MMM d, yyyy')}</span>
                          ) : <span className="text-xs text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3.5">
                          {p.nextDeadline ? (
                            <DeadlinePill daysLeft={p.nextDeadline.daysLeft} isOverdue={p.nextDeadline.isOverdue} />
                          ) : <span className="text-xs text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3.5">
                          {p.nextDeadline ? (
                            <DocStatusPill status={p.nextDocStatus || 'not_generated'} />
                          ) : <span className="text-xs text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${WORKFLOW_COLORS[p.workflow_status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                            {WORKFLOW_LABELS[p.workflow_status] || p.workflow_status?.replace(/_/g, ' ') || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-xs text-gray-600">{p.crm?.full_name || p.crm?.email || '—'}</span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="text-xs text-gray-400">
                            {p.updated_date ? format(new Date(p.updated_date), 'MMM d') : '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}>
                              Open <ChevronRight className="w-3 h-3 ml-0.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}#compliance`))}>
                              <FileText className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}