import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  Clock, FileText, AlertTriangle, Plus, ChevronRight,
  FilePlus, Shield, Search, Building2, MapPin, User
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { format, differenceInDays } from 'date-fns';
import PageHeader from '../components/shared/PageHeader';
import StatusBadge from '../components/shared/StatusBadge';
import { getApplicableDocuments, getMissingFields } from '../components/compliance/complianceRules';
import DocumentPreviewModal from '../components/compliance/DocumentPreviewModal';
import MissingInfoModal from '../components/compliance/MissingInfoModal';
import FinalizedDocumentViewer from '../components/compliance/FinalizedDocumentViewer';

// ── Constants ────────────────────────────────────────────────
const MANUAL_DEADLINE_TYPES = [
  { value: 'preliminary_notice', label: 'Preliminary Notice' },
  { value: 'lien_filing', label: 'Lien Filing' },
  { value: 'bond_claim', label: 'Bond Claim' },
  { value: 'lien_release', label: 'Lien Release' },
  { value: 'suit_deadline', label: 'Suit Deadline' },
  { value: 'other', label: 'Other' },
];

const DOC_TYPES = [
  { value: 'preliminary_notice', label: 'Preliminary Notice' },
  { value: 'notice_of_intent', label: 'Notice of Intent' },
  { value: 'mechanics_lien', label: "Mechanics' Lien" },
  { value: 'bond_claim', label: 'Bond Claim' },
  { value: 'lien_release', label: 'Lien Release' },
  { value: 'demand_letter', label: 'Demand Letter' },
  { value: 'other', label: 'Other' },
];

const DOC_STATUS_CFG = {
  draft:     { label: 'Draft',     cls: 'bg-gray-100 text-gray-600' },
  ready:     { label: 'Ready',     cls: 'bg-blue-50 text-blue-700' },
  sent:      { label: 'Sent',      cls: 'bg-teal-50 text-teal-700' },
  served:    { label: 'Served',    cls: 'bg-teal-50 text-teal-700' },
  recorded:  { label: 'Recorded',  cls: 'bg-purple-50 text-purple-700' },
  completed: { label: 'Completed', cls: 'bg-green-50 text-green-700' },
};

const DEADLINE_FILTER_TABS = [
  { key: 'all',            label: 'All Active' },
  { key: 'upcoming',       label: 'Upcoming' },
  { key: 'due_soon',       label: 'Due Soon' },
  { key: 'overdue',        label: 'Overdue' },
  { key: 'actions_needed', label: 'Actions Needed' },
];

const TIME_WINDOW_TABS = [
  { key: 'all',  label: 'All' },
  { key: '14',   label: 'Next 14 Days' },
  { key: '30',   label: 'Next 30 Days' },
  { key: '60',   label: 'Next 60 Days' },
  { key: '90',   label: 'Next 90 Days' },
  { key: '180',  label: 'Next 6 Months' },
];

const DOC_FILTER_TABS = [
  { key: 'all',                label: 'All Documents' },
  { key: 'preliminary_notice', label: 'Prelim Notices' },
  { key: 'notice_of_intent',   label: 'Notice of Intent' },
  { key: 'mechanics_lien',     label: "Mechanics' Liens" },
  { key: 'bond_claim',         label: 'Bond Claims' },
  { key: 'lien_release',       label: 'Lien Releases' },
];

// Rule source labels by doc type
const RULE_SOURCES = {
  preliminary_notice: 'FL Stat §713.06',
  claim_of_lien:      'FL Stat §713.08',
  bond_prelim:        'FL Stat §255.05',
  notice_nonpayment:  'FL Stat §255.05',
};

// Statuses that mean the compliance step is truly done and should no longer appear as an active deadline.
// NOTE: 'draft' and 'ready' are intentionally excluded — they represent in-progress workflow states
// where user action is still required (review / approve). Only terminal delivery statuses clear the step.
const COMPLETED_STATUSES = new Set(['sent', 'served', 'recorded', 'completed']);

// ── Sub-components ───────────────────────────────────────────
function DaysChip({ days }) {
  if (days < 0)   return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">{Math.abs(days)}d overdue</span>;
  if (days === 0) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">Due today</span>;
  if (days <= 7)  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">{days}d left</span>;
  if (days <= 15) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-700">{days}d left</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">{days}d left</span>;
}

