import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ClipboardList, CheckCircle2, AlertCircle, MapPin, Users,
  Paperclip, ExternalLink, ChevronDown, ChevronUp, Send,
  FileText, UserCheck, Calendar, Clock
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

function SummaryField({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-900 mt-0.5">{value}</p>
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

export default function DocumentAssignmentPanel({ project, projectParties, allParties, auditEvents, currentUser, onProjectUpdated }) {
  const queryClient = useQueryClient();
  const [assignTarget, setAssignTarget] = useState('');
  const [assignee, setAssignee] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [showResearchDetails, setShowResearchDetails] = useState(true);
  const [showAttachments, setShowAttachments] = useState(false);

  // Fetch users for assignment
  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list('-created_date', 200),
  });

  // Fetch research images
  const { data: researchImages = [] } = useQuery({
    queryKey: ['research_images_for_project', project.id],
    queryFn: () => base44.entities.JobsiteResearchImage.filter({ project_id: project.id }).catch(() => []),
    enabled: !!project.id,
  });

  // Find last research approval event
  const lastResearchApproval = useMemo(() => {
    const approvals = (auditEvents || [])
      .filter(e => e.action === 'CRM_RESEARCH_APPROVED' || e.action === 'RESEARCH_APPROVED')
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    return approvals[0] || null;
  }, [auditEvents]);

  // Find the document that triggered this review
  const triggerEvent = useMemo(() => {
    return (auditEvents || [])
      .filter(e => e.action === 'COMPLIANCE_SUBMITTED_FOR_PREP')
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0] || null;
  }, [auditEvents]);

  // Resolve parties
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

  const AGENCY_ROLES = ['master_admin', 'admin', 'crm', 'researcher', 'compliance', 'processing'];
  const agencyUsers = useMemo(() => {
    return allUsers.filter(u => AGENCY_ROLES.includes(u.role));
  }, [allUsers]);

  const handleAssign = async () => {
    if (!assignTarget || !assignee) {
      toast.error('Please select a team and assignee.');
      return;
    }
    setActionLoading(true);
    try {
      const assignedUser = allUsers.find(u => u.email === assignee);
      const targetStatus = assignTarget === 'research' ? 'in_research' : 'in_compliance';

      const updates = {
        workflow_status: targetStatus,
        crm_review_tag: null,
        crm_review_reason: null,
        pre_review_status: null,
        pre_review_assignee: null,
      };

      if (assignTarget === 'research') {
        updates.assigned_researcher = assignee;
        updates.assigned_researcher_name = assignedUser?.full_name || assignee;
        updates.assigned_at = new Date().toISOString();
      } else {
        updates.assigned_compliance_email = assignee;
        updates.assigned_compliance_name = assignedUser?.full_name || assignee;
      }

      await base44.entities.Project.update(project.id, updates);

      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'CRM_DOCUMENT_ASSIGNED',
        user_email: currentUser?.email || 'unknown',
        details: `Document assigned to ${assignTarget} team: ${assignedUser?.full_name || assignee}. ${assignNote ? `Note: ${assignNote}` : ''} Assigned by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });

      queryClient.invalidateQueries({ queryKey: ['project', project.id] });
      queryClient.invalidateQueries({ queryKey: ['all-projects'] });
      queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
      toast.success(`Assigned to ${assignTarget} team: ${assignedUser?.full_name || assignee}`);
      onProjectUpdated?.();
    } catch (e) {
      toast.error('Assignment failed: ' + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* ── Context Banner ── */}
      <div className="bg-cyan-50 border border-cyan-200 rounded-xl px-5 py-4">
        <div className="flex items-start gap-3">
          <ClipboardList className="w-5 h-5 text-cyan-700 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold text-cyan-900">Document Submitted for CCT Prep</p>
            <p className="text-xs text-cyan-700 mt-1">
              {project.crm_review_reason || 'A compliance document has been submitted and needs CRM review before being assigned to the Research or Compliance team for preparation.'}
            </p>
            {triggerEvent && (
              <p className="text-[10px] text-cyan-600 mt-2">
                Submitted {formatDistanceToNow(new Date(triggerEvent.created_date), { addSuffix: true })} by {triggerEvent.user_email}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── Last Research Approval ── */}
      <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" /> Research Approval Status
        </p>
        {lastResearchApproval ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-sm font-semibold text-green-800">Research Approved</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {format(new Date(lastResearchApproval.created_date), 'MMM d, yyyy \'at\' h:mm a')}
                  <span className="text-gray-400 ml-1">
                    ({formatDistanceToNow(new Date(lastResearchApproval.created_date), { addSuffix: true })})
                  </span>
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">By: {lastResearchApproval.user_email}</p>
              </div>
            </div>
            {/* Staleness warning */}
            {(() => {
              const daysSinceApproval = Math.floor((Date.now() - new Date(lastResearchApproval.created_date).getTime()) / (1000 * 60 * 60 * 24));
              if (daysSinceApproval > 90) {
                return (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
                    <AlertCircle className="w-3 h-3" /> {daysSinceApproval}d ago — May need re-review
                  </span>
                );
              }
              if (daysSinceApproval > 30) {
                return (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    <Clock className="w-3 h-3" /> {daysSinceApproval}d ago
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">
                  <CheckCircle2 className="w-3 h-3" /> Recent ({daysSinceApproval}d ago)
                </span>
              );
            })()}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 rounded-lg p-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-800">No Research Approval Found</p>
              <p className="text-xs text-amber-600 mt-0.5">
                Research has never been formally approved for this project. Consider assigning to Research first.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Research Summary (collapsible) ── */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <button
          onClick={() => setShowResearchDetails(!showResearchDetails)}
          className="w-full flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
        >
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" /> Research Information
          </p>
          {showResearchDetails ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
        {showResearchDetails && (
          <div className="px-5 pb-5 space-y-4">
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
                <SummaryField label="First Furnishing" value={project.start_date} />
                <SummaryField label="Last Furnishing" value={project.last_furnishing_date} />
                <SummaryField label="Contract Date" value={project.contract_date} />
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

            {/* Bond / Surety info */}
            {(project.surety_name || project.bond_number) && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Bond / Surety</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <SummaryField label="Surety Name" value={project.surety_name} />
                  <SummaryField label="Bond Number" value={project.bond_number} />
                  <SummaryField label="Bond Info Status" value={project.bond_info_status?.replace(/_/g, ' ')} />
                </div>
              </div>
            )}

            {/* Attachments */}
            {researchImages.length > 0 && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <button
                  onClick={() => setShowAttachments(!showAttachments)}
                  className="w-full flex items-center justify-between"
                >
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" /> Research Attachments ({researchImages.length})
                  </p>
                  {showAttachments ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </button>
                {showAttachments && (
                  <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-2">
                    {researchImages.map((img, idx) => (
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

            {/* Financial context */}
            {(project.total_contract_value || project.balance_due) && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Financial Context</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <SummaryField label="Contract Value" value={project.total_contract_value ? `$${Number(project.total_contract_value).toLocaleString()}` : null} />
                  <SummaryField label="Balance Due" value={project.balance_due ? `$${Number(project.balance_due).toLocaleString()}` : null} />
                  <SummaryField label="Payments Received" value={project.payments_received ? `$${Number(project.payments_received).toLocaleString()}` : null} />
                  <SummaryField label="Retainage" value={project.retainage ? `$${Number(project.retainage).toLocaleString()}` : null} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Assignment Action ── */}
      <div className="border border-cyan-200 rounded-xl overflow-hidden bg-white">
        <div className="px-5 py-3 border-b bg-cyan-50 border-cyan-100">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-cyan-700" />
            <div>
              <p className="font-semibold text-gray-900 text-sm">Assign to Team</p>
              <p className="text-xs text-gray-500">Route this document to Research or Compliance for preparation</p>
            </div>
          </div>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block mb-1.5">Assign To *</label>
              <Select value={assignTarget} onValueChange={(v) => { setAssignTarget(v); setAssignee(''); }}>
                <SelectTrigger><SelectValue placeholder="Select team..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="research">🔬 Research Team</SelectItem>
                  <SelectItem value="compliance">📋 Compliance Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block mb-1.5">Team Member *</label>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger><SelectValue placeholder="Select person..." /></SelectTrigger>
                <SelectContent>
                  {agencyUsers.map(u => (
                    <SelectItem key={u.email} value={u.email}>
                      {u.full_name || u.email} <span className="text-gray-400 ml-1">({u.role})</span>
                    </SelectItem>
                  ))}
                  {agencyUsers.length === 0 && (
                    <div className="px-3 py-2 text-xs text-gray-400">No agency users found</div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide block mb-1.5">
              Note <span className="text-gray-400 font-normal normal-case">(optional)</span>
            </label>
            <textarea
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-cyan-200 h-20"
              placeholder="Add instructions or context for the assigned team member..."
              value={assignNote}
              onChange={e => setAssignNote(e.target.value)}
            />
          </div>

          <Button
            onClick={handleAssign}
            disabled={!assignTarget || !assignee || actionLoading}
            className="w-full bg-cyan-700 hover:bg-cyan-800 text-white h-10 font-semibold"
          >
            <Send className="w-4 h-4 mr-1.5" />
            {actionLoading ? 'Assigning...' : `Assign to ${assignTarget === 'research' ? 'Research' : assignTarget === 'compliance' ? 'Compliance' : 'Team'}`}
          </Button>
        </div>
      </div>
    </div>
  );
}