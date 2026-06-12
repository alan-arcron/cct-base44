import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAgencyScope } from '@/lib/agencyScope';
import { createPageUrl } from '@/utils';
import { Search, Clock, Zap, ChevronRight } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { canCreateProject } from '@/lib/rbac';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import CreateProjectModal from '@/components/admin/CreateProjectModal';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export default function AdminResearchQueue() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const { clientOrgIds } = useAgencyScope();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [actionLoading, setActionLoading] = useState(null);
  const [showCreateProject, setShowCreateProject] = useState(false);

  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 300) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 200) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: allParties = [] } = useQuery({ queryKey: ['parties'], queryFn: () => base44.entities.Party.list('-created_date', 500) });

  const researchers = allUsers.filter(u => ['master_admin','admin','crm','researcher','compliance'].includes(u.role));

  const queueProjects = allProjects.filter(p =>
    ['research_in_progress', 'in_research_queue', 'in_research'].includes(p.workflow_status) &&
    (clientOrgIds.length === 0 || clientOrgIds.includes(p.organization_id))
  );

  const getPrimaryCustomerName = (projectId) => {
    const pp = allProjectParties.find(x => x.project_id === projectId && x.is_primary_customer);
    if (!pp) return '—';
    const party = allParties.find(x => x.id === pp.party_id);
    return party?.company_name || '—';
  };

  const enrichedProjects = queueProjects.map(p => {
    const projectDeadlines = deadlines.filter(d => d.project_id === p.id && d.status !== 'completed');
    const nextDeadline = projectDeadlines.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
    let daysLeft = null;
    let isRush = false;
    
    if (nextDeadline) {
      daysLeft = differenceInDays(new Date(nextDeadline.due_date), new Date());
      isRush = daysLeft <= 7;
    }
    
    return { ...p, nextDeadline, daysLeft, isRush };
  });

  const filtered = enrichedProjects.filter(p => {
    const matchesSearch = !searchTerm || 
      p.job_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      getPrimaryCustomerName(p.id)?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.workflow_status === statusFilter;
    const matchesState = stateFilter === 'all' || p.state === stateFilter;
    return matchesSearch && matchesStatus && matchesState;
  }).sort((a, b) => {
    if (a.isRush && !b.isRush) return -1;
    if (!a.isRush && b.isRush) return 1;
    return new Date(a.created_date) - new Date(b.created_date);
  });

  const handleAssignResearcher = async (projectId, researcherEmail) => {
    setActionLoading(projectId);
    const researcher = allUsers.find(u => u.email === researcherEmail);
    await base44.entities.Project.update(projectId, {
      assigned_researcher: researcherEmail,
      assigned_researcher_name: researcher?.full_name || researcherEmail,
      assigned_at: new Date().toISOString(),
      workflow_status: 'in_research',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: projectId,
      action: 'RESEARCHER_ASSIGNED',
      user_email: user?.email || 'unknown',
      details: `Assigned researcher ${researcher?.full_name || researcherEmail} by ${user?.full_name || user?.email}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  const handleSendToQueue = async (projectId) => {
    setActionLoading(projectId);
    await base44.entities.Project.update(projectId, { workflow_status: 'in_research_queue' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: projectId,
      action: 'SENT_TO_QUEUE',
      user_email: user?.email || 'unknown',
      details: `Project sent to research queue by Admin ${user?.full_name || user?.email}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Research Queue</h1>
          <p className="text-xs text-gray-400">Intake, assignment, and queue staging oversight</p>
        </div>
        {canCreateProject(user) && (
          <Button size="sm" onClick={() => setShowCreateProject(true)} className="bg-purple-600 hover:bg-purple-700 text-white">
            + New Project
          </Button>
        )}
      </div>
      
      <CreateProjectModal open={showCreateProject} onOpenChange={setShowCreateProject} />

      <div className="p-8 max-w-[1600px]">
        {/* Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by file #, project, customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="research_in_progress">Needs Review</SelectItem>
                <SelectItem value="in_research_queue">In Queue</SelectItem>
                <SelectItem value="in_research">In Research</SelectItem>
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

        {/* Projects Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">File / Project</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Customer</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">State</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Status</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Assigned</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Deadline</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      {p.isRush && <Zap className="w-3 h-3 text-red-500" />}
                      <ProjectTitle
                        jobNumber={p.job_number}
                        projectName={p.name}
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                      />
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm text-gray-600">{getPrimaryCustomerName(p.id)}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm text-gray-600">{p.state || '—'}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                      p.workflow_status === 'research_in_progress' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      p.workflow_status === 'in_research_queue' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-purple-50 text-purple-700 border-purple-200'
                    }`}>
                      {p.workflow_status === 'research_in_progress' ? 'Needs Review' :
                       p.workflow_status === 'in_research_queue' ? 'In Queue' :
                       'In Research'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-600">{p.assigned_researcher_name || 'Unassigned'}</span>
                  </td>
                  <td className="px-5 py-4">
                    {p.nextDeadline ? (
                      <div>
                        <p className="text-xs font-medium text-gray-900">{format(new Date(p.nextDeadline.due_date), 'MMM d')}</p>
                        <p className={`text-[10px] font-semibold ${p.isRush ? 'text-red-600' : 'text-gray-500'}`}>
                          {p.daysLeft}d
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      {p.workflow_status === 'research_in_progress' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSendToQueue(p.id)}
                          disabled={actionLoading === p.id}
                        >
                          Send to Queue
                        </Button>
                      )}
                      {(p.workflow_status === 'in_research_queue' || !p.assigned_researcher) && (
                        <Select 
                          onValueChange={(val) => handleAssignResearcher(p.id, val)}
                          disabled={actionLoading === p.id}
                        >
                          <SelectTrigger className="w-40 h-8 text-xs">
                            <SelectValue placeholder="Assign Researcher" />
                          </SelectTrigger>
                          <SelectContent>
                            {researchers.map(r => (
                              <SelectItem key={r.email} value={r.email} className="text-xs">
                                {r.full_name || r.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                      >
                        Open <ChevronRight className="w-3 h-3 ml-0.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}