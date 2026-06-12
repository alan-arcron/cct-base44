import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ActivePrepDocument from './ActivePrepDocument';
import DocumentAccuracyReview from './DocumentAccuracyReview';
import CountyFilingReview from './CountyFilingReview';
import ClientReturnWorkflow from './ClientReturnWorkflow';
import ReadyForProcessing from './ReadyForProcessing';
import RecordingActivityLog from './RecordingActivityLog';
import { Shield, AlertTriangle } from 'lucide-react';

const COMPLIANCE_ROLES = ['compliance', 'processing'];
const CAN_ACT_ROLES = [...COMPLIANCE_ROLES];

export default function RecordingTab({ project, projectParties, allParties, documents, deadlines, currentUser, onProjectUpdated }) {
  const queryClient = useQueryClient();
  const role = currentUser?.role;
  const canAct = CAN_ACT_ROLES.includes(role) || ['admin', 'master_admin'].includes(role);
  const isReadOnly = !canAct;

  // Fetch audit events for this project
  const { data: auditEvents = [], refetch: refetchAudit } = useQuery({
    queryKey: ['audit_events_for_project', project.id],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: project.id }),
    enabled: !!project.id,
  });

  // Fetch county recorder for this project
  const { data: countyRecorders = [] } = useQuery({
    queryKey: ['county_recorder_for_project', project.county_recorder_id],
    queryFn: () => base44.entities.CountyRecorder.filter({ id: project.county_recorder_id }),
    enabled: !!project.county_recorder_id,
  });
  const countyRecorder = countyRecorders[0] || null;

  // Fetch county enrichment
  const { data: countyEnrichments = [] } = useQuery({
    queryKey: ['county_enrichment', project.county_recorder_id],
    queryFn: () => base44.entities.CountyLibraryEnrichment.filter({ county_recorder_id: project.county_recorder_id }),
    enabled: !!project.county_recorder_id,
  });
  const countyEnrichment = countyEnrichments[0] || null;

  // Derive active prep document — the document submitted to CCT Prep
  // Look for the most recent document in 'ready' or 'draft' status for this project
  const activePrepDoc = useMemo(() => {
    const prepDocs = (documents || [])
      .filter(d => d.project_id === project.id && ['draft', 'ready'].includes(d.status))
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    return prepDocs[0] || null;
  }, [documents, project.id]);

  // Reference documents (all others)
  const referenceDocs = useMemo(() => {
    return (documents || [])
      .filter(d => d.project_id === project.id && d.id !== activePrepDoc?.id)
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [documents, project.id, activePrepDoc?.id]);

  // Derive step statuses from audit events
  const stepStatuses = useMemo(() => {
    const sorted = [...auditEvents].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    let docApproved = false;
    let docRevisionRequired = false;
    let countyReviewComplete = false;
    let clientReturnComplete = false;

    sorted.forEach(evt => {
      if (evt.action === 'RECORDING_DOC_APPROVED') { docApproved = true; docRevisionRequired = false; }
      if (evt.action === 'RECORDING_DOC_REVISION_REQUIRED') { docRevisionRequired = true; docApproved = false; }
      if (evt.action === 'RECORDING_DOC_APPROVAL_REVOKED') { docApproved = false; }
      if (evt.action === 'RECORDING_COUNTY_REVIEW_COMPLETE') countyReviewComplete = true;
      if (evt.action === 'RECORDING_COUNTY_REVIEW_RESET') countyReviewComplete = false;
      if (evt.action === 'RECORDING_CLIENT_RETURN_COMPLETE') clientReturnComplete = true;
      if (evt.action === 'RECORDING_CLIENT_RETURN_RESET') clientReturnComplete = false;
    });

    return { docApproved, docRevisionRequired, countyReviewComplete, clientReturnComplete };
  }, [auditEvents]);

  const readyForProcessing = stepStatuses.docApproved && stepStatuses.countyReviewComplete && stepStatuses.clientReturnComplete;

  const handleRefresh = () => {
    refetchAudit();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['documents_for_project', project.id] });
    onProjectUpdated?.();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-indigo-600" />
            <div>
              <p className="text-sm font-bold text-indigo-800">Recording Workflow</p>
              <p className="text-xs text-indigo-600 mt-0.5">CCT Prep · County Filing · Client Return · Processing</p>
            </div>
          </div>
          {isReadOnly && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
              <AlertTriangle className="w-3 h-3" /> View Only
            </span>
          )}
        </div>
        {/* Step progress */}
        <div className="flex items-center gap-2 mt-3">
          <StepDot label="1. Doc Review" done={stepStatuses.docApproved} active={!stepStatuses.docApproved} />
          <StepLine done={stepStatuses.docApproved} />
          <StepDot label="2. County Filing" done={stepStatuses.countyReviewComplete} active={stepStatuses.docApproved && !stepStatuses.countyReviewComplete} />
          <StepLine done={stepStatuses.countyReviewComplete} />
          <StepDot label="3. Client Return" done={stepStatuses.clientReturnComplete} active={stepStatuses.docApproved && stepStatuses.countyReviewComplete && !stepStatuses.clientReturnComplete} />
          <StepLine done={stepStatuses.clientReturnComplete} />
          <StepDot label="4. Processing" done={false} active={readyForProcessing} />
        </div>
      </div>

      {/* Step 1: Active Prep Document */}
      <ActivePrepDocument
        activePrepDoc={activePrepDoc}
        referenceDocs={referenceDocs}
        project={project}
      />

      {/* Step 2: Document Accuracy Review */}
      <DocumentAccuracyReview
        activePrepDoc={activePrepDoc}
        project={project}
        stepStatuses={stepStatuses}
        currentUser={currentUser}
        canAct={canAct}
        onRefresh={handleRefresh}
      />

      {/* Step 3: County Filing Profile Review */}
      <CountyFilingReview
        project={project}
        countyRecorder={countyRecorder}
        countyEnrichment={countyEnrichment}
        stepStatuses={stepStatuses}
        currentUser={currentUser}
        canAct={canAct}
        onRefresh={handleRefresh}
      />

      {/* Step 4: Client Signature / Return Workflow */}
      <ClientReturnWorkflow
        project={project}
        countyRecorder={countyRecorder}
        stepStatuses={stepStatuses}
        currentUser={currentUser}
        canAct={canAct}
        onRefresh={handleRefresh}
      />

      {/* Step 5: Ready for Processing */}
      <ReadyForProcessing
        project={project}
        stepStatuses={stepStatuses}
        readyForProcessing={readyForProcessing}
        currentUser={currentUser}
        canAct={canAct}
        onRefresh={handleRefresh}
      />

      {/* Activity Log */}
      <RecordingActivityLog auditEvents={auditEvents} />
    </div>
  );
}

function StepDot({ label, done, active }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 ${
        done ? 'bg-green-500 border-green-500 text-white' :
        active ? 'bg-indigo-500 border-indigo-500 text-white' :
        'bg-white border-gray-300 text-gray-400'
      }`}>
        {done ? '✓' : ''}
      </div>
      <span className={`text-[10px] font-medium whitespace-nowrap ${done ? 'text-green-700' : active ? 'text-indigo-700' : 'text-gray-400'}`}>{label}</span>
    </div>
  );
}

function StepLine({ done }) {
  return <div className={`flex-1 h-0.5 ${done ? 'bg-green-400' : 'bg-gray-200'}`} />;
}