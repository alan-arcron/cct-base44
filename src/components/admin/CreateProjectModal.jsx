import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { canCreateProject, isMasterAdmin, isAdmin, canonicalRole } from '@/lib/rbac';
import { useAgencyScope } from '@/lib/agencyScope';
import NewProjectIntake from '@/components/intake/NewProjectIntake';

export default function CreateProjectModal({ open, onOpenChange }) {
  const { user } = useCurrentUser();
  const { clientOrgs } = useAgencyScope();
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [showIntake, setShowIntake] = useState(false);

  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { data: organizationUsers = [] } = useQuery({
    queryKey: ['organization_users'],
    queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200),
  });

  // All clients scoped to this agency
  const agencyClients = clientOrgs.length > 0 ? clientOrgs : organizations.filter(o => o.type === 'client');

  // CRM sees only their assigned clients (via OrganizationUser membership)
  const isCRMOnly = canonicalRole(user?.role) === 'crm';
  const visibleClients = isCRMOnly
    ? agencyClients.filter(c => {
        return organizationUsers.some(ou =>
          ou.organization_id === c.id &&
          ou.user_id === user?.id &&
          ou.is_active !== false
        );
      })
    : agencyClients;

  // Block restricted roles — after all hooks
  if (!canCreateProject(user)) return null;

  const handleClose = () => {
    setSelectedOrgId('');
    setShowIntake(false);
    onOpenChange(false);
  };

  // Once org is selected, delegate entirely to NewProjectIntake
  if (showIntake && selectedOrgId) {
    return (
      <NewProjectIntake
        open={true}
        organizationId={selectedOrgId}
        onClose={handleClose}
        onSuccess={handleClose}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Project — Select Client</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <p className="text-sm text-gray-500">Choose which client this project belongs to before continuing with the intake form.</p>
          <div>
            <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
              <SelectTrigger>
                <SelectValue placeholder={visibleClients.length === 0 ? 'No clients available' : 'Select client…'} />
              </SelectTrigger>
              <SelectContent>
                {visibleClients.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isCRMOnly && visibleClients.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">No clients assigned to you. Contact Admin to assign clients.</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              disabled={!selectedOrgId}
              onClick={() => setShowIntake(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              Continue to Intake →
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}