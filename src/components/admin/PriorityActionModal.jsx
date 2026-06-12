import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { CheckCircle2, X } from 'lucide-react';

/**
 * actionType: 'assign_crm' | 'assign_team' | 'assign_file'
 * 
 * assign_crm:  assign a CRM user to a client org
 *   entityData: { orgId, orgName }
 * 
 * assign_team: assign a CRM/team-lead to a staff member
 *   entityData: { userId, userName, userEmail, userRole }
 *
 * assign_file: assign a researcher to a project
 *   entityData: { projectId, projectName }
 */
export default function PriorityActionModal({ open, onClose, onDismiss, actionType, entityData, allUsers }) {
  const queryClient = useQueryClient();
  const [selectedValue, setSelectedValue] = useState('');
  const [dismissReason, setDismissReason] = useState('');
  const [showDismissConfirm, setShowDismissConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const crms = allUsers.filter(u => u.role === 'crm');
  const researchers = allUsers.filter(u => u.role === 'researcher');

  const handleSave = async () => {
    if (!selectedValue) return;
    setSaving(true);
    try {
      if (actionType === 'assign_crm') {
        // Find existing owner for this org and remove, then add new
        const existing = await base44.entities.OrganizationUser.filter({ organization_id: entityData.orgId, role: 'owner' });
        for (const ou of existing) {
          await base44.entities.OrganizationUser.delete(ou.id);
        }
        const crmUser = allUsers.find(u => u.id === selectedValue);
        await base44.entities.OrganizationUser.create({
          organization_id: entityData.orgId,
          user_id: selectedValue,
          role: 'owner',
          is_active: true,
        });
        await base44.entities.AuditEvent.create({
          action: 'CRM_ASSIGNED',
          entity_type: 'Organization',
          entity_id: entityData.orgId,
          details: `CRM ${crmUser?.full_name || crmUser?.email} assigned to ${entityData.orgName} via dashboard quick action`,
        });
      }

      if (actionType === 'assign_team') {
        const crmUser = allUsers.find(u => u.id === selectedValue);
        await base44.auth.updateMe ? null : null; // not applicable — we update the target user
        // We update the staff user's record
        await base44.entities.User.update(entityData.userId, {
          assigned_crm_email: crmUser?.email,
          assigned_crm_name: crmUser?.full_name || crmUser?.email,
        });
        await base44.entities.AuditEvent.create({
          action: 'TEAM_ASSIGNED',
          entity_type: 'User',
          entity_id: entityData.userId,
          details: `${entityData.userName} assigned to CRM team ${crmUser?.full_name || crmUser?.email} via dashboard quick action`,
        });
      }

      if (actionType === 'assign_file') {
        const researcher = allUsers.find(u => u.id === selectedValue);
        await base44.entities.Project.update(entityData.projectId, {
          assigned_researcher: researcher?.email,
          assigned_researcher_name: researcher?.full_name || researcher?.email,
          assigned_at: new Date().toISOString(),
          workflow_status: 'in_research',
        });
        await base44.entities.AuditEvent.create({
          action: 'RESEARCHER_ASSIGNED',
          entity_type: 'Project',
          entity_id: entityData.projectId,
          details: `Researcher ${researcher?.full_name || researcher?.email} assigned to ${entityData.projectName} via dashboard quick action`,
        });
      }

      queryClient.invalidateQueries({ queryKey: ['all-projects'] });
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['organization_users'] });
      setSuccess(true);
      setTimeout(() => {
        onDismiss(); // remove from priorities
        onClose();
        setSuccess(false);
        setSelectedValue('');
      }, 1200);
    } finally {
      setSaving(false);
    }
  };

  const handleDismiss = async () => {
    await base44.entities.AuditEvent.create({
      action: 'PRIORITY_DISMISSED',
      entity_type: entityData?.orgId ? 'Organization' : entityData?.userId ? 'User' : 'Project',
      entity_id: entityData?.orgId || entityData?.userId || entityData?.projectId || '',
      details: `Priority action dismissed by admin${dismissReason ? ': ' + dismissReason : ''}`,
    });
    onDismiss();
    onClose();
    setShowDismissConfirm(false);
    setDismissReason('');
  };

  const handleClose = () => {
    if (saving) return;
    onClose();
    setSelectedValue('');
    setShowDismissConfirm(false);
    setDismissReason('');
    setSuccess(false);
  };

  const title = {
    assign_crm: 'Assign CRM to Client',
    assign_team: 'Assign Team to Staff Member',
    assign_file: 'Assign Researcher to File',
  }[actionType] || 'Assign';

  const options = actionType === 'assign_file' ? researchers : crms;
  const selectLabel = actionType === 'assign_file' ? 'Select Researcher' : 'Select CRM / Team Lead';

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
        </DialogHeader>

        {success ? (
          <div className="flex flex-col items-center py-6 gap-3">
            <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-sm font-semibold text-gray-800">Assignment saved successfully</p>
          </div>
        ) : showDismissConfirm ? (
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-600">Optionally, provide a reason for dismissing this priority item:</p>
            <textarea
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none h-20 focus:outline-none focus:ring-1 focus:ring-gray-300"
              placeholder="Reason for dismissal (optional)..."
              value={dismissReason}
              onChange={e => setDismissReason(e.target.value)}
            />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowDismissConfirm(false)}>Back</Button>
              <Button size="sm" variant="destructive" onClick={handleDismiss}>Confirm Dismiss</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {/* Entity info */}
            <div className="bg-gray-50 rounded-lg px-4 py-3 space-y-1.5">
              {actionType === 'assign_team' && (
                <>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Staff Member</span>
                    <span className="font-semibold text-gray-800">{entityData?.userName}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Role</span>
                    <span className="font-medium capitalize text-gray-700">{entityData?.userRole}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Current Team</span>
                    <span className={`font-medium ${entityData?.currentTeam ? 'text-gray-700' : 'text-red-500'}`}>
                      {entityData?.currentTeam || 'Unassigned'}
                    </span>
                  </div>
                </>
              )}
              {actionType === 'assign_crm' && (
                <>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Client</span>
                    <span className="font-semibold text-gray-800">{entityData?.orgName}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Current CRM</span>
                    <span className="font-medium text-red-500">Unassigned</span>
                  </div>
                </>
              )}
              {actionType === 'assign_file' && (
                <>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Project</span>
                    <span className="font-semibold text-gray-800 truncate max-w-[200px]">{entityData?.projectName}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Current Researcher</span>
                    <span className="font-medium text-red-500">Unassigned</span>
                  </div>
                </>
              )}
            </div>

            {/* Select */}
            <div>
              <Label className="text-xs font-semibold text-gray-600 mb-1.5 block">{selectLabel}</Label>
              {options.length === 0 ? (
                <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  No {actionType === 'assign_file' ? 'researchers' : 'CRM users'} available. Create one first.
                </p>
              ) : (
                <Select value={selectedValue} onValueChange={setSelectedValue}>
                  <SelectTrigger>
                    <SelectValue placeholder={`Choose ${actionType === 'assign_file' ? 'a researcher' : 'a CRM'}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        <span className="font-medium">{u.full_name || u.email}</span>
                        <span className="text-gray-400 ml-1 text-xs">{u.email}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <button
                onClick={() => setShowDismissConfirm(true)}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors font-medium"
              >
                Dismiss Action Item
              </button>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleClose}>Cancel</Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={!selectedValue || saving || options.length === 0}
                  className="bg-gray-900 hover:bg-gray-700 text-white"
                >
                  {saving ? 'Saving...' : 'Save Assignment'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}