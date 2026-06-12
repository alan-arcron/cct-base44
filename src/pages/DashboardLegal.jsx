import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { useAgencyScope } from '@/lib/agencyScope';
import { useAgencyModules } from '@/lib/agencyModules';
import { Scale, ArrowRight, Gavel, AlertTriangle, Clock, Users, FileText, TrendingDown } from 'lucide-react';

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

export default function DashboardLegal() {
  const navigate = useNavigate();
  const { clientOrgIds } = useAgencyScope();
  const { agencyTypeLabel } = useAgencyModules();

  const { data: legalMatters = [] } = useQuery({
    queryKey: ['legal-matters'],
    queryFn: () => base44.entities.LegalMatter.list('-created_date', 200),
  });

  const { data: cases = [] } = useQuery({
    queryKey: ['collection-cases'],
    queryFn: () => base44.entities.CollectionCase.list('-created_date', 200),
  });

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: () => base44.entities.AuditEvent.list('-created_date', 20),
  });

  const scopedMatters = clientOrgIds.length > 0
    ? legalMatters.filter(m => clientOrgIds.includes(m.organization_id))
    : legalMatters;

  const scopedCases = clientOrgIds.length > 0
    ? cases.filter(c => clientOrgIds.includes(c.organization_id))
    : cases;

  const preLegal = scopedMatters.filter(m => m.case_status === 'pre_legal').length;
  const attorneyAssigned = scopedMatters.filter(m => m.case_status === 'attorney_assigned').length;
  const filed = scopedMatters.filter(m => m.case_status === 'filed').length;
  const negotiation = scopedMatters.filter(m => m.case_status === 'negotiation').length;
  const escalatedFromCollections = scopedCases.filter(c => c.status === 'escalated_legal').length;
  const totalAtStake = scopedMatters.reduce((s, m) => s + (m.amount_at_stake || 0), 0);

  const statusColors = {
    pre_legal: 'bg-gray-100 text-gray-600 border-gray-200',
    attorney_assigned: 'bg-blue-50 text-blue-700 border-blue-200',
    filed: 'bg-amber-50 text-amber-700 border-amber-200',
    negotiation: 'bg-purple-50 text-purple-700 border-purple-200',
    closed: 'bg-green-50 text-green-700 border-green-200',
  };

  const recentMatters = scopedMatters.slice(0, 8);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Legal Hub Dashboard</h1>
          <p className="text-xs text-gray-400">{agencyTypeLabel} · Legal matters overview</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-purple-50 text-purple-700 border-purple-200">
          Attorney Agency
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <MetricCard icon={Scale} label="Total Matters"
            value={scopedMatters.length} color="purple"
            onClick={() => navigate(createPageUrl('Legal'))} />
          <MetricCard icon={FileText} label="Pre-Legal"
            value={preLegal} color="blue" />
          <MetricCard icon={Users} label="Attorney Assigned"
            value={attorneyAssigned} color="teal" />
          <MetricCard icon={Gavel} label="Filed"
            value={filed} color="amber" />
          <MetricCard icon={TrendingDown} label="Escalated from Collections"
            value={escalatedFromCollections} color="red" />
          <MetricCard icon={AlertTriangle} label="Total at Stake"
            value={`$${(totalAtStake / 1000).toFixed(0)}k`} color="red" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Matter Pipeline */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <Scale className="w-4 h-4 text-gray-400" /> Matter Pipeline
            </h3>
            {[
              { label: 'Pre-Legal', count: preLegal, color: 'bg-gray-400' },
              { label: 'Attorney Assigned', count: attorneyAssigned, color: 'bg-blue-400' },
              { label: 'Filed', count: filed, color: 'bg-amber-400' },
              { label: 'Negotiation', count: negotiation, color: 'bg-purple-400' },
              { label: 'Closed', count: scopedMatters.filter(m => m.case_status === 'closed').length, color: 'bg-green-400' },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-3 mb-3">
                <div className={`w-2 h-2 rounded-full ${s.color}`} />
                <span className="text-sm text-gray-600 flex-1">{s.label}</span>
                <span className="text-sm font-bold text-gray-900">{s.count}</span>
              </div>
            ))}
          </div>

          {/* Recent Matters */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-700">Recent Legal Matters</h3>
              <button
                onClick={() => navigate(createPageUrl('Legal'))}
                className="text-xs text-purple-600 hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {recentMatters.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No legal matters yet</p>
            ) : (
              <div className="space-y-2">
                {recentMatters.map(m => (
                  <div key={m.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-gray-800">
                        {m.attorney_firm || m.attorney_name || 'Unassigned'}
                      </p>
                      <p className="text-xs text-gray-400">
                        {m.amount_at_stake ? `$${(m.amount_at_stake).toLocaleString()} at stake` : 'Amount TBD'}
                      </p>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusColors[m.case_status] || statusColors.pre_legal}`}>
                      {m.case_status?.replace('_', ' ')}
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
            { label: 'Legal Hub', sub: 'All matters and case management', page: 'Legal', color: 'border-purple-200 hover:border-purple-400' },
            { label: 'Collections Pipeline', sub: 'Pre-legal recovery cases', page: 'Collections', color: 'border-orange-200 hover:border-orange-400' },
            { label: 'Party Directory', sub: 'Attorneys, debtors, contacts', page: 'PartyDirectory', color: 'border-blue-200 hover:border-blue-400' },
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