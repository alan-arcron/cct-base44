import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Search, Filter, FolderKanban, Plus, ArrowRight } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import CreateProjectModal from '@/components/admin/CreateProjectModal';
import useCRMScope from '@/hooks/useCRMScope';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const WORKFLOW_STATUSES = [
  { value: 'in_research', label: 'In Research', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'pending_crm_review', label: 'Pending CRM Review', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'client_document_creation', label: 'Client Document Creation', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'ready_to_mail', label: 'Ready to Mail', color: 'bg-teal-50 text-teal-700 border-teal-200' },
  { value: 'mailed', label: 'Mailed', color: 'bg-teal-50 text-teal-800 border-teal-300' },
  { value: 'mailing_canceled', label: 'Mailing Canceled', color: 'bg-red-50 text-red-700 border-red-200' },
  { value: 'in_compliance', label: 'In Compliance', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'pending_client_review', label: 'Pending Client Review', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'compliance_post_signature', label: 'Compliance Post Signature', color: 'bg-indigo-50 text-indigo-800 border-indigo-300' },
  { value: 'submitted_for_recording', label: 'Submitted for Recording', color: 'bg-blue-50 text-blue-800 border-blue-300' },
  { value: 'recording_complete', label: 'Recording Complete', color: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'completed', label: 'Completed', color: 'bg-green-50 text-green-800 border-green-300' },
];
const WORKFLOW_MAP = Object.fromEntries(WORKFLOW_STATUSES.map(s => [s.value, s]));

export default function CRMProjects() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const [searchTerm, setSearchTerm] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [clientFilter, setClientFilter] = useState('all');
  const [projectTypeFilter, setProjectTypeFilter] = useState('all');
  const [workflowFilter, setWorkflowFilter] = useState('all');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [foiaFilter, setFoiaFilter] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const preselectedClient = params.get('client');
  const preselectedWorkflow = params.get('workflow');

  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });

  const { data: allOrganizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { scopedProjects, scopedClientIds, isCRM } = useCRMScope(allProjects);
  const organizations = allOrganizations.filter(o => o.type === 'client');
  // CRM users only see clients tied to their assigned projects
  const projects = scopedProjects;
  const myClientIds = isCRM ? [...scopedClientIds] : organizations.map(c => c.id);

  React.useEffect(() => {
    if (preselectedClient) setClientFilter(preselectedClient);
    if (preselectedWorkflow) setWorkflowFilter(preselectedWorkflow);
  }, [preselectedClient, preselectedWorkflow]);

  const clients = isCRM ? organizations.filter(o => scopedClientIds.has(o.id)) : organizations.filter(o => o.type === 'client');

  const filteredProjects = projects.filter(p => {
    if (searchTerm && !p.name?.toLowerCase().includes(searchTerm.toLowerCase()) && !p.job_number?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    if (stateFilter !== 'all' && p.state !== stateFilter) return false;
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (clientFilter !== 'all' && p.organization_id !== clientFilter) return false;
    if (projectTypeFilter !== 'all' && p.project_type !== projectTypeFilter) return false;
    if (workflowFilter !== 'all' && p.workflow_status !== workflowFilter) return false;
    if (foiaFilter && p.bond_info_status !== 'foia_requested') return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Projects</h1>
          <p className="text-xs text-gray-400">{filteredProjects.length} file{filteredProjects.length !== 1 ? 's' : ''}</p>
        </div>
        <Button size="sm" onClick={() => setShowCreateProject(true)} className="bg-teal-600 hover:bg-teal-700 text-white">
          <Plus className="w-4 h-4 mr-1.5" /> New Project
        </Button>
      </div>

      <CreateProjectModal open={showCreateProject} onOpenChange={setShowCreateProject} />

      <div className="p-8 max-w-[1200px]">
        {/* Search & Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by file # or project name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <Filter className="w-3 h-3" />
              <span>Filters:</span>
            </div>
            <Select value={clientFilter} onValueChange={setClientFilter}>
              <SelectTrigger className="w-48 h-8 text-xs">
                <SelectValue placeholder="All Clients" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clients</SelectItem>
                {clients.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger className="w-28 h-8 text-xs">
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {US_STATES.map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="future">Future</SelectItem>
                <SelectItem value="on_hold">On Hold</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={workflowFilter} onValueChange={setWorkflowFilter}>
              <SelectTrigger className="w-52 h-8 text-xs">
                <SelectValue placeholder="All Workflow Stages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Workflow Stages</SelectItem>
                {WORKFLOW_STATUSES.map(s => (
                  <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              onClick={() => setFoiaFilter(f => !f)}
              className={`h-8 px-3 text-xs font-semibold rounded-md border transition-colors ${
                foiaFilter
                  ? 'bg-orange-100 text-orange-700 border-orange-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-600'
              }`}
            >
              📋 FOIA Pending{foiaFilter ? ' ✓' : ''}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {/* Column Headers */}
          <div className="grid grid-cols-[130px_1fr_220px_200px_80px] px-6 py-3 bg-gray-50 border-b border-gray-200">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">File #</div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Project Name</div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Queue</div>
            <div />
          </div>

          {filteredProjects.length === 0 ? (
            <div className="py-12 text-center">
              <FolderKanban className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400">No projects found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredProjects.map(project => {
                const wf = WORKFLOW_MAP[project.workflow_status];
                return (
                  <div
                    key={project.id}
                    className="grid grid-cols-[130px_1fr_220px_200px_80px] px-6 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer items-center"
                    onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                  >
                    {/* File # */}
                    <div className="font-mono font-bold text-sm text-gray-900 tracking-tight">
                      {project.job_number || <span className="text-gray-300">—</span>}
                    </div>

                    {/* Project Name */}
                    <div className="font-semibold text-sm text-gray-900 truncate pr-4">
                      {project.name}
                    </div>

                    {/* Status — workflow stage badge */}
                    <div>
                      <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-md border ${
                        wf?.color || 'bg-gray-50 text-gray-600 border-gray-300'
                      }`}>
                        {wf?.label || (project.workflow_status ? project.workflow_status.replace(/_/g, ' ') : '—')}
                      </span>
                    </div>

                    {/* Queue — assigned person */}
                    <div className="text-sm text-gray-700 font-medium truncate">
                      {project.assigned_researcher_name || project.assigned_researcher || (
                        <span className="text-gray-300 text-xs font-normal">Unassigned</span>
                      )}
                    </div>

                    {/* Open action */}
                    <div className="flex justify-end">
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(createPageUrl(`ProjectProfile?id=${project.id}`)); }}
                        className="flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-teal-600 transition-colors px-2.5 py-1.5 rounded-lg hover:bg-teal-50 border border-transparent hover:border-teal-200"
                      >
                        Open <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}