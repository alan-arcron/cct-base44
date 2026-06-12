import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { useAgencyScope } from '@/lib/agencyScope';
import { useAgencyModules } from '@/lib/agencyModules';
import { TrendingDown, DollarSign, AlertTriangle, Users, ArrowRight, FileText, Scale } from 'lucide-react';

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

export default function DashboardCollections() {
  const navigate = useNavigate();
  const { clientOrgIds } = useAgencyScope();
  const { agencyTypeLabel } = useAgencyModules();

  const { data: cases = [] } = useQuery({
    queryKey: ['collection-cases'],
    queryFn: () => base44.entities.CollectionCase.list('-created_date', 200),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date', 200),
  });

  const { data: parties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
  });

  const { data: legalMatters = [] } = useQuery({
    queryKey: ['legal-matters'],
    queryFn: () => base44.entities.LegalMatter.list('-created_date', 100),
  });

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: () => base44.entities.AuditEvent.list('-created_date', 20),
  });

  // Scoped to agency
  const scopedCases = clientOrgIds.length > 0 ? cases.filter(c => clientOrgIds.includes(c.organization_id)) : cases;
  const scopedInvoices = clientOrgIds.length > 0 ? invoices.filter(i => clientOrgIds.includes(i.organization_id)) : invoices;

  const openCases = scopedCases.filter(c => c.status === 'open').length;
  const inCollections = scopedCases.filter(c => c.status === 'in_collections').length;
  const demandSent = scopedCases.filter(c => c.status === 'demand_sent').length;
  const escalatedLegal = scopedCases.filter(c => c.status === 'escalated_legal').length;
  const totalOutstanding = scopedInvoices
    .filter(i => ['overdue', 'sent', 'partial'].includes(i.status))
    .reduce((s, i) => s + ((i.amount || 0) - (i.amount_paid || 0)), 0);
  const totalRecovered = scopedCases.reduce((s, c) => s + (c.amount_recovered || 0), 0);

  const statusColors = {
    open: 'bg-blue-50 text-blue-700 border-blue-200',
    demand_sent: 'bg-amber-50 text-amber-700 border-amber-200',
    in_collections: 'bg-orange-50 text-orange-700 border-orange-200',
    negotiation: 'bg-purple-50 text-purple-700 border-purple-200',
    settled: 'bg-green-50 text-green-700 border-green-200',
    escalated_legal: 'bg-red-50 text-red-700 border-red-200',
    closed: 'bg-gray-50 text-gray-600 border-gray-200',
  };

  const recentCases = scopedCases.slice(0, 8);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Collections Dashboard</h1>
          <p className="text-xs text-gray-400">{agencyTypeLabel} · Collections overview</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-orange-50 text-orange-700 border-orange-200">
          Collections Agency
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <MetricCard icon={TrendingDown} label="Open Cases" value={openCases} color="blue"
            onClick={() => navigate(createPageUrl('Collections'))} />
          <MetricCard icon={FileText} label="Demand Sent" value={demandSent} color="amber" />
          <MetricCard icon={TrendingDown} label="In Collections" value={inCollections} color="purple" />
          <MetricCard icon={Scale} label="Escalated to Legal" value={escalatedLegal} color="red" />
          <MetricCard icon={DollarSign} label="Outstanding AR"
            value={`$${(totalOutstanding / 1000).toFixed(0)}k`} color="amber" />
          <MetricCard icon={DollarSign} label="Recovered"
            value={`$${(totalRecovered / 1000).toFixed(0)}k`} color="green" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pipeline */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-gray-400" /> Collections Pipeline
            </h3>
            {[
              { label: 'Open', count: openCases, color: 'bg-blue-400' },
              { label: 'Demand Sent', count: demandSent, color: 'bg-amber-400' },
              { label: 'In Collections', count: inCollections, color: 'bg-orange-400' },
              { label: 'Negotiation', count: scopedCases.filter(c => c.status === 'negotiation').length, color: 'bg-purple-400' },
              { label: 'Settled', count: scopedCases.filter(c => c.status === 'settled').length, color: 'bg-green-400' },
              { label: 'Escalated Legal', count: escalatedLegal, color: 'bg-red-400' },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-3 mb-3">
                <div className={`w-2 h-2 rounded-full ${s.color}`} />
                <span className="text-sm text-gray-600 flex-1">{s.label}</span>
                <span className="text-sm font-bold text-gray-900">{s.count}</span>
              </div>
            ))}
          </div>

          {/* Recent Cases */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-700">Recent Cases</h3>
              <button
                onClick={() => navigate(createPageUrl('Collections'))}
                className="text-xs text-purple-600 hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {recentCases.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No cases yet</p>
            ) : (
              <div className="space-y-2">
                {recentCases.map(c => (
                  <div key={c.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-gray-800">${(c.amount || 0).toLocaleString()}</p>
                      <p className="text-xs text-gray-400">{c.notes?.slice(0, 40) || 'No notes'}</p>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusColors[c.status] || statusColors.open}`}>
                      {c.status?.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Collections Queue', sub: 'Manage open recovery cases', page: 'Collections', color: 'border-orange-200 hover:border-orange-400' },
            { label: 'Party Directory', sub: 'Debtor and contact records', page: 'PartyDirectory', color: 'border-blue-200 hover:border-blue-400' },
            { label: 'Legal Matters', sub: 'Escalated legal cases', page: 'Legal', color: 'border-red-200 hover:border-red-400' },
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