import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAgencyScope } from '@/lib/agencyScope';
import { createPageUrl } from '@/utils';
import { Building2, FolderKanban, Users, Search, Plus, ChevronRight, AlertTriangle, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import CreateProjectModal from '@/components/admin/CreateProjectModal';
import useCRMScope from '@/hooks/useCRMScope';

export default function CRMClients() {
  const navigate = useNavigate();
  const { agencyId, clientOrgIds } = useAgencyScope();
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateProject, setShowCreateProject] = useState(false);

  const { data: allOrganizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { data: allProjectsRaw = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });

  const { scopedProjects, scopedClientIds, isCRM } = useCRMScope(allProjectsRaw);
  const projects = scopedProjects;

  // CRM sees only clients tied to their assigned projects/clients
  // For CRM users: use scopedClientIds (from OrganizationUser + assigned_crm_email)
  // For non-CRM: show all clients in the agency
  const organizations = allOrganizations.filter(o => {
    if (o.type !== 'client') return false;
    // Agency filter: only if agencyId resolved, otherwise skip (don't block)
    if (agencyId && o.agency_id && o.agency_id !== agencyId) return false;
    if (isCRM) return scopedClientIds.has(o.id);
    return true;
  });

  // DEBUG: temporary console output for CRM scope diagnosis
  if (isCRM) {
    console.log('[CRM_CLIENTS_DEBUG]', {
      agencyId,
      totalOrgs: allOrganizations.length,
      clientOrgs: allOrganizations.filter(o => o.type === 'client').length,
      scopedClientIds: [...scopedClientIds],
      filteredOrgs: organizations.length,
      filteredOrgNames: organizations.map(o => o.name),
    });
  }

  const { data: allProjectParties = [] } = useQuery({
    queryKey: ['all_project_parties'],
    queryFn: () => base44.entities.ProjectParty.list('-created_date', 500),
  });

  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 500),
  });

  const { data: allDeadlines = [] } = useQuery({
    queryKey: ['all-deadlines'],
    queryFn: () => base44.entities.Deadline.list('-due_date', 200),
  });

  // Filter clients
  const filteredClients = organizations.filter(org => !searchTerm || org.name?.toLowerCase().includes(searchTerm.toLowerCase()));

  const getClientStats = (clientId) => {
    const clientProjects = projects.filter(p => p.organization_id === clientId);
    const activeProjects = clientProjects.filter(p => p.status === 'active').length;
    const projectIds = clientProjects.map(p => p.id);

    const customerPartyIds = new Set(
      allProjectParties
        .filter(pp => projectIds.includes(pp.project_id) && pp.is_primary_customer)
        .map(pp => pp.party_id)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdueDeadlines = allDeadlines.filter(d =>
      projectIds.includes(d.project_id) &&
      d.status !== 'completed' && d.status !== 'waived' &&
      new Date(d.due_date) < today
    ).length;

    const escalations = clientProjects.filter(p => p.workflow_status === 'pending_crm_review').length;

    return {
      totalProjects: clientProjects.length,
      activeProjects,
      customerCount: customerPartyIds.size,
      overdueDeadlines,
      escalations,
    };
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">My Clients</h1>
          <p className="text-xs text-gray-400">Assigned client organizations</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search clients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-56"
            />
          </div>
          <Button size="sm" onClick={() => setShowCreateProject(true)} className="bg-teal-600 hover:bg-teal-700 text-white">
            <Plus className="w-4 h-4 mr-1.5" /> New Project
          </Button>
        </div>
      </div>
      
      <CreateProjectModal open={showCreateProject} onOpenChange={setShowCreateProject} />

      <div className="p-8 max-w-[1400px]">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{filteredClients.length}</p>
                <p className="text-xs text-gray-400">My Clients</p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                <FolderKanban className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {filteredClients.reduce((sum, c) => sum + getClientStats(c.id).activeProjects, 0)}
                </p>
                <p className="text-xs text-gray-400">Active Projects</p>
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {filteredClients.reduce((sum, c) => sum + getClientStats(c.id).customerCount, 0)}
                </p>
                <p className="text-xs text-gray-400">Total Customers</p>
              </div>
            </div>
          </div>
        </div>

        {/* Client List */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 px-5 py-2 bg-gray-50 border-b border-gray-100 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
            <div className="col-span-5">Client</div>
            <div className="col-span-2 text-center">Active Projects</div>
            <div className="col-span-2 text-center">Customers</div>
            <div className="col-span-3 text-center">Alerts</div>
          </div>
          {filteredClients.length === 0 ? (
            <div className="py-12 text-center">
              <Building2 className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400">No clients found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredClients.map(client => {
                const stats = getClientStats(client.id);
                return (
                  <div
                    key={client.id}
                    className="w-full grid grid-cols-12 px-5 py-3.5 hover:bg-gray-50 transition-colors items-center cursor-pointer"
                    onClick={() => navigate(createPageUrl(`ClientProfile?id=${client.id}`))}
                  >
                    {/* Client name + location */}
                    <div className="col-span-5 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-4 h-4 text-teal-600" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{client.name}</p>
                        {(client.city || client.state) && (
                          <p className="text-xs text-gray-400">{[client.city, client.state].filter(Boolean).join(', ')}</p>
                        )}
                      </div>
                    </div>

                    {/* Active projects */}
                    <div className="col-span-2 text-center">
                      <span className={`inline-flex items-center justify-center min-w-[28px] h-6 px-2 rounded-full text-xs font-bold ${
                        stats.activeProjects > 0 ? 'bg-teal-50 text-teal-700' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {stats.activeProjects}
                      </span>
                      <p className="text-[10px] text-gray-400 mt-0.5">{stats.totalProjects} total</p>
                    </div>

                    {/* Customers */}
                    <div className="col-span-2 text-center">
                      <span className="text-sm font-semibold text-gray-700">{stats.customerCount}</span>
                    </div>

                    {/* Alerts + Actions */}
                    <div className="col-span-3 flex items-center justify-end gap-2">
                      {stats.escalations > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                          <AlertTriangle className="w-2.5 h-2.5" /> {stats.escalations} CRM
                        </span>
                      )}
                      {stats.overdueDeadlines > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                          <Clock className="w-2.5 h-2.5" /> {stats.overdueDeadlines} overdue
                        </span>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(createPageUrl(`CRMProjects?client=${client.id}`)); }}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded-lg border border-gray-200 text-gray-500 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200 transition-colors flex items-center gap-1 ml-1"
                      >
                        <FolderKanban className="w-3 h-3" /> Projects
                      </button>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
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