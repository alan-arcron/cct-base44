import React, { useMemo } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TrendingUp, FolderKanban, Users, Building2, FileText, DollarSign, AlertTriangle,
  Clock, ShieldCheck, Send, CheckCircle2, GitBranch, MapPin } from 'lucide-react';
import ProjectStateMap from '@/components/reporting/ProjectStateMap';
import { differenceInDays, format, subMonths, subDays } from 'date-fns';

const COLORS = ['#7C3AED', '#2DD4BF', '#F59E0B', '#3B82F6', '#EF4444', '#10B981', '#6366F1', '#EC4899'];

function KpiCard({ icon: Icon, label, value, sub, color = 'text-gray-900', iconColor = 'text-gray-400', onClick }) {
  return (
    <button
      onClick={onClick}
      className="bg-white border border-gray-200 rounded-xl p-4 text-left hover:shadow-md hover:border-purple-200 transition-all w-full"
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${iconColor}`} />
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      </div>
      <p className={`text-2xl font-bold ${color} stat-number`}>{value}</p>
      {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
    </button>
  );
}

function ChartCard({ title, icon: Icon, children, className = '' }) {
  return (
    <div className={`bg-white border border-gray-200 rounded-xl p-5 ${className}`}>
      <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
        {Icon && <Icon className="w-4 h-4 text-gray-400" />}
        {title}
      </h4>
      {children}
    </div>
  );
}

export default function AdminReportsOverview({ projects, organizations, deadlines, parties, projectParties, documents, invoices, onDrilldown }) {
  const today = new Date();

  // ── KPIs ──
  const activeProjects = projects.filter(p => p.status === 'active').length;
  const completedProjects = projects.filter(p => p.status === 'completed').length;
  const totalParties = parties.length;
  const clientOrgs = organizations.filter(o => o.type === 'client').length;
  const totalDocs = documents.length;
  const docsApproved = documents.filter(d => ['sent', 'served', 'recorded', 'completed'].includes(d.status)).length;
  const docsDraft = documents.filter(d => d.status === 'draft' || d.status === 'ready').length;

  const activeProjectIds = useMemo(() => new Set(projects.filter(p => p.status !== 'cancelled').map(p => p.id)), [projects]);
  const directCustomers = useMemo(() => {
    const ids = new Set(projectParties.filter(pp => pp.is_primary_customer && activeProjectIds.has(pp.project_id)).map(pp => pp.party_id));
    return ids.size;
  }, [projectParties, activeProjectIds]);

  const overdueDeadlines = deadlines.filter(d =>
    d.status !== 'completed' && d.status !== 'waived' && differenceInDays(new Date(d.due_date), today) < 0
  ).length;

  const upcomingDeadlines = deadlines.filter(d => {
    if (d.status === 'completed' || d.status === 'waived') return false;
    const days = differenceInDays(new Date(d.due_date), today);
    return days >= 0 && days <= 14;
  }).length;

  const pendingReview = projects.filter(p => p.workflow_status === 'pending_crm_review').length;
  const inResearch = projects.filter(p => p.workflow_status === 'in_research' || p.workflow_status === 'in_research_queue').length;

  const totalInvoiced = invoices.reduce((s, i) => s + (i.amount || 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.amount_paid || 0), 0);
  const outstandingAR = totalInvoiced - totalPaid;

  // ── Activity Trend (6 months) ──
  const monthlyActivity = useMemo(() => {
    const months = {};
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(today, i);
      const key = format(d, 'MMM yyyy');
      months[key] = { name: format(d, 'MMM'), projects: 0, documents: 0, parties: 0 };
    }
    projects.forEach(p => { const k = format(new Date(p.created_date), 'MMM yyyy'); if (months[k]) months[k].projects++; });
    documents.forEach(d => { const k = format(new Date(d.created_date), 'MMM yyyy'); if (months[k]) months[k].documents++; });
    parties.forEach(p => { const k = format(new Date(p.created_date), 'MMM yyyy'); if (months[k]) months[k].parties++; });
    return Object.values(months);
  }, [projects, documents, parties]);

  // ── Workflow Pipeline ──
  const workflowPipeline = useMemo(() => {
    const stages = { 'Research': 0, 'CRM Review': 0, 'Doc Creation': 0, 'Ready to Mail': 0, 'Compliance': 0, 'Recording': 0, 'Completed': 0 };
    const map = {
      in_research: 'Research', in_research_queue: 'Research', pending_crm_review: 'CRM Review',
      client_document_creation: 'Doc Creation', ready_to_mail: 'Ready to Mail',
      in_compliance: 'Compliance', pending_client_review: 'Compliance', compliance_post_signature: 'Compliance',
      submitted_for_recording: 'Recording', recording_complete: 'Recording', completed: 'Completed',
    };
    projects.filter(p => p.status === 'active' && p.workflow_status).forEach(p => {
      const stage = map[p.workflow_status] || 'Research';
      stages[stage]++;
    });
    return Object.entries(stages).map(([name, value]) => ({ name, value }));
  }, [projects]);

  // ── By State ──
  const stateData = useMemo(() => {
    const counts = {};
    projects.filter(p => p.state && p.status !== 'cancelled').forEach(p => {
      counts[p.state] = (counts[p.state] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  }, [projects]);

  // ── By Client ──
  const clientData = useMemo(() => {
    const counts = {};
    projects.filter(p => p.status !== 'cancelled').forEach(p => {
      const org = organizations.find(o => o.id === p.organization_id);
      const name = org?.name || 'Unassigned';
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [projects, organizations]);

  // ── Doc Types ──
  const docTypeData = useMemo(() => {
    const counts = {};
    documents.filter(d => d.status !== 'draft').forEach(d => {
      const label = (d.type || 'other').replace(/_/g, ' ');
      counts[label] = (counts[label] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [documents]);

  // ── Status Distribution ──
  const statusData = useMemo(() => {
    const counts = {};
    projects.forEach(p => { const s = p.status || 'unknown'; counts[s] = (counts[s] || 0) + 1; });
    const colorMap = { active: '#2DD4BF', completed: '#3B82F6', on_hold: '#F59E0B', cancelled: '#EF4444', future: '#94A3B8' };
    return Object.entries(counts).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value, color: colorMap[name] || '#94A3B8' }));
  }, [projects]);

  return (
    <div className="space-y-6">
      {/* KPI Row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KpiCard icon={FolderKanban} label="Active Projects" value={activeProjects} iconColor="text-teal-500" color="text-teal-700" onClick={() => onDrilldown?.('ops_active_projects')} />
        <KpiCard icon={CheckCircle2} label="Completed" value={completedProjects} iconColor="text-blue-500" color="text-blue-700" onClick={() => onDrilldown?.('ops_completed')} />
        <KpiCard icon={GitBranch} label="In Research" value={inResearch} iconColor="text-purple-500" color="text-purple-700" />
        <KpiCard icon={Clock} label="Pending CRM Review" value={pendingReview} iconColor="text-amber-500" color="text-amber-700" />
        <KpiCard icon={AlertTriangle} label="Overdue Deadlines" value={overdueDeadlines} iconColor="text-red-500" color={overdueDeadlines > 0 ? 'text-red-600' : 'text-gray-900'} onClick={() => onDrilldown?.('comp_overdue')} />
        <KpiCard icon={Clock} label="Due Soon (14d)" value={upcomingDeadlines} iconColor="text-amber-500" color={upcomingDeadlines > 0 ? 'text-amber-600' : 'text-gray-900'} onClick={() => onDrilldown?.('comp_deadlines')} />
      </div>

      {/* KPI Row 2 */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KpiCard icon={Building2} label="Client Orgs" value={clientOrgs} iconColor="text-indigo-500" />
        <KpiCard icon={Users} label="Direct Customers" value={directCustomers} iconColor="text-teal-500" color="text-teal-700" />
        <KpiCard icon={Users} label="Total Parties" value={totalParties} iconColor="text-purple-500" />
        <KpiCard icon={FileText} label="Documents Created" value={totalDocs} iconColor="text-blue-500" />
        <KpiCard icon={Send} label="Docs Approved/Sent" value={docsApproved} iconColor="text-green-500" color="text-green-700" />
        <KpiCard icon={ShieldCheck} label="Docs Pending" value={docsDraft} iconColor="text-amber-500" color={docsDraft > 0 ? 'text-amber-600' : 'text-gray-900'} />
      </div>

      {/* Financial KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <KpiCard icon={DollarSign} label="Total Invoiced" value={`$${totalInvoiced.toLocaleString()}`} iconColor="text-green-500" color="text-green-700" />
        <KpiCard icon={DollarSign} label="Total Paid" value={`$${totalPaid.toLocaleString()}`} iconColor="text-blue-500" color="text-blue-700" />
        <KpiCard icon={DollarSign} label="Outstanding AR" value={`$${outstandingAR.toLocaleString()}`} iconColor="text-amber-500" color={outstandingAR > 0 ? 'text-amber-600' : 'text-gray-900'} onClick={() => onDrilldown?.('acct_ar')} />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Monthly Activity Trend" icon={TrendingUp}>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={monthlyActivity}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="projects" name="Projects" fill="#7C3AED" fillOpacity={0.2} stroke="#7C3AED" strokeWidth={2} />
              <Area type="monotone" dataKey="documents" name="Documents" fill="#3B82F6" fillOpacity={0.15} stroke="#3B82F6" strokeWidth={2} />
              <Area type="monotone" dataKey="parties" name="Parties" fill="#2DD4BF" fillOpacity={0.15} stroke="#2DD4BF" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Workflow Pipeline" icon={GitBranch}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={workflowPipeline}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Projects" fill="#6366F1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* State Map */}
      <ProjectStateMap projects={projects} organizations={organizations} />

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard title="Project Status" icon={FolderKanban}>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2}>
                {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Projects by State" icon={MapPin}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stateData}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Projects" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Documents by Type" icon={FileText}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={docTypeData} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={100} />
              <Tooltip />
              <Bar dataKey="value" name="Documents" fill="#7C3AED" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Bottom Row */}
      <ChartCard title="Projects by Client (Top 8)" icon={Building2}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={clientData} layout="vertical">
            <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={140} />
            <Tooltip />
            <Bar dataKey="value" name="Projects" fill="#7C3AED" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}