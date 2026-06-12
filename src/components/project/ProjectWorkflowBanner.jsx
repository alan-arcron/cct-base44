import React, { useState, useMemo, useEffect as useEffectReact } from 'react';
import { Clock, Search, CheckCircle2, Lock, Send, RotateCcw, MessageSquare } from 'lucide-react';
import WorkflowGuidancePanel from '@/components/workflow/WorkflowGuidancePanel';
import SLABadge from '@/components/workflow/SLABadge';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { isResearcher, isCRM, isAdmin, isMasterAdmin } from '@/lib/rbac';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

const RESEARCH_ACTIVE_STATUSES = ['research_in_progress', 'in_research_queue', 'in_research'];

const WORKFLOW_STAGES = {
  research_in_progress: {
    icon: Clock,
    color: 'bg-amber-50 border-amber-200',
    iconColor: 'text-amber-500',
    title: 'Research in Progress',
    message: 'Your project is currently under internal review. Documents will be available for processing once research is completed.',
    locked: true,
  },
  in_research_queue: {
    icon: Clock,
    color: 'bg-amber-50 border-amber-200',
    iconColor: 'text-amber-500',
    title: 'Research in Progress',
    message: 'Your project has been queued for research. Documents will be available for processing once research is completed.',
    locked: true,
  },
  in_research: {
    icon: Search,
    color: 'bg-blue-50 border-blue-200',
    iconColor: 'text-blue-500',
    title: 'Research in Progress',
    message: 'Our team is actively researching your project details. Documents will be available for processing once research is completed.',
    locked: true,
  },

  research_approved: {
    icon: CheckCircle2,
    color: 'bg-teal-50 border-teal-200',
    iconColor: 'text-teal-500',
    title: 'Ready for Compliance',
    message: 'Your project research has been completed. You may now review and process compliance documents.',
    locked: false,
  },
  ready_for_compliance: {
    icon: CheckCircle2,
    color: 'bg-green-50 border-green-200',
    iconColor: 'text-green-500',
    title: 'Ready for Compliance',
    message: 'Your project research has been completed. You may now review and process compliance documents.',
    locked: false,
  },
};

// Request Review Modal
function RequestReviewModal({ project, user, onClose, onSent }) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!note.trim()) return;
    setSending(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'ESCALATED_TO_CRM',
      user_email: user?.email || 'unknown',
      organization_id: project.organization_id,
      details: `[Review Request] ${user?.full_name || user?.email} requested CRM review on "${project.name}": ${note.trim()}`,
    });
    setSending(false);
    onSent();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <h3 className="text-base font-bold text-gray-900 mb-1">Request CRM Review</h3>
        <p className="text-xs text-gray-500 mb-4">
          Project: <span className="font-medium text-gray-700">{project.name}</span>
          {project.job_number && <span className="ml-1 font-mono text-gray-500">({project.job_number})</span>}
        </p>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Describe the question, issue, or item you need CRM to review before finalizing research..."
          className="h-28 mb-4"
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
          <Button
            onClick={handleSend}
            disabled={!note.trim() || sending}
            className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? 'Sending...' : 'Send to CRM'}
          </Button>
        </div>
      </div>
    </div>
  );
}

const NOC_STATES = new Set(['FL','GA','WI','NC','MA','OH','AZ','CO','MI','TX','AR','KY','LA','MN','MS','MO','NV','SC','VA','WV']);
const PARCEL_STATES = new Set(['CA','FL','TX','GA','OH','NC','CO','AZ','WA','NV','WI','IL','MO','MN','IN']);
const LEGAL_DESC_STATES = new Set(['CA','TX','FL','NY','IL','PA','OH','GA','NC','CO','AZ','WA','NV','MN','WI','MO','IN','TN','MD','VA']);

function loadVerifiedKeys(project) {
  try { return new Set(JSON.parse(project.research_verifications || '[]')); } catch { return new Set(); }
}

