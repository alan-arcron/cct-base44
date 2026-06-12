import React, { useMemo, useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, TrendingUp, Building2, MapPin, Users, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, subDays, subMonths } from 'date-fns';

const COLORS = ['#7C3AED', '#2DD4BF', '#F59E0B', '#3B82F6', '#EF4444', '#10B981', '#6366F1', '#EC4899'];

const ROLE_LABELS = {
  owner: 'Owner',
  reputed_owner: 'Reputed Owner',
  general_contractor: 'General Contractor',
  subcontractor: 'Subcontractor',
  supplier: 'Supplier',
  lender: 'Lender',
  surety: 'Surety',
  other: 'Other',
};

const ROLE_COLORS = {
  owner: '#3B82F6',
  reputed_owner: '#6366F1',
  general_contractor: '#7C3AED',
  subcontractor: '#2DD4BF',
  supplier: '#10B981',
  lender: '#F59E0B',
  surety: '#EC4899',
  other: '#94A3B8',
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

export default function PartyReportingPanel({ parties, projectParties, organizations, projects }) {
  const [timePeriod, setTimePeriod] = useState('all');

  const filteredParties = useMemo(() => {
    if (timePeriod === 'all') return parties;
    const cutoff = timePeriod === '30' ? subDays(new Date(), 30)
      : timePeriod === '90' ? subDays(new Date(), 90)
      : timePeriod === '6mo' ? subMonths(new Date(), 6)
      : subMonths(new Date(), 12);
    return parties.filter(p => new Date(p.created_date) >= cutoff);
  }, [parties, timePeriod]);

  const activeProjectIds = useMemo(() => new Set(projects.filter(p => p.status !== 'cancelled').map(p => p.id)), [projects]);

  // KPIs
  const totalParties = filteredParties.length;
  const directCustomers = useMemo(() => {
    const directIds = new Set(projectParties.filter(pp => pp.is_primary_customer && activeProjectIds.has(pp.project_id)).map(pp => pp.party_id));
    return filteredParties.filter(p => directIds.has(p.id)).length;
  }, [filteredParties, projectParties, activeProjectIds]);

  const linkedToProjects = useMemo(() => {
    const linkedIds = new Set(projectParties.filter(pp => activeProjectIds.has(pp.project_id)).map(pp => pp.party_id));
    return filteredParties.filter(p => linkedIds.has(p.id)).length;
  }, [filteredParties, projectParties, activeProjectIds]);

  const orphanedParties = totalParties - linkedToProjects;

  // Role distribution
  const roleData = useMemo(() => {
    const counts = {};
    filteredParties.forEach(p => {
      const role = p.role_on_project || 'other';
      counts[role] = (counts[role] || 0) + 1;
    });
    return Object.entries(counts).map(([key, value]) => ({
      name: ROLE_LABELS[key] || key.replace(/_/g, ' '),
      value,
      color: ROLE_COLORS[key] || '#94A3B8',
    })).sort((a, b) => b.value - a.value);
  }, [filteredParties]);

  // By state
  const stateData = useMemo(() => {
    const counts = {};
    filteredParties.forEach(p => {
      const st = p.state || 'N/A';
      counts[st] = (counts[st] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [filteredParties]);

  // By associated client (organization)
  const clientData = useMemo(() => {
    const counts = {};
    filteredParties.forEach(p => {
      const org = organizations.find(o => o.id === p.organization_id);
      const name = org?.name || 'No Client Assigned';
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [filteredParties, organizations]);

  // Monthly creation trend
  const monthlyTrend = useMemo(() => {
    const today = new Date();
    const months = {};
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(today, i);
      const key = format(d, 'MMM yyyy');
      months[key] = { name: format(d, 'MMM'), count: 0 };
    }
    filteredParties.forEach(p => {
      const key = format(new Date(p.created_date), 'MMM yyyy');
      if (months[key]) months[key].count++;
    });
    return Object.values(months);
  }, [filteredParties]);

  // Top parties by linked projects
  const topPartiesByProjects = useMemo(() => {
    const counts = {};
    projectParties.filter(pp => activeProjectIds.has(pp.project_id)).forEach(pp => {
      counts[pp.party_id] = (counts[pp.party_id] || 0) + 1;
    });
    return filteredParties
      .map(p => ({ name: p.company_name || p.contact_name || 'Unknown', value: counts[p.id] || 0 }))
      .filter(p => p.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [filteredParties, projectParties, activeProjectIds]);

  // CSV export
  const handleExportCSV = () => {
    const headers = ['Company Name', 'Contact', 'Role', 'State', 'Phone', 'Email', 'Client', 'Created Date'];
    const rows = filteredParties.map(p => {
      const org = organizations.find(o => o.id === p.organization_id);
      return [
        `"${(p.company_name || '').replace(/"/g, '""')}"`,
        `"${(p.contact_name || '').replace(/"/g, '""')}"`,
        p.role_on_project || '',
        p.state || '',
        p.phone || '',
        p.email || '',
        `"${(org?.name || '').replace(/"/g, '""')}"`,
        p.created_date ? format(new Date(p.created_date), 'yyyy-MM-dd') : '',
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parties_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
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
          <span className="text-xs text-gray-400">{filteredParties.length} parties</span>
        </div>
        <Button size="sm" variant="outline" onClick={handleExportCSV} className="gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatBox icon={Users} label="Total Parties" value={totalParties} />
        <StatBox icon={UserCheck} label="Direct Customers" value={directCustomers} color="text-teal-700" />
        <StatBox icon={Building2} label="Linked to Projects" value={linkedToProjects} color="text-blue-700" />
        <StatBox icon={Users} label="Orphaned (No Project)" value={orphanedParties} color={orphanedParties > 0 ? 'text-amber-600' : 'text-gray-900'} />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Trend */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4">Parties Added (6 Months)</h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthlyTrend}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Parties Added" fill="#7C3AED" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Role Distribution */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4">Role Distribution</h4>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={roleData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2}>
                {roleData.map((entry, i) => (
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
        {/* By State */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-gray-400" /> Parties by State (Top 12)
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stateData}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Parties" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top Parties by Projects */}
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-gray-400" /> Most Active Parties (by Projects)
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={topPartiesByProjects} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} />
              <Tooltip />
              <Bar dataKey="value" name="Projects" fill="#6366F1" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* By Client */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-gray-400" /> Parties by Client (Top 10)
        </h4>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={clientData} layout="vertical">
            <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={140} />
            <Tooltip />
            <Bar dataKey="value" name="Parties" fill="#7C3AED" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}