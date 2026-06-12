import React, { useState, useMemo, useEffect } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getApplicableDocuments, getMissingFields, getUnmetPrerequisite, resolveDocumentFields } from '../compliance/complianceRules';
import ComplianceTile from '../compliance/ComplianceTile';
import DocumentPreviewModal from '../compliance/DocumentPreviewModal';
import MissingInfoModal from '../compliance/MissingInfoModal';
import PrerequisiteBlockedModal from '../compliance/PrerequisiteBlockedModal';
import MissingBondInfoModal from '../compliance/MissingBondInfoModal';


export default function ProjectComplianceTab({ project, projectParties = [], allParties = [], deadlines = [], documents = [], isResearchApproved = true }) {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const isInternalUser = ['master_admin', 'admin', 'crm', 'researcher', 'compliance', 'processing'].includes(currentUser?.role);
  const isComplianceUser = ['compliance', 'processing'].includes(currentUser?.role);
  const canBypassPrerequisites = ['master_admin', 'admin', 'internal_crm', 'internal_compliance'].includes(currentUser?.role) || isInternalUser;

  const { data: orgs = [], isLoading: isLoadingOrg } = useQuery({
    queryKey: ['organization', project.organization_id],
    queryFn: () => base44.entities.Organization.filter({ id: project.organization_id }),
    enabled: !!project.organization_id,
  });
  const organization = orgs.find(o => o.id === project.organization_id) || null;

  // Merge org default labor_and_materials as fallback if project doesn't have one
  const effectiveProject = useMemo(() => {
    const orgDefault = organization?.default_labor_and_materials;
    if (!project.labor_and_materials && orgDefault) {
      return { ...project, labor_and_materials: orgDefault };
    }
    return project;
  }, [project, organization]);

  const [selectedDoc, setSelectedDoc] = useState(null);
  const [missingDoc, setMissingDoc] = useState(null);
  const [missingFields, setMissingFields] = useState([]);
  const [extraValues, setExtraValues] = useState({});
  const [localDocStatuses, setLocalDocStatuses] = useState({});
  const [blockedInfo, setBlockedInfo] = useState(null);
  const [bondBlockedDoc, setBondBlockedDoc] = useState(null);
  const [bypassBondDocs, setBypassBondDocs] = useState(new Set());
  const [partyAddresses, setPartyAddresses] = useState({}); // partyId → addresses[]
  const [crmApprovals, setCrmApprovals] = useState({}); // documentId → {status, note, timestamp}
  const [optedOutDocs, setOptedOutDocs] = useState(() => {
    try {
      const stored = localStorage.getItem(`opted_out_docs_${project.id}`);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });

  // Load CRM approvals from audit events
  const { data: auditEvents = [] } = useQuery({
    queryKey: ['audit_events_for_project', project.id],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: project.id }).catch(() => []),
  });

  // Sync audit events to CRM approvals state — keyed by doc.id (doc type)
  useEffect(() => {
    const approvals = {};
    const FOUR_MONTHS_MS = 4 * 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    // Sort ascending so later events always overwrite earlier ones
    const sorted = [...auditEvents].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    sorted.forEach(event => {
      if (event.action === 'CRM_DOCUMENT_APPROVED' && event.entity_id === project.id) {
        const match = event.details?.match(/^doc_type:([^\s|]+)/);
        const docType = match ? match[1] : null;
        if (docType) {
          const approvedAt = new Date(event.created_date).getTime();
          const isExpired = (now - approvedAt) > FOUR_MONTHS_MS;
          approvals[docType] = { status: isExpired ? 'expired' : 'approved', timestamp: event.created_date };
        }
      } else if (event.action === 'CRM_DOCUMENT_FLAGGED' && event.entity_id === project.id) {
        const match = event.details?.match(/^doc_type:([^\s|]+)/);
        const docType = match ? match[1] : null;
        if (docType) {
          approvals[docType] = { status: 'flagged', timestamp: event.created_date, note: event.details };
        }
      } else if (event.action === 'CRM_DOCUMENT_APPROVAL_REVOKED' && event.entity_id === project.id) {
        const match = event.details?.match(/^doc_type:([^\s|]+)/);
        const docType = match ? match[1] : null;
        if (docType) {
          approvals[docType] = { status: 'revoked', timestamp: event.created_date };
        }
      } else if (event.action === 'CRM_DOCUMENT_APPROVAL_EXPIRED' && event.entity_id === project.id) {
        const match = event.details?.match(/^doc_type:([^\s|]+)/);
        const docType = match ? match[1] : null;
        if (docType) {
          approvals[docType] = { status: 'expired', timestamp: event.created_date };
        }
      }
    });
    setCrmApprovals(approvals);
  }, [auditEvents, project.id]);

  const handleOptOut = (docId) => {
    setOptedOutDocs(prev => {
      const next = prev.includes(docId) ? prev : [...prev, docId];
      try { localStorage.setItem(`opted_out_docs_${project.id}`, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Load addresses for all parties on this project from Address entity + PartyAddress fallback
  useEffect(() => {
    const partyIds = projectParties.map(pp => pp.party_id).filter(Boolean);
    if (partyIds.length === 0) return;
    Promise.all(
      partyIds.map(async (pid) => {
        // Try Address entity first (uses street/street2)
        const addrs = await base44.entities.Address.filter({ owner_id: pid, owner_type: 'party' }).catch(() => []);
        if (addrs.length > 0) return { pid, addrs };
        // Fallback to PartyAddress entity (uses line1/line2) — normalize to street/street2
        const legacyAddrs = await base44.entities.PartyAddress.filter({ party_id: pid }).catch(() => []);
        const normalized = legacyAddrs.map(a => ({
          ...a,
          street: a.line1 || a.street || '',
          street2: a.line2 || a.street2 || '',
          city: a.city || '',
          state: a.state || '',
          zip: a.zip || '',
          type: a.type || 'mailing',
        }));
        return { pid, addrs: normalized };
      })
    ).then(results => {
      const map = {};
      results.forEach(({ pid, addrs }) => { map[pid] = addrs; });
      setPartyAddresses(map);
    });
  }, [projectParties]);

  const resolvedParties = useMemo(() => {
    return projectParties.map(pp => ({
      ...pp,
      party: {
        ...(allParties.find(p => p.id === pp.party_id) || {}),
        addresses: partyAddresses[pp.party_id] || [],
      },
    }));
  }, [projectParties, allParties, partyAddresses]);

  // Public if project_type says public/DOT/Federal, or a surety is attached
  const isPublic = ['public', 'dot', 'federal', 'Public', 'DOT', 'Federal'].includes(project?.project_type)
    || resolvedParties.some(pp => pp.role_on_project === 'surety');

  const applicableDocs = useMemo(() => {
    const docs = getApplicableDocuments(effectiveProject, resolvedParties, isPublic);
    // Filter out user-opted-out optional docs, then sort chronologically by deadline
    // Chronological workflow order per Alabama/Florida pathways
    const WORKFLOW_ORDER = {
      supplier_notice: 1,          // AL #6SN public prelim — MUST precede bond_claim
      preliminary_notice: 1,       // AL-3SN / FL-3
      al_public_prelim: 1,         // AL-6SN public
      bond_prelim: 1,              // FL-6
      notice_to_owner_prior: 2,    // AL-3
      notice_unpaid_balance: 3,    // AL-2
      notice_nonpayment: 4,        // FL-7
      bond_claim: 4,               // AL-7
      claim_of_lien: 5,            // AL-1 / FL-1
      lien_release: 6,             // REL
    };

    return docs
      .filter(d => d.required || !optedOutDocs.includes(d.id))
      .sort((a, b) => {
        const oa = WORKFLOW_ORDER[a.id] ?? 99;
        const ob = WORKFLOW_ORDER[b.id] ?? 99;
        return oa - ob;
      });
  }, [effectiveProject, resolvedParties, isPublic, optedOutDocs]);

  // Derive docStatuses from actual Document entity records + local state
  // NOTE: Document.type is generic ('preliminary_notice' or 'mechanics_lien'), so we also
  // match by title against the applicable docs catalog to resolve the actual compliance doc ID.
  const docStatuses = useMemo(() => {
    const statuses = { ...localDocStatuses };
    const MAILED_STATUSES = new Set(['sent', 'served']);
    const RECORDED_STATUSES = new Set(['recorded', 'completed']);

    // Build a title→docId lookup from applicable docs for precise matching
    const titleToDocId = {};
    applicableDocs.forEach(ad => { if (ad.title) titleToDocId[ad.title] = ad.id; });

    documents.forEach(de => {
      if (de.project_id !== project.id) return;
      if (!de.status) return;

      // Resolve the compliance doc ID: prefer title match, fall back to entity type
      const resolvedDocId = (de.title && titleToDocId[de.title]) || de.type;
      if (!resolvedDocId) return;

      if (RECORDED_STATUSES.has(de.status)) {
        statuses[resolvedDocId] = 'recorded';
      } else if (MAILED_STATUSES.has(de.status) && statuses[resolvedDocId] !== 'recorded') {
        statuses[resolvedDocId] = 'mailed';
      }
    });
    return statuses;
  }, [documents, project.id, localDocStatuses, applicableDocs]);

  // Derive sold-to label for chip
  const primaryPP = resolvedParties.find(pp => pp.is_primary_customer);
  const soldToRole = primaryPP?.role_on_project;
  const soldToLabel = soldToRole
    ? soldToRole.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
    : null;

  // Bond docs that require bond info to be verified
  const BOND_DOCS = new Set(['bond_claim', 'notice_nonpayment', 'bond_prelim']);
  const bondInfoStatus = effectiveProject.bond_info_status;
  // Bond info is never required when sold to an owner/reputed_owner
  const soldToIsOwner = ['owner', 'reputed_owner'].includes(primaryPP?.role_on_project);
  const bondBlocked = (docId) =>
    !soldToIsOwner &&
    BOND_DOCS.has(docId) &&
    ['foia_requested', 'deferred', 'provided'].includes(bondInfoStatus) &&
    !bypassBondDocs.has(docId);

  const handleTileClick = (doc) => {
    // Block bond docs when bond info is not yet verified
    if (bondBlocked(doc.id)) {
      setBondBlockedDoc(doc);
      return;
    }

    // Check prerequisite — only block non-agency users; agency users can view but not submit
    const unmet = getUnmetPrerequisite(doc.id, docStatuses);
    if (unmet) {
      const prereqDoc = applicableDocs.find(d => d.id === unmet.prereqId);
      if (prereqDoc?.required) {
        if (!isInternalUser) {
          // Non-agency users are fully blocked
          setBlockedInfo({ doc, prereq: unmet });
          return;
        }
        // Agency users can view — unmet info passed via state
      }
    }

    // Clear bypassBondInfo for non-bypassed docs
    if (!bypassBondDocs.has(doc.id)) {
      setExtraValues(prev => { const next = { ...prev }; delete next.bypassBondInfo; return next; });
    }

    setSelectedDoc(doc);
  };

  // Scroll/highlight a prereq tile by jumping to it
  const handleGoToPrereq = (prereqId) => {
    const el = document.getElementById(`compliance-tile-${prereqId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleMissingSaved = (values) => {
    setExtraValues(prev => ({ ...prev, ...values }));
    const doc = missingDoc;
    setMissingDoc(null);
    setMissingFields([]);
    setSelectedDoc(doc);
  };

  const handleDocumentCreated = (docId, status) => {
    setLocalDocStatuses(prev => ({ ...prev, [docId]: status }));
  };

  const requestProcessingMutation = useMutation({
    mutationFn: async (doc) => {
      const document = documents.find(d => d.type === doc.type && d.project_id === project.id);
      if (!document) {
        throw new Error('Document not found');
      }

      // Find county based on project location
      const counties = await base44.entities.CountyRecorder.filter({
        state_abbr: project.state,
        county_name: project.city || project.address?.split(',')[1]?.trim()
      });
      const countyRecorderId = counties[0]?.id;

      const existingRequest = await base44.entities.ProcessingRequest.filter({
        document_id: document.id,
        status: { $nin: ['cancelled', 'recorded_completed'] }
      });

      if (existingRequest.length > 0) {
        alert('Processing request already exists for this document');
        return;
      }

      await base44.entities.ProcessingRequest.create({
        document_id: document.id,
        project_id: project.id,
        organization_id: project.organization_id,
        status: 'processing_requested',
        county_recorder_id: countyRecorderId,
        requested_by: currentUser?.email || 'unknown',
        requested_date: new Date().toISOString(),
      });

      await base44.entities.AuditEvent.create({
        entity_type: 'ProcessingRequest',
        entity_id: document.id,
        action: 'PROCESSING_REQUESTED',
        details: `Client requested processing for ${doc.title}`,
        user_email: currentUser?.email || 'unknown',
      });
    },
    onSuccess: () => {
      alert('Processing request submitted successfully');
      queryClient.invalidateQueries({ queryKey: ['processing_requests_admin'] });
    },
  });

  const handleRequestProcessing = (doc) => {
    requestProcessingMutation.mutate(doc);
  };

  const handleApprovalChange = async (documentId, status, note) => {
    setCrmApprovals(prev => ({ ...prev, [documentId]: { status, timestamp: new Date().toISOString(), note } }));
    if (status === 'revoked') {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'CRM_DOCUMENT_APPROVAL_REVOKED',
        user_email: currentUser?.email || 'unknown',
        details: `doc_type:${documentId} | CRM approval revoked for doc type: ${documentId}. Revoked by: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });
    }
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ['audit_events_for_project', project.id] });
    }, 1500);
  };

  // Re-mail handler: update doc status back to 'ready' so it reappears in the mailing queue
  const handleReMail = async (docId) => {
    const docEntity = documents.find(de => (de.type === docId || de.notes?.startsWith('Mailing:')) && de.project_id === project.id && de.status === 'sent');
    if (!docEntity) return;
    await base44.entities.Document.update(docEntity.id, { status: 'ready', served_at: null });
    await base44.entities.Project.update(project.id, { workflow_status: 'ready_to_mail' });
    queryClient.invalidateQueries({ queryKey: ['documents_for_project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  // Check if all required compliance docs have been individually approved by CRM
  const allComplianceApproved = applicableDocs
    .filter(d => d.required)
    .every(d => {
      const docEntity = documents.find(de => de.type === d.id || (de.type === d.type && de.project_id === project.id));
      return docEntity && crmApprovals[docEntity.id]?.status === 'approved';
    });

  return (
    <div className="space-y-4">

      {/* Overall Compliance Status Banner */}
      <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-green-800">Compliant</p>
            <p className="text-xs text-green-600">Overall Compliance Status</p>
          </div>
        </div>
        <button className="text-xs font-medium border border-amber-400 text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg transition-colors">
          Request CCT Review
        </button>
      </div>

      {/* Required Documents section */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2.5">
          Required Documents &amp; Actions
        </p>

        {/* Context chips */}
        <div className="flex flex-wrap gap-2 mb-3">
          {project.state && (
            <span className="inline-flex items-center gap-1 text-xs font-medium bg-green-700 text-white px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-green-300 inline-block" />
              {project.state === 'FL' || project.state?.toUpperCase() === 'FLORIDA' ? 'Florida Rules Applied' : `${project.state} Rules Applied`}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-full">
            {isPublic ? 'Public Project' : 'Private Project'}
          </span>
          {soldToLabel && (
            <span className="inline-flex items-center gap-1 text-xs font-medium bg-purple-100 text-purple-700 border border-purple-200 px-2.5 py-1 rounded-full">
              <span className="text-purple-400">👤</span>
              Sold to: {soldToLabel}
            </span>
          )}
        </div>

        {/* Bond info warning banner */}
        {['foia_requested', 'deferred', 'provided'].includes(bondInfoStatus) && (
          <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">
                {bondInfoStatus === 'foia_requested' ? 'FOIA Pending — Bond Info Not Yet Received'
                  : bondInfoStatus === 'provided' ? 'Bond Info Provided — Awaiting Research Verification'
                  : 'Bond / Surety Information Missing'}
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                {bondInfoStatus === 'foia_requested'
                  ? 'A FOIA request is pending. Bond claim documents will remain blocked until the research team enters and verifies the FOIA response.'
                  : bondInfoStatus === 'provided'
                  ? 'Bond information has been entered and is awaiting verification by the research team. Full bond documents will unlock once verified.'
                  : 'Bond claim documents require bond/surety information. Click any bond document to provide information or initiate a FOIA request.'}
              </p>
            </div>
          </div>
        )}

      {/* Compliance tiles */}
        <div className="space-y-2">
          {applicableDocs.map(doc => {
            const unmet = getUnmetPrerequisite(doc.id, docStatuses);
            // Only block if the prerequisite doc is truly required in this pathway
            const prereqDoc = unmet ? applicableDocs.find(d => d.id === unmet.prereqId) : null;
            const hasUnmetPrereq = !!unmet && prereqDoc?.required === true;
            // Agency users can always view (not blocked) but non-agency users are blocked
            const showAsBlocked = (!isInternalUser && hasUnmetPrereq) || bondBlocked(doc.id);
            const bondBlockedLabel = bondBlocked(doc.id)
              ? (bondInfoStatus === 'foia_requested' ? 'FOIA Pending'
                : bondInfoStatus === 'provided' ? 'Awaiting Verification'
                : 'Bond Info Required')
              : null;
            const isBondBlockedForDoc = BOND_DOCS.has(doc.id) && !bypassBondDocs.has(doc.id) && ['foia_requested', 'deferred', 'provided'].includes(bondInfoStatus);
            const crmApprovalStatus = crmApprovals[doc.id]?.status || null;

            const missingForDoc = (!isLoadingOrg && organization)
              ? getMissingFields(doc.id, effectiveProject, resolvedParties, organization)
              : [];
            const bondInfoUnverified = !soldToIsOwner && BOND_DOCS.has(doc.id) && effectiveProject.bond_info_status !== 'verified' && !effectiveProject.bond_info_waived;
            const hasMissingInfo = missingForDoc.length > 0 || bondInfoUnverified;

            const mailedDocEntities = documents.filter(de =>
              de.project_id === project.id &&
              de.status === 'sent' &&
              de.notes?.startsWith('Mailing:') &&
              (de.title === doc.title || de.type === doc.id)
            );
            const mailedDocEntity = mailedDocEntities[0] || null;
            return (
              <ComplianceTile
                key={doc.id}
                id={`compliance-tile-${doc.id}`}
                doc={doc}
                status={docStatuses[doc.id]}
                isBlocked={showAsBlocked}
                blockedByTitle={bondBlockedLabel || unmet?.prereqTitle}
                onClick={() => handleTileClick(doc)}
                showProcessingButton={!isInternalUser}
                onRequestProcessing={handleRequestProcessing}
                documentId={documents.find(de => de.type === doc.id && de.project_id === project.id)?.id}
                projectId={project.id}
                organizationId={project.organization_id}
                crmApprovalStatus={crmApprovalStatus}
                hasMissingInfo={hasMissingInfo}
                onApprovalChange={handleApprovalChange}
                currentUser={currentUser}
                isInternalUser={isInternalUser}
                mailedAt={mailedDocEntity?.served_at || null}
                mailingHistory={mailedDocEntities}
                onReMail={handleReMail}
                onBypassBondBlock={isBondBlockedForDoc ? () => {
                  setBypassBondDocs(prev => new Set([...prev, doc.id]));
                  setExtraValues(prev => ({ ...prev, bypassBondInfo: true }));
                  setSelectedDoc(doc);
                } : undefined}
                onOptOut={(() => {
                  if (doc.required) return undefined;
                  if (doc.id === 'notice_unpaid_balance') {
                    const primaryPP = resolvedParties.find(pp => pp.is_primary_customer);
                    const soldToRole = primaryPP?.role_on_project;
                    const isOwnerPath = ['owner', 'reputed_owner'].includes(soldToRole);
                    const al3Mailed = docStatuses['notice_to_owner_prior'] === 'created_for_service';
                    if (!isOwnerPath && !al3Mailed) return undefined;
                  }
                  return handleOptOut;
                })()}
              />
            );
          })}
        </div>

        {/* Opted-out docs restore */}
        {optedOutDocs.length > 0 && (
          <div className="mt-3 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-xs text-gray-500 font-medium mb-1.5">Hidden optional notices:</p>
            <div className="flex flex-wrap gap-1.5">
              {optedOutDocs.map(docId => (
                <button
                  key={docId}
                  onClick={() => {
                    setOptedOutDocs(prev => {
                      const next = prev.filter(id => id !== docId);
                      try { localStorage.setItem(`opted_out_docs_${project.id}`, JSON.stringify(next)); } catch {}
                      return next;
                    });
                  }}
                  className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 bg-white rounded px-2 py-0.5"
                >
                  + Restore: {docId.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {missingDoc && (
        <MissingInfoModal
          doc={missingDoc}
          missingFields={missingFields}
          project={effectiveProject}
          resolvedParties={resolvedParties}
          organization={organization}
          onClose={() => { setMissingDoc(null); setMissingFields([]); }}
          onSaved={handleMissingSaved}
        />
      )}

      {blockedInfo && (
        <PrerequisiteBlockedModal
          blockedDoc={blockedInfo.doc}
          prereq={blockedInfo.prereq}
          onClose={() => setBlockedInfo(null)}
          onGoToPrereq={handleGoToPrereq}
        />
      )}

      {bondBlockedDoc && (
        <MissingBondInfoModal
          project={effectiveProject}
          docTitle={bondBlockedDoc.title}
          onClose={() => setBondBlockedDoc(null)}
          onResolved={({ action }) => {
            setBondBlockedDoc(null);
            // Refresh project data
            queryClient.invalidateQueries({ queryKey: ['project', effectiveProject.id] });
            queryClient.invalidateQueries({ queryKey: ['all-projects'] });
          }}
        />
      )}

      {selectedDoc && (() => {
        const unmet = getUnmetPrerequisite(selectedDoc.id, docStatuses);
        const prereqDoc = unmet ? applicableDocs.find(d => d.id === unmet.prereqId) : null;
        const prerequisiteUnmet = (unmet && prereqDoc?.required) ? unmet : null;
        return (
          <DocumentPreviewModal
            doc={selectedDoc}
            project={effectiveProject}
            resolvedParties={resolvedParties}
            extraValues={extraValues}
            onClose={() => setSelectedDoc(null)}
            onDocumentCreated={handleDocumentCreated}
            isResearchApproved={isResearchApproved}
            crmApprovalStatus={crmApprovals[selectedDoc?.id]?.status || null}
            isInternalUser={isInternalUser}
            deadlines={deadlines}
            prerequisiteUnmet={prerequisiteUnmet}
            initialMissingFields={(() => {
              if (!organization) return [];
              const missing = getMissingFields(selectedDoc.id, effectiveProject, resolvedParties, organization);
              const normalized = missing.map(f => typeof f === 'string' ? f : (f.label || f.key || ''));
              const bondInfoUnverified = !soldToIsOwner && BOND_DOCS.has(selectedDoc.id) && effectiveProject.bond_info_status !== 'verified' && !effectiveProject.bond_info_waived;
              if (bondInfoUnverified) return [...normalized, 'Bond/surety information has not been verified'];
              return normalized;
            })()}
          />
        );
      })()}
    </div>
  );
}