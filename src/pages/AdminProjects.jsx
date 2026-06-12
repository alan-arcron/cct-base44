import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAgencyScope } from '@/lib/agencyScope';
import { canCreateProject } from '@/lib/rbac';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { createPageUrl } from '@/utils';
import { Search, ChevronRight, Zap, BarChart3, Table, FileArchive } from 'lucide-react';
import BulkDocExportModal from '@/components/admin/BulkDocExportModal';
import ProjectReportingPanel from '@/components/admin/ProjectReportingPanel';
import { format, differenceInDays } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import CreateProjectModal from '@/components/admin/CreateProjectModal';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export default function AdminProjects() {
  const navigate = useNavigate();
  const { agencyId, clientOrgIds, isReady } = useAgencyScope();
  const { user } = useCurrentUser();
  const params = new URLSearchParams(window.location.search);
  const clientFilter = params.get('client');
  const researcherFilter = params.get('researcher');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [workflowFilter, setWorkflowFilter] = useState('all');
  const [clientFilterLocal, setClientFilterLocal] = useState('all');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [foiaFilter, setFoiaFilter] = useState(false);
  const [hideCancelled, setHideCancelled] = useState(true);
  const [activeView, setActiveView] = useState('table');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [showBulkExport, setShowBulkExport] = useState(false);

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 500) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 200) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: allParties = [] } = useQuery({ queryKey: ['parties'], queryFn: () => base44.entities.Party.list('-created_date', 500) });
  const { data: organizationUsers = [] } = useQuery({ queryKey: ['organization_users'], queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200) });

  const getPrimaryCustomerName = (projectId) => {
    const pp = allProjectParties.find(x => x.project_id === projectId && x.is_primary_customer);
    if (!pp) return '—';
    const party = allParties.find(x => x.id === pp.party_id);
    return party?.company_name || '—';
  };

  const getClientName = (orgId) => {
    const org = organizations.find(o => o.id === orgId);
    return org?.name || '—';
  };

  const getCRMForClient = (orgId) => {
    const orgUser = organizationUsers.find(ou => ou.organization_id === orgId && ou.role === 'owner');
    if (!orgUser) return null;
    return allUsers.find(u => u.id === orgUser.user_id);
  };

  const enrichedProjects = allProjects.map(p => {
    const projectDeadlines = deadlines.filter(d => d.project_id === p.id && d.status !== 'completed');
    const nextDeadline = projectDeadlines.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
    let daysLeft = null;
    let isRush = false;
    
    if (nextDeadline) {
      daysLeft = differenceInDays(new Date(nextDeadline.due_date), new Date());
      isRush = daysLeft <= 7;
    }
    
    const crm = getCRMForClient(p.organization_id);
    
    return { ...p, nextDeadline, daysLeft, isRush, crm };
  });

  // Filter to show only projects with valid client organization scoped to this agency
  const validProjects = enrichedProjects.filter(p =>
    p.organization_id && (clientOrgIds.length === 0 || clientOrgIds.includes(p.organization_id))
  );
  
  const filtered = validProjects.filter(p => {
    const matchesClient = !clientFilter || p.organization_id === clientFilter;
    const matchesClientLocal = clientFilterLocal === 'all' || p.organization_id === clientFilterLocal;
    const matchesResearcher = !researcherFilter || p.assigned_researcher === researcherFilter;
    const matchesSearch = !searchTerm || 
      p.job_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.parcel_numbers?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.assigned_researcher_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      getPrimaryCustomerName(p.id)?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      getClientName(p.organization_id)?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesState = stateFilter === 'all' || p.state === stateFilter;
    const matchesWorkflow = workflowFilter === 'all' || p.workflow_status === workflowFilter;
    const matchesFoia = !foiaFilter || p.bond_info_status === 'foia_requested';
    const matchesCancelled = !hideCancelled || p.status !== 'cancelled';
    return matchesClient && matchesClientLocal && matchesResearcher && matchesSearch && matchesStatus && matchesState && matchesWorkflow && matchesFoia && matchesCancelled;
  }).sort((a, b) => {
    if (a.isRush && !b.isRush) return -1;
    if (!a.isRush && b.isRush) return 1;
    return new Date(b.created_date) - new Date(a.created_date);
  });

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(p => p.id)));
  };
  const selectedProjects = filtered.filter(p => selectedIds.has(p.id));
  
  // Calculate orphaned projects (no client assigned)
  const orphanedProjects = enrichedProjects.filter(p => !p.organization_id);
  
  // Only show client orgs belonging to this agency
  const clientOrgs = organizations.filter(o => o.type === 'client' && o.agency_id === agencyId);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">All Projects</h1>
          <p className="text-xs text-gray-400">System-wide operational project visibility</p>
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
      
      <CreateProjectModal open={showCreateProject} onOpenChange={setShowCreateProject} />
      <BulkDocExportModal
        open={showBulkExport}
        onOpenChange={setShowBulkExport}
        selectedProjects={selectedProjects}
        organizations={organizations}
      />

      <div className="p-8 max-w-[1800px]">
        {activeView === 'report' ? (
          <ProjectReportingPanel
            projects={enrichedProjects}
            organizations={organizations}
            deadlines={deadlines}
          />
        ) : (
          <>
        {/* Orphaned Projects Alert */}
        {orphanedProjects.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-amber-700 text-xs font-bold">!</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-900">
                  {orphanedProjects.length} Unassigned Project{orphanedProjects.length > 1 ? 's' : ''}
                </p>
                <p className="text-xs text-amber-700 mt-1">
                  These projects have no client organization assigned and are hidden from workflow queues. Assign them to a client to enable processing.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {orphanedProjects.slice(0, 3).map(p => (
                    <Button
                      key={p.id}
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                      className="text-xs bg-white"
                    >
                      {p.name}
                    </Button>
                  ))}
                  {orphanedProjects.length > 3 && (
                    <span className="text-xs text-amber-600 self-center">+{orphanedProjects.length - 3} more</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={clientFilterLocal} onValueChange={setClientFilterLocal}>
              <SelectTrigger>
                <SelectValue placeholder="Client" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clients</SelectItem>
                {clientOrgs.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="on_hold">On Hold</SelectItem>
              </SelectContent>
            </Select>
            <Select value={workflowFilter} onValueChange={setWorkflowFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Workflow" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Workflows</SelectItem>
                <SelectItem value="research_in_progress">Needs Review</SelectItem>
                <SelectItem value="in_research_queue">In Queue</SelectItem>
                <SelectItem value="in_research">In Research</SelectItem>
                <SelectItem value="pending_team_lead_review">Pending CRM</SelectItem>
                <SelectItem value="ready_for_compliance">Ready</SelectItem>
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
            {canCreateProject(user) && (
              <Button onClick={() => setShowCreateProject(true)} className="bg-purple-600 hover:bg-purple-700 text-white">+ New Project</Button>
            )}
          </div>
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
            <button
              onClick={() => setHideCancelled(h => !h)}
              className={`h-8 px-3 text-xs font-semibold rounded-md border transition-colors ${
                hideCancelled
                  ? 'bg-red-100 text-red-700 border-red-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-red-300 hover:text-red-600'
              }`}
            >
              Hide Cancelled{hideCancelled ? ' ✓' : ''}
            </button>
            <button
              onClick={() => setFoiaFilter(f => !f)}
              className={`h-8 px-3 text-xs font-semibold rounded-md border transition-colors ${
                foiaFilter
                  ? 'bg-orange-100 text-orange-700 border-orange-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'
              }`}
            >
              📋 FOIA Pending — No Response{foiaFilter ? ' ✓' : ''}
            </button>
            {foiaFilter && (
              <button onClick={() => setFoiaFilter(false)} className="text-xs text-gray-400 hover:text-gray-700 underline">Clear</button>
            )}
            {selectedIds.size > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowBulkExport(true)}
                className="ml-auto gap-1.5 text-xs border-purple-300 text-purple-700 hover:bg-purple-50"
              >
                <FileArchive className="w-3.5 h-3.5" />
                Export Docs ({selectedIds.size})
              </Button>
            )}
          </div>
        </div>

        {/* Projects Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
               <tr>
                 <th className="px-3 py-3 w-10">
                   <input
                     type="checkbox"
                     checked={filtered.length > 0 && selectedIds.size === filtered.length}
                     onChange={toggleSelectAll}
                     className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                   />
                 </th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">File / Project</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Client</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Customer</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Assigned CRM</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Researcher</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">State</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Workflow Status</th>
                 <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
               </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(p => (
                  <tr key={p.id} className={`hover:bg-gray-50 ${selectedIds.has(p.id) ? 'bg-purple-50/40' : ''}`}>
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(p.id)}
                        onChange={() => toggleSelect(p.id)}
                        className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {p.isRush && <Zap className="w-3 h-3 text-red-500" />}
                        <ProjectTitle
                          jobNumber={p.job_number}
                          projectName={p.name}
                          onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600">{getClientName(p.organization_id)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600">{getPrimaryCustomerName(p.id)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600">{p.crm?.full_name || p.crm?.email || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600">{p.assigned_researcher_name || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600">{p.state || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      {p.status === 'cancelled' || p.workflow_status === 'mailing_canceled' || p.workflow_status === 'cancelled' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border bg-red-50 text-red-700 border-red-200">
                          Cancelled
                        </span>
                      ) : p.workflow_status ? (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                          p.workflow_status === 'in_research' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                          p.workflow_status === 'pending_crm_review' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                          p.workflow_status === 'client_document_creation' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          p.workflow_status === 'ready_to_mail' ? 'bg-teal-50 text-teal-700 border-teal-200' :
                          p.workflow_status === 'in_compliance' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                          p.workflow_status === 'completed' ? 'bg-green-50 text-green-700 border-green-200' :
                          'bg-gray-100 text-gray-600 border-gray-200'
                        }`}>
                          {p.workflow_status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                      >
                        Open <ChevronRight className="w-3 h-3 ml-0.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
}