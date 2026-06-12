import React, { useState } from 'react';
import { Filter, X, ChevronDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const DATE_PRESETS = [
  { key: 'all', label: 'All Time' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '90d', label: 'Last 90 Days' },
  { key: '6mo', label: 'Last 6 Months' },
  { key: '12mo', label: 'Last 12 Months' },
  { key: 'ytd', label: 'Year to Date' },
];

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export default function ReportingGlobalFilters({ filters, onFilterChange, organizations = [], users = [] }) {
  const [expanded, setExpanded] = useState(false);
  const clients = organizations.filter(o => o.type === 'client');
  const researchers = users.filter(u => ['researcher'].includes(u.role));
  const crmUsers = users.filter(u => ['crm', 'admin', 'master_admin'].includes(u.role));

  const update = (key, value) => {
    onFilterChange({ ...filters, [key]: value === '__all__' ? '' : value });
  };

  const activeCount = Object.values(filters).filter(v => v && v !== '' && v !== 'all').length;

  return (
    <div className="bg-white border border-gray-200 rounded-xl">
      <div className="flex items-center justify-between px-4 py-3">
        <button
          onClick={() => setExpanded(e => !e)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-[#7C3AED] transition-colors"
        >
          <Filter className="w-4 h-4" />
          Filters
          {activeCount > 0 && (
            <span className="bg-[#7C3AED] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{activeCount}</span>
          )}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        <div className="flex items-center gap-2">
          <Select value={filters.dateRange || 'all'} onValueChange={v => update('dateRange', v)}>
            <SelectTrigger className="w-[150px] h-8 text-xs">
              <SelectValue placeholder="Date Range" />
            </SelectTrigger>
            <SelectContent>
              {DATE_PRESETS.map(p => (
                <SelectItem key={p.key} value={p.key} className="text-xs">{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {activeCount > 0 && (
            <Button size="sm" variant="ghost" onClick={() => onFilterChange({})} className="h-8 text-xs text-gray-400 hover:text-red-500">
              <X className="w-3 h-3 mr-1" /> Clear all
            </Button>
          )}
        </div>
      </div>
      {expanded && (
        <div className="border-t border-gray-100 px-4 py-3 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">Client</label>
            <Select value={filters.client || '__all__'} onValueChange={v => update('client', v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All Clients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All Clients</SelectItem>
                {clients.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">State</label>
            <Select value={filters.state || '__all__'} onValueChange={v => update('state', v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All States" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All States</SelectItem>
                {US_STATES.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">Project Type</label>
            <Select value={filters.projectType || '__all__'} onValueChange={v => update('projectType', v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All Types</SelectItem>
                <SelectItem value="private" className="text-xs">Private</SelectItem>
                <SelectItem value="public" className="text-xs">Public</SelectItem>
                <SelectItem value="dot" className="text-xs">DOT</SelectItem>
                <SelectItem value="federal" className="text-xs">Federal</SelectItem>
                <SelectItem value="residential" className="text-xs">Residential</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">Status</label>
            <Select value={filters.status || '__all__'} onValueChange={v => update('status', v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All</SelectItem>
                <SelectItem value="active" className="text-xs">Active</SelectItem>
                <SelectItem value="completed" className="text-xs">Completed</SelectItem>
                <SelectItem value="on_hold" className="text-xs">On Hold</SelectItem>
                <SelectItem value="cancelled" className="text-xs">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">Researcher</label>
            <Select value={filters.researcher || '__all__'} onValueChange={v => update('researcher', v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All</SelectItem>
                {researchers.map(u => <SelectItem key={u.id} value={u.email} className="text-xs">{u.full_name || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-semibold text-gray-400 uppercase mb-1 block">CRM Assigned</label>
            <Select value={filters.crm || '__all__'} onValueChange={v => update('crm', v)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__" className="text-xs">All</SelectItem>
                {crmUsers.map(u => <SelectItem key={u.id} value={u.email} className="text-xs">{u.full_name || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}