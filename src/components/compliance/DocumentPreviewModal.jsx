import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Send, ClipboardList, AlertCircle, Lock, Edit2, Save, History, RotateCcw } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { WORKFLOW } from './complianceRules';
import { renderDocumentTemplate, PreviewDisclaimer, PreviewWatermark, getBlankFields } from './DocumentTemplateRenderer';
import MissingFieldsModal from './MissingFieldsModal';
import SavedDocumentRenderer from './SavedDocumentRenderer';
import SurchargeConfirmationModal from '@/components/billing/SurchargeConfirmationModal';
import { evaluateAutoSurcharges } from '@/lib/rushFeeEngine';
import { createBillingCharge } from '@/lib/billingEngine';
import { fireWorkflowBilling } from '@/lib/workflowBillingBridge';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { saveSnapshot, loadSnapshot } from '@/lib/snapshotStorage';

// Map from doc dispatch id → template codes that correspond to it
const DOC_DISPATCH_TO_TEMPLATE_CODES = {
  preliminary_notice:      ['FL3', 'AL-3SN', 'AL-3'],
  bond_prelim:             ['FL6'],
  notice_nonpayment:       ['FL7'],
  notice_to_owner_prior:   ['AL-3'],
  notice_unpaid_balance:   ['AL-2'],
  bond_claim:              ['AL-7'],
  claim_of_lien:           ['AL-1'],
  supplier_notice:         ['6SN'],
  '3sn':                   ['6SN'],
};

async function recordTemplateUsage(docId, project, projectJobNumber) {
  try {
    const stateCode = project?.state?.trim().toUpperCase();
    if (!stateCode) return;
    const candidateCodes = DOC_DISPATCH_TO_TEMPLATE_CODES[docId] || [];
    if (candidateCodes.length === 0) return;

    // Find all active templates for this state that match any candidate code
    const allTemplates = await base44.entities.ComplianceDocTemplate.filter({ state_code: stateCode, is_active: true });
    const match = allTemplates.find(t => candidateCodes.includes(t.template_code));
    if (!match) return;

    const projectLabel = [project.name, projectJobNumber || project.job_number].filter(Boolean).join(' – ');

    await base44.entities.ComplianceDocTemplate.update(match.id, {
      times_used: (match.times_used || 0) + 1,
      last_used_at: new Date().toISOString(),
      last_used_project: projectLabel || project.id,
    });
  } catch (e) {
    // Non-critical — do not block document creation
    console.warn('recordTemplateUsage failed:', e.message);
  }
}

