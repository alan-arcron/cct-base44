/**
 * Rush Fee / Automatic Surcharge Engine
 *
 * Evaluates whether a workflow action triggers automatic surcharges
 * (e.g. rush processing fee when deadline is within X days).
 *
 * Reusable for any future surcharge scenario — not just rush fees.
 */

import { differenceInCalendarDays } from 'date-fns';
import { resolvePrice, resolveDiscount, isProductExempt } from './billingEngine';

/**
 * Evaluates all active auto-trigger products against the current context.
 *
 * @param {object} params
 * @param {string} params.workflowAction - The action being performed (e.g. 'queued_for_mailing', 'sent_to_prep')
 * @param {Array}  params.deadlines - Deadline records for this project
 * @param {string} params.docType - The document type being processed
 * @param {Array}  params.billingProducts - All active BillingProduct records
 * @param {object} params.clientSettings - ClientBillingSettings for this client (or null)
 * @returns {Array} Array of { product, daysRemaining, deadline, feeAmount, message } for each triggered surcharge
 */
export function evaluateAutoSurcharges({ workflowAction, deadlines, docType, billingProducts, clientSettings }) {
  if (!billingProducts || !deadlines) return [];

  const activeAutoProducts = billingProducts.filter(p =>
    p.is_active &&
    p.auto_trigger_enabled &&
    p.billing_trigger === 'automatic_surcharge'
  );

  const results = [];

  for (const product of activeAutoProducts) {
    // Check if this product applies to the current workflow action
    const actions = product.auto_trigger_actions || [];
    if (actions.length > 0 && !actions.includes(workflowAction)) continue;

    // Check if client is exempt
    if (isProductExempt(product.id, clientSettings)) continue;

    // Evaluate trigger based on type
    if (product.auto_trigger_type === 'deadline_proximity') {
      const thresholdDays = product.auto_trigger_threshold_days || 7;
      const triggered = evaluateDeadlineProximity(deadlines, docType, thresholdDays);
      if (triggered) {
        const unitPrice = resolvePrice(product, clientSettings);
        const disc = resolveDiscount(unitPrice, clientSettings);
        results.push({
          product,
          daysRemaining: triggered.daysRemaining,
          deadline: triggered.deadline,
          feeAmount: disc.final,
          unitPrice,
          thresholdDays,
          message: product.acknowledgment_message ||
            `This document is being processed within ${thresholdDays} days of its compliance deadline (${triggered.daysRemaining} day${triggered.daysRemaining === 1 ? '' : 's'} remaining). An additional ${product.name} of $${disc.final.toFixed(2)} will be applied.`,
        });
      }
    }
    // Future: add more trigger types here (amount_threshold, custom, etc.)
  }

  return results;
}

/**
 * Checks if any applicable deadline for this doc type is within threshold days.
 */
function evaluateDeadlineProximity(deadlines, docType, thresholdDays) {
  const today = new Date();

  // Map doc types to deadline types
  const docToDeadlineType = {
    preliminary_notice: 'preliminary_notice',
    notice_to_owner_prior: 'preliminary_notice',
    notice_unpaid_balance: 'lien_filing',
    bond_prelim: 'bond_claim',
    bond_claim: 'bond_claim',
    notice_nonpayment: 'bond_claim',
    claim_of_lien: 'lien_filing',
    supplier_notice: 'preliminary_notice',
    lien_release: 'lien_release',
  };

  const relevantType = docToDeadlineType[docType];

  // Check all active deadlines for this project
  const candidates = deadlines.filter(d =>
    d.status !== 'completed' && d.status !== 'waived' && d.due_date
  );

  // Prefer exact type match, but also consider any upcoming deadline
  const matched = relevantType
    ? candidates.filter(d => d.type === relevantType)
    : [];

  // If no exact match, fall back to the nearest active deadline
  const pool = matched.length > 0 ? matched : candidates;

  for (const deadline of pool) {
    const daysRemaining = differenceInCalendarDays(new Date(deadline.due_date), today);
    if (daysRemaining >= 0 && daysRemaining < thresholdDays) {
      return { deadline, daysRemaining };
    }
  }

  return null;
}