export default function ProjectWorkflowBanner({ project, documents = [], isInternalUser = false, onProjectUpdated, projectParties = [], allParties = [], partyAddresses = [] }) {
  const { user } = useCurrentUser();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [researchImageCount, setResearchImageCount] = useState(0);

  const isResearcherUser = isResearcher(user);
  const isSupervisor = isCRM(user) || isAdmin(user) || isMasterAdmin(user);
  const isActiveResearch = RESEARCH_ACTIVE_STATUSES.includes(project.workflow_status);
  const isNewWorkflowStatus = !RESEARCH_ACTIVE_STATUSES.includes(project.workflow_status) &&
    project.workflow_status &&
    !['research_approved','ready_for_compliance'].includes(project.workflow_status);

  // Fetch the latest CRM "sent back" event so we can show the reason
  const { data: sendBackEvents = [] } = useQuery({
    queryKey: ['send_back_events', project.id],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: project.id, action: 'CRM_SENT_BACK_TO_RESEARCH' }, '-created_date', 1),
    enabled: !!project.id && isActiveResearch,
  });
  const latestSendBack = sendBackEvents[0] || null;
  const sendBackNote = latestSendBack?.details
    ? latestSendBack.details.replace(/^Research sent back for corrections\.\s*Note:\s*/i, '').replace(/\.\s*Sent by:.*$/, '').trim()
    : null;

  // Fetch research image count for attachment validation
  const { data: researchImages = [] } = useQuery({
    queryKey: ['research_images_banner', project.id],
    queryFn: () => base44.entities.JobsiteResearchImage.filter({ project_id: project.id }),
    enabled: !!project.id && isActiveResearch,
  });

  useEffectReact(() => {
    setResearchImageCount(researchImages.length);
  }, [researchImages]);

  const getMissingRequiredFields = () => {
    const missing = [];
    const verifiedKeys = loadVerifiedKeys(project);
    const state = project.state || '';

    // Group 1: Jobsite & Property
    const jobsiteChecks = [
      { key: 'project_type', label: 'Project Type', value: project.project_type },
      { key: 'jobsite_address', label: 'Street Address', value: project.address },
      { key: 'jobsite_city', label: 'City', value: project.city },
      { key: 'jobsite_state', label: 'State', value: project.state },
      { key: 'jobsite_county', label: 'County', value: project.county || (project.county_recorder_id ? 'linked' : null) },
      { key: 'jobsite_zip', label: 'ZIP Code', value: project.zip },
    ];
    if (PARCEL_STATES.has(state)) {
      jobsiteChecks.push({ key: 'property_parcel', label: 'Parcel Number(s)', value: project.parcel_numbers });
    }
    if (LEGAL_DESC_STATES.has(state)) {
      jobsiteChecks.push({ key: 'property_legal', label: 'Legal Description', value: project.legal_description });
    }

    for (const item of jobsiteChecks) {
      if (!item.value?.toString().trim()) missing.push(item.label + ' (missing)');
      else if (!verifiedKeys.has(item.key)) missing.push(item.label + ' (not verified)');
    }

    // Group 2: Parties
    const enrichedParties = projectParties
      .map(pp => ({ ...pp, party: allParties.find(p => p.id === pp.party_id) }))
      .filter(pp => pp.party);

    if (enrichedParties.length === 0) {
      missing.push('No parties added');
    } else {
      for (const pp of enrichedParties) {
        const roleKey = `party_role_${pp.id}`;
        const addrKey = `party_addr_${pp.id}`;
        const hasRole = pp.role_on_project && pp.role_on_project !== 'other';
        // Check PartyAddress records first, then fall back to Party entity fields
        const mailingAddr = partyAddresses.find(a => a.party_id === pp.party_id && a.type === 'mailing')
          || partyAddresses.find(a => a.party_id === pp.party_id);
        const hasAddress = !!(
          (mailingAddr?.line1 || pp.party?.address)?.trim() &&
          (mailingAddr?.state || pp.party?.state)?.trim()
        );
        if (!hasRole) missing.push(`${pp.party.company_name} — Role (missing)`);
        else if (!verifiedKeys.has(roleKey)) missing.push(`${pp.party.company_name} — Role (not verified)`);
        if (!hasAddress) missing.push(`${pp.party.company_name} — Address (missing)`);
        else if (!verifiedKeys.has(addrKey)) missing.push(`${pp.party.company_name} — Address (not verified)`);
      }
    }

    // Group 4: Research Attachments
    if (researchImageCount === 0) {
      missing.push('Research Attachments (at least one required)');
    }

    // Group 5: NOC (state-specific)
    if (NOC_STATES.has(state)) {
      const nocComplete = project.research_noc_status && (
        project.research_noc_status === 'not_found' || project.research_noc_status === 'not_applicable' ||
        (project.research_noc_status === 'found' && (project.noc_recording_date || project.noc_recording_info))
      );
      if (!nocComplete) missing.push(`${state} NOC Status (missing)`);
      else if (!verifiedKeys.has('state_noc')) missing.push(`${state} NOC Status (not verified)`);
    }

    // Bond info for public projects — exempt if waived or FOIA submitted
    const isPublicProject = ['public', 'dot', 'federal'].includes(project.project_type);
    const bondExempt = project.bond_info_waived || project.foia_submitted_date || project.bond_info_status === 'foia_requested';
    if (isPublicProject && !bondExempt && project.bond_info_status !== 'verified') {
      missing.push('Bond / Surety Info (not verified)');
    }

    return missing;
  };

  const missingFields = useMemo(() => getMissingRequiredFields(), [project, projectParties, allParties, partyAddresses, researchImageCount]);

  const handleMarkComplete = async () => {
    if (missingFields.length > 0) {
      const preview = missingFields.slice(0, 5).join(', ');
      const extra = missingFields.length > 5 ? ` and ${missingFields.length - 5} more` : '';
      toast.error(`Cannot mark complete — ${missingFields.length} issue${missingFields.length !== 1 ? 's' : ''}: ${preview}${extra}`);
      return;
    }

    setLoading(true);
    // Researcher → pending approval; CRM/Admin/MasterAdmin → directly approved
    const newStatus = isResearcherUser ? 'pending_crm_review' : 'ready_for_compliance';
    const actionLabel = isResearcherUser ? 'RESEARCH_SUBMITTED_FOR_APPROVAL' : 'RESEARCH_APPROVED';
    const details = isResearcherUser
      ? `Research marked complete by ${user?.full_name || user?.email}. Awaiting CRM review.`
      : `Research approved and finalized by ${user?.full_name || user?.email} (${user?.role}).`;

    await base44.entities.Project.update(project.id, { workflow_status: newStatus });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: actionLabel,
      user_email: user?.email || 'unknown',
      organization_id: project.organization_id,
      details,
    });

    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    onProjectUpdated?.();
    setLoading(false);
    toast.success(isResearcherUser ? 'Research submitted for approval.' : 'Research marked complete.');
  };

  const handleReviewSent = () => {
    setShowReviewModal(false);
    toast.success('Review request sent to CRM.');
    queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
  };

  // New workflow system: show guidance panel for non-legacy statuses
  const isStaffUser = isInternalUser || isResearcherUser || isSupervisor;

  if (isStaffUser && isNewWorkflowStatus) {
    const effectiveRole = user?.role || 'admin';
    return <WorkflowGuidancePanel project={project} role={effectiveRole} documents={documents} />;
  }

  if (isStaffUser && isActiveResearch) {
    const stage = WORKFLOW_STAGES[project.workflow_status] || WORKFLOW_STAGES.in_research;
    const Icon = stage.icon;
    return (
      <>
        {latestSendBack && sendBackNote && (
          <div className="bg-purple-50 border-2 border-purple-300 rounded-xl px-4 py-3.5 flex items-start gap-3 mb-3">
            <RotateCcw className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-purple-700 uppercase tracking-wide mb-1 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> Returned from CRM — Revision Required
              </p>
              <p className="text-sm text-purple-800 leading-relaxed">{sendBackNote}</p>
              {latestSendBack.created_date && (
                <p className="text-[10px] text-purple-400 mt-1.5">
                  Returned {new Date(latestSendBack.created_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </p>
              )}
            </div>
          </div>
        )}
        <div className={`${stage.color} border rounded-xl px-4 py-3.5 flex items-start justify-between mb-4`}>
          <div className="flex items-start gap-3">
            <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${stage.iconColor}`} />
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <p className="text-sm font-semibold text-gray-800">{stage.title}</p>
                <SLABadge project={project} />
              </div>
              <p className="text-xs text-gray-600">
                {isResearcherUser
                  ? 'Mark complete when research is finished, or request CRM review if you have questions.'
                  : isSupervisor
                    ? 'You can approve and finalize this research directly.'
                    : stage.message}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {isResearcherUser && (
              <Button size="sm" variant="outline" onClick={() => setShowReviewModal(true)} disabled={loading}
                className="border-blue-300 text-blue-700 hover:bg-blue-50">Request Review</Button>
            )}
            {isResearcherUser && (
              <Button size="sm" onClick={handleMarkComplete} disabled={missingFields.length > 0 || loading}
                className={`${missingFields.length === 0 ? 'bg-teal-600 hover:bg-teal-700' : 'bg-gray-300 cursor-not-allowed'} text-white font-semibold`}>
                {loading ? 'Submitting…' : missingFields.length === 0 ? '✓ Mark Research Complete' : `${missingFields.length} items remaining`}
              </Button>
            )}
          </div>
        </div>
        {showReviewModal && (
          <RequestReviewModal project={project} user={user} onClose={() => setShowReviewModal(false)} onSent={handleReviewSent} />
        )}
      </>
    );
  }

  if (isStaffUser) return null;

  const stage = WORKFLOW_STAGES[project.workflow_status] || WORKFLOW_STAGES.research_in_progress;
  if (!stage.locked) return null;

  const Icon = stage.icon;

  return (
    <div className={`${stage.color} border rounded-xl px-4 py-3.5 flex items-start gap-3 mb-4`}>
      <div className="flex-shrink-0 mt-0.5">
        <Icon className={`w-5 h-5 ${stage.iconColor}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-800">{stage.title}</p>
        <p className="text-sm text-gray-600 mt-0.5">{stage.message}</p>
      </div>
      <div className="flex-shrink-0">
        <Lock className="w-4 h-4 text-gray-400" />
      </div>
    </div>
  );
}