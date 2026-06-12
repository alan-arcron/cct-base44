import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export default function CreateClientModal({ open, onOpenChange }) {
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const [form, setForm] = useState({
    name: '',
    contact_name: '',
    email: '',
    phone: '',
    city: '',
    state: '',
    assigned_crm: '',
    agency_id: '',
  });
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);

  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list('-created_date', 200),
  });

  const agencyOrgs = organizations.filter(o => o.type === 'agency');
  const crms = allUsers.filter(u => u.role === 'crm');

  const checkForDuplicates = () => {
    const possibleDuplicates = organizations.filter(o => {
      const nameMatch = o.name?.toLowerCase() === form.name?.toLowerCase();
      const emailMatch = form.email && o.email?.toLowerCase() === form.email?.toLowerCase();
      return nameMatch || emailMatch;
    });

    if (possibleDuplicates.length > 0 && !overrideDuplicate) {
      setDuplicateWarning(possibleDuplicates[0]);
      return true;
    }
    return false;
  };

  const createMutation = useMutation({
    mutationFn: async (data) => {
      // Create client organization
      const org = await base44.entities.Organization.create({
        type: 'client',
        name: data.name,
        phone: data.phone,
        city: data.city,
        state: data.state,
        agency_id: data.agency_id || undefined,
      });

      // Assign CRM if selected
      if (data.assigned_crm) {
        const crmUser = allUsers.find(u => u.email === data.assigned_crm);
        if (crmUser) {
          await base44.entities.OrganizationUser.create({
            organization_id: org.id,
            user_id: crmUser.id,
            role: 'owner',
            is_active: true,
          });

          await base44.entities.AuditEvent.create({
            entity_type: 'Organization',
            entity_id: org.id,
            action: 'CRM_ASSIGNED',
            user_email: user?.email || 'unknown',
            details: `CRM ${crmUser.full_name || crmUser.email} assigned to client ${org.name} by Admin ${user?.full_name || user?.email}`,
          });
        }
      }

      // Audit client creation
      await base44.entities.AuditEvent.create({
        entity_type: 'Organization',
        entity_id: org.id,
        action: 'CLIENT_CREATED',
        user_email: user?.email || 'unknown',
        details: `Client ${org.name} created by ${user?.full_name || user?.email}`,
      });

      return org;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['organization_users'] });
      onOpenChange(false);
      setForm({ name: '', contact_name: '', email: '', phone: '', city: '', state: '', assigned_crm: '', agency_id: '' });
      setDuplicateWarning(null);
      setOverrideDuplicate(false);
    },
  });

  const handleSubmit = () => {
    if (checkForDuplicates()) return;
    createMutation.mutate(form);
  };

  const handleOverride = () => {
    setOverrideDuplicate(true);
    setDuplicateWarning(null);
    createMutation.mutate(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create New Client</DialogTitle>
        </DialogHeader>

        {duplicateWarning && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
            <div className="flex gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-900 mb-1">Possible Duplicate Client Found</p>
                <p className="text-xs text-amber-700 mb-2">
                  A client named "<strong>{duplicateWarning.name}</strong>" already exists in the system.
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      setDuplicateWarning(null);
                    }}
                    className="text-xs"
                  >
                    Use Existing Client
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleOverride}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs"
                  >
                    Continue Creating New
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4 mt-2">
          {/* Agency Association */}
          <div>
            <Label>Agency Organization *</Label>
            <Select value={form.agency_id} onValueChange={v => setForm({ ...form, agency_id: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Select agency" />
              </SelectTrigger>
              <SelectContent>
                {agencyOrgs.map(a => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                    <span className="text-xs text-gray-400 ml-1">· ID: {a.id.slice(0, 8)}...</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-400 mt-1">This client will be exclusively tied to the selected agency.</p>
          </div>

          <div>
            <Label>Client Name *</Label>
            <Input
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="ABC Construction Company"
            />
          </div>

          <div>
            <Label>Primary Contact Name</Label>
            <Input
              value={form.contact_name}
              onChange={e => setForm({ ...form, contact_name: e.target.value })}
              placeholder="John Smith"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="contact@company.com"
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={form.phone}
                onChange={e => setForm({ ...form, phone: e.target.value })}
                placeholder="(555) 123-4567"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>City</Label>
              <Input
                value={form.city}
                onChange={e => setForm({ ...form, city: e.target.value })}
                placeholder="Tampa"
              />
            </div>
            <div>
              <Label>State</Label>
              <Select value={form.state} onValueChange={v => setForm({ ...form, state: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Assign CRM (optional)</Label>
            <Select value={form.assigned_crm} onValueChange={v => setForm({ ...form, assigned_crm: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Leave unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={null}>Unassigned</SelectItem>
                {crms.map(crm => (
                  <SelectItem key={crm.email} value={crm.email}>
                    {crm.full_name || crm.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!form.assigned_crm && (
              <p className="text-xs text-amber-600 mt-1">
                Client will appear in "Unassigned Clients" until CRM is assigned
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={!form.name || createMutation.isPending}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Client'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}