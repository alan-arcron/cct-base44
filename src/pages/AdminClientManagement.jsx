import React, { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useAgencyScope } from '@/lib/agencyScope';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Building2, UserCheck, AlertCircle, Search, ChevronRight, LayoutGrid } from 'lucide-react';
import { format } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import CreateClientModal from '@/components/admin/CreateClientModal';

export default function AdminClientManagement() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const { agencyId, isReady } = useAgencyScope();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showCreateClient, setShowCreateClient] = useState(false);

  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 300) });
  const { data: allUsers = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: organizationUsers = [] } = useQuery({ queryKey: ['organization_users'], queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200) });

  const agencyOrgs = organizations.filter(o => o.type === 'agency');

  // Only show clients tied to this agency
  const clients = organizations.filter(o => {
    if (o.type !== 'client') return false;
    return o.agency_id === agencyId;
  });
  const crms = allUsers.filter(u => ['master_admin','admin','crm','researcher','compliance'].includes(u.role));

  const getCRMForClient = (orgId) => {
    const orgUser = organizationUsers.find(ou => ou.organization_id === orgId && ou.role === 'owner');
    if (!orgUser) return null;
    return allUsers.find(u => u.id === orgUser.user_id);
  };

  const assignCRMMutation = useMutation({
    mutationFn: async ({ clientId, crmUserId }) => {
      // Remove existing owner assignment
      const existing = organizationUsers.find(ou => ou.organization_id === clientId && ou.role === 'owner');
      if (existing) {
        await base44.entities.OrganizationUser.delete(existing.id);
      }
      
      // Create new assignment
      await base44.entities.OrganizationUser.create({
        organization_id: clientId,
        user_id: crmUserId,
        role: 'owner',
        is_active: true,
      });

      // Audit log
      const crm = allUsers.find(u => u.id === crmUserId);
      const client = clients.find(c => c.id === clientId);
      await base44.entities.AuditEvent.create({
        entity_type: 'Organization',
        entity_id: clientId,
        action: 'CRM_ASSIGNED',
        user_email: user?.email || 'unknown',
        details: `Assigned CRM ${crm?.full_name || crm?.email} to client ${client?.name} by Admin ${user?.full_name || user?.email}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization_users'] });
    },
  });

  const enrichedClients = clients.map(c => {
    const assignedCRM = getCRMForClient(c.id);
    // FIXED: Count projects WHERE organization_id = client.id (enforcing proper relationship)
    const activeProjects = allProjects.filter(p => p.organization_id === c.id && p.status === 'active');
    const allClientProjects = allProjects.filter(p => p.organization_id === c.id);
    const lastActivity = allClientProjects
      .sort((a, b) => new Date(b.updated_date) - new Date(a.updated_date))[0]?.updated_date;
    
    return {
      ...c,
      assignedCRM,
      activeProjectsCount: activeProjects.length,
      totalProjectsCount: allClientProjects.length,
      lastActivity,
      status: assignedCRM ? 'assigned' : 'unassigned',
    };
  });

  const filtered = enrichedClients.filter(c => {
    const matchesSearch = !searchTerm || c.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const unassignedCount = enrichedClients.filter(c => !c.assignedCRM).length;

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Client Management</h1>
          <p className="text-xs text-gray-400">Manage client-to-CRM assignments and portfolio oversight</p>
        </div>
        <Button size="sm" onClick={() => setShowCreateClient(true)} className="bg-purple-600 hover:bg-purple-700 text-white">
          + New Client
        </Button>
      </div>
      
      <CreateClientModal open={showCreateClient} onOpenChange={setShowCreateClient} />

      <div className="p-8 max-w-[1600px]">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-4 h-4 text-blue-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Clients</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{clients.length}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <UserCheck className="w-4 h-4 text-green-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Assigned</p>
            </div>
            <p className="text-2xl font-bold text-green-700">{clients.length - unassignedCount}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Unassigned</p>
            </div>
            <p className="text-2xl font-bold text-red-700">{unassignedCount}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search clients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Client Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Client Name</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Assigned CRM</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Active Projects</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Modules</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Status</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Last Activity</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4">
                    <button
                      onClick={() => navigate(`/ClientProfile?id=${c.id}`)}
                      className="text-left group"
                    >
                      <p className="text-sm font-semibold text-gray-900 group-hover:text-purple-700 transition-colors">{c.name}</p>
                      {c.city && c.state && (
                        <p className="text-xs text-gray-400">{c.city}, {c.state}</p>
                      )}
                    </button>
                  </td>
                  <td className="px-5 py-4">
                    {c.assignedCRM ? (
                      <div>
                        <p className="text-sm font-medium text-gray-900">{c.assignedCRM.full_name || c.assignedCRM.email}</p>
                        <p className="text-xs text-gray-400">{c.assignedCRM.email}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-red-600 font-medium">Unassigned</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm font-medium text-gray-900">{c.activeProjectsCount}</span>
                    <span className="text-xs text-gray-400 ml-1">/ {c.totalProjectsCount} total</span>
                  </td>
                  <td className="px-5 py-4">
                    {(c.enabled_modules || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {(c.enabled_modules || []).slice(0, 2).map(m => (
                          <span key={m} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 capitalize">{m.replace('_', ' ')}</span>
                        ))}
                        {(c.enabled_modules || []).length > 2 && (
                          <span className="text-[10px] text-gray-400">+{(c.enabled_modules || []).length - 2}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">None</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                      c.status === 'assigned'
                        ? 'bg-green-50 text-green-700 border-green-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}>
                      {c.status === 'assigned' ? 'Assigned' : 'Unassigned'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-500">
                      {c.lastActivity ? format(new Date(c.lastActivity), 'MMM d, yyyy') : '—'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        className="bg-purple-600 hover:bg-purple-700 text-white"
                        onClick={() => navigate(`/ClientProfile?id=${c.id}`)}
                      >
                        Open Profile
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(createPageUrl(`AdminProjects?client=${c.id}`))}
                      >
                        Projects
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