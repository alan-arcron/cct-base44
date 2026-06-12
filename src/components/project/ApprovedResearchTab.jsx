import React, { useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2, AlertCircle, MapPin, Users, FileText, Shield,
  Building2, Paperclip, ExternalLink, ChevronDown, ChevronUp,
  FileSearch, Landmark
} from 'lucide-react';
import { format } from 'date-fns';
import { ROLE_LABELS, ROLE_COLORS, HIERARCHY_RANK } from '@/components/shared/partyRoles';

/**
 * ApprovedResearchTab
 *
 * Read-only viewer for CRM-approved research data.
 * Shows ONLY what researchers produce: verified fields, NOC findings,
 * party verifications, research findings, and research attachments.
 * Plus CRM approval audit metadata.
 */

// ── Approval derivation from audit events ─────────────────────────────────
function deriveApprovalInfo(auditEvents) {
  const events = auditEvents || [];
  const approvals = events.filter(e => e.action === 'CRM_RESEARCH_APPROVED').sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  const revocations = events.filter(e => e.action === 'CRM_RESEARCH_APPROVAL_REVOKED').sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  const sendBacks = events.filter(e => e.action === 'CRM_SENT_BACK_TO_RESEARCH').sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const lastApproval = approvals[0];
  const lastRevoke = revocations[0];
  const lastSendBack = sendBacks[0];

  if (!lastApproval) return { approved: false, reason: 'never_approved' };
  if (lastRevoke && new Date(lastRevoke.created_date) > new Date(lastApproval.created_date)) {
    return { approved: false, reason: 'revoked', revokedBy: lastRevoke.user_email, revokedAt: lastRevoke.created_date };
  }
  if (lastSendBack && new Date(lastSendBack.created_date) > new Date(lastApproval.created_date)) {
    const noteMatch = lastSendBack.details?.match(/Note:\s*(.+?)\.\s*Sent by:/);
    return { approved: false, reason: 'sent_back', note: noteMatch?.[1], sentBackBy: lastSendBack.user_email, sentBackAt: lastSendBack.created_date };
  }
  const approverMatch = lastApproval.details?.match(/Approved by:\s*(.+)/);
  return {
    approved: true,
    approvedBy: approverMatch?.[1] || lastApproval.user_email,
    approvedAt: lastApproval.created_date,
  };
}

// ── Parse verified keys from project ──────────────────────────────────────
function loadVerifiedKeys(project) {
  try { return new Set(JSON.parse(project.research_verifications || '[]')); } catch { return new Set(); }
}

// ── Doc type labels ───────────────────────────────────────────────────────
const DOC_LABELS = {
  deed: 'Deed', mortgage: 'Mortgage', noc: 'NOC', lien: 'Lien',
  easement: 'Easement', judgment: 'Judgment', lis_pendens: 'Lis Pendens',
  cc_rs: "CC&R's", plat: 'Plat Map', other: 'Other',
};

