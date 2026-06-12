import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Search, ChevronRight, Building2, Table, BarChart3 } from 'lucide-react';
import PartyReportingPanel from '@/components/admin/PartyReportingPanel';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

export default function AdminParties() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [activeView, setActiveView] = useState('table');

  const { data: allParties = [] } = useQuery({ queryKey: ['parties'], queryFn: () => base44.entities.Party.list('-created_date', 500) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects-for-parties'], queryFn: () => base44.entities.Project.list('-created_date', 500) });

  const activeProjectIds = new Set(allProjects.filter(p => p.status !== 'cancelled').map(p => p.id));

  const enrichedParties = allParties.map(p => {
    const linkedPPs = allProjectParties.filter(pp => pp.party_id === p.id && activeProjectIds.has(pp.project_id));
    const linkedProjectCount = linkedPPs.length;
    const isDirectCustomer = linkedPPs.some(pp => pp.is_primary_customer);
    const client = p.organization_id ? organizations.find(o => o.id === p.organization_id) : null;
    return { ...p, linkedProjectCount, isDirectCustomer, client };
  });

  const filtered = enrichedParties.filter(p => {
    const matchesSearch = !searchTerm ||
      p.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === 'all' || p.role_on_project === typeFilter;
    const matchesState = stateFilter === 'all' || p.state === stateFilter;
    return matchesSearch && matchesType && matchesState;
  });

  const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Parties</h1>
          <p className="text-xs text-gray-400">System-wide party records for support and corrections</p>
        </div>
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
          <button
            onClick={() => setActiveView('table')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeView === 'table' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Table className="w-3.5 h-3.5" /> Table
          </button>
          <button
            onClick={() => setActiveView('report')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeView === 'report' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Reports
          </button>
        </div>
      </div>

      <div className="p-8 max-w-[1600px]">
        {activeView === 'report' ? (
          <PartyReportingPanel
            parties={allParties}
            projectParties={allProjectParties}
            organizations={organizations}
            projects={allProjects}
          />
        ) : (
          <>
        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-4 h-4 text-blue-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Parties</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{allParties.length}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-4 h-4 text-purple-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Owners</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {allParties.filter(p => p.role_on_project === 'owner').length}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-4 h-4 text-teal-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">GCs</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {allParties.filter(p => p.role_on_project === 'general_contractor').length}
            </p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-4 h-4 text-green-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Subs & Suppliers</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {allParties.filter(p => ['subcontractor', 'supplier'].includes(p.role_on_project)).length}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name, email, phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Party Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="owner">Owner</SelectItem>
                <SelectItem value="general_contractor">General Contractor</SelectItem>
                <SelectItem value="subcontractor">Subcontractor</SelectItem>
                <SelectItem value="supplier">Supplier</SelectItem>
                <SelectItem value="surety">Surety</SelectItem>
              </SelectContent>
            </Select>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger>
                <SelectValue placeholder="State" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Parties Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Party Name</th>
                <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Direct Customer</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Associated Client</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">State</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Phone</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Email</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase"># Linked Projects</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4">
                    <p className="text-sm font-semibold text-gray-900">{p.company_name || p.contact_name || '—'}</p>
                    {p.contact_name && p.company_name && (
                      <p className="text-xs text-gray-400">{p.contact_name}</p>
                    )}
                  </td>
                  <td className="px-5 py-4 text-center">
                    {p.isDirectCustomer ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                        Yes
                      </span>
                    ) : (
                      <span className="text-xs text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-600">{p.client?.name || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-600">{p.state || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-600">{p.phone || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-600">{p.email || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs font-medium text-gray-900">{p.linkedProjectCount}</span>
                  </td>
                  <td className="px-5 py-4">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(createPageUrl(`PartyProfile?id=${p.id}`))}
                    >
                      Open <ChevronRight className="w-3 h-3 ml-0.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
          </>
        )}
      </div>
    </div>
  );
}