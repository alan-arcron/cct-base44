import React, { useState } from 'react';
import { ShieldAlert, Search, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { getInvoiceStatusColor, INVOICE_STATUS_LABELS } from '@/lib/billingEngine';

const AGING_LABELS = {
  current: 'Current',
  '1_30': '1–30 days',
  '31_60': '31–60 days',
  '61_90': '61–90 days',
  '90_plus': '90+ days',
};

const AGING_COLORS = {
  current: 'bg-green-50 text-green-700 border-green-200',
  '1_30': 'bg-amber-50 text-amber-700 border-amber-200',
  '31_60': 'bg-orange-50 text-orange-700 border-orange-200',
  '61_90': 'bg-red-50 text-red-700 border-red-200',
  '90_plus': 'bg-red-100 text-red-800 border-red-300',
};

export default function OverdueInvoiceTable({ overdueInvoices, partiallyPaid, getOrgName }) {
  const [agingFilter, setAgingFilter] = useState('__all__');
  const [search, setSearch] = useState('');

  // Combine overdue and partially paid into unified list
  const allItems = [
    ...overdueInvoices.map(i => ({ ...i, category: 'overdue' })),
    ...partiallyPaid
      .filter(i => !overdueInvoices.some(o => o.id === i.id))
      .map(i => ({ ...i, category: 'partial', daysOverdue: 0, agingBucket: 'current' })),
  ];

  const filtered = allItems.filter(i => {
    if (agingFilter !== '__all__' && i.agingBucket !== agingFilter) return false;
    if (search) {
      const orgName = getOrgName(i.organization_id).toLowerCase();
      const inv = (i.invoice_number || '').toLowerCase();
      if (!orgName.includes(search.toLowerCase()) && !inv.includes(search.toLowerCase())) return false;
    }
    return true;
  }).sort((a, b) => (b.daysOverdue || 0) - (a.daysOverdue || 0));

  // Aging summary
  const agingSummary = {};
  overdueInvoices.forEach(i => {
    const b = i.agingBucket || 'current';
    if (!agingSummary[b]) agingSummary[b] = { count: 0, amount: 0 };
    agingSummary[b].count++;
    agingSummary[b].amount += i.balance_due || 0;
  });

  return (
    <div className="space-y-4">
      {/* Aging summary strip */}
      {overdueInvoices.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {['1_30', '31_60', '61_90', '90_plus'].map(bucket => {
            const data = agingSummary[bucket] || { count: 0, amount: 0 };
            return (
              <div key={bucket} className={`border rounded-xl p-3 ${data.count > 0 ? AGING_COLORS[bucket].replace('text-', 'border-').split(' ')[0] + ' ' + AGING_COLORS[bucket] : 'bg-gray-50 border-gray-200'}`}>
                <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">{AGING_LABELS[bucket]}</p>
                <p className="text-lg font-bold">${data.amount.toLocaleString()}</p>
                <p className="text-[10px] opacity-60">{data.count} invoice{data.count !== 1 ? 's' : ''}</p>
              </div>
            );
          })}
          <div className="bg-red-50 border border-red-200 rounded-xl p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-red-600">Total Overdue</p>
            <p className="text-lg font-bold text-red-700">${overdueInvoices.reduce((s, i) => s + (i.balance_due || 0), 0).toLocaleString()}</p>
            <p className="text-[10px] text-red-500">{overdueInvoices.length} invoice{overdueInvoices.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
      )}

      {/* Overdue table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500" />
              Overdue & Partial Payments ({allItems.length})
            </h3>
            <p className="text-[10px] text-gray-400 mt-0.5">Invoices past due or with outstanding balances</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="pl-8 text-xs h-8 w-48" />
            </div>
            <Select value={agingFilter} onValueChange={setAgingFilter}>
              <SelectTrigger className="w-[140px] text-xs h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All Aging</SelectItem>
                {Object.entries(AGING_LABELS).filter(([k]) => k !== 'current').map(([k, v]) => (
                  <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-gray-400 text-sm">
            No overdue or partially paid invoices.
          </div>
        ) : (
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Invoice #</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Client</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase text-right">Total</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase text-right">Paid</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase text-right">Balance</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Due Date</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Days Over</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Aging</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(inv => (
                <tr key={inv.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="px-4 py-2.5 font-mono font-semibold text-emerald-700">{inv.invoice_number || '—'}</td>
                  <td className="px-4 py-2.5 font-medium text-gray-900">{getOrgName(inv.organization_id)}</td>
                  <td className="px-4 py-2.5 text-right">${(inv.total || 0).toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right text-green-700">${(inv.amount_paid || 0).toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-bold text-red-600">${(inv.balance_due || 0).toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-gray-500">{inv.due_date ? format(new Date(inv.due_date), 'MM/dd/yy') : '—'}</td>
                  <td className="px-4 py-2.5">
                    {inv.daysOverdue > 0 ? (
                      <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                        <Clock className="w-3 h-3" /> {inv.daysOverdue}d
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${AGING_COLORS[inv.agingBucket] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                      {AGING_LABELS[inv.agingBucket] || '—'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getInvoiceStatusColor(inv.status)}`}>
                      {INVOICE_STATUS_LABELS[inv.status] || inv.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}