import React, { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Users, CheckCircle2 } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';

const ACTIVE_RESEARCH = ['research_in_progress', 'in_research_queue', 'in_research', 'pending_team_lead_review'];

const ROLE_GROUPS = [
  { label: 'Researchers', roles: ['researcher'], color: 'bg-purple-50 text-purple-700' },
  { label: 'Compliance', roles: ['compliance'], color: 'bg-blue-50 text-blue-700' },
  { label: 'Processing', roles: ['processing'], color: 'bg-indigo-50 text-indigo-700' },
];

export default function AssignCRMTeamModal({ open, onClose, onDismiss, crmUser, allUsers, allProjects }) {
  const queryClient = useQueryClient();
  const { user: currentUser } = useCurrentUser();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const assignableUsers = useMemo(() => {
    return allUsers.filter(u =>
      ['researcher', 'compliance', 'processing'].includes(u.role) &&
      u.id !== crmUser?.id
    );
  }, [allUsers, crmUser]);

  const filteredUsers = useMemo(() => {
    if (!search) return assignableUsers;
    const q = search.toLowerCase();
    return assignableUsers.filter(u =>
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  }, [assignableUsers, search]);

  const getActiveFiles = (userEmail) =>
    allProjects.filter(p => p.assigned_researcher === userEmail && ACTIVE_RESEARCH.includes(p.workflow_status)).length;

  const toggleUser = (userId) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  };

  const handleSave = async () => {
    if (selected.size === 0) return;
    setSaving(true);
    const updates = [];
    for (const userId of selected) {
      const u = allUsers.find(x => x.id === userId);
      if (!u) continue;
      updates.push(
        base44.entities.User.update(userId, {
          assigned_crm_email: crmUser.email,
          assigned_crm_name: crmUser.full_name || crmUser.email,
        })
      );
    }
    updates.push(
      base44.entities.AuditEvent.create({
        entity_type: 'User',
        entity_id: crmUser.id,
        action: 'CRM_TEAM_ASSIGNED',
        user_email: currentUser?.email || 'unknown',
        details: `Admin ${currentUser?.full_name || currentUser?.email} assigned ${selected.size} team member(s) to CRM ${crmUser.full_name || crmUser.email}`,
      })
    );
    await Promise.all(updates);
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSaving(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      onClose();
    }, 1500);
  };

  const handleDismiss = async () => {
    await base44.entities.AuditEvent.create({
      entity_type: 'User',
      entity_id: crmUser?.id,
      action: 'PRIORITY_DISMISSED',
      user_email: currentUser?.email || 'unknown',
      details: `Admin dismissed "CRM has no team members" priority for ${crmUser?.full_name || crmUser?.email}`,
    });
    onDismiss();
    onClose();
  };

  if (!crmUser) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-4 h-4 text-gray-500" />
            Assign Team to {crmUser.full_name || crmUser.email}
          </DialogTitle>
        </DialogHeader>

        {success ? (
          <div className="py-10 flex flex-col items-center gap-3">
            <CheckCircle2 className="w-10 h-10 text-green-500" />
            <p className="text-sm font-semibold text-gray-700">Team assigned successfully!</p>
          </div>
        ) : (
          <>
            {/* CRM info */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm">
              <p className="font-semibold text-amber-800">{crmUser.full_name || crmUser.email}</p>
              <p className="text-amber-600 text-xs mt-0.5">No team members currently assigned</p>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <Input
                placeholder="Search by name..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>

            {/* User list grouped by role */}
            <div className="max-h-72 overflow-y-auto space-y-3 -mx-1 px-1">
              {ROLE_GROUPS.map(group => {
                const groupUsers = filteredUsers.filter(u => group.roles.includes(u.role));
                if (groupUsers.length === 0) return null;
                return (
                  <div key={group.label}>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{group.label}</p>
                    <div className="space-y-1">
                      {groupUsers.map(u => {
                        const isSelected = selected.has(u.id);
                        const activeFiles = getActiveFiles(u.email);
                        const alreadyAssigned = u.assigned_crm_email === crmUser.email;
                        return (
                          <button
                            key={u.id}
                            onClick={() => !alreadyAssigned && toggleUser(u.id)}
                            disabled={alreadyAssigned}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors ${
                              alreadyAssigned
                                ? 'bg-gray-50 border-gray-100 opacity-50 cursor-not-allowed'
                                : isSelected
                                ? 'bg-gray-900 border-gray-900 text-white'
                                : 'bg-white border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${isSelected ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                {(u.full_name || u.email || '?')[0].toUpperCase()}
                              </div>
                              <div>
                                <p className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-gray-800'}`}>
                                  {u.full_name || u.email}
                                  {alreadyAssigned && <span className="ml-1 text-[10px] text-gray-400">(already assigned)</span>}
                                </p>
                                <p className={`text-[10px] ${isSelected ? 'text-white/70' : 'text-gray-400'}`}>{u.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                isSelected ? 'bg-white/20 text-white' :
                                activeFiles >= 10 ? 'bg-red-50 text-red-600' :
                                activeFiles >= 5 ? 'bg-amber-50 text-amber-600' :
                                'bg-gray-50 text-gray-500'
                              }`}>
                                {activeFiles} active
                              </span>
                              {isSelected && <CheckCircle2 className="w-4 h-4 text-white" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {filteredUsers.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No users found</p>
              )}
            </div>

            {selected.size > 0 && (
              <p className="text-xs text-gray-500 text-center">{selected.size} user{selected.size !== 1 ? 's' : ''} selected</p>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <button
                onClick={handleDismiss}
                className="text-xs text-gray-400 hover:text-gray-600 underline underline-offset-2"
              >
                Dismiss Action Item
              </button>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={selected.size === 0 || saving}
                  className="bg-gray-900 hover:bg-gray-700 text-white"
                >
                  {saving ? 'Saving...' : 'Save Assignments'}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}