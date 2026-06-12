import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Plus, Pencil, Archive, Building2, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const emptyForm = { name: '', address: '', city: '', state: '', zip: '', phone: '', notes: '' };

export default function SubsidiaryManagement({ organization }) {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null); // null = create, else subsidiary record
  const [form, setForm] = useState(emptyForm);

  const { data: subsidiaries = [], isLoading } = useQuery({
    queryKey: ['subsidiaries', organization?.id],
    queryFn: () => base44.entities.Subsidiary.filter({ organization_id: organization.id }),
    enabled: !!organization?.id,
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      if (editing) {
        return base44.entities.Subsidiary.update(editing.id, data);
      }
      return base44.entities.Subsidiary.create({ ...data, organization_id: organization.id, is_active: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subsidiaries', organization?.id] });
      setShowModal(false);
      setEditing(null);
      setForm(emptyForm);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (sub) => base44.entities.Subsidiary.update(sub.id, { is_active: !sub.is_active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['subsidiaries', organization?.id] }),
  });

  const openCreate = () => { setEditing(null); setForm(emptyForm); setShowModal(true); };
  const openEdit = (sub) => { setEditing(sub); setForm({ name: sub.name, address: sub.address || '', city: sub.city || '', state: sub.state || '', zip: sub.zip || '', phone: sub.phone || '', notes: sub.notes || '' }); setShowModal(true); };

  const active = subsidiaries.filter(s => s.is_active !== false);
  const archived = subsidiaries.filter(s => s.is_active === false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">Manage subsidiaries, divisions, or entities under your account. Each can be assigned to projects and users.</p>
        </div>
        <Button onClick={openCreate} className="gap-2 bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]" disabled={!organization}>
          <Plus className="w-4 h-4" /> Add Subsidiary
        </Button>
      </div>

      {!organization && (
        <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
          Save your organization profile first to manage subsidiaries.
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-gray-400">Loading...</p>
      ) : active.length === 0 ? (
        <div className="border border-dashed border-gray-200 rounded-xl p-8 text-center">
          <Building2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-500">No subsidiaries yet</p>
          <p className="text-xs text-gray-400 mt-1">Add subsidiaries or divisions to manage multi-entity projects.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Parent company row */}
          <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <Building2 className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-blue-800">{organization?.name}</p>
                <p className="text-xs text-blue-500">Parent Company</p>
              </div>
            </div>
            <CheckCircle className="w-4 h-4 text-blue-400" />
          </div>

          {/* Subsidiary rows */}
          {active.map(sub => (
            <div key={sub.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
                  <Building2 className="w-4 h-4 text-gray-500" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">{sub.name}</p>
                  {(sub.city || sub.state) && (
                    <p className="text-xs text-gray-400">{[sub.city, sub.state].filter(Boolean).join(', ')}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => openEdit(sub)} className="text-xs px-2.5 py-1 border border-gray-200 rounded-lg text-gray-500 hover:text-gray-800 hover:border-gray-300 flex items-center gap-1">
                  <Pencil className="w-3 h-3" /> Edit
                </button>
                <button onClick={() => archiveMutation.mutate(sub)} className="text-xs px-2.5 py-1 border border-red-200 rounded-lg text-red-500 hover:text-red-700 flex items-center gap-1">
                  <Archive className="w-3 h-3" /> Archive
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <details className="mt-4">
          <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">Show {archived.length} archived</summary>
          <div className="mt-2 space-y-2">
            {archived.map(sub => (
              <div key={sub.id} className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 opacity-60">
                <p className="text-sm text-gray-500">{sub.name} <span className="text-xs">(archived)</span></p>
                <button onClick={() => archiveMutation.mutate(sub)} className="text-xs px-2.5 py-1 border border-gray-200 rounded-lg text-gray-500 hover:text-gray-800">
                  Restore
                </button>
              </div>
            ))}
          </div>
        </details>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Subsidiary' : 'Add Subsidiary'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label>Subsidiary Name *</Label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Western Division, LLC" />
            </div>
            <div>
              <Label>Address</Label>
              <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="City" className="col-span-1" />
              <Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="State" maxLength={2} />
              <Input value={form.zip} onChange={e => setForm({ ...form, zip: e.target.value })} placeholder="ZIP" />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <Label>Notes</Label>
              <Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes..." />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button
                onClick={() => saveMutation.mutate(form)}
                disabled={!form.name || saveMutation.isPending}
                className="bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#0A1628]"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}