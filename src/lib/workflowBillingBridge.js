/**
 * Workflow → Billing Bridge
 *
 * Generic engine that fires billing charges based on the trigger rules
 * configured in Billing Products & Services.
 *
 * The BillingProduct.billing_trigger field is the SINGLE SOURCE OF TRUTH
 * for when a charge should be created.  Callers simply announce the workflow
 * event that just happened (e.g. "queued_for_mailing", "sent_to_prep",
 * "request_submitted") and this bridge finds every product whose trigger
 * matches, resolves pricing / discounts, prevents duplicates, evaluates
 * rush-fee surcharges, and writes audit logs.
 *
 * Supported workflow events (maps 1-to-1 with BillingProduct.billing_trigger enum):
 *   queued_for_mailing | sent_to_prep | request_submitted | request_approved |
 *   service_started | service_completed | recording_submitted | recording_complete
 */

import { base44 } from '@/api/base44Client';
import { createBillingCharge, cancelCharge } from './billingEngine';
import { evaluateAutoSurcharges } from './rushFeeEngine';

/**
 * Fire billing for a workflow event.
 *
 * @param {object}  p
 * @param {string}  p.workflowEvent   - One of the BillingProduct.billing_trigger values
 * @param {object}  p.doc             - Document entity (may be null for non-doc events)
 * @param {object}  p.project         - Project entity
 * @param {string}  p.userEmail       - Who triggered the event
 * @param {string}  p.userName        - Display name
 * @param {Array}   p.billingProducts - All active BillingProduct records
 * @param {object}  p.clientSettings  - ClientBillingSettings for this org (or null)
 * @param {Array}   p.deadlines       - Deadline records for the project
 *
 * @returns {{ success, chargeIds, rushChargeIds, skipped, errors }}
 */
