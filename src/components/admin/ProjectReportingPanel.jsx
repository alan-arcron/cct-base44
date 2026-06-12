import React, { useMemo, useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, TrendingUp, Clock, Building2, MapPin, GitBranch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { differenceInDays, format, subDays, startOfMonth, subMonths } from 'date-fns';

const COLORS = ['#7C3AED', '#2DD4BF', '#F59E0B', '#3B82F6', '#EF4444', '#10B981', '#6366F1', '#EC4899'];

const WORKFLOW_LABELS = {
  in_research: 'In Research',
  in_research_queue: 'In Queue',
  pending_crm_review: 'Pending CRM',
  client_document_creation: 'Doc Creation',
  ready_to_mail: 'Ready to Mail',
  in_compliance: 'In Compliance',
  pending_client_review: 'Client Review',
  compliance_post_signature: 'Post-Signature',
  submitted_for_recording: 'Recording',
  recording_complete: 'Recorded',
  completed: 'Completed',
};

const STATUS_COLORS = {
  active: '#2DD4BF',
  completed: '#3B82F6',
  on_hold: '#F59E0B',
  cancelled: '#EF4444',
  future: '#94A3B8',
};

function StatBox({ icon: Icon, label, value, sub, color = 'text-gray-900' }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4 text-gray-400" />
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function ProjectReportingPanel({ projects, organizations, deadlines }) {
  const [timePeriod, setTimePeriod] = useState('all');

  const filteredProjects = useMemo(() => {
    if (timePeriod === 'all') return projects;
    const cutoff = timePeriod === '30' ? subDays(new Date(), 30)
      : timePeriod === '90' ? subDays(new Date(), 90)
      : timePeriod === '6mo' ? subMonths(new Date(), 6)
      : subMonths(new Date(), 12);
    return projects.filter(p => new Date(p.created_date) >= cutoff);
  }, [projects, timePeriod]);

  const today = new Date();

  // KPIs
  const totalProjects = filteredProjects.length;
  const activeProjects = filteredProjects.filter(p => p.status === 'active').length;
  const completedProjects = filteredProjects.filter(p => p.status === 'completed').length;
  const avgAge = useMemo(() => {
    const active = filteredProjects.filter(p => p.status === 'active');
    if (active.length === 0) return 0;
    const totalDays = active.reduce((s, p) => s + differenceInDays(today, new Date(p.created_date)), 0);
    return Math.round(totalDays / active.length);
  }, [filteredProjects]);

  const overdueDeadlines = deadlines.filter(d => {
    const proj = filteredProjects.find(p => p.id === d.project_id);
    return proj && d.status !== 'completed' && differenceInDays(new Date(d.due_date), today) < 0;
  }).length;

  // Status distribution
  const statusData = useMemo(() => {
    const counts = {};
    filteredProjects.forEach(p => {
      const s = p.status || 'unknown';
      counts[s] = (counts[s] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' '),
      value,
      color: STATUS_COLORS[name] || '#94A3B8',
    }));
  }, [filteredProjects]);

  // Workflow distribution
  const workflowData = useMemo(() => {
    const counts = {};
    filteredProjects.filter(p => p.workflow_status).forEach(p => {
      const label = WORKFLOW_LABELS[p.workflow_status] || p.workflow_status.replace(/_/g, ' ');
      counts[label] = (counts[label] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredProjects]);

  // By state
  const stateData = useMemo(() => {
    const counts = {};
    filteredProjects.forEach(p => {
      const st = p.state || 'N/A';
      counts[st] = (counts[st] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [filteredProjects]);

  // By client
  const clientData = useMemo(() => {
    const counts = {};
    filteredProjects.forEach(p => {
      const org = organizations.find(o => o.id === p.organization_id);
      const name = org?.name || 'Unassigned';
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [filteredProjects, organizations]);

  // Monthly trend
  const monthlyTrend = useMemo(() => {
    const months = {};
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(today, i);
      const key = format(d, 'MMM yyyy');
      months[key] = { name: format(d, 'MMM'), created: 0, completed: 0 };
    }
    filteredProjects.forEach(p => {
      const key = format(new Date(p.created_date), 'MMM yyyy');
      if (months[key]) months[key].created++;
      if (p.status === 'completed' && p.updated_date) {
        const cKey = format(new Date(p.updated_date), 'MMM yyyy');
        if (months[cKey]) months[cKey].completed++;
      }
    });
    return Object.values(months);
  }, [filteredProjects]);

  // CSV export
  const handleExportCSV = () => {
    const headers = ['Job Number', 'Project Name', 'Client', 'State', 'Status', 'Workflow', 'Created Date', 'Balance Due'];
    const rows = filteredProjects.map(p => {
      const org = organizations.find(o => o.id === p.organization_id);
      return [
        p.job_number || '',
        `"${(p.name || '').replace(/"/g, '""')}"`,
        `"${(org?.name || '').replace(/"/g, '""')}"`,
        p.state || '',
        p.status || '',
        p.workflow_status || '',
        p.created_date ? format(new Date(p.created_date), 'yyyy-MM-dd') : '',
        p.balance_due || 0,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `projects_report_${format(today, 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Select value={timePeriod} onValueChange={setTimePeriod}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="30">Last 30 Days</SelectItem>
              <SelectItem value="90">Last 90 Days</SelectItem>
              <SelectItem value="6mo">Last 6 Months</SelectItem>
              <SelectItem value="12mo">Last 12 Months</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-gray-400">{filteredProjects.length} projects</span>
        </div>
        <Button size="sm" variant="outline" onClick={handleExportCSV} className="gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatBox icon={TrendingUp} label="Total Projects" value={totalProjects} />
        <StatBox icon={TrendingUp} label="Active" value={activeProjects} color="text-teal-700" />
        <StatBox icon={TrendingUp} label="Completed" value={completedProjects} color="text-blue-700" />
        <StatBox icon={Clock} label="Avg Age (Active)" value={`${avgAge}d`} sub="days since creation" />
        <StatBox icon={Clock} label="Overdue Deadlines" value={overdueDeadlines} color={overdueDeadlines > 0 ? 'text-red-600' : 'text-gray-900'} />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Trend */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4">Monthly Trend (6 Months)</h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthlyTrend}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="created" name="Created" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              <Bar dataKey="completed" name="Completed" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Status Distribution */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4">Status Distribution</h4>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2}>
                {statusData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Workflow Breakdown */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-gray-400" /> Workflow Stage Breakdown
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={workflowData} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={100} />
              <Tooltip />
              <Bar dataKey="value" name="Projects" fill="#6366F1" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* By State */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-gray-400" /> Projects by State (Top 10)
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stateData}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Projects" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* By Client */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-gray-400" /> Projects by Client (Top 10)
        </h4>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={clientData} layout="vertical">
            <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={140} />
            <Tooltip />
            <Bar dataKey="value" name="Projects" fill="#7C3AED" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}