export default function DocumentPreviewModal({ doc, project, resolvedParties, extraValues = {}, onClose, onDocumentCreated, isResearchApproved = true, crmApprovalStatus = null, isInternalUser = false, deadlines = [], initialMissingFields = [], prerequisiteUnmet = null }) {
  const { data: orgs = [], isLoading: isLoadingOrg } = useQuery({
    queryKey: ['organization', project.organization_id],
    queryFn: () => base44.entities.Organization.filter({ id: project.organization_id }),
    enabled: !!project.organization_id,
  });

  const docModalQueryClient = useQueryClient();

  const { data: projectDocuments = [] } = useQuery({
    queryKey: ['documents_for_project', project.id],
    queryFn: () => base44.entities.Document.filter({ project_id: project.id }),
  });

  // Compute derived state from query data (re-computes on every render when query updates)
  const isRecorded = doc.workflow === WORKFLOW.RECORDED;
  const docType = isRecorded ? 'mechanics_lien' : 'preliminary_notice';
  const allVersions = projectDocuments.filter(
    d => d.type === docType && d.title === doc.title && d.notes?.includes('Edited by CRM')
  ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  const organization = orgs.find(o => o.id === project.organization_id) || null;

  // Determine the active version: the one with status 'ready', or template if none
  const activeVersionId = allVersions.find(v => v.status === 'ready')?.id || 'template';

  // Now use initialSavedDocument in useState
  const [actionLoading, setActionLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [showMissingFields, setShowMissingFields] = useState(false);
  const [blankFields, setBlankFields] = useState([]);
  const [mergedExtraValues, setMergedExtraValues] = useState(extraValues);
  const [editMode, setEditMode] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedDocument, setSavedDocument] = useState(null);
  const [pendingSurcharges, setPendingSurcharges] = useState(null);
  const [surchargeLoading, setSurchargeLoading] = useState(false);
  const docContentRef = useRef(null);
  const templateRenderRef = useRef(null);
  const quillRef = useRef(null);
  const previewContentRef = useRef(null);

  // Fetch billing products for rush fee evaluation
  const { data: billingProducts = [] } = useQuery({
    queryKey: ['billing-products-active'],
    queryFn: () => base44.entities.BillingProduct.filter({ is_active: true }),
    staleTime: 60_000,
  });
  const { data: clientBillingSettings = [] } = useQuery({
    queryKey: ['client-billing-settings', project.organization_id],
    queryFn: () => base44.entities.ClientBillingSettings.filter({ organization_id: project.organization_id }),
    enabled: !!project.organization_id,
    staleTime: 60_000,
  });
  const clientSettings = clientBillingSettings[0] || null;

  const generatePDF = async () => {
    if (!docContentRef.current) return null;
    const canvas = await html2canvas(docContentRef.current, { scale: 2, useCORS: true, logging: false });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * pageWidth) / canvas.width;
    let yOffset = 0;
    let heightLeft = imgHeight;
    pdf.addImage(imgData, 'PNG', 0, yOffset, imgWidth, imgHeight);
    heightLeft -= pageHeight;
    while (heightLeft > 0) {
      yOffset -= pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, yOffset, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }
    const blob = pdf.output('blob');
    const file = new File([blob], `${doc.title.replace(/\s+/g, '_')}.pdf`, { type: 'application/pdf' });
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    return file_url;
  };

  const doSubmit = async (finalExtraValues) => {
    setActionLoading(true);
    const user = await base44.auth.me().catch(() => null);

    const docType = isRecorded ? 'mechanics_lien' : 'preliminary_notice';

    const snapshotData = {
      doc_meta: doc,
      project,
      resolvedParties,
      extraValues: finalExtraValues,
      organization,
    };
    const contentSnapshot = await saveSnapshot(snapshotData);

    // Generate PDF for the document
    const fileUrl = await generatePDF().catch(() => null);

    // Create a Document entity record so it appears in Mailing Queue / Processing Queue
    const generatedDoc = await base44.entities.Document.create({
      project_id: project.id,
      organization_id: project.organization_id,
      type: docType,
      title: doc.title,
      status: 'ready',
      generated_at: new Date().toISOString(),
      file_url: fileUrl || '',
      content_snapshot: contentSnapshot,
      notes: `Mailing: Approved by ${user?.full_name || user?.email || 'unknown'}`,
    });

    // Record template usage stats (non-blocking)
    recordTemplateUsage(doc.id, project, project.job_number);

    if (isRecorded) {
      // Recorded docs go to CRM for review & assignment (research or compliance)
      await base44.entities.Project.update(project.id, {
        workflow_status: 'pending_crm_review',
        crm_review_tag: 'document_assignment',
        crm_review_reason: `Document "${doc.title}" submitted for CCT Prep — needs CRM review & assignment to Research or Compliance.`,
        pre_review_status: project.workflow_status,
        pre_review_assignee: project.assigned_researcher || null,
      });
    } else {
      await base44.entities.Project.update(project.id, { workflow_status: 'ready_to_mail' });
    }

    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: isRecorded ? 'COMPLIANCE_SUBMITTED_FOR_PREP' : 'COMPLIANCE_QUEUED_FOR_MAILING',
      user_email: user?.email || 'unknown',
      details: isRecorded
        ? `Submitted ${doc.title} for CCT Prep — sent to CRM for review & assignment.`
        : `Approved and queued for mailing: ${doc.title}`,
      organization_id: project.organization_id,
    });

    // ── Create billing charge(s) via workflow bridge ──
    // The bridge reads each BillingProduct's configured trigger and fires
    // charges only for products whose trigger matches this workflow event.
    const billingTrigger = isRecorded ? 'sent_to_prep' : 'queued_for_mailing';
    await fireWorkflowBilling({
      workflowEvent: billingTrigger,
      doc: { ...doc, id: generatedDoc?.id || '', type: docType, code: doc.code || '', title: doc.title, organization_id: project.organization_id, project_id: project.id },
      project,
      userEmail: user?.email || 'system',
      userName: user?.full_name || '',
      billingProducts,
      clientSettings,
      deadlines,
    }).catch(() => {});

    setActionLoading(false);
    setDone(true);
    toast.success(isRecorded ? 'Submitted for CCT Prep — sent to CRM for review & assignment.' : 'Document approved and added to mailing queue.');
    onDocumentCreated && onDocumentCreated();
  };

  const handleAction = async () => {
    // Guard: do not proceed if prerequisite documents haven't been mailed/recorded
    if (prerequisiteUnmet) {
      toast.error(`${prerequisiteUnmet.prereqTitle} must be mailed or recorded before this document can be submitted.`);
      return;
    }
    // Guard: do not proceed if organization hasn't loaded yet
    if (!organization) {
      toast.error('Organization data has not loaded yet. Please wait and try again.');
      return;
    }
    // Hard guard: non-internal users cannot queue for mailing without CRM approval
    if (!isInternalUser && !isRecorded && crmApprovalStatus !== 'approved') {
      toast.error('This document requires CRM approval before it can be queued for mailing.');
      return;
    }
    if (!isRecorded) {
      const blanks = getBlankFields(doc, project, resolvedParties, mergedExtraValues, organization);
      if (blanks.length > 0) {
        setBlankFields(blanks);
        setShowMissingFields(true);
        return;
      }
    }

    // ── Rush fee / auto-surcharge evaluation ──
    const workflowAction = isRecorded ? 'sent_to_prep' : 'queued_for_mailing';
    const surcharges = evaluateAutoSurcharges({
      workflowAction,
      deadlines,
      docType: doc.id,
      billingProducts,
      clientSettings,
    });

    // Check for existing rush charges to prevent duplicates
    if (surcharges.length > 0) {
      const existingCharges = await base44.entities.BillingCharge.filter({
        project_id: project.id,
        document_id: doc.id || '',
        billing_trigger: 'automatic_surcharge',
      }).catch(() => []);
      const activeExisting = existingCharges.filter(c => !['canceled_no_charge', 'waived'].includes(c.status));

      // Filter out surcharges that already have an active charge
      const newSurcharges = surcharges.filter(sc =>
        !activeExisting.some(ec => ec.billing_product_id === sc.product.id)
      );

      if (newSurcharges.length > 0) {
        const needsAck = newSurcharges.some(sc => sc.product.require_user_acknowledgment);
        if (needsAck) {
          setPendingSurcharges(newSurcharges);
          return; // Block — wait for modal confirmation
        }
        // No acknowledgment needed, create charges silently
        await createSurchargeCharges(newSurcharges);
      }
    }

    await doSubmit(mergedExtraValues);
  };

  const createSurchargeCharges = async (surcharges) => {
    const user = await base44.auth.me().catch(() => null);
    for (const sc of surcharges) {
      await createBillingCharge({
        product: sc.product,
        clientSettings,
        organizationId: project.organization_id,
        projectId: project.id,
        documentId: doc.id || '',
        trigger: 'automatic_surcharge',
        triggeredBy: user?.email || 'system',
        quantity: 1,
        notes: `Rush fee: ${sc.daysRemaining} days to deadline. Acknowledged by ${user?.full_name || user?.email || 'user'}.`,
      });
    }
  };

  const handleSurchargeConfirm = async () => {
    setSurchargeLoading(true);
    const user = await base44.auth.me().catch(() => null);

    // Create surcharge charges
    await createSurchargeCharges(pendingSurcharges);

    // Audit: user acknowledged
    await base44.entities.BillingAuditLog.create({
      action: 'charge_created',
      user_email: user?.email || 'unknown',
      organization_id: project.organization_id,
      project_id: project.id,
      details: `Rush fee acknowledged by ${user?.full_name || user?.email}: ${pendingSurcharges.map(s => `${s.product.name} $${s.feeAmount.toFixed(2)}`).join(', ')}. Document: ${doc.title}.`,
    });

    setPendingSurcharges(null);
    setSurchargeLoading(false);

    // Continue with original action
    await doSubmit(mergedExtraValues);
  };

  const handleMissingFieldsSave = async (filledExtraValues) => {
    setMergedExtraValues(filledExtraValues);
    setShowMissingFields(false);
    // Re-check after filling — if still missing non-fillable fields, don't submit
    const remaining = getBlankFields(doc, project, resolvedParties, filledExtraValues, organization);
    if (remaining.length === 0) {
      await doSubmit(filledExtraValues);
    }
  };

  const handleEditMode = async () => {
    let content = '';
    if (savedDocument && savedDocument.content_snapshot) {
      try {
        const snapshot = await loadSnapshot(savedDocument.content_snapshot);
        content = snapshot?.edited_html || '';
      } catch {}
    } else if (previewContentRef.current) {
      // Extract from the hidden preview render ref (always contains current preview HTML)
      content = previewContentRef.current.innerHTML || '';
    }
    setEditorContent(content);
    setEditMode(true);
  };

  const handleSaveEdits = async () => {
    if (!editorContent.trim()) return;
    setIsSaving(true);
    try {
      const user = await base44.auth.me().catch(() => null);

      // Save with both HTML (for rendering) and text (for fallback)
      const editedSnapshotData = {
        doc_meta: doc,
        project,
        resolvedParties,
        extraValues: mergedExtraValues,
        organization,
        edited_html: editorContent, // Preserve formatted HTML
        edited_at: new Date().toISOString(),
        edited_by: user?.email || 'unknown',
      };
      const editedSnapshot = await saveSnapshot(editedSnapshotData);

      const docType = isRecorded ? 'mechanics_lien' : 'preliminary_notice';
      const generatedDoc = await base44.entities.Document.create({
        project_id: project.id,
        organization_id: project.organization_id,
        type: docType,
        title: doc.title,
        status: isRecorded ? 'completed' : 'ready',
        generated_at: new Date().toISOString(),
        notes: `Edited by CRM: ${user?.full_name || user?.email || 'unknown'}`,
        content_snapshot: editedSnapshot,
      });

      if (!generatedDoc || !generatedDoc.id) {
        throw new Error('Failed to create document');
      }

      // Audit trail
      await base44.entities.AuditEvent.create({
        entity_type: 'Document',
        entity_id: generatedDoc.id,
        action: 'CRM_DOCUMENT_EDITED',
        user_email: user?.email || 'unknown',
        details: `CRM edited ${doc.title} to correct/complete information. Edited by: ${user?.full_name || user?.email}`,
        organization_id: project.organization_id,
      });

      setEditMode(false);
      setSavedDocument(generatedDoc);
      setEditorContent('');
      toast.success('Changes saved to this file.');
      onDocumentCreated && onDocumentCreated();
    } catch (error) {
      toast.error('Failed to save changes: ' + error.message);
      console.error('Save error:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditorContent('');
  };

  // Auto-show missing fields modal when there are missing fields (for any user)
  useEffect(() => {
    if (!isLoadingOrg && organization) {
      const blanks = getBlankFields(doc, project, resolvedParties, mergedExtraValues, organization);
      // Merge with initialMissingFields for any items not already captured
      const allBlanks = [...blanks];
      if (initialMissingFields.length > 0) {
        initialMissingFields.forEach(f => {
          // normalise: getMissingFields returns {key, label, source} objects
          const label = typeof f === 'string' ? f : (f.label || f.key || '');
          if (label && !allBlanks.some(b => (typeof b === 'string' ? b : '').toLowerCase() === label.toLowerCase())) {
            allBlanks.push(label);
          }
        });
      }
      if (allBlanks.length > 0) {
        setBlankFields(allBlanks);
        setShowMissingFields(true);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, isLoadingOrg]); // runs once org is loaded

  // Ensure Quill editor is hydrated with content when edit mode opens
  useEffect(() => {
    if (editMode && quillRef.current && editorContent) {
      setTimeout(() => {
        const editor = quillRef.current.getEditor();
        if (editor && !editor.getLength()) {
          editor.setContents(editor.clipboard.convert({ html: editorContent }));
        }
      }, 100);
    }
  }, [editMode, editorContent]);

  // Sync savedDocument with the active version from query data
  useEffect(() => {
    if (allVersions.length > 0) {
      const activeVersion = allVersions.find(v => v.status === 'ready');
      if (activeVersion && (!savedDocument || savedDocument.id !== activeVersion.id)) {
        setSavedDocument(activeVersion);
      } else if (!activeVersion && savedDocument && allVersions.some(v => v.id === savedDocument.id)) {
        // Active is template but we're showing a version — keep showing it for preview
      }
    }
  }, [allVersions]);

  const handleViewVersion = (versionDoc) => {
    setSavedDocument(versionDoc);
  };

  const [savingVersion, setSavingVersion] = useState(false);

  const handleSaveAsActiveVersion = async (versionId) => {
    setSavingVersion(true);
    try {
      const user = await base44.auth.me().catch(() => null);
      const isTemplate = versionId === 'template';

      // Mark all versions as draft, then set chosen one as ready (skip if template)
      for (const v of allVersions) {
        if (!isTemplate && v.id === versionId) {
          if (v.status !== 'ready') await base44.entities.Document.update(v.id, { status: 'ready' });
        } else {
          if (v.status === 'ready') await base44.entities.Document.update(v.id, { status: 'draft' });
        }
      }

      if (isTemplate) {
        setSavedDocument(null);
      } else {
        const version = allVersions.find(v => v.id === versionId);
        setSavedDocument(version || null);
      }

      await base44.entities.AuditEvent.create({
        entity_type: 'Document',
        entity_id: isTemplate ? project.id : versionId,
        action: 'CRM_DOCUMENT_VERSION_ACTIVATED',
        user_email: user?.email || 'unknown',
        details: isTemplate
          ? `Set Original Template as active version of ${doc.title}`
          : `Set version from ${new Date(allVersions.find(v => v.id === versionId)?.created_date).toLocaleString()} as active version of ${doc.title}`,
        organization_id: project.organization_id,
      });
      // Invalidate the documents query so allVersions and activeVersionId recompute
      await docModalQueryClient.invalidateQueries({ queryKey: ['documents_for_project', project.id] });

      toast.success(isTemplate ? 'Original Template is now the active version.' : 'This version is now the active version.');
      onDocumentCreated && onDocumentCreated();
    } catch (error) {
      toast.error('Failed to save version: ' + error.message);
    } finally {
      setSavingVersion(false);
    }
  };

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-2xl border border-gray-200 w-full max-w-4xl mx-4 flex flex-col max-h-[90vh] overflow-hidden">

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0 bg-gray-50">
              <div>
                <p className="font-semibold text-gray-900 text-base">{doc.title} Preview</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {doc.code && (
                    <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-gray-200 border border-gray-300 text-gray-700">{doc.code}</span>
                  )}
                  <p className="text-xs text-gray-500">{doc.title}</p>
                  {!done && (
                    <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                      Will generate using: {doc.code || doc.id}
                    </span>
                  )}
                  {done && (
                    <span className="text-[10px] font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                      Generated using: {doc.code || doc.id} — v{isRecorded ? 'recorded' : 'current'}
                    </span>
                  )}
                </div>
              </div>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Preview disclaimer */}
            <div className="px-6 py-3 bg-yellow-50 border-b border-yellow-100">
              <PreviewDisclaimer docTitle={doc.title} />
            </div>

            {/* Document content */}
            <div className="flex-1 overflow-y-auto bg-gray-100 p-6 relative flex flex-col">
              {editMode ? (
                <div className="bg-white rounded-lg shadow-lg p-6 relative z-10">
                  <p className="text-xs font-semibold text-amber-700 mb-3 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                    ✏️ Editing Document — Make corrections or complete missing information. Your edits affect only this file.
                  </p>
                  <ReactQuill
                    ref={quillRef}
                    theme="snow"
                    value={editorContent}
                    onChange={setEditorContent}
                    modules={{
                      toolbar: [
                        ['bold', 'italic', 'underline'],
                        ['align', { 'align': [] }],
                        [{ 'size': ['small', false, 'large', 'huge'] }],
                        [{ 'font': [] }],
                      ],
                    }}
                    className="bg-white rounded text-xs"
                    style={{ height: '24rem' }}
                  />
                </div>
              ) : !savedDocument ? (
                <>
                  <PreviewWatermark />
                  {/* Primary visible preview */}
                  <div ref={docContentRef} className="relative z-10 bg-white shadow-lg rounded">
                    {renderDocumentTemplate(doc, project, resolvedParties, mergedExtraValues, organization)}
                  </div>
                  {/* Hidden ref that always captures current preview HTML for edit mode */}
                  <div ref={previewContentRef} style={{ display: 'none' }}>
                    {renderDocumentTemplate(doc, project, resolvedParties, mergedExtraValues, organization)}
                  </div>
                </>
              ) : savedDocument ? (
                <SavedDocumentRenderer
                  savedDocument={savedDocument}
                  doc={doc}
                  project={project}
                  resolvedParties={resolvedParties}
                  organization={organization}
                />
              ) : null
              }
            </div>

            {/* Version History Selector */}
            {allVersions.length > 0 && (
              <div className="px-6 py-3 border-t border-gray-200 bg-gray-50 flex items-center justify-between text-xs">
                <span className="text-gray-600 font-medium flex items-center gap-2">
                  <History className="w-3.5 h-3.5" /> Version History:
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={savedDocument?.id || 'template'}
                    onChange={(e) => {
                      if (e.target.value === 'template') {
                        setSavedDocument(null);
                      } else {
                        const version = allVersions.find(v => v.id === e.target.value);
                        if (version) handleViewVersion(version);
                      }
                    }}
                    className="px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-[220px]"
                  >
                    <option value="template">{activeVersionId === 'template' ? '✓ ' : ''}Original Template</option>
                    {allVersions.map((version, idx) => (
                      <option key={version.id} value={version.id}>
                        {version.id === activeVersionId ? '✓ ' : ''}v{allVersions.length - idx} — {new Date(version.created_date).toLocaleString()}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const currentSelection = savedDocument?.id || 'template';
                    const isActive = currentSelection === activeVersionId;
                    if (isActive) {
                      return (
                        <span className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded">
                          ✓ Active Version
                        </span>
                      );
                    }
                    return (
                      <button
                        onClick={() => handleSaveAsActiveVersion(currentSelection)}
                        disabled={savingVersion}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded transition-colors disabled:opacity-50"
                      >
                        <Save className="w-3 h-3" />
                        {savingVersion ? 'Saving…' : 'Use This Version'}
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Action footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50 flex-shrink-0">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>
                  {editMode
                    ? 'Your edits apply only to this file — not to the master template or other projects.'
                    : isRecorded
                    ? 'This document will be prepared and recorded by the CCT team.'
                    : 'Your signature will be applied upon creation.'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {editMode ? (
                  <>
                    <button
                      onClick={handleCancelEdit}
                      disabled={isSaving}
                      className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
                    >
                      Cancel Edit
                    </button>
                    <button
                      onClick={handleSaveEdits}
                      disabled={!editorContent.trim() || isSaving}
                      className="flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      {isSaving ? 'Saving…' : 'Save Changes'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      {isResearchApproved ? 'Cancel' : 'Close'}
                    </button>

                    {!isResearchApproved ? (
                      <span className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg">
                        <Lock className="w-4 h-4" />
                        Locked — Research Pending
                      </span>
                    ) : done ? (
                      <span className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-lg">
                        <span className="text-lg">&#10003;</span>
                        {isRecorded ? 'Submitted for Prep' : 'Created for Service'}
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={handleEditMode}
                          disabled={actionLoading}
                          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
                        >
                          <Edit2 className="w-4 h-4" />
                          Edit Document
                        </button>
                        {prerequisiteUnmet && (
                          <div className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg max-w-xs">
                            <Lock className="w-4 h-4 flex-shrink-0" />
                            <span>{prerequisiteUnmet.prereqTitle} must be mailed or recorded first</span>
                          </div>
                        )}
                        <button
                           onClick={handleAction}
                           disabled={actionLoading || !!prerequisiteUnmet || (!isInternalUser && crmApprovalStatus !== 'approved')}
                           title={prerequisiteUnmet ? `${prerequisiteUnmet.prereqTitle} must be mailed or recorded first` : crmApprovalStatus !== 'approved' ? 'Pending Agency (CRM) Approval' : undefined}
                          className={`flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            prerequisiteUnmet
                              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                              : !isInternalUser && crmApprovalStatus !== 'approved'
                              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                              : isRecorded
                              ? 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                              : 'bg-[#10B981] hover:bg-[#059669] text-white'
                          }`}
                        >
                          {actionLoading ? (
                            'Processing…'
                          ) : isRecorded ? (
                            <>
                              <ClipboardList className="w-4 h-4" />
                              Submit for CCT Prep
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4" />
                              {!isInternalUser && crmApprovalStatus !== 'approved' ? 'Pending CRM Approval' : !isInternalUser ? 'Queue for Mailing' : 'Approve & Queue for Mailing'}
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Missing fields modal — shown on top when triggered */}
      {showMissingFields && createPortal(
        <MissingFieldsModal
          docTitle={doc.title}
          blankFields={blankFields}
          currentExtraValues={mergedExtraValues}
          onCancel={() => setShowMissingFields(false)}
          onSaveAndContinue={handleMissingFieldsSave}
        />,
        document.body
      )}

      {pendingSurcharges && (
        <SurchargeConfirmationModal
          surcharges={pendingSurcharges}
          docTitle={doc.title}
          projectName={project.name}
          clientName={organization?.name || ''}
          onConfirm={handleSurchargeConfirm}
          onCancel={() => setPendingSurcharges(null)}
          loading={surchargeLoading}
        />
      )}
    </>
  );
}