/**
 * Post-Mailing Workflow Status Resolution
 *
 * Determines the correct workflow status for a project after a document
 * is marked as mailed. Replaces the old hardcoded logic that always
 * returned to "client_document_creation".
 *
 * Decision tree:
 *   1. If lien documents are applicable → do NOT auto-complete (return to active status)
 *   2. If no lien docs AND no remaining actionable docs → mark completed
 *   3. If remaining actionable docs exist → return to client_document_creation
 */

import { getApplicableDocuments, DOC_TYPES } from '@/components/compliance/complianceRules';

/**
 * Document types that represent lien filings.
 * If any of these are in the applicable compliance path, the file stays open.
 */
const LIEN_DOC_TYPES = new Set([
  DOC_TYPES.CLAIM_OF_LIEN,  // FL-1, AL-1
  DOC_TYPES.LIEN_RELEASE,   // REL
]);

/**
 * Terminal document statuses — a doc in one of these states is "done" and
 * should not count as remaining actionable work.
 */
const TERMINAL_DOC_STATUSES = new Set(['sent', 'served', 'recorded', 'completed']);

/**
 * Resolves the next workflow status after a document is marked as mailed.
 *
 * @param {object} params
 * @param {object} params.project - The project record
 * @param {object} params.mailedDoc - The document just marked as mailed
 * @param {Array}  params.allProjectDocs - All Document entity records for this project
 * @param {Array}  params.projectParties - ProjectParty records (with party resolved for getApplicableDocuments)
 * @param {Array}  [params.optedOutDocIds] - Doc type IDs the user has opted out of (optional)
 *
 * @returns {{ status: string, reason: string }}
 *   status: the new workflow_status value
 *   reason: a human-readable audit log message
 */
export function resolvePostMailingStatus({
  project,
  mailedDoc,
  allProjectDocs,
  projectParties = [],
  optedOutDocIds = [],
}) {
  // Determine public status
  const isPublic = ['public', 'dot', 'federal'].includes(project?.project_type?.toLowerCase?.());

  // Get the full applicable compliance document set for this project
  const applicableDocs = getApplicableDocuments(project, projectParties, isPublic);

  // Check if any lien documents are in the applicable path
  const hasLienDocs = applicableDocs.some(d => LIEN_DOC_TYPES.has(d.id));

  // If lien docs exist on the file → do NOT auto-complete under this rule
  if (hasLienDocs) {
    // Return to client_document_creation so remaining lien-related work can proceed
    return {
      status: 'client_document_creation',
      reason: 'File remains active: lien-related compliance path still applies.',
    };
  }

  // No lien docs → evaluate remaining actionable documents
  const remainingActionable = getRemainingActionableDocs({
    applicableDocs,
    allProjectDocs,
    projectId: project.id,
    optedOutDocIds,
    justMailedDocId: mailedDoc?.id,
    justMailedDocType: mailedDoc?.type,
  });

  if (remainingActionable.length === 0) {
    return {
      status: 'completed',
      reason: 'File marked Completed: all non-lien applicable compliance documents have been completed.',
    };
  }

  return {
    status: 'client_document_creation',
    reason: `Returned to Client Document Creation: ${remainingActionable.length} additional actionable compliance document(s) remain (${remainingActionable.map(d => d.title || d.id).join(', ')}).`,
  };
}

/**
 * Finds applicable documents that still require user action.
 * A document is "actionable" if:
 *   - It is applicable to the file (returned by the rules engine)
 *   - It has NOT been opted out by the user (unless required)
 *   - It does NOT already have a Document entity record in a terminal status
 *   - It is not the document that was just mailed
 */
function getRemainingActionableDocs({
  applicableDocs,
  allProjectDocs,
  projectId,
  optedOutDocIds,
  justMailedDocId,
  justMailedDocType,
}) {
  return applicableDocs.filter(compDoc => {
    // Skip lien docs — handled separately
    if (LIEN_DOC_TYPES.has(compDoc.id)) return false;

    // Skip if user opted out of this optional doc
    if (!compDoc.required && optedOutDocIds.includes(compDoc.id)) return false;

    // Find all Document entity records matching this compliance doc type for this project
    const matchingEntities = allProjectDocs.filter(de =>
      de.project_id === projectId &&
      (de.type === compDoc.id || de.title === compDoc.title)
    );

    // If we just mailed this exact doc type, check if the entity we just marked sent
    // covers this compliance doc — the just-mailed doc should count as completed
    const isJustMailed = (
      compDoc.id === justMailedDocType ||
      matchingEntities.some(de => de.id === justMailedDocId)
    );

    if (isJustMailed) {
      // This doc was just mailed — it's done, don't count as remaining
      return false;
    }

    // Check if any entity record exists in a terminal (completed) status
    const hasTerminalEntity = matchingEntities.some(de =>
      TERMINAL_DOC_STATUSES.has(de.status)
    );

    if (hasTerminalEntity) {
      // Already completed — not actionable
      return false;
    }

    // This doc is still actionable (needs approval, generation, mailing, etc.)
    return true;
  });
}