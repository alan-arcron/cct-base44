import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format, startOfDay, startOfWeek, startOfMonth, startOfQuarter, startOfYear, isWithinInterval, parseISO } from 'date-fns';
import { Download, Filter, X, ChevronDown, ChevronUp, BarChart2, FileText, TrendingUp } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const DOC_TYPE_LABELS = {
  preliminary_notice: 'Preliminary Notice',
  notice_of_intent: 'Notice of Intent',
  mechanics_lien: 'Mechanics Lien',
  bond_claim: 'Bond Claim',
  lien_release: 'Lien Release',
  demand_letter: 'Demand Letter',
  other: 'Other',
};

const STATUS_LABELS = {
  draft: 'Draft',
  ready: 'Ready',
  sent: 'Sent',
  served: 'Served',
  recorded: 'Recorded',
  completed: 'Completed',
};

const STATUS_COLORS = {
  draft: 'bg-gray-100 text-gray-600',
  ready: 'bg-blue-50 text-blue-700',
  sent: 'bg-teal-50 text-teal-700',
  served: 'bg-teal-50 text-teal-700',
  recorded: 'bg-emerald-50 text-emerald-700',
  completed: 'bg-green-100 text-green-700',
};

const DATE_RANGES = [
  { key: 'this_month', label: 'This Month' },
  { key: 'this_week', label: 'This Week' },
  { key: 'today', label: 'Today' },
  { key: 'this_quarter', label: 'This Quarter' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom Range' },
];

const GROUP_BY_OPTIONS = [
  { key: 'none', label: 'No Grouping' },
  { key: 'type', label: 'Document Type' },
  { key: 'state', label: 'State' },
  { key: 'client', label: 'Client' },
  { key: 'crm', label: 'Assigned CRM' },
  { key: 'status', label: 'Status' },
];

// Map document codes/titles to code buckets
const CODE_BUCKET_MAP = {
  preliminary_notice: ['#3', 'AL3', 'FL3', '3SN'],
  bond_claim: ['#7', 'AL7'],
  bond_prelim: ['#6', 'FL6', '6SN'],
  mechanics_lien: ['#1', 'FL1'],
  notice_of_intent: ['#2', 'AL2'],
  lien_release: ['REL'],
};

function getDateRange(key, customStart, customEnd) {
  const now = new Date();
  switch (key) {
    case 'today': return { start: startOfDay(now), end: now };
    case 'this_week': return { start: startOfWeek(now, { weekStartsOn: 1 }), end: now };
    case 'this_month': return { start: startOfMonth(now), end: now };
    case 'this_quarter': return { start: startOfQuarter(now), end: now };
    case 'this_year': return { start: startOfYear(now), end: now };
    case 'custom':
      return {
        start: customStart ? new Date(customStart) : startOfMonth(now),
        end: customEnd ? new Date(customEnd) : now,
      };
    default: return { start: startOfMonth(now), end: now };
  }
}

function MetricCard({ label, value, sub, color = 'blue' }) {
  const colors = {
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    teal: 'border-teal-200 bg-teal-50 text-teal-700',
    purple: 'border-purple-200 bg-purple-50 text-purple-700',
    green: 'border-green-200 bg-green-50 text-green-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    red: 'border-red-200 bg-red-50 text-red-700',
  };
  return (
    <div className={`border rounded-xl p-4 text-center ${colors[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs font-semibold mt-0.5 uppercase tracking-wide opacity-80">{label}</p>
      {sub && <p className="text-[10px] mt-0.5 opacity-60">{sub}</p>}
    </div>
  );
}

function exportCSV(rows, projects, orgs, users, orgUsers) {
  const getClient = (doc) => orgs.find(o => o.id === doc.organization_id)?.name || '—';
  const getProject = (doc) => projects.find(p => p.id === doc.project_id)?.name || '—';
  const getState = (doc) => projects.find(p => p.id === doc.project_id)?.state || '—';
  const getCRM = (doc) => {
    const proj = projects.find(p => p.id === doc.project_id);
    if (!proj) return '—';
    const ou = orgUsers.find(o => o.organization_id === proj.organization_id && o.role === 'owner');
    if (!ou) return '—';
    return users.find(u => u.id === ou.user_id)?.full_name || '—';
  };

  const headers = ['Document Title', 'Type', 'Client', 'Project', 'State', 'Status', 'Generated Date', 'Sent Date', 'Assigned CRM'];
  const csv = [headers.join(','), ...rows.map(d => [
    `"${d.title || ''}"`,
    DOC_TYPE_LABELS[d.type] || d.type || '',
    `"${getClient(d)}"`,
    `"${getProject(d)}"`,
    getState(d),
    STATUS_LABELS[d.status] || d.status || '',
    d.generated_at ? format(new Date(d.generated_at), 'yyyy-MM-dd') : '',
    d.served_at ? format(new Date(d.served_at), 'yyyy-MM-dd') : '',
    `"${getCRM(d)}"`,
  ].join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `compliance-production-${format(new Date(), 'yyyy-MM-dd')}.csv`;
  a.click();
}

export default function ComplianceProductionReport() {
  const [dateRangeKey, setDateRangeKey] = useState('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [clientFilter, setClientFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [crmFilter, setCrmFilter] = useState('all');
  const [groupBy, setGroupBy] = useState('type');
  const [showFilters, setShowFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const { data: allDocuments = [] } = useQuery({ queryKey: ['all-documents-prod'], queryFn: () => base44.entities.Document.list('-generated_at', 5000) });
  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 500) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: orgUsers = [] } = useQuery({ queryKey: ['organization_users'], queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200) });

  const clientOrgs = useMemo(() => organizations.filter(o => o.type === 'client'), [organizations]);
  const internalUsers = useMemo(() => allUsers.filter(u => ['master_admin','admin','crm','researcher','compliance'].includes(u.role)), [allUsers]);
  const projectMap = useMemo(() => Object.fromEntries(allProjects.map(p => [p.id, p])), [allProjects]);
  const orgMap = useMemo(() => Object.fromEntries(organizations.map(o => [o.id, o])), [organizations]);
  const crmByOrg = useMemo(() => {
    const map = {};
    orgUsers.forEach(ou => {
      if (ou.role === 'owner') map[ou.organization_id] = allUsers.find(u => u.id === ou.user_id);
    });
    return map;
  }, [orgUsers, allUsers]);

  const getDocMeta = (doc) => {
    const proj = projectMap[doc.project_id];
    const org = orgMap[doc.organization_id];
    const crm = proj ? crmByOrg[proj.organization_id] : null;
    return { proj, org, crm, state: proj?.state || '—' };
  };

  const { start, end } = useMemo(() => getDateRange(dateRangeKey, customStart, customEnd), [dateRangeKey, customStart, customEnd]);

  // Filter compliance-type documents only
  const COMPLIANCE_TYPES = new Set(['preliminary_notice', 'notice_of_intent', 'mechanics_lien', 'bond_claim', 'lien_release', 'demand_letter']);

  const filtered = useMemo(() => {
    return allDocuments.filter(doc => {
      if (!COMPLIANCE_TYPES.has(doc.type)) return false;

      // Date filter on generated_at
      const dateStr = doc.generated_at || doc.created_date;
      if (dateStr) {
        try {
          const d = new Date(dateStr);
          if (!isWithinInterval(d, { start, end })) return false;
        } catch { return false; }
      } else {
        return false;
      }

      const { proj, org, crm, state } = getDocMeta(doc);
      if (clientFilter !== 'all' && doc.organization_id !== clientFilter) return false;
      if (stateFilter !== 'all' && state !== stateFilter) return false;
      if (typeFilter !== 'all' && doc.type !== typeFilter) return false;
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (crmFilter !== 'all' && crm?.id !== crmFilter) return false;
      if (searchTerm) {
        const s = searchTerm.toLowerCase();
        if (!doc.title?.toLowerCase().includes(s) &&
            !proj?.name?.toLowerCase().includes(s) &&
            !org?.name?.toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [allDocuments, start, end, clientFilter, stateFilter, typeFilter, statusFilter, crmFilter, searchTerm]);

  // Summary metrics
  const metrics = useMemo(() => ({
    total: filtered.length,
    notices: filtered.filter(d => d.type === 'preliminary_notice').length,
    liens: filtered.filter(d => d.type === 'mechanics_lien').length,
    bondClaims: filtered.filter(d => d.type === 'bond_claim').length,
    lienReleases: filtered.filter(d => d.type === 'lien_release').length,
    sent: filtered.filter(d => ['sent','served','recorded','completed'].includes(d.status)).length,
    completed: filtered.filter(d => d.status === 'completed' || d.status === 'recorded').length,
  }), [filtered]);

  // Grouping
  const grouped = useMemo(() => {
    if (groupBy === 'none') return null;
    const groups = {};
    filtered.forEach(doc => {
      const { proj, org, crm, state } = getDocMeta(doc);
      let key = '—';
      if (groupBy === 'type') key = DOC_TYPE_LABELS[doc.type] || doc.type || '—';
      else if (groupBy === 'state') key = state;
      else if (groupBy === 'client') key = org?.name || '—';
      else if (groupBy === 'crm') key = crm?.full_name || crm?.email || 'Unassigned';
      else if (groupBy === 'status') key = STATUS_LABELS[doc.status] || doc.status || '—';
      if (!groups[key]) groups[key] = [];
      groups[key].push(doc);
    });
    return Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
  }, [filtered, groupBy]);

  const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

  const hasFilters = clientFilter !== 'all' || stateFilter !== 'all' || typeFilter !== 'all' || statusFilter !== 'all' || crmFilter !== 'all' || searchTerm;
  const clearFilters = () => { setClientFilter('all'); setStateFilter('all'); setTypeFilter('all'); setStatusFilter('all'); setCrmFilter('all'); setSearchTerm(''); };

  const dateRangeLabel = DATE_RANGES.find(r => r.key === dateRangeKey)?.label || '';

  return (
    <div className="space-y-5">

      {/* Date Range + Group By Controls */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Period:</span>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {DATE_RANGES.filter(r => r.key !== 'custom').map(r => (
              <button
                key={r.key}
                onClick={() => setDateRangeKey(r.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  dateRangeKey === r.key
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                }`}
              >
                {r.label}
              </button>
            ))}
            <button
              onClick={() => setDateRangeKey('custom')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                dateRangeKey === 'custom'
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              Custom
            </button>
          </div>
          {dateRangeKey === 'custom' && (
            <div className="flex items-center gap-2">
              <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="h-8 px-2 text-xs border border-gray-200 rounded-lg" />
              <span className="text-xs text-gray-400">to</span>
              <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="h-8 px-2 text-xs border border-gray-200 rounded-lg" />
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-gray-500">Group by:</span>
            <Select value={groupBy} onValueChange={setGroupBy}>
              <SelectTrigger className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {GROUP_BY_OPTIONS.map(o => <SelectItem key={o.key} value={o.key} className="text-xs">{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-4 lg:grid-cols-7 gap-3">
        <MetricCard label="Total Docs" value={metrics.total} sub={dateRangeLabel} color="blue" />
        <MetricCard label="Notices" value={metrics.notices} color="amber" />
        <MetricCard label="Liens" value={metrics.liens} color="red" />
        <MetricCard label="Bond Claims" value={metrics.bondClaims} color="purple" />
        <MetricCard label="Lien Releases" value={metrics.lienReleases} color="green" />
        <MetricCard label="Sent/Served" value={metrics.sent} color="teal" />
        <MetricCard label="Completed" value={metrics.completed} color="green" />
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="relative flex-1">
            <Input placeholder="Search document, project, or client..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-3 text-sm" />
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(f => !f)} className="gap-1.5 flex-shrink-0">
            <Filter className="w-3.5 h-3.5" />
            Filters
            {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </Button>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-gray-500 flex-shrink-0">
              <X className="w-3.5 h-3.5" /> Clear
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => exportCSV(filtered, allProjects, organizations, allUsers, orgUsers)} className="gap-1.5 flex-shrink-0">
            <Download className="w-3.5 h-3.5" /> Export
          </Button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-gray-100">
            <Select value={clientFilter} onValueChange={setClientFilter}>
              <SelectTrigger className="text-xs h-8"><SelectValue placeholder="All Clients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clients</SelectItem>
                {clientOrgs.map(o => <SelectItem key={o.id} value={o.id} className="text-xs">{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger className="text-xs h-8"><SelectValue placeholder="All States" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {US_STATES.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="text-xs h-8"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="text-xs h-8"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={crmFilter} onValueChange={setCrmFilter}>
              <SelectTrigger className="text-xs h-8"><SelectValue placeholder="All CRM" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All CRM Users</SelectItem>
                {internalUsers.map(u => <SelectItem key={u.id} value={u.id} className="text-xs">{u.full_name || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          <span className="font-semibold text-gray-800">{filtered.length}</span> document{filtered.length !== 1 ? 's' : ''} in period
          {hasFilters && <span className="text-purple-600 ml-1">(filtered)</span>}
        </p>
      </div>

      {/* Grouped Summary */}
      {grouped && grouped.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-1.5">
              <BarChart2 className="w-3.5 h-3.5" /> Summary by {GROUP_BY_OPTIONS.find(o => o.key === groupBy)?.label}
            </p>
          </div>
          <div className="divide-y divide-gray-50">
            {grouped.map(([key, docs]) => {
              const sent = docs.filter(d => ['sent','served','recorded','completed'].includes(d.status)).length;
              const completed = docs.filter(d => ['recorded','completed'].includes(d.status)).length;
              const pct = Math.round((completed / docs.length) * 100);
              return (
                <div key={key} className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50/50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{key}</p>
                  </div>
                  <div className="flex items-center gap-6 text-xs">
                    <div className="text-center">
                      <p className="font-bold text-gray-900 text-base">{docs.length}</p>
                      <p className="text-gray-400">Total</p>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-teal-700 text-base">{sent}</p>
                      <p className="text-gray-400">Sent</p>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-green-700 text-base">{completed}</p>
                      <p className="text-gray-400">Completed</p>
                    </div>
                    <div className="w-24">
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-[10px] text-gray-400 text-right mt-0.5">{pct}% done</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detail Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" /> Document Detail
          </p>
        </div>
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No documents found for selected period and filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {['Document', 'Type', 'Client', 'Project', 'State', 'Status', 'Generated', 'CRM'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.slice(0, 200).map(doc => {
                  const { proj, org, crm, state } = getDocMeta(doc);
                  return (
                    <tr key={doc.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3 max-w-[180px]">
                        <p className="text-xs font-semibold text-gray-800 truncate">{doc.title || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-gray-600 whitespace-nowrap">{DOC_TYPE_LABELS[doc.type] || doc.type || '—'}</span>
                      </td>
                      <td className="px-4 py-3 max-w-[140px]">
                        <p className="text-xs text-gray-700 truncate">{org?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3 max-w-[160px]">
                        <p className="text-xs text-gray-700 truncate">{proj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-semibold text-gray-600">{state}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_COLORS[doc.status] || 'bg-gray-100 text-gray-500'}`}>
                          {STATUS_LABELS[doc.status] || doc.status || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-xs text-gray-500">
                          {doc.generated_at ? format(new Date(doc.generated_at), 'MMM d, yyyy') : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-gray-600">{crm?.full_name || crm?.email || '—'}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length > 200 && (
              <div className="px-4 py-3 border-t border-gray-100 text-xs text-gray-400 text-center">
                Showing 200 of {filtered.length} — export CSV for full list
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}