import React, { useState, useMemo } from 'react';
import { Activity, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';

const ACTION_COLORS = {
  charge_created: 'bg-blue-50 text-blue-700',
  charge_canceled: 'bg-red-50 text-red-700',
  charge_adjusted: 'bg-indigo-50 text-indigo-700',
  charge_waived: 'bg-gray-100 text-gray-600',
  charge_credited: 'bg-purple-50 text-purple-700',
  partial_billing_applied: 'bg-orange-50 text-orange-700',
  pricing_changed: 'bg-amber-50 text-amber-700',
  client_settings_changed: 'bg-teal-50 text-teal-700',
  invoice_generated: 'bg-green-50 text-green-700',
  invoice_edited: 'bg-blue-50 text-blue-600',
  invoice_finalized: 'bg-indigo-50 text-indigo-700',
  invoice_sent: 'bg-teal-50 text-teal-700',
  invoice_paid: 'bg-green-50 text-green-700',
  invoice_voided: 'bg-red-50 text-red-700',
  invoice_credited: 'bg-purple-50 text-purple-700',
  manual_charge_added: 'bg-amber-50 text-amber-700',
  product_created: 'bg-emerald-50 text-emerald-700',
  product_updated: 'bg-emerald-50 text-emerald-600',
  discount_applied: 'bg-pink-50 text-pink-700',
  override_applied: 'bg-violet-50 text-violet-700',
};

export default function BillingAuditLog({ logs, organizations }) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('__all__');

  const getOrgName = (id) => organizations.find(o => o.id === id)?.name || '';

  const actions = useMemo(() => [...new Set(logs.map(l => l.action).filter(Boolean))].sort(), [logs]);

  const filtered = useMemo(() => {
    return logs.filter(l => {
      const matchAction = actionFilter === '__all__' || l.action === actionFilter;
      const matchSearch = !search ||
        l.details?.toLowerCase().includes(search.toLowerCase()) ||
        l.user_email?.toLowerCase().includes(search.toLowerCase()) ||
        getOrgName(l.organization_id).toLowerCase().includes(search.toLowerCase());
      return matchAction && matchSearch;
    });
  }, [logs, actionFilter, search, organizations]);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
        <Activity className="w-4 h-4 text-gray-400" /> Billing Activity Log ({filtered.length})
      </h3>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search logs..." className="pl-9 text-sm" />
        </div>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-[200px] text-sm"><SelectValue placeholder="All Actions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__" className="text-xs">All Actions</SelectItem>
            {actions.map(a => <SelectItem key={a} value={a} className="text-xs capitalize">{a.replace(/_/g, ' ')}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Time</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Action</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">User</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Client</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Details</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Old → New</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 200).map(l => (
              <tr key={l.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                <td className="px-4 py-2.5 text-gray-500">{format(new Date(l.created_date), 'MM/dd/yy h:mm a')}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${ACTION_COLORS[l.action] || 'bg-gray-100 text-gray-600'}`}>
                    {(l.action || '').replace(/_/g, ' ')}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-gray-600">{l.user_email || l.created_by || 'system'}</td>
                <td className="px-4 py-2.5 text-gray-600">{getOrgName(l.organization_id) || '—'}</td>
                <td className="px-4 py-2.5 text-gray-700 max-w-xs truncate">{l.details || '—'}</td>
                <td className="px-4 py-2.5 text-gray-500">
                  {l.old_value || l.new_value ? `${l.old_value || '—'} → ${l.new_value || '—'}` : '—'}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No billing activity logged yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}