export async function fireWorkflowBilling({
  workflowEvent,
  doc = null,
  project,
  userEmail = 'system',
  userName = '',
  billingProducts = [],
  clientSettings = null,
  deadlines = [],
}) {
  const orgId = doc?.organization_id || project?.organization_id;
  if (!orgId) return { success: false, errors: ['No organization ID'] };

  // ── FIND THE CORRECT PRODUCT FOR THIS EVENT ──
  // MATCHING PRIORITY (strictest → broadest):
  //   1. Match by product CODE (doc.code === product.code) — most precise
  //   2. Match by linked_doc_type + trigger — category match
  //   3. Generic (unlinked) products with matching trigger — fallback
  //
  // RULE: If the doc has a code, we MUST use code-matching only.
  //       This prevents billing the wrong product when multiple products
  //       share the same trigger (e.g. FL3 vs 6SN both on "queued_for_mailing").

  const triggerMatches = billingProducts.filter(p =>
    p.is_active &&
    p.billing_trigger === workflowEvent &&
    p.billing_trigger !== 'automatic_surcharge' &&
    p.billing_trigger !== 'manual_only'
  );

  const docCode = doc?.code || null;
  const docType = doc?.type || null;
  let productsToCharge = [];

  if (docCode) {
    // TIER 1: Exact code match — highest confidence
    const codeNorm = docCode.trim().toUpperCase();
    const codeMatched = triggerMatches.filter(p =>
      p.code && p.code.trim().toUpperCase() === codeNorm
    );

    if (codeMatched.length === 1) {
      productsToCharge = codeMatched;
    } else if (codeMatched.length > 1) {
      // Multiple products share the same code — log error, don't charge
      console.error(`[BillingBridge] AMBIGUOUS: ${codeMatched.length} products match code "${docCode}" for trigger "${workflowEvent}". Skipping charge.`);
      productsToCharge = [];
    } else {
      // Code didn't match any trigger-eligible product — log for admin review
      console.error(`[BillingBridge] NO MATCH: No product with code "${docCode}" found for trigger "${workflowEvent}". Document: "${doc?.title || ''}". Skipping charge.`);
      productsToCharge = [];
    }
  } else if (docType) {
    // TIER 2: Match by linked_doc_type — when doc has no code
    const docLinked = triggerMatches.filter(p => p.linked_doc_type && p.linked_doc_type === docType);
    if (docLinked.length === 1) {
      productsToCharge = docLinked;
    } else if (docLinked.length > 1) {
      console.error(`[BillingBridge] AMBIGUOUS: ${docLinked.length} products match doc type "${docType}" for trigger "${workflowEvent}". Skipping charge.`);
      productsToCharge = [];
    } else {
      // TIER 3: Fall back to generic (unlinked) products
      productsToCharge = triggerMatches.filter(p => !p.linked_doc_type);
    }
  } else {
    // No doc context at all — use generic products only
    productsToCharge = triggerMatches.filter(p => !p.linked_doc_type);
  }

  const chargeIds = [];
  const skipped = [];
  const errors = [];

  for (const product of productsToCharge) {
    // ── DUPLICATE PREVENTION ──
    const dupeFilter = { billing_product_id: product.id, billing_trigger: workflowEvent };
    if (doc?.id) dupeFilter.document_id = doc.id;
    else if (project?.id) dupeFilter.project_id = project.id;

    const existing = await base44.entities.BillingCharge.filter(dupeFilter).catch(() => []);
    const active = existing.filter(c => !['canceled_no_charge', 'waived'].includes(c.status));
    if (active.length > 0) {
      skipped.push({ productId: product.id, chargeId: active[0].id, reason: 'duplicate' });
      continue;
    }

    const charge = await createBillingCharge({
      product,
      clientSettings,
      organizationId: orgId,
      projectId: project?.id || doc?.project_id || '',
      documentId: doc?.id || '',
      trigger: workflowEvent,
      triggeredBy: userEmail,
      quantity: 1,
      notes: `Auto-charge: ${product.name} — triggered by "${workflowEvent}" for "${doc?.title || project?.name || ''}"`,
    }).catch(err => { errors.push(err.message); return null; });

    if (charge?.id) chargeIds.push(charge.id);
  }

  // ── RUSH FEE / AUTO-SURCHARGES ──
  const rushChargeIds = [];
  const surcharges = evaluateAutoSurcharges({
    workflowAction: workflowEvent,
    deadlines,
    docType: docType,
    billingProducts,
    clientSettings,
  });

  for (const sc of surcharges) {
    const existingRush = await base44.entities.BillingCharge.filter({
      ...(doc?.id ? { document_id: doc.id } : { project_id: project?.id }),
      billing_product_id: sc.product.id,
      billing_trigger: 'automatic_surcharge',
    }).catch(() => []);
    if (existingRush.some(c => !['canceled_no_charge', 'waived'].includes(c.status))) continue;

    const rushCharge = await createBillingCharge({
      product: sc.product,
      clientSettings,
      organizationId: orgId,
      projectId: project?.id || '',
      documentId: doc?.id || '',
      trigger: 'automatic_surcharge',
      triggeredBy: userEmail,
      quantity: 1,
      notes: `Rush fee: ${sc.daysRemaining} days to deadline. Document: "${doc?.title || ''}".`,
    }).catch(() => null);
    if (rushCharge?.id) rushChargeIds.push(rushCharge.id);
  }

  // ── AUDIT LOG ──
  const mappingInfo = docCode ? `code="${docCode}"` : docType ? `type="${docType}"` : 'no doc context';
  const detail = chargeIds.length > 0
    ? `${chargeIds.length} charge(s) created for event "${workflowEvent}" (${mappingInfo}).`
    : productsToCharge.length === 0
      ? `⚠ No billing product matched for trigger "${workflowEvent}" (${mappingInfo}). Admin review needed.`
      : `All matching products already charged (duplicates skipped).`;
  const rushDetail = rushChargeIds.length > 0 ? ` ${rushChargeIds.length} rush surcharge(s) applied.` : '';

  await base44.entities.AuditEvent.create({
    entity_type: doc ? 'Document' : 'Project',
    entity_id: doc?.id || project?.id || '',
    action: 'WORKFLOW_BILLING_EVENT',
    user_email: userEmail,
    details: `${detail}${rushDetail} Triggered by ${userName || userEmail}.`,
    organization_id: orgId,
  }).catch(() => {});

  return {
    success: errors.length === 0,
    chargeIds,
    rushChargeIds,
    skipped,
    noProduct: productsToCharge.length === 0,
    errors,
  };
}

/**
 * Cancel charges for a document using the product's configured cancellation rule.
 *
 * @param {string} documentId
 * @param {string} reason
 * @param {string} userEmail
 * @param {Array}  billingProducts - full product list (to resolve cancel rules)
 */
export async function cancelDocumentCharges({ documentId, reason, userEmail, billingProducts = [] }) {
  const charges = await base44.entities.BillingCharge.filter({ document_id: documentId }).catch(() => []);
  const productMap = Object.fromEntries(billingProducts.map(p => [p.id, p]));

  for (const charge of charges) {
    if (['canceled_no_charge', 'waived', 'invoiced'].includes(charge.status)) continue;
    const product = productMap[charge.billing_product_id] || null;
    await cancelCharge(charge, product, reason, userEmail);
  }
}