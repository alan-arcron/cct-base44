/**
 * Billing Engine — Core utility functions for CCT automated billing.
 *
 * Provides:
 *  - charge creation with client price overrides + discounts
 *  - invoice generation / batching
 *  - cancellation logic
 *  - audit logging helpers
 */

import { base44 } from '@/api/base44Client';

// ── CATEGORY LABELS ────────────────────────────────────────────────────────
export const BILLING_CATEGORIES = {
  mailing_documents: 'Mailing Documents',
  cct_prep_documents: 'CCT Prep Documents',
  recording_documents: 'Recording Documents',
  foia_research: 'FOIA / Research',
  compliance_services: 'Compliance Services',
  collections_services: 'Collections Services',
  rush_expedite: 'Rush / Expedite Fees',
  custom_services: 'Custom Services',
  admin_fees: 'Admin Fees',
};

export const TRIGGER_LABELS = {
  queued_for_mailing: 'Queued for Mailing',
  sent_to_prep: 'Sent to CCT Prep',
  request_submitted: 'Request Submitted',
  request_approved: 'Request Approved',
  service_started: 'Service Started',
  service_completed: 'Service Completed',
  manual_only: 'Manual Only',
  recording_submitted: 'Recording Submitted',
  recording_complete: 'Recording Complete',
  automatic_surcharge: 'Automatic Surcharge',
};

export const CHARGE_STATUS_LABELS = {
  pending: 'Pending',
  queued: 'Queued',
  invoiced: 'Invoiced',
  canceled_no_charge: 'Canceled',
  partially_billed: 'Partial',
  credited: 'Credited',
  manually_adjusted: 'Adjusted',
  waived: 'Waived',
};

export const INVOICE_STATUS_LABELS = {
  draft: 'Draft',
  queued: 'Queued',
  finalized: 'Finalized',
  sent: 'Sent',
  paid: 'Paid',
  partially_paid: 'Partial Pay',
  overdue: 'Overdue',
  void: 'Void',
  credited: 'Credited',
};

export const CADENCE_LABELS = {
  '24_hours': 'Every 24 Hours',
  '7_days': 'Every 7 Days',
  '14_days': 'Every 14 Days',
  '30_days': 'Every 30 Days',
  manual: 'Manual Only',
  custom: 'Custom',
};

// ── PRICE RESOLUTION ───────────────────────────────────────────────────────
/**
 * Resolves the effective price for a product given optional client overrides.
 */
export function resolvePrice(product, clientSettings) {
  if (!product) return 0;
  if (clientSettings?.price_overrides_json) {
    try {
      const overrides = JSON.parse(clientSettings.price_overrides_json);
      if (overrides[product.id] !== undefined) return Number(overrides[product.id]);
    } catch {}
  }
  return product.default_price || 0;
}

/**
 * Resolves discount for a charge given client settings.
 */
export function resolveDiscount(subtotal, clientSettings) {
  if (!clientSettings) return { discount_percent: 0, discount_amount: 0, final: subtotal };
  const pct = clientSettings.discount_percent || 0;
  const flat = clientSettings.discount_flat || 0;
  const pctAmt = subtotal * (pct / 100);
  const totalDiscount = Math.min(pctAmt + flat, subtotal);
  return {
    discount_percent: pct,
    discount_amount: Math.round(totalDiscount * 100) / 100,
    final: Math.round((subtotal - totalDiscount) * 100) / 100,
  };
}

/**
 * Checks if a product is exempt for a given client.
 */
export function isProductExempt(productId, clientSettings) {
  if (!clientSettings?.exempt_product_ids) return false;
  return clientSettings.exempt_product_ids.includes(productId);
}

// ── CHARGE CREATION ────────────────────────────────────────────────────────
/**
 * Creates a billing charge with proper price resolution and discount application.
 */
export async function createBillingCharge({
  product,
  clientSettings,
  organizationId,
  projectId,
  documentId,
  trigger,
  triggeredBy = 'system',
  quantity = 1,
  notes = '',
}) {
  if (!product || !organizationId) return null;
  if (isProductExempt(product.id, clientSettings)) return null;

  const unitPrice = resolvePrice(product, clientSettings);
  const subtotal = Math.round(unitPrice * quantity * 100) / 100;
  const disc = resolveDiscount(subtotal, clientSettings);

  const charge = await base44.entities.BillingCharge.create({
    organization_id: organizationId,
    project_id: projectId || '',
    document_id: documentId || '',
    billing_product_id: product.id,
    product_name: product.name,
    product_code: product.code,
    unit_price: unitPrice,
    quantity,
    subtotal,
    discount_percent: disc.discount_percent,
    discount_amount: disc.discount_amount,
    final_amount: disc.final,
    original_amount: disc.final,
    status: 'pending',
    billing_trigger: trigger || product.billing_trigger || 'manual_only',
    trigger_timestamp: new Date().toISOString(),
    triggered_by: triggeredBy,
    notes,
  });

  // Audit log
  await base44.entities.BillingAuditLog.create({
    action: 'charge_created',
    user_email: triggeredBy,
    organization_id: organizationId,
    project_id: projectId || '',
    charge_id: charge.id,
    product_id: product.id,
    new_value: String(disc.final),
    details: `Charge created: ${product.name} @ $${unitPrice} x${quantity} = $${disc.final}`,
  });

  return charge;
}

