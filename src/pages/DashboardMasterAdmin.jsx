import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAgencyScope } from '@/lib/agencyScope';
import { createPageUrl } from '@/utils';
import {
  Building2, FolderKanban, DollarSign, AlertTriangle,
  FileText, Users, TrendingUp, ArrowRight, ShieldCheck
} from 'lucide-react';

function MetricCard({ icon: Icon, label, value, sub, color = 'purple', onClick }) {
  const colors = {
    purple: 'bg-purple-50 text-purple-600',
    teal:   'bg-teal-50 text-teal-600',
    amber:  'bg-amber-50 text-amber-600',
    red:    'bg-red-50 text-red-600',
    blue:   'bg-blue-50 text-blue-600',
    green:  'bg-green-50 text-green-600',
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

export default function DashboardMasterAdmin() {
  const navigate = useNavigate();
  const { agencyId, clientOrgIds, isReady } = useAgencyScope();

  const { data: orgs = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: projects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 200) });
  const { data: users = [] } = useQuery({ queryKey: ['all-users'], queryFn: async () => { try { return await base44.entities.User.list('-created_date', 100); } catch { return []; } } });
  const { data: invoices = [] } = useQuery({ queryKey: ['invoices'], queryFn: () => base44.entities.Invoice.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 100) });
  const { data: auditEvents = [] } = useQuery({ queryKey: ['recent-activity'], queryFn: () => base44.entities.AuditEvent.list('-created_date', 30) });

  // Scope all operational data to this agency's ecosystem
  const scopedProjects = clientOrgIds.length > 0 ? projects.filter(p => clientOrgIds.includes(p.organization_id)) : projects;
  const scopedInvoices = clientOrgIds.length > 0 ? invoices.filter(i => clientOrgIds.includes(i.organization_id)) : invoices;
  const scopedDeadlines = clientOrgIds.length > 0 ? deadlines.filter(d => clientOrgIds.includes(d.organization_id)) : deadlines;
  const clientOrgs = orgs.filter(o => o.type === 'client' && o.agency_id === agencyId);

  const activeProjects = scopedProjects.filter(p => p.status === 'active').length;
  const totalOutstanding = scopedInvoices.filter(i => i.status !== 'paid').reduce((s, i) => s + ((i.amount || 0) - (i.amount_paid || 0)), 0);
  const overdueDeadlines = scopedDeadlines.filter(d => d.status === 'overdue').length;
  const pendingApproval = scopedProjects.filter(p => p.workflow_status === 'pending_team_lead_review').length;
  const readyForCompliance = scopedProjects.filter(p => p.workflow_status === 'ready_for_compliance').length;

  const ROLE_AUDIT_LABELS = {
    RESEARCH_APPROVED: 'Research Approved',
    RESEARCHER_ASSIGNED: 'Researcher Assigned',
    RESEARCH_COMPLETED: 'Research Completed',
    RETURNED_FOR_REVISION: 'Returned for Revision',
    SENT_TO_RESEARCH_QUEUE: 'Sent to Queue',
    PROJECT_CREATED: 'Project Created',
    PARTY_LINKED_TO_PROJECT: 'Party Linked',
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Master Admin Dashboard</h1>
          <p className="text-xs text-gray-400">Company-wide operations overview</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-red-50 text-red-700 border-red-200">
          Master Admin
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <MetricCard icon={Building2} label="Clients" value={clientOrgs.length} color="teal" onClick={() => navigate(createPageUrl('InternalAdmin'))} />
          <MetricCard icon={FolderKanban} label="Active Projects" value={activeProjects} sub={`${projects.length} total`} color="purple" onClick={() => navigate(createPageUrl('Projects'))} />
          <MetricCard icon={Users} label="Team Members" value={users.length} color="blue" onClick={() => navigate(createPageUrl('InternalAdmin'))} />
          <MetricCard icon={DollarSign} label="Outstanding AR" value={`$${(totalOutstanding / 1000).toFixed(0)}k`} color="amber" />
          <MetricCard icon={AlertTriangle} label="Overdue Deadlines" value={overdueDeadlines} color="red" />
          <MetricCard icon={ShieldCheck} label="Pending Approval" value={pendingApproval} color="green" onClick={() => navigate(createPageUrl('ResearchQueue'))} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-gray-400" /> Workflow Funnel
            </h3>
            {[
              { label: 'Needs Review', value: scopedProjects.filter(p => p.workflow_status === 'research_in_progress').length, color: 'bg-amber-400' },
              { label: 'In Queue', value: scopedProjects.filter(p => p.workflow_status === 'in_research_queue').length, color: 'bg-blue-400' },
              { label: 'In Research', value: scopedProjects.filter(p => p.workflow_status === 'in_research').length, color: 'bg-purple-400' },
              { label: 'Pending CRM Review', value: pendingApproval, color: 'bg-orange-400' },
              { label: 'Ready for Compliance', value: readyForCompliance, color: 'bg-green-400' },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-3 mb-3">
                <div className={`w-2 h-2 rounded-full ${s.color}`} />
                <span className="text-sm text-gray-600 flex-1">{s.label}</span>
                <span className="text-sm font-bold text-gray-900">{s.value}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-gray-400" /> Financial Performance
            </h3>
            {[
              { label: 'Total Invoiced', value: `$${scopedInvoices.reduce((s, i) => s + (i.amount || 0), 0).toLocaleString()}` },
              { label: 'Total Collected', value: `$${scopedInvoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.amount || 0), 0).toLocaleString()}` },
              { label: 'Outstanding', value: `$${totalOutstanding.toLocaleString()}`, highlight: true },
              { label: 'Overdue Invoices', value: scopedInvoices.filter(i => i.status === 'overdue').length, warn: true },
            ].map(f => (
              <div key={f.label} className={`flex justify-between py-2.5 border-b border-gray-50 last:border-0 ${f.highlight ? 'font-semibold' : ''}`}>
                <span className="text-sm text-gray-600">{f.label}</span>
                <span className={`text-sm font-semibold ${f.warn ? 'text-red-600' : f.highlight ? 'text-amber-700' : 'text-gray-900'}`}>{f.value}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-gray-400" /> Recent Audit Activity
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {auditEvents.length === 0 && <p className="text-xs text-gray-400">No recent activity</p>}
              {auditEvents.map((e, i) => (
                <div key={i} className="flex gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-400 mt-1.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-gray-700">{ROLE_AUDIT_LABELS[e.action] || e.action}</p>
                    <p className="text-[10px] text-gray-400">{e.user_email} · {e.created_date ? new Date(e.created_date).toLocaleDateString() : ''}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { label: 'Research Queue', sub: 'Monitor all project stages', page: 'ResearchQueue', color: 'border-purple-200 hover:border-purple-400' },
            { label: 'System Admin', sub: 'Manage users & clients', page: 'InternalAdmin', color: 'border-red-200 hover:border-red-400' },
            { label: 'Compliance', sub: 'Deadlines & documents', page: 'Compliance', color: 'border-teal-200 hover:border-teal-400' },
            { label: 'All Projects', sub: 'Full project list', page: 'Projects', color: 'border-blue-200 hover:border-blue-400' },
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