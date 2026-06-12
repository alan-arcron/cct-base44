import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FileText, Clock, History } from 'lucide-react';
import { format } from 'date-fns';
import { getApplicableDocuments, getUnmetPrerequisite } from './complianceRules';
import { computeSLA, formatSLATime } from '@/lib/slaEngine';
import ComplianceStatusStrip from './ComplianceStatusStrip';
import ComplianceDocReviewRow from './ComplianceDocReviewRow';
import ComplianceFileActions from './ComplianceFileActions';

export default function ComplianceReviewPanel({ project, projectParties, allParties, documents, deadlines, currentUser, onProjectUpdated }) {
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch audit events
  const { data: auditEvents = [], refetch: refetchAudit } = useQuery({
    queryKey: ['audit_events_for_project', project.id],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: project.id }),
  });

  // Derive per-document compliance review statuses from audit events
  const docReviewStatuses = useMemo(() => {
    const statuses = {};
    const sorted = [...auditEvents].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    sorted.forEach(evt => {
      const match = evt.details?.match(/^doc_type:([^\s|]+)/);
      if (!match) return;
      const docType = match[1];
      if (evt.action === 'COMPLIANCE_DOC_APPROVED') statuses[docType] = 'approved';
      else if (evt.action === 'COMPLIANCE_DOC_REVISION_REQUIRED') statuses[docType] = 'revision_required';
      else if (evt.action === 'COMPLIANCE_DOC_RESET') statuses[docType] = 'pending';
    });
    return statuses;
  }, [auditEvents]);

  // Resolve parties
  const resolvedParties = useMemo(() => {
    return (projectParties || []).map(pp => ({
      ...pp,
      party: (allParties || []).find(p => p.id === pp.party_id) || {},
    }));
  }, [projectParties, allParties]);

  const primaryPP = resolvedParties.find(pp => pp.is_primary_customer);
  const soldToRole = primaryPP?.role_on_project;
  const soldToLabel = soldToRole ? soldToRole.replace(/_/g, ' ') : null;
  const isPublic = ['public', 'dot', 'federal'].includes(project?.project_type);

  // Get applicable documents from rules engine
  const applicableDocs = useMemo(() => {
    return getApplicableDocuments(project, resolvedParties, isPublic);
  }, [project, resolvedParties, isPublic]);

  // Build document statuses for prerequisite checking
  const docStatuses = useMemo(() => {
    const statuses = {};
    const titleToDocId = {};
    applicableDocs.forEach(ad => { if (ad.title) titleToDocId[ad.title] = ad.id; });
    (documents || []).forEach(de => {
      if (de.project_id !== project.id) return;
      const resolvedDocId = (de.title && titleToDocId[de.title]) || de.type;
      if (!resolvedDocId) return;
      if (['recorded', 'completed'].includes(de.status)) statuses[resolvedDocId] = 'recorded';
      else if (['sent', 'served'].includes(de.status) && statuses[resolvedDocId] !== 'recorded') statuses[resolvedDocId] = 'mailed';
    });
    return statuses;
  }, [documents, project.id, applicableDocs]);

  // Separate docs by section
  const requiredDocs = applicableDocs.filter(d => d.required);
  const optionalDocs = applicableDocs.filter(d => !d.required);

  // Counts
  const approvedCount = applicableDocs.filter(d => docReviewStatuses[d.id] === 'approved').length;
  const pendingCount = applicableDocs.filter(d => !docReviewStatuses[d.id] || docReviewStatuses[d.id] === 'pending').length;
  const revisionCount = applicableDocs.filter(d => docReviewStatuses[d.id] === 'revision_required').length;
  const allRequiredApproved = requiredDocs.length > 0 && requiredDocs.every(d => docReviewStatuses[d.id] === 'approved');
  const anyRevisionRequired = revisionCount > 0;

  // SLA
  const sla = computeSLA(project);
  const slaTime = formatSLATime(sla);

  // Execution phase detection
  const isExecutionPhase = ['ready_to_mail', 'submitted_for_recording', 'recording_complete', 'completed'].includes(project.workflow_status);

  // File-level status
  const fileLevelStatus = isExecutionPhase ? 'locked' : allRequiredApproved ? 'ready' : anyRevisionRequired ? 'needs_revision' : 'not_ready';

  // Validation per document
  const getDocValidations = (doc) => {
    const unmet = getUnmetPrerequisite(doc.id, docStatuses);
    const deadlineOk = !doc.deadline || new Date(doc.deadline) >= new Date() || docStatuses[doc.id] === 'mailed' || docStatuses[doc.id] === 'recorded';
    return {
      typeCorrect: true, // document comes from rules engine, type is always correct
      sequenceCorrect: !unmet,
      deadlineValid: deadlineOk,
      projectTypeCorrect: true, // rules engine already filters by project type
      soldToCorrect: true, // rules engine already filters by sold-to
      requiredCorrect: true, // rules engine determines required/optional
    };
  };

  // Blocking reasons
  const blockingReasons = useMemo(() => {
    const reasons = [];
    if (!allRequiredApproved && !anyRevisionRequired) {
      const unapproved = requiredDocs.filter(d => docReviewStatuses[d.id] !== 'approved');
      reasons.push(`${unapproved.length} required document${unapproved.length !== 1 ? 's' : ''} not yet approved`);
    }
    // Sequence issues
    applicableDocs.forEach(doc => {
      const unmet = getUnmetPrerequisite(doc.id, docStatuses);
      if (unmet && doc.required) {
        reasons.push(`Sequence: ${unmet.prereqTitle} must complete before ${doc.title}`);
      }
    });
    // Deadline issues
    const today = new Date();
    applicableDocs.forEach(doc => {
      if (doc.deadline && new Date(doc.deadline) < today && doc.required && docStatuses[doc.id] !== 'mailed' && docStatuses[doc.id] !== 'recorded') {
        reasons.push(`Deadline passed: ${doc.title}`);
      }
    });
    return reasons;
  }, [applicableDocs, docStatuses, docReviewStatuses, allRequiredApproved, anyRevisionRequired, requiredDocs]);

  // Recent compliance activity
  const complianceActivity = useMemo(() => {
    return auditEvents
      .filter(e => e.action?.startsWith('COMPLIANCE_'))
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
      .slice(0, 6);
  }, [auditEvents]);

  const handleDocStatusChange = () => refetchAudit();

  const handleMoveToExecution = async () => {
    if (!allRequiredApproved) { toast.error('All required documents must be approved.'); return; }
    setActionLoading(true);
    try {
      await base44.entities.Project.update(project.id, {
        workflow_status: 'ready_to_mail',
        assigned_compliance_email: project.assigned_compliance_email,
        assigned_compliance_name: project.assigned_compliance_name,
      });
      await base44.entities.AuditEvent.create({
        entity_type: 'Project', entity_id: project.id,
        action: 'COMPLIANCE_APPROVED_FOR_EXECUTION',
        user_email: currentUser?.email || 'unknown',
        details: `All documents approved by compliance. Moved to execution. By: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
      queryClient.invalidateQueries({ queryKey: ['project', project.id] });
      queryClient.invalidateQueries({ queryKey: ['all-projects'] });
      toast.success('File moved to execution.');
      onProjectUpdated?.();
    } catch { toast.error('Failed to move file.'); }
    finally { setActionLoading(false); }
  };

  const handleSendBackToCRM = async () => {
    if (!anyRevisionRequired) { toast.error('Mark at least one document as requiring revision first.'); return; }
    setActionLoading(true);
    try {
      const revisionDocs = applicableDocs.filter(d => docReviewStatuses[d.id] === 'revision_required').map(d => d.title);
      await base44.entities.Project.update(project.id, {
        workflow_status: 'pending_crm_review',
        crm_review_tag: 'compliance_review',
        crm_review_reason: `Compliance revision required for: ${revisionDocs.join(', ')}`,
        pre_review_status: 'in_compliance',
        pre_review_assignee: project.assigned_compliance_email,
      });
      await base44.entities.AuditEvent.create({
        entity_type: 'Project', entity_id: project.id,
        action: 'COMPLIANCE_SENT_BACK_TO_CRM',
        user_email: currentUser?.email || 'unknown',
        details: `Compliance sent file back for revision. Documents: ${revisionDocs.join(', ')}. By: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
      queryClient.invalidateQueries({ queryKey: ['project', project.id] });
      queryClient.invalidateQueries({ queryKey: ['all-projects'] });
      toast.success('File sent back to CRM.');
      onProjectUpdated?.();
    } catch { toast.error('Failed to send back.'); }
    finally { setActionLoading(false); }
  };

  const counts = {
    required: requiredDocs.length,
    approved: approvedCount,
    pending: pendingCount,
    revision: revisionCount,
    optional: optionalDocs.length,
    soldToLabel,
  };

  return (
    <div className="space-y-4">
      {/* Compact Status Strip */}
      <ComplianceStatusStrip
        project={project}
        sla={sla}
        counts={counts}
        fileLevelStatus={fileLevelStatus}
      />

      {/* Two-column layout */}
      <div className="flex gap-4 items-start">
        {/* LEFT: Document review workspace */}
        <div className="flex-1 min-w-0 space-y-4">

          {/* Required Documents */}
          {requiredDocs.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Required Documents ({requiredDocs.length})
              </p>
              <div className="space-y-2">
                {requiredDocs.map((doc, idx) => (
                  <ComplianceDocReviewRow
                    key={doc.id}
                    doc={doc}
                    project={project}
                    reviewStatus={docReviewStatuses[doc.id] || 'pending'}
                    reviewEvents={auditEvents}
                    currentUser={currentUser}
                    onStatusChange={handleDocStatusChange}
                    sequenceNumber={idx + 1}
                    validations={getDocValidations(doc)}
                    readOnly={isExecutionPhase}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Optional / Additional Documents */}
          {optionalDocs.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Optional / Additional ({optionalDocs.length})
              </p>
              <div className="space-y-2">
                {optionalDocs.map((doc, idx) => (
                  <ComplianceDocReviewRow
                    key={doc.id}
                    doc={doc}
                    project={project}
                    reviewStatus={docReviewStatuses[doc.id] || 'pending'}
                    reviewEvents={auditEvents}
                    currentUser={currentUser}
                    onStatusChange={handleDocStatusChange}
                    sequenceNumber={requiredDocs.length + idx + 1}
                    validations={getDocValidations(doc)}
                    readOnly={isExecutionPhase}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Recent Activity */}
          {complianceActivity.length > 0 && (
            <div className="border border-gray-200 rounded-lg bg-white">
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-gray-400" />
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Review Activity</p>
              </div>
              <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
                {complianceActivity.map(evt => {
                  const isApprove = evt.action === 'COMPLIANCE_DOC_APPROVED';
                  const isRevision = evt.action === 'COMPLIANCE_DOC_REVISION_REQUIRED';
                  const isExecution = evt.action === 'COMPLIANCE_APPROVED_FOR_EXECUTION';
                  const isSendBack = evt.action === 'COMPLIANCE_SENT_BACK_TO_CRM';
                  const isNote = evt.action === 'COMPLIANCE_DOC_NOTE';
                  return (
                    <div key={evt.id} className="px-4 py-2 flex items-start gap-2 text-xs">
                      <span className="text-[10px] text-gray-400 w-24 flex-shrink-0 mt-0.5">
                        {format(new Date(evt.created_date), 'MMM d, h:mm a')}
                      </span>
                      <span className={`font-medium ${
                        isApprove ? 'text-green-700' :
                        isRevision ? 'text-red-700' :
                        isExecution ? 'text-green-800' :
                        isSendBack ? 'text-red-800' :
                        isNote ? 'text-blue-700' : 'text-gray-600'
                      }`}>
                        {isApprove ? '✅ Doc approved' :
                         isRevision ? '🔄 Revision requested' :
                         isExecution ? '🚀 Moved to execution' :
                         isSendBack ? '↩ Sent back to CRM' :
                         isNote ? '📝 Note added' : evt.action}
                      </span>
                      <span className="text-gray-400 truncate">{evt.user_email}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Sticky file actions panel */}
        <div className="w-72 flex-shrink-0 sticky top-4 space-y-3">
          <ComplianceFileActions
            fileLevelStatus={fileLevelStatus}
            counts={counts}
            blockingReasons={blockingReasons}
            isExecutionPhase={isExecutionPhase}
            actionLoading={actionLoading}
            onMoveToExecution={handleMoveToExecution}
            onSendBackToCRM={handleSendBackToCRM}
          />
        </div>
      </div>
    </div>
  );
}