// ── Main Component ────────────────────────────────────────────────────────
export default function ApprovedResearchTab({ project, projectParties, allParties, deadlines, auditEvents }) {
  const approvalInfo = useMemo(() => deriveApprovalInfo(auditEvents), [auditEvents]);
  const verifiedKeys = useMemo(() => loadVerifiedKeys(project), [project.research_verifications]);

  // Research images
  const { data: researchImages = [] } = useQuery({
    queryKey: ['research_images_for_project', project.id],
    queryFn: () => base44.entities.JobsiteResearchImage.filter({ project_id: project.id }).catch(() => []),
    enabled: !!project.id,
  });

  // Research findings
  const { data: researchFindings = [] } = useQuery({
    queryKey: ['research_findings', project.id],
    queryFn: () => base44.entities.ResearchFinding.filter({ project_id: project.id }).catch(() => []),
    enabled: !!project.id,
  });

  // Party addresses
  const partyIds = useMemo(() => projectParties.map(pp => pp.party_id).filter(Boolean), [projectParties]);
  const { data: partyAddresses = [] } = useQuery({
    queryKey: ['party_addresses_research_view', partyIds.join(',')],
    queryFn: async () => {
      if (partyIds.length === 0) return [];
      const results = await Promise.all(partyIds.map(id => base44.entities.PartyAddress.filter({ party_id: id })));
      return results.flat();
    },
    enabled: partyIds.length > 0,
  });

  // Research submission event
  const submissionEvent = useMemo(() => {
    return (auditEvents || [])
      .filter(e => e.action === 'RESEARCH_COMPLETE_SUBMITTED')
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0] || null;
  }, [auditEvents]);

  // ─── NOT APPROVED GATE ──────────────────────────────────────────────
  if (!approvalInfo.approved) {
    return <NotApprovedMessage approvalInfo={approvalInfo} />;
  }

  return (
    <div className="space-y-4">
      <ApprovalHeader approvalInfo={approvalInfo} submissionEvent={submissionEvent} project={project} />
      <VerifiedFieldsSection project={project} verifiedKeys={verifiedKeys} />
      <PartiesSection projectParties={projectParties} allParties={allParties} verifiedKeys={verifiedKeys} partyAddresses={partyAddresses} />
      <NOCSection project={project} verifiedKeys={verifiedKeys} />
      {researchFindings.length > 0 && <FindingsSection findings={researchFindings} />}
      {researchImages.length > 0 && <AttachmentsSection images={researchImages} />}
    </div>
  );
}

// ─── SUB-COMPONENTS ─────────────────────────────────────────────────────

function NotApprovedMessage({ approvalInfo }) {
  return (
    <div className="py-16 text-center">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 mb-4">
        <AlertCircle className="w-8 h-8 text-amber-500" />
      </div>
      <h3 className="text-lg font-bold text-gray-800 mb-2">Verified research has not been approved by CRM yet.</h3>
      <p className="text-sm text-gray-500 max-w-md mx-auto">
        {approvalInfo.reason === 'never_approved' && 'CRM has not yet reviewed and approved the research for this project. The approved research record will appear here once CRM completes their review.'}
        {approvalInfo.reason === 'revoked' && `Research approval was revoked by ${approvalInfo.revokedBy} on ${approvalInfo.revokedAt ? format(new Date(approvalInfo.revokedAt), 'MMM d, yyyy h:mm a') : '—'}. The research must be re-approved by CRM.`}
        {approvalInfo.reason === 'sent_back' && (
          <>
            Research was sent back for corrections by {approvalInfo.sentBackBy} on {approvalInfo.sentBackAt ? format(new Date(approvalInfo.sentBackAt), 'MMM d, yyyy h:mm a') : '—'}.
            {approvalInfo.note && <span className="block mt-2 italic text-amber-700">"{approvalInfo.note}"</span>}
          </>
        )}
      </p>
    </div>
  );
}

function ApprovalHeader({ approvalInfo, submissionEvent, project }) {
  return (
    <div className="bg-green-50 border border-green-200 rounded-xl px-5 py-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-green-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-green-800">CRM-Approved Research</p>
            <p className="text-xs text-green-600 mt-0.5">
              Approved by <span className="font-semibold">{approvalInfo.approvedBy}</span>
              {approvalInfo.approvedAt && <> on {format(new Date(approvalInfo.approvedAt), 'MMM d, yyyy')} at {format(new Date(approvalInfo.approvedAt), 'h:mm a')}</>}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-green-100 text-green-700 border border-green-200">
          <Shield className="w-3.5 h-3.5" /> Verified
        </span>
      </div>
      {/* Researcher & submission info */}
      <div className="flex items-center gap-6 text-xs text-green-700 border-t border-green-200 pt-2.5 mt-1">
        {project.assigned_researcher_name && (
          <div><span className="text-green-500">Researcher:</span> <span className="font-semibold">{project.assigned_researcher_name}</span></div>
        )}
        {submissionEvent && (
          <div><span className="text-green-500">Submitted:</span> <span className="font-semibold">{format(new Date(submissionEvent.created_date), 'MMM d, yyyy h:mm a')}</span></div>
        )}
      </div>
    </div>
  );
}

