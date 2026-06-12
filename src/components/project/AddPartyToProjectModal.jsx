import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PARTY_ROLES, ROLE_LABELS } from '@/components/shared/partyRoles';
import { X, Search } from 'lucide-react';

export default function AddPartyToProjectModal({ project, currentUser, onClose, onAdded }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedParty, setSelectedParty] = useState(null); // existing party
  const [showDropdown, setShowDropdown] = useState(false);

  const [form, setForm] = useState({
    company_name: '',
    contact_name: '',
    role: '',
    is_primary_customer: false,
    address: '',
    city: '',
    state: project.state || '',
    zip: '',
  });

  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 500),
  });

  const filteredParties = searchTerm.length > 1
    ? allParties.filter(p => p.company_name?.toLowerCase().includes(searchTerm.toLowerCase()))
    : [];

  const handleSelectExisting = (party) => {
    setSelectedParty(party);
    setSearchTerm(party.company_name);
    setForm(f => ({
      ...f,
      company_name: party.company_name,
      contact_name: party.contact_name || '',
      address: party.address || '',
      city: party.city || '',
      state: party.state || f.state,
      zip: party.zip || '',
    }));
    setShowDropdown(false);
  };

  const handleClearSelection = () => {
    setSelectedParty(null);
    setSearchTerm('');
    setForm(f => ({ ...f, company_name: '' }));
  };

  const handleSave = async () => {
    if (!form.company_name.trim() || !form.role) return;
    setSaving(true);

    let partyId = selectedParty?.id;

    // Create new party if no existing one selected
    if (!partyId) {
      const newParty = await base44.entities.Party.create({
        company_name: form.company_name.trim(),
        contact_name: form.contact_name.trim() || undefined,
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state.trim() || undefined,
        zip: form.zip.trim() || undefined,
        organization_id: project.organization_id,
      });
      partyId = newParty.id;

      // Save mailing address record
      if (form.address.trim()) {
        await base44.entities.PartyAddress.create({
          party_id: partyId,
          type: 'mailing',
          is_primary: true,
          line1: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          zip: form.zip.trim(),
        });
      }
    } else {
      // Update existing party address if provided
      if (form.address.trim()) {
        await base44.entities.Party.update(partyId, {
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          zip: form.zip.trim(),
        });
      }
    }

    // Link party to project
    await base44.entities.ProjectParty.create({
      project_id: project.id,
      party_id: partyId,
      role_on_project: form.role,
      is_primary_customer: form.is_primary_customer,
      organization_id: project.organization_id,
    });

    // Audit log
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'PARTY_ADDED',
      user_email: currentUser?.email || 'unknown',
      organization_id: project.organization_id,
      details: `Added ${form.company_name} as ${ROLE_LABELS[form.role] || form.role} during research verification`,
    });

    // Invalidate all relevant queries so People & Parties + Compliance update
    queryClient.invalidateQueries({ queryKey: ['project_parties_for_project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all_project_parties'] });
    queryClient.invalidateQueries({ queryKey: ['parties'] });

    setSaving(false);
    onAdded?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-gray-900">Add Party to Project</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3">
          {/* Party search / name */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Company / Party Name *</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                className="w-full pl-8 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200"
                placeholder="Search existing or type new name..."
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  setForm(f => ({ ...f, company_name: e.target.value }));
                  setSelectedParty(null);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
              />
              {selectedParty && (
                <button onClick={handleClearSelection} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {showDropdown && filteredParties.length > 0 && (
                <div className="absolute z-50 w-full mt-1 max-h-44 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg">
                  {filteredParties.slice(0, 20).map(p => (
                    <button key={p.id} onClick={() => handleSelectExisting(p)}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors">
                      <p className="font-medium text-gray-800">{p.company_name}</p>
                      {p.city && <p className="text-xs text-gray-400">{p.city}, {p.state}</p>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedParty && (
              <p className="text-xs text-teal-600 mt-1 font-medium">✓ Linked to existing party record</p>
            )}
          </div>

          {/* Contact name */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Contact Name</label>
            <Input className="h-8 text-sm" value={form.contact_name}
              onChange={e => setForm(f => ({ ...f, contact_name: e.target.value }))}
              placeholder="Contact person (optional)" />
          </div>

          {/* Role */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Project Role *</label>
            <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v }))}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent>
                {PARTY_ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Primary customer toggle */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_primary_customer}
              onChange={e => setForm(f => ({ ...f, is_primary_customer: e.target.checked }))}
              className="rounded" />
            <span className="text-xs font-medium text-gray-700">Mark as Primary Customer (upstream paying party)</span>
          </label>

          {/* Mailing Address */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Mailing Address</label>
            <div className="space-y-1.5">
              <Input className="h-8 text-sm" placeholder="Street address" value={form.address}
                onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
              <div className="grid grid-cols-3 gap-1.5">
                <Input className="h-8 text-sm col-span-1" placeholder="City" value={form.city}
                  onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
                <Input className="h-8 text-sm" placeholder="ST" value={form.state}
                  onChange={e => setForm(f => ({ ...f, state: e.target.value }))} maxLength={2} />
                <Input className="h-8 text-sm" placeholder="ZIP" value={form.zip}
                  onChange={e => setForm(f => ({ ...f, zip: e.target.value }))} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-100">
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button size="sm" onClick={handleSave}
            disabled={saving || !form.company_name.trim() || !form.role}
            className="bg-purple-600 hover:bg-purple-700 text-white">
            {saving ? 'Saving…' : 'Add Party'}
          </Button>
        </div>
      </div>
    </div>
  );
}