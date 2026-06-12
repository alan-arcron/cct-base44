import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, ArrowRightLeft, UserMinus } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';

export default function ManageTeamAssignmentModal({ open, onClose, member, currentCRM, allCRMs }) {
  const queryClient = useQueryClient();
  const { user: currentUser } = useCurrentUser();
  const [mode, setMode] = useState(null); // 'transfer' | 'unassign'
  const [selectedCRM, setSelectedCRM] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(null);

  const availableCRMs = allCRMs.filter(c => c.id !== currentCRM.id);

  const roleLabel = {
    researcher: 'Researcher',
    compliance: 'Compliance',
    processing: 'Processing',
  }[member?.role] || member?.role;

  const handleTransfer = async () => {
    if (!selectedCRM) return;
    setSaving(true);
    const newCRM = allCRMs.find(c => c.id === selectedCRM);
    await base44.entities.User.update(member.id, {
      assigned_crm_email: newCRM.email,
      assigned_crm_name: newCRM.full_name || newCRM.email,
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'User',
      entity_id: member.id,
      action: 'TEAM_MEMBER_TRANSFERRED',
      user_email: currentUser?.email || 'unknown',
      details: `${member.full_name || member.email} transferred from CRM ${currentCRM.full_name || currentCRM.email} → ${newCRM.full_name || newCRM.email} by ${currentUser?.full_name || currentUser?.email}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSaving(false);
    setSuccess('transferred');
    setTimeout(() => { setSuccess(null); onClose(); }, 1500);
  };

  const handleUnassign = async () => {
    setSaving(true);
    await base44.entities.User.update(member.id, {
      assigned_crm_email: null,
      assigned_crm_name: null,
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'User',
      entity_id: member.id,
      action: 'TEAM_MEMBER_UNASSIGNED',
      user_email: currentUser?.email || 'unknown',
      details: `${member.full_name || member.email} removed from CRM ${currentCRM.full_name || currentCRM.email} (No Assignment) by ${currentUser?.full_name || currentUser?.email}`,
    });
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSaving(false);
    setSuccess('unassigned');
    setTimeout(() => { setSuccess(null); onClose(); }, 1500);
  };

  const handleClose = () => {
    setMode(null);
    setSelectedCRM('');
    setSuccess(null);
    onClose();
  };

  if (!member) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Team Assignment</DialogTitle>
        </DialogHeader>

        {success ? (
          <div className="py-10 flex flex-col items-center gap-3">
            <CheckCircle2 className="w-10 h-10 text-green-500" />
            <p className="text-sm font-semibold text-gray-700">
              {success === 'transferred' ? 'Team member transferred!' : 'Team member unassigned!'}
            </p>
          </div>
        ) : (
          <>
            {/* Member info */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 space-y-1">
              <p className="text-sm font-semibold text-gray-900">{member.full_name || member.email}</p>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full font-medium">{roleLabel}</span>
                <span>Assigned to: <span className="font-medium text-gray-700">{currentCRM.full_name || currentCRM.email}</span></span>
              </div>
            </div>

            {/* Action selection */}
            <div className="space-y-2">
              <button
                onClick={() => setMode(mode === 'transfer' ? null : 'transfer')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border text-left transition-colors ${
                  mode === 'transfer' ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <ArrowRightLeft className="w-4 h-4 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Transfer to Another CRM</p>
                  <p className={`text-xs ${mode === 'transfer' ? 'text-white/70' : 'text-gray-400'}`}>Move this team member to a different CRM</p>
                </div>
              </button>

              <button
                onClick={() => setMode(mode === 'unassign' ? null : 'unassign')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border text-left transition-colors ${
                  mode === 'unassign' ? 'border-red-600 bg-red-50' : 'border-gray-200 hover:border-red-200 bg-white'
                }`}
              >
                <UserMinus className={`w-4 h-4 flex-shrink-0 ${mode === 'unassign' ? 'text-red-600' : 'text-gray-400'}`} />
                <div>
                  <p className={`text-sm font-semibold ${mode === 'unassign' ? 'text-red-700' : 'text-gray-800'}`}>Remove from this CRM</p>
                  <p className="text-xs text-gray-400">Set to No Assignment</p>
                </div>
              </button>
            </div>

            {/* Transfer CRM selector */}
            {mode === 'transfer' && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Select New CRM</p>
                <Select value={selectedCRM} onValueChange={setSelectedCRM}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a CRM..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCRMs.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.full_name || c.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <Button variant="outline" size="sm" onClick={handleClose}>Cancel</Button>
              {mode === 'transfer' && (
                <Button
                  size="sm"
                  onClick={handleTransfer}
                  disabled={!selectedCRM || saving}
                  className="bg-gray-900 hover:bg-gray-700 text-white"
                >
                  {saving ? 'Transferring...' : 'Transfer'}
                </Button>
              )}
              {mode === 'unassign' && (
                <Button
                  size="sm"
                  onClick={handleUnassign}
                  disabled={saving}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {saving ? 'Removing...' : 'Unassign'}
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}