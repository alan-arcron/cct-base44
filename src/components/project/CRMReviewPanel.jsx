import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
CheckCircle2, AlertCircle, Lock, Send, MapPin, Users,
Paperclip, Building2, FileText, ExternalLink, ChevronDown, ChevronUp, RotateCcw
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import DocumentAssignmentPanel from './DocumentAssignmentPanel';

// ── Read-only summary card ────────────────────────────────────────────
function SummaryField({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-900 mt-0.5">{value}</p>
    </div>
  );
}

function ResearchSummary({ project, projectParties, allParties, images }) {
  const owner = useMemo(() => {
    const pp = projectParties.find(p => p.role_on_project === 'owner' || p.role_on_project === 'reputed_owner');
    return pp ? allParties.find(p => p.id === pp.party_id) : null;
  }, [projectParties, allParties]);

  const gc = useMemo(() => {
    const pp = projectParties.find(p => p.role_on_project === 'general_contractor');
    return pp ? allParties.find(p => p.id === pp.party_id) : null;
  }, [projectParties, allParties]);

  const customer = useMemo(() => {
    const pp = projectParties.find(p => p.is_primary_customer);
    return pp ? allParties.find(p => p.id === pp.party_id) : null;
  }, [projectParties, allParties]);

  const [showAttachments, setShowAttachments] = useState(false);

  return (
    <div className="space-y-4">
      {/* Jobsite */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" /> Jobsite & Property
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <SummaryField label="Address" value={project.address} />
          <SummaryField label="City" value={project.city} />
          <SummaryField label="State" value={project.state} />
          <SummaryField label="County" value={project.county} />
          <SummaryField label="Zip" value={project.zip} />
          <SummaryField label="Parcel Number(s)" value={project.parcel_numbers} />
          <SummaryField label="Legal Description" value={project.legal_description} />
          <SummaryField label="NOC Recording Date" value={project.noc_recording_date} />
          <SummaryField label="NOC Recording Info" value={project.noc_recording_info} />
        </div>
      </div>

      {/* Parties */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" /> Key Parties
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <PartyCard label="Owner" party={owner} />
          <PartyCard label="General Contractor" party={gc} />
          <PartyCard label="Primary Customer" party={customer} />
        </div>
        {projectParties.length > 3 && (
          <p className="text-xs text-gray-400 mt-2">{projectParties.length} total parties on project</p>
        )}
      </div>

      {/* Attachments */}
      {images && images.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <button
            onClick={() => setShowAttachments(!showAttachments)}
            className="w-full flex items-center justify-between"
          >
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5" /> Research Attachments ({images.length})
            </p>
            {showAttachments ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
          </button>
          {showAttachments && (
            <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-2">
              {images.map((img, idx) => (
                <a
                  key={img.id || idx}
                  href={img.image_url || img.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-blue-600 hover:bg-blue-50 transition-colors"
                >
                  <ExternalLink className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">{img.label || img.caption || `Attachment ${idx + 1}`}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PartyCard({ label, party }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-3 py-2.5">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      {party ? (
        <>
          <p className="text-sm font-medium text-gray-900">{party.company_name || party.contact_name || '—'}</p>
          {party.address && <p className="text-xs text-gray-500 mt-0.5">{party.address}{party.city ? `, ${party.city}` : ''}{party.state ? `, ${party.state}` : ''}</p>}
        </>
      ) : (
        <p className="text-sm text-gray-400 italic">Not assigned</p>
      )}
    </div>
  );
}

// ── Research Status Badge ─────────────────────────────────────────────
function ResearchStatusBadge({ project, researchApproved, sentBack }) {
  if (researchApproved) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-green-100 text-green-700">
        <CheckCircle2 className="w-3.5 h-3.5" /> Complete
      </span>
    );
  }
  if (sentBack) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-red-100 text-red-700">
        <AlertCircle className="w-3.5 h-3.5" /> Needs Revision
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-700">
      <AlertCircle className="w-3.5 h-3.5" /> Pending Review
    </span>
  );
}

// ── Main CRM Review Panel ─────────────────────────────────────────────
export default function CRMReviewPanel({ project, projectParties, allParties, documents, auditEvents, currentUser, onProjectUpdated }) {
  const queryClient = useQueryClient();
  const [researchApproved, setResearchApproved] = useState(false);
  const [showSendBackModal, setShowSendBackModal] = useState(false);
  const [sendBackNote, setSendBackNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Determine status from audit events
  const sentBack = useMemo(() => {
    const events = auditEvents || [];
    const lastSendBack = events.filter(e => e.action === 'CRM_SENT_BACK_TO_RESEARCH').sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
    const lastApproval = events.filter(e => e.action === 'CRM_RESEARCH_APPROVED').sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
    if (!lastSendBack) return false;
    if (!lastApproval) return true;
    return new Date(lastSendBack.created_date) > new Date(lastApproval.created_date);
  }, [auditEvents]);

  useEffect(() => {
    const events = auditEvents || [];
    const lastApproval = events.filter(e => e.action === 'CRM_RESEARCH_APPROVED').sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
    const lastRevoke = events.filter(e => e.action === 'CRM_RESEARCH_APPROVAL_REVOKED').sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
    const approved = !!lastApproval && !sentBack && (!lastRevoke || new Date(lastApproval.created_date) > new Date(lastRevoke.created_date));
    setResearchApproved(approved);
  }, [auditEvents, sentBack]);

  const { data: researchImages = [] } = useQuery({
    queryKey: ['research_images_for_project', project.id],
    queryFn: () => base44.entities.JobsiteResearchImage.filter({ project_id: project.id }).catch(() => []),
    enabled: !!project.id,
  });

  const handleApproveResearch = async () => {
    setActionLoading(true);
    try {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'CRM_RESEARCH_APPROVED',
        user_email: currentUser?.email || 'unknown',
        details: `CRM approved research findings. Approved by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
      setResearchApproved(true);
      queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
      toast.success('Research approved.');
      onProjectUpdated?.();
    } catch {
      toast.error('Failed to approve research.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendBack = async () => {
    if (!sendBackNote.trim()) {
      toast.error('Please provide a note explaining what needs to be corrected.');
      return;
    }
    setActionLoading(true);
    try {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'CRM_SENT_BACK_TO_RESEARCH',
        user_email: currentUser?.email || 'unknown',
        details: `Research sent back for corrections. Note: ${sendBackNote.trim()}. Sent by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
      await base44.entities.Project.update(project.id, { workflow_status: 'in_research' });
      queryClient.invalidateQueries({ queryKey: ['project', project.id] });
      queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
      toast.success('File sent back to research.');
      setShowSendBackModal(false);
      setSendBackNote('');
      onProjectUpdated?.();
    } catch {
      toast.error('Failed to send file back.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevokeApproval = async () => {
    setActionLoading(true);
    try {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'CRM_RESEARCH_APPROVAL_REVOKED',
        user_email: currentUser?.email || 'unknown',
        details: `Research approval revoked by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
      setResearchApproved(false);
      queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
      toast.success('Research approval revoked.');
      onProjectUpdated?.();
    } catch {
      toast.error('Failed to revoke approval.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkCompliant = async () => {
    if (!researchApproved) {
      toast.error('Research must be approved first.');
      return;
    }
    setActionLoading(true);
    try {
      await base44.entities.Project.update(project.id, { workflow_status: 'client_document_creation' });
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'CRM_MARKED_COMPLIANT_READY',
        user_email: currentUser?.email || 'unknown',
        details: `File marked Compliant & Ready for Client Processing. Approved by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
      queryClient.invalidateQueries({ queryKey: ['project', project.id] });
      queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
      toast.success('File marked Compliant & Ready for Client Processing.');
      onProjectUpdated?.();
    } catch {
      toast.error('Failed to mark file as compliant.');
    } finally {
      setActionLoading(false);
    }
  };

  // Document Assignment flow — distinct panel when triggered by CCT Prep submission
  if (project.workflow_status === 'pending_crm_review' && project.crm_review_tag === 'document_assignment') {
    return (
      <DocumentAssignmentPanel
        project={project}
        projectParties={projectParties}
        allParties={allParties}
        auditEvents={auditEvents}
        currentUser={currentUser}
        onProjectUpdated={onProjectUpdated}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* ── Research Status Header ── */}
      <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-5 py-4">
        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Research Status</p>
          <ResearchStatusBadge project={project} researchApproved={researchApproved} sentBack={sentBack} />
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Researcher</p>
          <p className="text-sm font-medium text-gray-700">{project.assigned_researcher_name || project.assigned_researcher || 'Unassigned'}</p>
        </div>
      </div>

      {/* ── Read-Only Research Summary ── */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">Research Summary</p>
        <ResearchSummary
          project={project}
          projectParties={projectParties}
          allParties={allParties}
          images={researchImages}
        />
      </div>

      {/* ── STEP 1: Research Approval Actions ── */}
      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
        <div className={`px-5 py-3 border-b ${researchApproved ? 'bg-green-50 border-green-100' : 'bg-gray-50 border-gray-100'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {researchApproved ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <AlertCircle className="w-5 h-5 text-amber-600" />}
              <div>
                <p className="font-semibold text-gray-900 text-sm">Step 1: Research Approval</p>
                <p className="text-xs text-gray-500">Review the summary above, then approve or send back</p>
              </div>
            </div>
          </div>
        </div>
        <div className="p-5">
          {!researchApproved ? (
            <div className="flex gap-3">
              <Button
                onClick={handleApproveResearch}
                disabled={actionLoading}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white h-10 font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                Approve Research
              </Button>
              <Button
                onClick={() => setShowSendBackModal(true)}
                disabled={actionLoading}
                variant="outline"
                className="flex-1 border-red-200 text-red-600 hover:bg-red-50 h-10 font-semibold"
              >
                <Send className="w-4 h-4 mr-1.5" />
                Send Back to Research
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg p-3">
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>Research approved. Proceed to Final Approval below.</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRevokeApproval}
                disabled={actionLoading}
                className="border-amber-300 text-amber-700 hover:bg-amber-50 text-xs h-7 px-2.5"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Revoke Approval
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* ── STEP 2: Final Approval ── */}
      <div className={`border rounded-xl overflow-hidden bg-white ${!researchApproved ? 'border-gray-200 opacity-60' : 'border-blue-200'}`}>
        <div className={`px-5 py-3 border-b ${!researchApproved ? 'bg-gray-50 border-gray-100' : 'bg-blue-50 border-blue-100'}`}>
          <div className="flex items-center gap-2">
            {!researchApproved ? <Lock className="w-5 h-5 text-gray-400" /> : <FileText className="w-5 h-5 text-blue-600" />}
            <div>
              <p className="font-semibold text-gray-900 text-sm">Step 2: Final Approval</p>
              <p className="text-xs text-gray-500">Mark file Compliant & Ready for Client Processing</p>
            </div>
          </div>
        </div>
        <div className="p-5">
          {!researchApproved ? (
            <div className="text-center py-4">
              <Lock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Complete Research Approval first.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-xs text-blue-800">
                  ℹ️ Compliance document approvals are completed on the <strong>Compliance tab</strong>. Each required document must be individually approved before final processing.
                </p>
              </div>
              <Button
                onClick={handleMarkCompliant}
                disabled={actionLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white h-10 font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                Mark Compliant & Ready for Client Processing
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* ── Send Back Modal ── */}
      {showSendBackModal && (
        <Dialog open={!!showSendBackModal} onOpenChange={() => { setShowSendBackModal(false); setSendBackNote(''); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
                Send Back to Research
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <p className="text-sm text-gray-600">
                Explain what needs to be corrected. This note will be visible to the researcher.
              </p>
              <textarea
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-red-200 h-28"
                placeholder="Describe the issue or missing information…"
                value={sendBackNote}
                onChange={e => setSendBackNote(e.target.value)}
                autoFocus
              />
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => { setShowSendBackModal(false); setSendBackNote(''); }} className="flex-1">
                  Cancel
                </Button>
                <Button
                  onClick={handleSendBack}
                  disabled={!sendBackNote.trim() || actionLoading}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  <Send className="w-4 h-4 mr-1.5" />
                  {actionLoading ? 'Sending…' : 'Send Back'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}