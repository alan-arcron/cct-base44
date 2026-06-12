import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { useAgencyScope } from '@/lib/agencyScope';
import { useAgencyModules } from '@/lib/agencyModules';
import { DollarSign, ArrowRight, TrendingUp, AlertCircle, CheckCircle, Clock, FileText } from 'lucide-react';

function MetricCard({ icon: Icon, label, value, sub, color = 'purple', onClick }) {
  const colors = {
    purple: 'bg-purple-50 text-purple-600',
    teal: 'bg-teal-50 text-teal-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
  };
  return (
    <div onClick={onClick} className={`bg-white border border-gray-200 rounded-xl p-5 ${onClick ? 'cursor-pointer hover:shadow-md transition-all' : ''}`}>
      <div className={`w-9 h-9 rounded-lg ${colors[color]} flex items-center justify-center mb-3`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function DashboardAccounting() {
  const navigate = useNavigate();
  const { clientOrgIds } = useAgencyScope();
  const { agencyTypeLabel } = useAgencyModules();

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date', 500),
  });

  const { data: parties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
  });

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: () => base44.entities.AuditEvent.list('-created_date', 20),
  });

  const scopedInvoices = clientOrgIds.length > 0
    ? invoices.filter(i => clientOrgIds.includes(i.organization_id))
    : invoices;

  const totalInvoiced = scopedInvoices.reduce((s, i) => s + (i.amount || 0), 0);
  const totalCollected = scopedInvoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.amount || 0), 0);
  const totalOutstanding = scopedInvoices
    .filter(i => i.status !== 'paid' && i.status !== 'written_off')
    .reduce((s, i) => s + ((i.amount || 0) - (i.amount_paid || 0)), 0);
  const overdueInvoices = scopedInvoices.filter(i => i.status === 'overdue');
  const draftInvoices = scopedInvoices.filter(i => i.status === 'draft').length;
  const paidCount = scopedInvoices.filter(i => i.status === 'paid').length;

  const agingBuckets = [
    { label: 'Current', count: scopedInvoices.filter(i => i.aging_bucket === 'current').length, color: 'bg-green-400' },
    { label: '1–30 Days', count: scopedInvoices.filter(i => i.aging_bucket === '1_30').length, color: 'bg-yellow-400' },
    { label: '31–60 Days', count: scopedInvoices.filter(i => i.aging_bucket === '31_60').length, color: 'bg-amber-400' },
    { label: '61–90 Days', count: scopedInvoices.filter(i => i.aging_bucket === '61_90').length, color: 'bg-orange-400' },
    { label: '90+ Days', count: scopedInvoices.filter(i => i.aging_bucket === '90_plus').length, color: 'bg-red-400' },
  ];

  const recentOverdue = overdueInvoices.slice(0, 8);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Accounting & AR Dashboard</h1>
          <p className="text-xs text-gray-400">{agencyTypeLabel} · Accounts receivable overview</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-blue-50 text-blue-700 border-blue-200">
          Accounting Agency
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <MetricCard icon={DollarSign} label="Total Invoiced"
            value={`$${(totalInvoiced / 1000).toFixed(0)}k`} color="purple"
            onClick={() => navigate(createPageUrl('Accounting'))} />
          <MetricCard icon={CheckCircle} label="Collected"
            value={`$${(totalCollected / 1000).toFixed(0)}k`} color="green" />
          <MetricCard icon={TrendingUp} label="Outstanding"
            value={`$${(totalOutstanding / 1000).toFixed(0)}k`} color="amber" />
          <MetricCard icon={AlertCircle} label="Overdue Invoices"
            value={overdueInvoices.length} color="red" />
          <MetricCard icon={Clock} label="Draft Invoices"
            value={draftInvoices} color="blue" />
          <MetricCard icon={FileText} label="Paid This Cycle"
            value={paidCount} color="teal" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* AR Aging */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-gray-400" /> AR Aging Buckets
            </h3>
            {agingBuckets.map(b => (
              <div key={b.label} className="flex items-center gap-3 mb-3">
                <div className={`w-2 h-2 rounded-full ${b.color}`} />
                <span className="text-sm text-gray-600 flex-1">{b.label}</span>
                <span className="text-sm font-bold text-gray-900">{b.count}</span>
              </div>
            ))}
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex justify-between text-xs text-gray-500">
                <span>Collection rate</span>
                <span className="font-semibold text-green-600">
                  {totalInvoiced > 0 ? `${Math.round((totalCollected / totalInvoiced) * 100)}%` : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Overdue Invoices */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-700">Overdue Invoices</h3>
              <button
                onClick={() => navigate(createPageUrl('Accounting'))}
                className="text-xs text-purple-600 hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {recentOverdue.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No overdue invoices</p>
            ) : (
              <div className="space-y-2">
                {recentOverdue.map(inv => (
                  <div key={inv.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-gray-800">#{inv.invoice_number}</p>
                      <p className="text-xs text-gray-400">Due {inv.due_date || '—'}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-red-600">${((inv.amount || 0) - (inv.amount_paid || 0)).toLocaleString()}</p>
                      <p className="text-xs text-gray-400">{inv.aging_bucket?.replace('_', '–') || 'overdue'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Accounting & AR', sub: 'Full invoice and payment management', page: 'Accounting', color: 'border-blue-200 hover:border-blue-400' },
            { label: 'Party Directory', sub: 'Client and contact records', page: 'PartyDirectory', color: 'border-purple-200 hover:border-purple-400' },
            { label: 'Collections', sub: 'Past-due recovery pipeline', page: 'Collections', color: 'border-orange-200 hover:border-orange-400' },
          ].map(a => (
            <button key={a.page} onClick={() => navigate(createPageUrl(a.page))}
              className={`bg-white border ${a.color} rounded-xl p-4 text-left transition-all hover:shadow-sm flex items-center justify-between group`}>
              <div>
                <p className="text-sm font-semibold text-gray-700">{a.label}</p>
                <p className="text-xs text-gray-400 mt-0.5">{a.sub}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-600" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}