// ── Verified Research Fields ──────────────────────────────────────────────
function VerifiedFieldsSection({ project, verifiedKeys }) {
  const PROJECT_TYPE_LABELS = { private: 'Private / Commercial', public: 'Public / Government', dot: 'DOT / Transportation', federal: 'Federal', residential: 'Residential' };

  const fields = [
    { key: 'project_type', label: 'Project Type', value: PROJECT_TYPE_LABELS[project.project_type] || project.project_type },
    { key: 'jobsite_address', label: 'Street Address', value: project.address },
    { key: 'jobsite_city', label: 'City', value: project.city },
    { key: 'jobsite_state', label: 'State', value: project.state },
    { key: 'jobsite_county', label: 'County', value: project.county },
    { key: 'jobsite_zip', label: 'ZIP Code', value: project.zip },
    { key: 'property_parcel', label: 'Parcel Number(s)', value: project.parcel_numbers },
    { key: 'property_legal', label: 'Legal Description', value: project.legal_description },
    { key: 'property_labor', label: 'Labor & Materials', value: project.labor_and_materials },
    { key: 'date_start', label: 'Start Date (First Furnishing)', value: project.start_date },
    { key: 'date_contract', label: 'Contract Date', value: project.contract_date },
    { key: 'date_last', label: 'Last Furnishing Date', value: project.last_furnishing_date },
  ].filter(f => f.value);

  const verifiedCount = fields.filter(f => verifiedKeys.has(f.key)).length;

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-500" />
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Verified Research Fields</p>
        </div>
        <span className="text-[10px] font-bold text-gray-400">{verifiedCount}/{fields.length} verified</span>
      </div>
      <div className="divide-y divide-gray-50">
        {fields.map(f => (
          <div key={f.key} className="flex items-center gap-3 px-4 py-2.5">
            {verifiedKeys.has(f.key)
              ? <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
              : <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            }
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{f.label}</p>
              <p className="text-sm text-gray-800 truncate">{f.value}</p>
            </div>
            {verifiedKeys.has(f.key) && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full flex-shrink-0">Verified</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Parties Verification ─────────────────────────────────────────────────
function PartiesSection({ projectParties, allParties, verifiedKeys, partyAddresses }) {
  const enriched = useMemo(() => {
    return projectParties
      .map(pp => ({ ...pp, party: allParties.find(p => p.id === pp.party_id) }))
      .filter(pp => pp.party)
      .sort((a, b) => {
        if (a.is_primary_customer && !b.is_primary_customer) return -1;
        if (!a.is_primary_customer && b.is_primary_customer) return 1;
        return (HIERARCHY_RANK[a.role_on_project] || 99) - (HIERARCHY_RANK[b.role_on_project] || 99);
      });
  }, [projectParties, allParties]);

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
        <Users className="w-4 h-4 text-gray-500" />
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Party Verification ({enriched.length})</p>
      </div>
      <div className="divide-y divide-gray-50">
        {enriched.map(pp => {
          const roleKey = `party_role_${pp.id}`;
          const addrKey = `party_addr_${pp.id}`;
          const roleVerified = verifiedKeys.has(roleKey);
          const addrVerified = verifiedKeys.has(addrKey);

          // Resolve address
          const mailingAddr = partyAddresses.find(a => a.party_id === pp.party_id && a.type === 'mailing')
            || partyAddresses.find(a => a.party_id === pp.party_id);
          const addrLine = [
            mailingAddr?.line1 || pp.party.address,
            mailingAddr?.city || pp.party.city,
            mailingAddr?.state || pp.party.state,
            mailingAddr?.zip || pp.party.zip,
          ].filter(Boolean).join(', ');

          return (
            <div key={pp.id} className="px-4 py-3">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <span className="text-sm font-semibold text-gray-800 truncate">{pp.party.company_name}</span>
                  {pp.is_primary_customer && (
                    <span className="text-[9px] bg-teal-50 text-teal-700 border border-teal-200 px-1.5 py-0.5 rounded-full font-medium flex-shrink-0">Primary Customer</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 ml-6">
                <div className="flex items-center gap-1.5">
                  {roleVerified ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <AlertCircle className="w-3 h-3 text-amber-400" />}
                  <span className="text-xs text-gray-500">Role:</span>
                  <span className={`text-xs font-medium border px-1.5 py-0.5 rounded-full ${ROLE_COLORS[pp.role_on_project] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                    {ROLE_LABELS[pp.role_on_project] || pp.role_on_project}
                  </span>
                  {roleVerified && <span className="text-[8px] font-bold text-green-600">✓</span>}
                </div>
                <div className="flex items-center gap-1.5">
                  {addrVerified ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <AlertCircle className="w-3 h-3 text-amber-400" />}
                  <span className="text-xs text-gray-500">Address:</span>
                  <span className="text-xs text-gray-700">{addrLine || '—'}</span>
                  {addrVerified && <span className="text-[8px] font-bold text-green-600">✓</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── NOC Research Result ──────────────────────────────────────────────────
function NOCSection({ project, verifiedKeys }) {
  const nocStatus = project.research_noc_status;
  if (!nocStatus) return null;

  const nocVerified = verifiedKeys.has('state_noc');
  const statusLabels = { found: 'NOC Found', not_found: 'Not Found', not_applicable: 'N/A' };
  const statusColors = { found: 'bg-amber-100 text-amber-700', not_found: 'bg-green-100 text-green-700', not_applicable: 'bg-gray-100 text-gray-600' };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
        <Landmark className="w-4 h-4 text-gray-500" />
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">NOC Research</p>
      </div>
      <div className="px-4 py-3 flex items-center gap-3">
        {nocVerified ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <AlertCircle className="w-4 h-4 text-amber-400" />}
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${statusColors[nocStatus] || 'bg-gray-100 text-gray-600'}`}>
          {statusLabels[nocStatus] || nocStatus}
        </span>
        {nocVerified && <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full">Verified</span>}
        {nocStatus === 'found' && project.noc_recording_date && (
          <span className="text-xs text-gray-500 ml-2">
            Recorded: {project.noc_recording_date}
            {project.noc_recording_info && ` · ${project.noc_recording_info}`}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Research Findings (Documents Found) ──────────────────────────────────
function FindingsSection({ findings }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
        <FileSearch className="w-4 h-4 text-gray-500" />
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Research Findings ({findings.length})</p>
      </div>
      <div className="divide-y divide-gray-50">
        {findings.map(f => (
          <div key={f.id} className="flex items-start gap-3 px-4 py-3">
            <FileText className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-gray-800">{DOC_LABELS[f.document_type] || f.document_type}</span>
                {f.document_number && <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded font-mono">{f.document_number}</span>}
                {f.recording_date && <span className="text-xs text-gray-400">Recorded: {format(new Date(f.recording_date), 'MMM d, yyyy')}</span>}
              </div>
              {f.notes && <p className="text-xs text-gray-500 mt-0.5">{f.notes}</p>}
              <div className="flex items-center gap-3 mt-1">
                {f.attachment_url && (
                  <a href={f.attachment_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-blue-600 hover:underline">
                    <ExternalLink className="w-3 h-3" /> {f.attachment_name || 'View attachment'}
                  </a>
                )}
                {f.added_by_name && <span className="text-[10px] text-gray-300">Added by: {f.added_by_name}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Research Attachments ─────────────────────────────────────────────────
function AttachmentsSection({ images }) {
  const [open, setOpen] = React.useState(true);
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Research Attachments ({images.length})</p>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>
      {open && (
        <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-2">
          {images.map((img, idx) => (
            <a
              key={img.id || idx}
              href={img.image_url || img.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-blue-600 hover:bg-blue-50 transition-colors"
            >
              <ExternalLink className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{img.label || img.caption || `Attachment ${idx + 1}`}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}