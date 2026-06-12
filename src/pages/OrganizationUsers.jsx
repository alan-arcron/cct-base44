import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { AlertCircle, Plus, Trash2, Building2, Users } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// ── Role definitions ──────────────────────────────────────────────────────────

const AGENCY_ROLES = [
  { value: 'master_admin', label: 'Master Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'crm', label: 'CRM' },
  { value: 'researcher', label: 'Researcher' },
  { value: 'compliance', label: 'Compliance' },
];

const CLIENT_ROLES = [
  { value: 'owner', label: 'Client Admin' },
  { value: 'staff', label: 'Client User' },
];

const AGENCY_ROLE_VALUES = AGENCY_ROLES.map(r => r.value);
const CLIENT_ROLE_VALUES = CLIENT_ROLES.map(r => r.value);

// Roles that need a supervisor (CRM user)
const ROLES_NEEDING_CRM_SUPERVISOR = ['researcher', 'compliance'];
// Roles that need a supervisor (Client Admin)
const ROLES_NEEDING_CLIENT_SUPERVISOR = ['staff'];

function getUserType(role) {
  if (AGENCY_ROLE_VALUES.includes(role)) return 'agency';
  return 'client';
}

function getRoleLabel(role) {
  return [...AGENCY_ROLES, ...CLIENT_ROLES].find(r => r.value === role)?.label || role;
}

function emptyForm() {
  return {
    user_type: '',
    full_name: '',
    username: '',
    email: '',
    password: '',
    role: '',
    organization_id: '',
    supervisor_id: '',
  };
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function OrganizationUsers() {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [form, setForm] = useState(emptyForm());

  const { data: currentUser } = useQuery({
    queryKey: ['me'],
    queryFn: () => base44.auth.me(),
  });

  // All organizations
  const { data: allOrgs = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list(),
    enabled: !!currentUser,
  });

  const agencyOrg = allOrgs.find(o => o.type === 'agency');
  const clientOrgs = allOrgs.filter(o => o.type === 'client');

  // All users (for supervisor selection)
  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: !!currentUser,
  });

  const crmUsers = allUsers.filter(u => u.role === 'crm');
  const clientAdmins = allUsers.filter(u => u.role === 'owner');

  // Org users
  const { data: orgUsers = [], isLoading } = useQuery({
    queryKey: ['organization-users', currentUser?.primary_organization_id],
    queryFn: async () => {
      if (!currentUser?.primary_organization_id) return [];
      const ous = await base44.entities.OrganizationUser.filter({
        organization_id: currentUser.primary_organization_id,
      });
      const enriched = await Promise.all(
        ous.map(async (ou) => {
          const users = await base44.asServiceRole.entities.User.filter({ id: ou.user_id });
          return { ...ou, user: users[0] };
        })
      );
      return enriched;
    },
    enabled: !!currentUser?.primary_organization_id,
  });

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleUserTypeChange = (type) => {
    setForm(f => ({
      ...f,
      user_type: type,
      role: '',
      organization_id: type === 'agency' ? (agencyOrg?.id || '') : '',
      supervisor_id: '',
    }));
  };

  const handleRoleChange = (role) => {
    setForm(f => ({ ...f, role, supervisor_id: '' }));
  };

  const needsCrmSupervisor = ROLES_NEEDING_CRM_SUPERVISOR.includes(form.role);
  const needsClientSupervisor = ROLES_NEEDING_CLIENT_SUPERVISOR.includes(form.role);
  const roleOptions = form.user_type === 'agency' ? AGENCY_ROLES : form.user_type === 'client' ? CLIENT_ROLES : [];

  const addUserMutation = useMutation({
    mutationFn: async () => {
      if (!form.email || !form.username || !form.password || !form.role || !form.organization_id) {
        throw new Error('Please fill in all required fields');
      }
      if (needsCrmSupervisor && !form.supervisor_id) {
        throw new Error('Please assign a CRM supervisor for this role');
      }
      if (needsClientSupervisor && !form.supervisor_id) {
        throw new Error('Please assign a Client Admin for this user');
      }

      const response = await base44.functions.invoke('authRegister', {
        username: form.username,
        email: form.email,
        password: form.password,
        full_name: form.full_name,
        organization_id: form.organization_id,
        role: form.role,
        supervisor_id: form.supervisor_id || undefined,
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to add user');
      }
    },
    onSuccess: () => {
      setSuccess('User added successfully');
      setShowAddUser(false);
      setForm(emptyForm());
      setTimeout(() => setSuccess(''), 3000);
      queryClient.invalidateQueries({ queryKey: ['organization-users'] });
      queryClient.invalidateQueries({ queryKey: ['all-users-list'] });
    },
    onError: (err) => setError(err.message || 'Failed to add user'),
  });

  const removeUserMutation = useMutation({
    mutationFn: (orgUserId) =>
      base44.entities.OrganizationUser.update(orgUserId, { is_active: false }),
    onSuccess: () => {
      setSuccess('User removed');
      setTimeout(() => setSuccess(''), 3000);
      queryClient.invalidateQueries({ queryKey: ['organization-users'] });
    },
    onError: () => setError('Failed to remove user'),
  });

  const changeRoleMutation = useMutation({
    mutationFn: ({ orgUserId, newRole }) =>
      base44.entities.OrganizationUser.update(orgUserId, { role: newRole }),
    onSuccess: () => {
      setSuccess('Role updated');
      setTimeout(() => setSuccess(''), 3000);
      queryClient.invalidateQueries({ queryKey: ['organization-users'] });
    },
    onError: () => setError('Failed to update role'),
  });

  if (!currentUser) return <div className="p-6 text-center">Loading...</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team Members</h1>
          <p className="text-gray-600 mt-1">Manage users and their organization assignments</p>
        </div>
        <Button onClick={() => { setShowAddUser(true); setForm(emptyForm()); setError(''); }} className="gap-2">
          <Plus className="w-4 h-4" /> Add User
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}
      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">✓ {success}</div>
      )}

      {/* Add User Dialog */}
      <Dialog open={showAddUser} onOpenChange={v => { setShowAddUser(v); if (!v) setError(''); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">

            {/* User Type */}
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">User Type *</Label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'agency', label: 'Agency User', desc: 'Internal platform staff', icon: Building2 },
                  { value: 'client', label: 'Client User', desc: 'External client account', icon: Users },
                ].map(opt => (
                  <label key={opt.value} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    form.user_type === opt.value ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:bg-gray-50'
                  }`}>
                    <input
                      type="radio" name="user_type" value={opt.value}
                      checked={form.user_type === opt.value}
                      onChange={() => handleUserTypeChange(opt.value)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-800">{opt.label}</p>
                      <p className="text-xs text-gray-400">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {form.user_type && (
              <>
                {/* Organization */}
                <div>
                  <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Organization *</Label>
                  {form.user_type === 'agency' ? (
                    <div className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-700">
                      {agencyOrg?.name || 'Agency Organization'}
                    </div>
                  ) : (
                    <Select value={form.organization_id} onValueChange={v => setField('organization_id', v)}>
                      <SelectTrigger><SelectValue placeholder="Select client organization" /></SelectTrigger>
                      <SelectContent>
                        {clientOrgs.map(o => (
                          <SelectItem key={o.id} value={o.id}>
                            {o.name}
                            {o.agency_id && agencyOrg?.id === o.agency_id && (
                              <span className="text-xs text-gray-400 ml-1">· {agencyOrg.name}</span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                {/* Role */}
                <div>
                  <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Role *</Label>
                  <Select value={form.role} onValueChange={handleRoleChange}>
                    <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                    <SelectContent>
                      {roleOptions.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* CRM Supervisor — for Researcher / Compliance */}
                {needsCrmSupervisor && (
                  <div>
                    <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Assigned CRM *</Label>
                    <Select value={form.supervisor_id} onValueChange={v => setField('supervisor_id', v)}>
                      <SelectTrigger><SelectValue placeholder="Select CRM user" /></SelectTrigger>
                      <SelectContent>
                        {crmUsers.length === 0
                          ? <SelectItem value="_none" disabled>No CRM users found</SelectItem>
                          : crmUsers.map(u => <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>)
                        }
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-400 mt-1">Researcher and Compliance users must be linked to a CRM in the same agency.</p>
                  </div>
                )}

                {/* Client Admin — for Client User */}
                {needsClientSupervisor && (
                  <div>
                    <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Client Admin *</Label>
                    <Select value={form.supervisor_id} onValueChange={v => setField('supervisor_id', v)}>
                      <SelectTrigger><SelectValue placeholder="Select Client Admin" /></SelectTrigger>
                      <SelectContent>
                        {clientAdmins.length === 0
                          ? <SelectItem value="_none" disabled>No Client Admins found</SelectItem>
                          : clientAdmins.map(u => <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>)
                        }
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-400 mt-1">Client Users must be tied to a Client Admin.</p>
                  </div>
                )}

                {/* Basic fields */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Full Name</Label>
                    <input
                      type="text" value={form.full_name}
                      onChange={e => setField('full_name', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300"
                      placeholder="Jane Smith"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Username *</Label>
                    <input
                      type="text" value={form.username}
                      onChange={e => setField('username', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300"
                      placeholder="jsmith"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Email *</Label>
                    <input
                      type="email" value={form.email}
                      onChange={e => setField('email', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300"
                      placeholder="jane@example.com"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Password *</Label>
                    <input
                      type="password" value={form.password}
                      onChange={e => setField('password', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowAddUser(false)}>Cancel</Button>
              <Button
                onClick={() => { setError(''); addUserMutation.mutate(); }}
                disabled={addUserMutation.isPending || !form.user_type}
              >
                {addUserMutation.isPending ? 'Adding...' : 'Add User'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Users Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-gray-400">Loading users...</div>
        ) : orgUsers.length === 0 ? (
          <div className="p-10 text-center text-gray-500">No users found. Add your first team member.</div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Email</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Role</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orgUsers.map((ou) => {
                const userRole = ou.user?.role;
                const isClientUser = CLIENT_ROLE_VALUES.includes(userRole);
                const roles = isClientUser ? CLIENT_ROLES : AGENCY_ROLES;

                return (
                  <tr key={ou.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{ou.user?.full_name || '—'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{ou.user?.email}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                        isClientUser ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700'
                      }`}>
                        {isClientUser ? 'Client' : 'Agency'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <Select
                        value={userRole || ''}
                        onValueChange={(newRole) => changeRoleMutation.mutate({ orgUserId: ou.id, newRole })}
                        disabled={changeRoleMutation.isPending}
                      >
                        <SelectTrigger className="w-36 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        ou.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {ou.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => removeUserMutation.mutate(ou.id)}
                        disabled={removeUserMutation.isPending}
                        className="text-red-500 hover:text-red-700 disabled:opacity-40"
                        title="Remove user"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}