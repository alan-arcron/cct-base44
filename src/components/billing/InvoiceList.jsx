import React, { useState, useMemo } from 'react';
import { FileText, Search, Eye } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { INVOICE_STATUS_LABELS, getInvoiceStatusColor } from '@/lib/billingEngine';
import { format } from 'date-fns';
import InvoiceDetailModal from './invoice/InvoiceDetailModal';

export default function InvoiceList({ invoices, charges, organizations, onRefresh }) {
  const [statusFilter, setStatusFilter] = useState('__all__');
  const [search, setSearch] = useState('');
  const [viewInvoice, setViewInvoice] = useState(null);

  const getOrgName = (id) => organizations.find(o => o.id === id)?.name || '—';

  const filtered = useMemo(() => {
    return invoices.filter(i => {
      const matchStatus = statusFilter === '__all__' || i.status === statusFilter;
      const matchSearch = !search ||
        i.invoice_number?.toLowerCase().includes(search.toLowerCase()) ||
        getOrgName(i.organization_id).toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [invoices, statusFilter, search, organizations]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <FileText className="w-4 h-4 text-gray-400" /> Invoices ({filtered.length})
        </h3>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search invoices..." className="pl-9 text-sm" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__" className="text-xs">All Statuses</SelectItem>
            {Object.entries(INVOICE_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Invoice #</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Client</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Items</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Total</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Balance</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Date</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(inv => (
              <tr key={inv.id} className="border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer" onClick={() => setViewInvoice(inv)}>
                <td className="px-4 py-2.5 font-mono font-semibold text-emerald-700">{inv.invoice_number || '—'}</td>
                <td className="px-4 py-2.5 font-medium text-gray-900">{getOrgName(inv.organization_id)}</td>
                <td className="px-4 py-2.5">{inv.line_item_count || 0}</td>
                <td className="px-4 py-2.5 font-semibold">${(inv.total || 0).toFixed(2)}</td>
                <td className="px-4 py-2.5 font-semibold">${(inv.balance_due || 0).toFixed(2)}</td>
                <td className="px-4 py-2.5 text-gray-500">{format(new Date(inv.created_date), 'MM/dd/yy')}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getInvoiceStatusColor(inv.status)}`}>
                    {INVOICE_STATUS_LABELS[inv.status] || inv.status}
                  </span>
                </td>
                <td className="px-4 py-2.5" onClick={e => e.stopPropagation()}>
                  <button onClick={() => setViewInvoice(inv)} className="p-1 text-gray-400 hover:text-blue-600">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-400">No invoices found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Invoice Detail Modal */}
      {viewInvoice && (
        <InvoiceDetailModal
          invoice={viewInvoice}
          charges={charges}
          organizations={organizations}
          onRefresh={() => { setViewInvoice(null); onRefresh(); }}
          onClose={() => setViewInvoice(null)}
        />
      )}
    </div>
  );
}