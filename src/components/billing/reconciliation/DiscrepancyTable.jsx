import React, { useState } from 'react';
import { AlertTriangle, Clock, Ban, FileText, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, differenceInDays } from 'date-fns';
import { getChargeStatusColor, CHARGE_STATUS_LABELS, getInvoiceStatusColor, INVOICE_STATUS_LABELS } from '@/lib/billingEngine';

const DISCREPANCY_TYPES = {
  stale_charge: { label: 'Stale Charge', color: 'bg-orange-50 text-orange-700 border-orange-200', icon: Clock },
  amount_mismatch: { label: 'Amount Mismatch', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: AlertTriangle },
  empty_invoice: { label: 'Empty Invoice', color: 'bg-purple-50 text-purple-700 border-purple-200', icon: FileText },
  void_link: { label: 'Void Invoice Link', color: 'bg-red-50 text-red-700 border-red-200', icon: Ban },
};

export default function DiscrepancyTable({ analysis, getOrgName, products }) {
  const [typeFilter, setTypeFilter] = useState('__all__');
  const [search, setSearch] = useState('');

  // Combine all discrepancies into a flat list
  const rows = [];

  analysis.orphanedCharges.forEach(c => {
    const prod = products.find(p => p.id === c.billing_product_id);
    rows.push({
      type: 'stale_charge',
      id: c.id,
      client: getOrgName(c.organization_id),
      reference: c.product_name || prod?.name || c.product_code || '—',
      detail: `$${(c.final_amount || 0).toFixed(2)} pending for ${differenceInDays(new Date(), new Date(c.created_date))} days`,
      amount: c.final_amount || 0,
      date: c.created_date,
      status: c.status,
      statusColor: getChargeStatusColor(c.status),
      statusLabel: CHARGE_STATUS_LABELS[c.status] || c.status,
    });
  });

  analysis.amountMismatches.forEach(m => {
    rows.push({
      type: 'amount_mismatch',
      id: m.invoice.id,
      client: getOrgName(m.invoice.organization_id),
      reference: m.invoice.invoice_number || '—',
      detail: `Invoice $${m.invoiceTotal.toFixed(2)} vs Charges $${m.chargeTotal.toFixed(2)} (Δ $${m.diff.toFixed(2)})`,
      amount: Math.abs(m.diff),
      date: m.invoice.created_date,
      status: m.invoice.status,
      statusColor: getInvoiceStatusColor(m.invoice.status),
      statusLabel: INVOICE_STATUS_LABELS[m.invoice.status] || m.invoice.status,
    });
  });

  analysis.emptyInvoices.forEach(i => {
    rows.push({
      type: 'empty_invoice',
      id: i.id,
      client: getOrgName(i.organization_id),
      reference: i.invoice_number || '—',
      detail: `Invoice has $${(i.total || 0).toFixed(2)} total but no linked charges`,
      amount: i.total || 0,
      date: i.created_date,
      status: i.status,
      statusColor: getInvoiceStatusColor(i.status),
      statusLabel: INVOICE_STATUS_LABELS[i.status] || i.status,
    });
  });

  analysis.chargesOnVoidInvoices.forEach(c => {
    rows.push({
      type: 'void_link',
      id: c.id,
      client: getOrgName(c.organization_id),
      reference: c.product_name || c.product_code || '—',
      detail: `Charge marked "invoiced" but invoice is void — $${(c.final_amount || 0).toFixed(2)}`,
      amount: c.final_amount || 0,
      date: c.created_date,
      status: 'invoiced → void',
      statusColor: 'bg-red-50 text-red-700 border-red-200',
      statusLabel: 'Void Link',
    });
  });

  // Filter
  const filtered = rows.filter(r => {
    if (typeFilter !== '__all__' && r.type !== typeFilter) return false;
    if (search && !r.client.toLowerCase().includes(search.toLowerCase()) && !r.reference.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }).sort((a, b) => b.amount - a.amount);

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            Discrepancies ({rows.length})
          </h3>
          <p className="text-[10px] text-gray-400 mt-0.5">Charges and invoices that require administrative review</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="pl-8 text-xs h-8 w-48" />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[160px] text-xs h-8"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__" className="text-xs">All Types</SelectItem>
              {Object.entries(DISCREPANCY_TYPES).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center text-gray-400 text-sm">
          No discrepancies found — everything looks clean.
        </div>
      ) : (
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Type</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Client</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Reference</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Detail</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase text-right">Amount</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r, idx) => {
              const cfg = DISCREPANCY_TYPES[r.type];
              const Icon = cfg.icon;
              return (
                <tr key={`${r.type}-${r.id}-${idx}`} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg.color}`}>
                      <Icon className="w-2.5 h-2.5" /> {cfg.label}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-gray-900">{r.client}</td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-purple-600">{r.reference}</td>
                  <td className="px-4 py-2.5 text-gray-600 max-w-[300px] truncate">{r.detail}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-gray-900">${r.amount.toFixed(2)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${r.statusColor}`}>
                      {r.statusLabel}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-gray-500">{format(new Date(r.date), 'MM/dd/yy')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}