// ── CANCELLATION ───────────────────────────────────────────────────────────
/**
 * Cancels a charge per product cancellation rules.
 * Returns the updated charge.
 */
export async function cancelCharge(charge, product, reason = '', userEmail = 'system') {
  if (!charge || charge.status === 'invoiced') return charge;

  const rule = product?.cancellation_rule || 'full_refund';
  let newStatus = 'canceled_no_charge';
  let newAmount = 0;

  if (rule === 'no_refund') {
    // Charge stands
    return charge;
  } else if (rule === 'partial_refund') {
    newStatus = 'partially_billed';
    if (product.partial_cancel_flat) {
      newAmount = product.partial_cancel_flat;
    } else if (product.partial_cancel_percent) {
      newAmount = Math.round((charge.original_amount || charge.final_amount) * (product.partial_cancel_percent / 100) * 100) / 100;
    }
  } else if (rule === 'admin_review') {
    newStatus = 'partially_billed';
    newAmount = charge.final_amount; // Keep full until admin reviews
  }
  // full_refund → canceled_no_charge, $0

  const updated = await base44.entities.BillingCharge.update(charge.id, {
    status: newStatus,
    final_amount: newAmount,
    cancellation_reason: reason,
  });

  await base44.entities.BillingAuditLog.create({
    action: newStatus === 'canceled_no_charge' ? 'charge_canceled' : 'partial_billing_applied',
    user_email: userEmail,
    organization_id: charge.organization_id,
    project_id: charge.project_id,
    charge_id: charge.id,
    product_id: charge.billing_product_id,
    old_value: String(charge.final_amount),
    new_value: String(newAmount),
    details: `Charge ${newStatus}: ${reason}`,
  });

  return updated;
}

// ── INVOICE GENERATION ─────────────────────────────────────────────────────
/**
 * Generates a sequential invoice number.
 */
export async function generateInvoiceNumber() {
  const year = new Date().getFullYear();
  const existing = await base44.entities.BillingInvoice.list('-created_date', 1);
  let seq = 1;
  if (existing.length > 0 && existing[0].invoice_number) {
    const parts = existing[0].invoice_number.split('-');
    const lastSeq = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastSeq)) seq = lastSeq + 1;
  }
  return `INV-${year}-${String(seq).padStart(4, '0')}`;
}

/**
 * Gets cadence interval in milliseconds.
 */
export function getCadenceMs(settings) {
  if (!settings) return 24 * 60 * 60 * 1000;
  const map = {
    '24_hours': 1, '7_days': 7, '14_days': 14, '30_days': 30,
  };
  const days = map[settings.billing_cadence] || settings.custom_cadence_days || 1;
  return days * 24 * 60 * 60 * 1000;
}

// ── STATUS COLORS ──────────────────────────────────────────────────────────
export function getChargeStatusColor(status) {
  const map = {
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    queued: 'bg-blue-50 text-blue-700 border-blue-200',
    invoiced: 'bg-green-50 text-green-700 border-green-200',
    canceled_no_charge: 'bg-red-50 text-red-600 border-red-200',
    partially_billed: 'bg-orange-50 text-orange-700 border-orange-200',
    credited: 'bg-purple-50 text-purple-700 border-purple-200',
    manually_adjusted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    waived: 'bg-gray-100 text-gray-500 border-gray-200',
  };
  return map[status] || 'bg-gray-100 text-gray-600 border-gray-200';
}

export function getInvoiceStatusColor(status) {
  const map = {
    draft: 'bg-gray-100 text-gray-600 border-gray-200',
    queued: 'bg-blue-50 text-blue-700 border-blue-200',
    finalized: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    sent: 'bg-teal-50 text-teal-700 border-teal-200',
    paid: 'bg-green-50 text-green-700 border-green-200',
    partially_paid: 'bg-amber-50 text-amber-700 border-amber-200',
    overdue: 'bg-red-50 text-red-700 border-red-200',
    void: 'bg-red-100 text-red-600 border-red-300',
    credited: 'bg-purple-50 text-purple-700 border-purple-200',
  };
  return map[status] || 'bg-gray-100 text-gray-600 border-gray-200';
}