function StatusChip({ status }) {
  const cfg = {
    overdue:  'bg-red-50 text-red-700 border-red-200',
    due_soon: 'bg-amber-50 text-amber-700 border-amber-200',
    upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
  };
  const labels = { overdue: 'Overdue', due_soon: 'Due Soon', upcoming: 'Upcoming' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg[status] || 'bg-gray-100 text-gray-500 border-gray-200'}`}>
      {labels[status] || status}
    </span>
  );
}

function FilterBar({ tabs, active, onChange }) {
  return (
    <div className="flex items-center gap-1 bg-gray-50 rounded-xl p-1 flex-wrap">
      {tabs.map(f => (
        <button
          key={f.key}
          onClick={() => onChange(f.key)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
            active === f.key ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────
export default function Compliance() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [deadlineFilter, setDeadlineFilter] = useState('all');
  const [timeWindow, setTimeWindow] = useState('all');
  const [docFilter, setDocFilter] = useState('all');
  const [showDocDialog, setShowDocDialog] = useState(false);
  const [docForm, setDocForm] = useState({ type: '', title: '', status: 'draft', notes: '' });
  const [previewState, setPreviewState] = useState(null); // { doc, project, resolvedParties }
  const [missingState, setMissingState] = useState(null); // { doc, project, resolvedParties, missingFields }
  const [extraValues, setExtraValues] = useState({});
  const [viewingFinalDoc, setViewingFinalDoc] = useState(null); // Document record with content_snapshot
  const [projectPickerAction, setProjectPickerAction] = useState(null); // { label, docType } | null
  const [projectSearch, setProjectSearch] = useState('');
  // Track opted-out optional docs per project — stored in localStorage, re-read on each render
  const [optOutVersion, setOptOutVersion] = useState(0); // increment to force re-compute
  const queryClient = useQueryClient();

  const handleDashboardOptOut = (projectId, docId) => {
    const key = `opted_out_docs_${projectId}`;
    try {
      const current = JSON.parse(localStorage.getItem(key) || '[]');
      if (!current.includes(docId)) {
        localStorage.setItem(key, JSON.stringify([...current, docId]));
        setOptOutVersion(v => v + 1);
      }
    } catch {}
  };

  // ── Data fetching ──
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
    staleTime: 0,
  });
  const { data: allProjectParties = [] } = useQuery({
    queryKey: ['all_project_parties'],
    queryFn: () => base44.entities.ProjectParty.list('-created_date', 500),
    staleTime: 0,
  });
  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 200),
    staleTime: 0,
  });
  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 500),
    staleTime: 0,
  });
  const { data: orgs = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => base44.entities.Organization.list(),
  });
  const organization = orgs[0] || null;

  // ── Mutations ──
  const createDoc = useMutation({
    mutationFn: (d) => base44.entities.Document.create(d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['documents'] }); setShowDocDialog(false); },
  });

  // ── Index lookups ──
  const projectMap = useMemo(() => Object.fromEntries(projects.map(p => [p.id, p])), [projects]);

  const ppByProject = useMemo(() => {
    const map = {};
    allProjectParties.forEach(pp => {
      if (!map[pp.project_id]) map[pp.project_id] = [];
      map[pp.project_id].push(pp);
    });
    return map;
  }, [allProjectParties]);

  const docsByProject = useMemo(() => {
    const map = {};
    documents.forEach(doc => {
      if (!doc.project_id) return;
      if (!map[doc.project_id]) map[doc.project_id] = [];
      map[doc.project_id].push(doc);
    });
    return map;
  }, [documents]);

  // ── Open document review modal from the deadlines table ──
  const openDocumentReview = async (d) => {
    const project = projectMap[d.project_id];
    if (!project) return;

    const pps = ppByProject[project.id] || [];

    // Load PartyAddress records for all parties on this project
    const partyAddressMap = {};
    await Promise.all(
      pps.map(pp =>
        base44.entities.PartyAddress.filter({ party_id: pp.party_id })
          .then(addrs => { partyAddressMap[pp.party_id] = addrs; })
          .catch(() => { partyAddressMap[pp.party_id] = []; })
      )
    );

    const resolvedParties = pps.map(pp => ({
      ...pp,
      party: {
        ...(allParties.find(p => p.id === pp.party_id) || {}),
        addresses: partyAddressMap[pp.party_id] || [],
      },
    }));

    // Derive isPublic from project data
    const isPublic = ['public', 'dot', 'federal', 'Public', 'DOT', 'Federal'].includes(project.project_type)
      || pps.some(pp => pp.role_on_project === 'surety');

    // Find the applicable doc object from the rules engine
    let applicable;
    try { applicable = getApplicableDocuments(project, resolvedParties, isPublic); }
    catch { return; }
    const docObj = applicable.find(a => a.id === d.docType);
    if (!docObj) return;

    // Merge org default L&M
    const effectiveProject = (!project.labor_and_materials && organization?.default_labor_and_materials)
      ? { ...project, labor_and_materials: organization.default_labor_and_materials }
      : project;

    // Check for missing fields
    const missing = getMissingFields(docObj.id, effectiveProject, resolvedParties, organization);
    if (missing.length > 0) {
      setMissingState({ doc: docObj, project: effectiveProject, resolvedParties, missingFields: missing });
    } else {
      setPreviewState({ doc: docObj, project: effectiveProject, resolvedParties });
    }
  };

  // ── Core: compute NEXT required deadline step per project (one per project) ──
  const computedDeadlines = useMemo(() => {
    // Workflow order — same as ProjectComplianceTab sort
    const WORKFLOW_ORDER = {
      supplier_notice: 1,          // AL #6SN public prelim — MUST precede bond_claim
      preliminary_notice: 1,
      al_public_prelim: 1,
      bond_prelim: 1,
      notice_to_owner_prior: 2,
      notice_unpaid_balance: 3,
      notice_nonpayment: 4,
      bond_claim: 4,
      claim_of_lien: 5,
      lien_release: 6,
    };

    const activeProjects = projects.filter(p => ['active', 'future'].includes(p.status));
    const results = [];

    for (const project of activeProjects) {
      const pps = ppByProject[project.id] || [];
      const docs = docsByProject[project.id] || [];

      const isPublic = ['public', 'dot', 'federal', 'Public', 'DOT', 'Federal'].includes(project.project_type)
        || pps.some(pp => pp.role_on_project === 'surety');

      const resolvedParties = pps.map(pp => ({
        ...pp,
        party: allParties.find(p => p.id === pp.party_id) || {},
      }));

      const effectiveProject = (!project.labor_and_materials && organization?.default_labor_and_materials)
        ? { ...project, labor_and_materials: organization.default_labor_and_materials }
        : project;

      let applicable;
      try { applicable = getApplicableDocuments(effectiveProject, resolvedParties, isPublic); }
      catch { continue; }

      const optedOutKey = `opted_out_docs_${project.id}`;
      let optedOut = [];
      try { optedOut = JSON.parse(localStorage.getItem(optedOutKey) || '[]'); } catch {}

      // Sort by workflow order
      const sortedSteps = [...applicable]
        .filter(d => d.deadline && (d.required || !optedOut.includes(d.id)))
        .sort((a, b) => (WORKFLOW_ORDER[a.id] ?? 99) - (WORKFLOW_ORDER[b.id] ?? 99));

      if (!sortedSteps.length) continue;

      // Map doc types → latest Document record
      const docByType = {};
      docs.forEach(d => {
        if (!docByType[d.type] || new Date(d.created_date) > new Date(docByType[d.type].created_date)) {
          docByType[d.type] = d;
        }
      });

      const completedTypes = new Set(
        docs.filter(d => COMPLETED_STATUSES.has(d.status)).map(d => d.type)
      );

      // Find ONLY the earliest incomplete step
      const nextStep = sortedSteps.find(step => !completedTypes.has(step.id));
      if (!nextStep) continue;

      const days = differenceInDays(new Date(nextStep.deadline), new Date());
      const status = days < 0 ? 'overdue' : days <= 15 ? 'due_soon' : 'upcoming';

      let missingFields = [];
      try { missingFields = getMissingFields(nextStep.id, effectiveProject, resolvedParties, organization); }
      catch {}

      const hasMissingData = missingFields.length > 0;
      const linkedDoc = docByType[nextStep.id] || null;

      const needs_user_action =
        hasMissingData ||
        (linkedDoc && linkedDoc.status === 'draft') ||
        (linkedDoc && linkedDoc.status === 'ready');

      let action_reason = null;
      let action_category = null;
      if (hasMissingData) {
        action_reason = `Missing ${missingFields.length} required field${missingFields.length > 1 ? 's' : ''}`;
        action_category = 'missing_data';
      } else if (linkedDoc?.status === 'draft') {
        action_reason = 'Draft awaiting review';
        action_category = 'draft_review';
      } else if (linkedDoc?.status === 'ready') {
        action_reason = 'Ready — needs approval';
        action_category = 'ready_approval';
      }

      // AL-2 (notice_unpaid_balance) is Required if AL-3 (#3 notice) has NOT been mailed yet.
      // It is Optional only once AL-3 has been completed (sent/served/recorded/completed).
      let effectiveRequired = !!nextStep.required;
      if (nextStep.id === 'notice_unpaid_balance') {
        const al3Mailed = completedTypes.has('notice_to_owner_prior') || completedTypes.has('preliminary_notice');
        if (!al3Mailed) effectiveRequired = true;
      }

      results.push({
        _id: `${project.id}_${nextStep.id}`,
        project_id: project.id,
        docType: nextStep.id,
        docTitle: nextStep.title,
        deadlineLabel: nextStep.deadlineLabel || '',
        due_date: nextStep.deadline,
        days,
        status,
        required: effectiveRequired,
        rule_source: RULE_SOURCES[nextStep.id] || null,
        needs_user_action,
        action_reason,
        action_category,
        linked_document_id: linkedDoc?.id || null,
        document_status: linkedDoc?.status || null,
      });
    }

    return results.sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
  }, [projects, ppByProject, docsByProject, allParties, organization, optOutVersion]);

  // ── Stats — counts are project counts (one entry per project in computedDeadlines) ──
  const countUpcoming      = computedDeadlines.filter(d => d.status === 'upcoming').length;
  const countDueSoon       = computedDeadlines.filter(d => d.status === 'due_soon').length;
  const countOverdue       = computedDeadlines.filter(d => d.status === 'overdue').length;
  const countActionsNeeded = computedDeadlines.filter(d => d.needs_user_action).length;

  const filteredDeadlines = useMemo(() => {
    let list = computedDeadlines;

    // Status filter
    if (deadlineFilter === 'actions_needed') list = list.filter(d => d.needs_user_action);
    else if (deadlineFilter !== 'all') list = list.filter(d => d.status === deadlineFilter);

    // Time-window filter — include overdue items always, filter upcoming/due_soon by window
    if (timeWindow !== 'all') {
      const maxDays = parseInt(timeWindow, 10);
      list = list.filter(d => d.days < 0 || d.days <= maxDays);
    }

    return list;
  }, [computedDeadlines, deadlineFilter, timeWindow]);

  const filteredDocs = docFilter === 'all'
    ? documents
    : documents.filter(d => d.type === docFilter);

  const handleStatClick = (filter) => {
    if (filter) setDeadlineFilter(filter);
    setTab('deadlines');
  };

  const STAT_WIDGETS = [
    {
      label: 'Upcoming',
      value: countUpcoming,
      filter: 'upcoming',
      icon: Clock,
      bg: 'bg-blue-50 border-blue-200',
      iconColor: 'text-blue-500',
      valueColor: 'text-blue-800',
      tooltip: 'Projects with next step >15 days away',
    },
    {
      label: 'Due Soon',
      value: countDueSoon,
      filter: 'due_soon',
      icon: AlertTriangle,
      bg: 'bg-amber-50 border-amber-200',
      iconColor: 'text-amber-500',
      valueColor: 'text-amber-800',
      tooltip: 'Projects with next step due within 15 days',
    },
    {
      label: 'Overdue',
      value: countOverdue,
      filter: 'overdue',
      icon: AlertTriangle,
      bg: 'bg-red-50 border-red-200',
      iconColor: 'text-red-500',
      valueColor: 'text-red-800',
      tooltip: 'Projects with overdue next step — act immediately',
    },
    {
      label: 'Action Needed',
      value: countActionsNeeded,
      filter: 'actions_needed',
      icon: FileText,
      bg: 'bg-purple-50 border-purple-200',
      iconColor: 'text-purple-500',
      valueColor: 'text-purple-800',
      tooltip: 'Projects missing data, draft to review, or pending approval',
    },
  ];

  const COMPLIANCE_ACTIONS = [
    { icon: FilePlus, label: 'Generate Preliminary Notice', color: 'text-teal-600 bg-teal-50 border-teal-200', docType: 'preliminary_notice' },
    { icon: FilePlus, label: 'Generate Notice of Intent',   color: 'text-blue-600 bg-blue-50 border-blue-200',  docType: 'notice_of_intent' },
    { icon: FilePlus, label: "File Mechanics' Lien",        color: 'text-purple-600 bg-purple-50 border-purple-200', docType: 'mechanics_lien' },
    { icon: FilePlus, label: 'File Bond Claim',             color: 'text-amber-600 bg-amber-50 border-amber-200', docType: 'bond_claim' },
  ];

  const GENERAL_ACTIONS = [
    { icon: FilePlus, label: 'Generate Supplier Notice',      color: 'text-gray-600 bg-gray-50 border-gray-200',    docType: 'other' },
    { icon: FilePlus, label: 'Generate Conditional Release',  color: 'text-indigo-600 bg-indigo-50 border-indigo-200', docType: 'lien_release' },
    { icon: FilePlus, label: 'Generate Unconditional Release', color: 'text-rose-600 bg-rose-50 border-rose-200',   docType: 'lien_release' },
  ];

  const openProjectPicker = (action) => {
    setProjectSearch('');
    setProjectPickerAction(action);
  };

  const handleProjectSelected = (project) => {
    setProjectPickerAction(null);
    navigate(createPageUrl(`ProjectProfile?id=${project.id}&tab=compliance`));
  };

  // ── Shared column templates — MUST be identical between header and body rows ──
  const COLS_OVERVIEW  = 'grid-cols-[2fr_1.5fr_1fr_1fr_1fr_1.5fr]';
  const COLS_DEADLINES = 'grid-cols-[2fr_1.5fr_1fr_1fr_1fr_1.5fr]';

  // ── Computed deadline row ──
  function ComputedDeadlineRow({ d, colTemplate, onOptOut }) {
    const proj = projectMap[d.project_id];
    return (
      <div className={`grid ${colTemplate} px-5 py-3.5 items-center hover:bg-gray-50 transition-colors`}>
        {/* Step / Type */}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-gray-800">{d.docTitle}</p>
            {!d.required && (
              <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">Optional</span>
            )}
          </div>

          {d.needs_user_action && d.action_reason && (
            <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-full px-2 py-0.5">
              ⚡ {d.action_reason}
            </span>
          )}
          {!d.required && onOptOut && (
            <button
              onClick={() => onOptOut(d.project_id, d.docType)}
              className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-400 hover:text-red-500 transition-colors"
            >
              <span>✕</span> Don't track
            </button>
          )}
        </div>
        {/* Project */}
        <div>
          {proj
            ? <span className="text-sm font-medium text-gray-700 truncate block max-w-[160px]">{proj.name}</span>
            : <span className="text-sm text-gray-400">—</span>}
        </div>
        {/* Deadline date */}
        <div className="flex justify-center">
          <p className="text-sm text-gray-700">{d.due_date ? format(new Date(d.due_date), 'MMM d, yyyy') : '—'}</p>
        </div>
        {/* Days chip */}
        <div className="flex justify-center"><DaysChip days={d.days} /></div>
        {/* Status */}
        <div className="flex justify-center"><StatusChip status={d.status} /></div>
        {/* Action */}
        <div className="flex justify-center">
          <button
            onClick={() => openDocumentReview(d)}
            className="text-xs px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 transition-colors flex items-center gap-1.5 whitespace-nowrap font-medium"
          >
            <FileText className="w-3 h-3" /> Review Document
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Compliance" subtitle="Lien & bond claim rights — next required compliance step per project, auto-advancing on completion" />

      {/* SECTION 1 — Status Overview Widgets */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {STAT_WIDGETS.map(w => (
          <button
            key={w.label}
            onClick={() => handleStatClick(w.filter)}
            className={`${w.bg} border rounded-2xl p-4 text-left hover:shadow-md transition-all duration-150 group`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{w.label}</span>
              <w.icon className={`w-4 h-4 ${w.iconColor}`} />
            </div>
            <p className={`text-3xl font-bold ${w.valueColor}`}>{w.value}</p>
            <p className="text-xs text-gray-400 mt-1.5 leading-tight">{w.tooltip}</p>
          </button>
        ))}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="deadlines">Active Deadlines</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        {/* ── OVERVIEW TAB ── */}
        <TabsContent value="overview">

          {/* Active Compliance Deadlines — next step per project */}
          <div className="bg-white border border-gray-200 rounded-2xl mb-6">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Active Compliance Deadlines</h3>
                <p className="text-xs text-gray-400 mt-0.5">Next required step per project — automatically advances when each step is completed</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setTab('deadlines')} className="text-xs text-gray-500">
                View all <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {computedDeadlines.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Shield className="w-8 h-8 text-green-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-600">All caught up!</p>
                <p className="text-xs text-gray-400 mt-1">No active compliance steps required across your projects.</p>
              </div>
            ) : (
              <>
                <div className={`grid ${COLS_OVERVIEW} px-5 py-2.5 bg-gray-50 border-b border-gray-100`}>
                  {[
                    { label: 'Compliance Step', center: false },
                    { label: 'Project',          center: false },
                    { label: 'Deadline',         center: true  },
                    { label: 'Days Left',        center: true  },
                    { label: 'Status',           center: true  },
                    { label: 'Action',           center: true  },
                  ].map(h => (
                    <div key={h.label} className={`flex ${h.center ? 'justify-center' : ''}`}>
                      <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{h.label}</span>
                    </div>
                  ))}
                </div>
                <div className="divide-y divide-gray-50">
                  {computedDeadlines.slice(0, 8).map(d => (
                    <ComputedDeadlineRow key={d._id} d={d} colTemplate={COLS_OVERVIEW} onOptOut={handleDashboardOptOut} />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Recent Compliance Documents */}
          <div className="bg-white border border-gray-200 rounded-2xl mb-6">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Recent Compliance Documents</h3>
                <p className="text-xs text-gray-400 mt-0.5">Finalized mailed documents — click any row to view locked copy</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setTab('documents')} className="text-xs text-gray-500">
                View all <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            {documents.filter(d => d.status === 'completed').length === 0 ? (
              <div className="px-5 py-8 text-center text-gray-400 text-sm">No finalized compliance documents yet.</div>
            ) : (
              <>
                <div className="grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr] gap-4 px-5 py-2.5 bg-gray-50 border-b border-gray-100">
                  {['Document', 'Project', 'Type', 'Status', 'Created'].map(h => (
                    <span key={h} className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{h}</span>
                  ))}
                </div>
                <div className="divide-y divide-gray-50">
                  {documents.filter(d => d.status === 'completed').slice(0, 6).map(doc => {
                    const proj = doc.project_id ? projectMap[doc.project_id] : null;
                    const cfg = DOC_STATUS_CFG[doc.status] || DOC_STATUS_CFG.draft;
                    return (
                      <div
                        key={doc.id}
                        className="grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr] gap-4 px-5 py-3.5 items-center hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => setViewingFinalDoc(doc)}
                      >
                        <p className="text-sm font-semibold text-gray-800 truncate">{doc.title}</p>
                        <div>
                          {proj
                            ? <span className="text-sm font-medium text-gray-700 truncate block max-w-[150px]">{proj.name}</span>
                            : <span className="text-sm text-gray-400">—</span>}
                        </div>
                        <p className="text-xs text-gray-500">{DOC_TYPES.find(t => t.value === doc.type)?.label || doc.type}</p>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold w-fit ${cfg.cls}`}>{cfg.label}</span>
                        <p className="text-xs text-gray-400">{doc.created_date ? format(new Date(doc.created_date), 'MMM d, yyyy') : '—'}</p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Compliance Workflow Navigation */}
          <div className="bg-white border border-gray-200 rounded-2xl">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">Compliance Workflow</h3>
              <p className="text-xs text-gray-400 mt-0.5">Select a project to generate compliance or release documents.</p>
            </div>
            <div className="p-5 space-y-5">
              {/* Compliance Documents */}
              <div>
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2.5">Compliance Documents — project required</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {COMPLIANCE_ACTIONS.map(a => (
                    <button
                      key={a.label}
                      onClick={() => openProjectPicker(a)}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border ${a.color} hover:shadow-sm transition-all text-center`}
                    >
                      <a.icon className="w-5 h-5" />
                      <span className="text-xs font-medium leading-tight">{a.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              {/* General Documents */}
              <div>
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2.5">General Documents</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {GENERAL_ACTIONS.map(a => (
                    <button
                      key={a.label}
                      onClick={() => openProjectPicker(a)}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border ${a.color} hover:shadow-sm transition-all text-center`}
                    >
                      <a.icon className="w-5 h-5" />
                      <span className="text-xs font-medium leading-tight">{a.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── ACTIVE DEADLINES TAB ── */}
        <TabsContent value="deadlines">
          <div className="bg-white border border-gray-200 rounded-2xl">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-4 flex-wrap">
              <FilterBar tabs={TIME_WINDOW_TABS} active={timeWindow} onChange={setTimeWindow} />
              <p className="text-xs text-gray-400 italic">Next required step per project — {filteredDeadlines.length} project{filteredDeadlines.length !== 1 ? 's' : ''}</p>
            </div>
            {filteredDeadlines.length === 0 ? (
              <div className="py-12 text-center">
                <Shield className="w-7 h-7 text-green-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-500">No active compliance steps in this time window.</p>
              </div>
            ) : (
              <>
                <div className={`grid ${COLS_DEADLINES} px-5 py-2.5 bg-gray-50 border-b border-gray-100`}>
                  {[
                    { label: 'Compliance Step', center: false },
                    { label: 'Project',          center: false },
                    { label: 'Deadline Date',    center: true  },
                    { label: 'Days Left',        center: true  },
                    { label: 'Status',           center: true  },
                    { label: 'Action',           center: true  },
                  ].map(h => (
                    <div key={h.label} className={`flex ${h.center ? 'justify-center' : ''}`}>
                      <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{h.label}</span>
                    </div>
                  ))}
                </div>
                <div className="divide-y divide-gray-50">
                   {filteredDeadlines.map(d => (
                     <ComputedDeadlineRow key={d._id} d={d} colTemplate={COLS_DEADLINES} onOptOut={handleDashboardOptOut} />
                   ))}
                </div>
              </>
            )}
          </div>
        </TabsContent>

        {/* ── DOCUMENTS TAB ── */}
        <TabsContent value="documents">
          <div className="bg-white border border-gray-200 rounded-2xl">
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-gray-100 flex-wrap">
              <FilterBar tabs={DOC_FILTER_TABS} active={docFilter} onChange={setDocFilter} />
              <Button onClick={() => setShowDocDialog(true)} className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)] text-sm">
                <Plus className="w-4 h-4 mr-1.5" /> Add Document
              </Button>
            </div>
            {filteredDocs.length === 0 ? (
              <div className="py-12 text-center text-gray-400 text-sm">No documents found</div>
            ) : (
              <>
                <div className="grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr_1fr] gap-4 px-5 py-2.5 bg-gray-50 border-b border-gray-100">
                  {['Document', 'Project', 'Type', 'Status', 'Created', 'Updated'].map(h => (
                    <span key={h} className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{h}</span>
                  ))}
                </div>
                <div className="divide-y divide-gray-50">
                  {filteredDocs.map(doc => {
                    const proj = doc.project_id ? projectMap[doc.project_id] : null;
                    const cfg = DOC_STATUS_CFG[doc.status] || DOC_STATUS_CFG.draft;
                    return (
                      <div key={doc.id} className="grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr_1fr] gap-4 px-5 py-3.5 items-center hover:bg-gray-50 transition-colors">
                        <div>
                          <p className="text-sm font-semibold text-gray-800">{doc.title}</p>
                          {doc.notes && <p className="text-xs text-gray-400 truncate max-w-[180px]">{doc.notes}</p>}
                        </div>
                        <div>
                          {proj
                            ? <button onClick={() => navigate(createPageUrl(`ProjectProfile?id=${proj.id}`))} className="text-sm text-blue-600 hover:underline font-medium truncate block max-w-[150px]">{proj.name}</button>
                            : <span className="text-sm text-gray-400">—</span>}
                        </div>
                        <p className="text-xs text-gray-600">{DOC_TYPES.find(t => t.value === doc.type)?.label || doc.type}</p>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold w-fit ${cfg.cls}`}>{cfg.label}</span>
                        <p className="text-xs text-gray-400">{doc.created_date ? format(new Date(doc.created_date), 'MMM d, yyyy') : '—'}</p>
                        <p className="text-xs text-gray-400">{doc.updated_date ? format(new Date(doc.updated_date), 'MMM d, yyyy') : '—'}</p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Finalized Document Viewer — locked mailed copy */}
      {viewingFinalDoc && (
        <FinalizedDocumentViewer
          document={viewingFinalDoc}
          onClose={() => setViewingFinalDoc(null)}
        />
      )}

      {/* Missing Info Modal — triggered when required fields are absent */}
      {missingState && (
        <MissingInfoModal
          doc={missingState.doc}
          missingFields={missingState.missingFields}
          project={missingState.project}
          resolvedParties={missingState.resolvedParties}
          organization={organization}
          onClose={() => setMissingState(null)}
          onSaved={(values) => {
            const { doc, project, resolvedParties } = missingState;
            setExtraValues(prev => ({ ...prev, ...values }));
            setMissingState(null);
            setPreviewState({ doc, project, resolvedParties });
          }}
        />
      )}

      {/* Document Preview Modal — full review & approval flow */}
      {previewState && (
        <DocumentPreviewModal
          doc={previewState.doc}
          project={previewState.project}
          resolvedParties={previewState.resolvedParties}
          extraValues={extraValues}
          onClose={() => { setPreviewState(null); setExtraValues({}); }}
          onDocumentCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['documents'] });
            setPreviewState(null);
            setExtraValues({});
          }}
        />
      )}

      {/* Select Project Modal */}
      <Dialog open={!!projectPickerAction} onOpenChange={open => !open && setProjectPickerAction(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Select Project</DialogTitle>
            <p className="text-sm text-gray-500 mt-1">Choose a project to generate: <span className="font-medium text-gray-700">{projectPickerAction?.label}</span></p>
          </DialogHeader>
          <div className="mt-2 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400"
              placeholder="Search projects..."
              value={projectSearch}
              onChange={e => setProjectSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="mt-3 max-h-80 overflow-y-auto divide-y divide-gray-100">
            {projects
              .filter(p => ['active', 'future', 'on_hold'].includes(p.status))
              .filter(p => !projectSearch || p.name?.toLowerCase().includes(projectSearch.toLowerCase()) || p.address?.toLowerCase().includes(projectSearch.toLowerCase()))
              .map(p => (
                <button
                  key={p.id}
                  onClick={() => handleProjectSelected(p)}
                  className="w-full text-left px-3 py-3 hover:bg-gray-50 transition-colors rounded-lg"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 w-7 h-7 rounded-md bg-teal-50 border border-teal-200 flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-3.5 h-3.5 text-teal-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">{p.name}</p>
                      {(p.address || p.city) && (
                        <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          {[p.address, p.city, p.state].filter(Boolean).join(', ')}
                        </p>
                      )}
                    </div>
                    <span className={`ml-auto flex-shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      p.status === 'active' ? 'bg-green-50 text-green-700' :
                      p.status === 'future' ? 'bg-blue-50 text-blue-700' :
                      'bg-gray-100 text-gray-500'
                    }`}>{p.status}</span>
                  </div>
                </button>
              ))}
            {projects.filter(p => ['active', 'future', 'on_hold'].includes(p.status) && (!projectSearch || p.name?.toLowerCase().includes(projectSearch.toLowerCase()))).length === 0 && (
              <p className="py-8 text-center text-sm text-gray-400">No projects found.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Document Dialog */}
      <Dialog open={showDocDialog} onOpenChange={setShowDocDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Document</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <Label>Title *</Label>
              <Input value={docForm.title} onChange={e => setDocForm({ ...docForm, title: e.target.value })} />
            </div>
            <div>
              <Label>Type *</Label>
              <Select value={docForm.type} onValueChange={v => setDocForm({ ...docForm, type: v })}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>{DOC_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={docForm.status} onValueChange={v => setDocForm({ ...docForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['draft','ready','sent','served','recorded','completed'].map(s => (
                    <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={docForm.notes} onChange={e => setDocForm({ ...docForm, notes: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDocDialog(false)}>Cancel</Button>
              <Button onClick={() => createDoc.mutate(docForm)} disabled={!docForm.title || !docForm.type} className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]">Add Document</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}