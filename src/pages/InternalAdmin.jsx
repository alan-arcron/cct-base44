import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Users, Plus, Mail, Trash2, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function InternalAdmin() {
  const [showAddClient, setShowAddClient] = useState(false);
  const [showInviteUser, setShowInviteUser] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newClient, setNewClient] = useState({ name: '', email: '' });
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('researcher');
  const queryClient = useQueryClient();

  const { data: organizations = [], isLoading } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      try {
        return await base44.entities.User.list('-created_date', 100);
      } catch {
        return [];
      }
    },
  });

  const createOrgMutation = useMutation({
    mutationFn: async (data) => {
      const org = await base44.entities.Organization.create({ name: data.name });
      // Optionally invite user to the organization
      if (data.email) {
        await base44.users.inviteUser(data.email, 'admin');
      }
      return org;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      setShowAddClient(false);
      setNewClient({ name: '', email: '' });
    },
  });

  const inviteUserMutation = useMutation({
    mutationFn: async (data) => {
      return await base44.users.inviteUser(data.email, data.role);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      setShowInviteUser(false);
      setInviteEmail('');
    },
  });

  const filteredOrgs = organizations.filter(org =>
    org.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const internalUsers = users.filter(u => u.role?.startsWith('internal'));
  const clientUsers = users.filter(u => !u.role?.startsWith('internal'));

  return (
    <div className="min-h-screen bg-[#0A1628]">
      {/* Header */}
      <div className="bg-[#0F1D32] border-b border-[#1E3A5F] px-8 h-14 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-white">System Administration</h1>
        <div className="flex gap-2">
          <Button
            onClick={() => setShowInviteUser(true)}
            size="sm"
            className="bg-purple-600 hover:bg-purple-700 text-white"
          >
            <Mail className="w-3.5 h-3.5 mr-2" />
            Invite Internal User
          </Button>
          <Button
            onClick={() => setShowAddClient(true)}
            size="sm"
            className="bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]"
          >
            <Plus className="w-3.5 h-3.5 mr-2" />
            Add Client
          </Button>
        </div>
      </div>

      <div className="p-8">
        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-[#0F1D32] border border-[#1E3A5F] rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#2DD4BF]/10 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-[#2DD4BF]" />
              </div>
              <div>
                <div className="text-2xl font-bold text-white">{organizations.length}</div>
                <div className="text-xs text-gray-400">Total Clients</div>
              </div>
            </div>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3A5F] rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <div className="text-2xl font-bold text-white">{internalUsers.length}</div>
                <div className="text-xs text-gray-400">Internal Users</div>
              </div>
            </div>
          </div>
          <div className="bg-[#0F1D32] border border-[#1E3A5F] rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <div className="text-2xl font-bold text-white">{clientUsers.length}</div>
                <div className="text-xs text-gray-400">Client Users</div>
              </div>
            </div>
          </div>
        </div>

        {/* Client Organizations Table */}
        <div className="bg-[#0F1D32] border border-[#1E3A5F] rounded-lg">
          <div className="px-6 py-4 border-b border-[#1E3A5F]">
            <h2 className="text-sm font-semibold text-gray-300 mb-4">Client Organizations</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <Input
                placeholder="Search clients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-[#0A1628] border-[#1E3A5F] text-gray-300"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#1E3A5F]">
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Location</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Contact</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Created</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrgs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-sm text-gray-500">
                      {searchTerm ? 'No clients found' : 'No clients yet'}
                    </td>
                  </tr>
                ) : (
                  filteredOrgs.map((org) => (
                    <tr key={org.id} className="border-b border-[#1E3A5F] hover:bg-[#162640] transition-colors">
                      <td className="px-6 py-4 text-sm text-gray-300 font-medium">{org.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {org.city && org.state ? `${org.city}, ${org.state}` : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-400">{org.phone || '—'}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {org.created_date ? new Date(org.created_date).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Internal Users Section */}
        <div className="bg-[#0F1D32] border border-[#1E3A5F] rounded-lg mt-8">
          <div className="px-6 py-4 border-b border-[#1E3A5F]">
            <h2 className="text-sm font-semibold text-gray-300">Internal Team Members</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#1E3A5F]">
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase">Status</th>
                </tr>
              </thead>
              <tbody>
                {internalUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-sm text-gray-500">
                      No internal users yet. Click "Invite Internal User" to add team members.
                    </td>
                  </tr>
                ) : (
                  internalUsers.map((user) => (
                    <tr key={user.id} className="border-b border-[#1E3A5F] hover:bg-[#162640] transition-colors">
                      <td className="px-6 py-4 text-sm text-gray-300">{user.full_name}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">{user.email}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20">
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          user.is_active 
                            ? 'bg-green-500/10 text-green-400 border border-green-500/20' 
                            : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
                        }`}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Client Dialog */}
      <Dialog open={showAddClient} onOpenChange={setShowAddClient}>
        <DialogContent className="bg-[#0F1D32] border-[#1E3A5F]">
          <DialogHeader>
            <DialogTitle className="text-white">Add New Client Organization</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <label className="text-xs font-medium text-gray-400 mb-1.5 block">Organization Name</label>
              <Input
                value={newClient.name}
                onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                placeholder="e.g., ABC Construction"
                className="bg-[#0A1628] border-[#1E3A5F] text-gray-300"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-400 mb-1.5 block">Admin Email (optional)</label>
              <Input
                type="email"
                value={newClient.email}
                onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                placeholder="admin@company.com"
                className="bg-[#0A1628] border-[#1E3A5F] text-gray-300"
              />
              <p className="text-xs text-gray-500 mt-1">If provided, an invitation will be sent to this email</p>
            </div>
            <div className="flex gap-2 pt-4">
              <Button
                onClick={() => setShowAddClient(false)}
                variant="outline"
                className="flex-1 border-[#1E3A5F] text-gray-400"
              >
                Cancel
              </Button>
              <Button
                onClick={() => createOrgMutation.mutate(newClient)}
                disabled={!newClient.name || createOrgMutation.isPending}
                className="flex-1 bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]"
              >
                {createOrgMutation.isPending ? 'Creating...' : 'Create Client'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Invite Internal User Dialog */}
      <Dialog open={showInviteUser} onOpenChange={setShowInviteUser}>
        <DialogContent className="bg-[#0F1D32] border-[#1E3A5F]">
          <DialogHeader>
            <DialogTitle className="text-white">Invite Internal Team Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <label className="text-xs font-medium text-gray-400 mb-1.5 block">Email Address</label>
              <Input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="btaylor@lienguard.us"
                className="bg-[#0A1628] border-[#1E3A5F] text-gray-300"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-400 mb-1.5 block">Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A1628] border border-[#1E3A5F] rounded-md text-gray-300 text-sm"
              >
                <optgroup label="── Agency / Internal Roles ──">
                  <option value="master_admin">Master Admin — Full visibility, assigns roles</option>
                  <option value="admin">Admin (Operations) — Queue, assign, correct data</option>
                  <option value="crm">CRM / Team Lead — Client mgmt, final approval</option>
                  <option value="researcher">Researcher — Research assigned projects only</option>
                </optgroup>
                <optgroup label="── Client Roles ──">
                  <option value="client_admin">Client Admin — Full company account access</option>
                  <option value="client_user">Client User — View &amp; data entry only</option>
                </optgroup>
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Agency roles have cross-client access. Client roles are scoped to their organization only.
              </p>
            </div>
            <div className="flex gap-2 pt-4">
              <Button
                onClick={() => setShowInviteUser(false)}
                variant="outline"
                className="flex-1 border-[#1E3A5F] text-gray-400"
              >
                Cancel
              </Button>
              <Button
                onClick={() => inviteUserMutation.mutate({ email: inviteEmail, role: inviteRole })}
                disabled={!inviteEmail || inviteUserMutation.isPending}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
              >
                {inviteUserMutation.isPending ? 'Sending...' : 'Send Invitation'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}