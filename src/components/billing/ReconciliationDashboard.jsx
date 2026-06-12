import React, { useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Clock, DollarSign, FileText,
  Search, ChevronDown, ChevronUp, Scale, Ban, ShieldAlert
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, differenceInDays } from 'date-fns';
import { CHARGE_STATUS_LABELS, INVOICE_STATUS_LABELS, getChargeStatusColor, getInvoiceStatusColor } from '@/lib/billingEngine';

import ReconciliationKPIs from './reconciliation/ReconciliationKPIs';
import DiscrepancyTable from './reconciliation/DiscrepancyTable';
import OverdueInvoiceTable from './reconciliation/OverdueInvoiceTable';

export default function ReconciliationDashboard({ charges, invoices, organizations, products }) {
  const getOrgName = (id) => organizations.find(o => o.id === id)?.name || 'Unknown';

  // ── Compute discrepancies ──
  const analysis = useMemo(() => {
    const today = new Date();
    const STALE_DAYS = 14;

    // 1. Orphaned charges — pending/queued but no invoice for 14+ days
    const orphanedCharges = charges.filter(c =>
      ['pending', 'queued'].includes(c.status) &&
      differenceInDays(today, new Date(c.created_date)) >= STALE_DAYS
    );

    // 2. Invoice–charge amount mismatches
    const invoiceChargeMap = {};
    charges.filter(c => c.invoice_id && c.status === 'invoiced').forEach(c => {
      if (!invoiceChargeMap[c.invoice_id]) invoiceChargeMap[c.invoice_id] = 0;
      invoiceChargeMap[c.invoice_id] += c.final_amount || 0;
    });
    const amountMismatches = invoices
      .filter(i => !['void', 'draft'].includes(i.status) && invoiceChargeMap[i.id] !== undefined)
      .filter(i => {
        const chargeTotal = Math.round((invoiceChargeMap[i.id] || 0) * 100) / 100;
        const invTotal = Math.round((i.total || 0) * 100) / 100;
        return Math.abs(chargeTotal - invTotal) > 0.01;
      })
      .map(i => ({
        invoice: i,
        chargeTotal: Math.round((invoiceChargeMap[i.id] || 0) * 100) / 100,
        invoiceTotal: Math.round((i.total || 0) * 100) / 100,
        diff: Math.round(((i.total || 0) - (invoiceChargeMap[i.id] || 0)) * 100) / 100,
      }));

    // 3. Invoices with 0 charges linked
    const emptyInvoices = invoices.filter(i =>
      !['void', 'draft'].includes(i.status) && !invoiceChargeMap[i.id]
    );

    // 4. Overdue invoices
    const overdueInvoices = invoices.filter(i =>
      i.status === 'overdue' ||
      (i.status === 'sent' && i.due_date && new Date(i.due_date) < today)
    ).map(i => ({
      ...i,
      daysOverdue: i.due_date ? differenceInDays(today, new Date(i.due_date)) : 0,
      agingBucket: (() => {
        if (!i.due_date) return 'unknown';
        const d = differenceInDays(today, new Date(i.due_date));
        if (d <= 0) return 'current';
        if (d <= 30) return '1_30';
        if (d <= 60) return '31_60';
        if (d <= 90) return '61_90';
        return '90_plus';
      })(),
    }));

    // 5. Charges marked invoiced but invoice is void
    const voidInvoiceIds = new Set(invoices.filter(i => i.status === 'void').map(i => i.id));
    const chargesOnVoidInvoices = charges.filter(c =>
      c.status === 'invoiced' && c.invoice_id && voidInvoiceIds.has(c.invoice_id)
    );

    // 6. Partially paid invoices
    const partiallyPaid = invoices.filter(i =>
      i.status === 'partially_paid' || (i.amount_paid > 0 && i.amount_paid < (i.total || 0) && i.status !== 'paid')
    );

    // Aggregate KPIs
    const totalChargesAmount = charges.filter(c => !['canceled_no_charge', 'waived'].includes(c.status))
      .reduce((s, c) => s + (c.final_amount || 0), 0);
    const totalInvoicedAmount = invoices.filter(i => !['void', 'draft'].includes(i.status))
      .reduce((s, i) => s + (i.total || 0), 0);
    const totalPaidAmount = invoices.reduce((s, i) => s + (i.amount_paid || 0), 0);
    const overdueAmount = overdueInvoices.reduce((s, i) => s + (i.balance_due || 0), 0);

    return {
      orphanedCharges,
      amountMismatches,
      emptyInvoices,
      overdueInvoices,
      chargesOnVoidInvoices,
      partiallyPaid,
      totalChargesAmount,
      totalInvoicedAmount,
      totalPaidAmount,
      overdueAmount,
      totalDiscrepancies: orphanedCharges.length + amountMismatches.length + emptyInvoices.length + chargesOnVoidInvoices.length,
    };
  }, [charges, invoices]);

  return (
    <div className="space-y-6">
      <ReconciliationKPIs analysis={analysis} />

      <DiscrepancyTable
        analysis={analysis}
        getOrgName={getOrgName}
        products={products}
      />

      <OverdueInvoiceTable
        overdueInvoices={analysis.overdueInvoices}
        partiallyPaid={analysis.partiallyPaid}
        getOrgName={getOrgName}
      />
    </div>
  );
}