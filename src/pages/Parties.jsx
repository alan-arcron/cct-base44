import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Building2, Mail, Phone } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageHeader from '../components/shared/PageHeader';
import DataTable from '../components/shared/DataTable';
import StatusBadge from '../components/shared/StatusBadge';

import { PARTY_ROLES as ROLES } from '@/components/shared/partyRoles';

export default function Parties() {
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState({ company_name: '', contact_name: '', role_on_project: '', email: '', phone: '', city: '', state: '' });
  const queryClient = useQueryClient();

  const { data: parties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 100),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Party.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parties'] });
      setShowDialog(false);
      setForm({ company_name: '', contact_name: '', role_on_project: '', email: '', phone: '', city: '', state: '' });
    },
  });

  const columns = [
    {
      key: 'company_name',
      label: 'Company',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--cct-navy)]/5 flex items-center justify-center flex-shrink-0">
            <Building2 className="w-4 h-4 text-[var(--cct-text-secondary)]" />
          </div>
          <div>
            <p className="font-medium text-[var(--cct-text)]">{row.company_name}</p>
            {row.contact_name && <p className="text-xs text-[var(--cct-text-muted)]">{row.contact_name}</p>}
          </div>
        </div>
      )
    },
    {
      key: 'role_on_project',
      label: 'Role',
      render: (row) => row.role_on_project ? (
        <StatusBadge status={row.role_on_project} customLabel={ROLES.find(r => r.value === row.role_on_project)?.label || row.role_on_project} />
      ) : '—'
    },
    {
      key: 'email',
      label: 'Contact',
      render: (row) => (
        <div className="space-y-0.5">
          {row.email && <p className="text-xs flex items-center gap-1"><Mail className="w-3 h-3 text-[var(--cct-text-muted)]" />{row.email}</p>}
          {row.phone && <p className="text-xs flex items-center gap-1"><Phone className="w-3 h-3 text-[var(--cct-text-muted)]" />{row.phone}</p>}
        </div>
      )
    },
    {
      key: 'trust_score',
      label: 'Trust Score',
      render: (row) => {
        if (!row.trust_score) return <span className="text-[var(--cct-text-muted)]">—</span>;
        const color = row.trust_score >= 70 ? 'text-[var(--cct-success)]' : row.trust_score >= 40 ? 'text-[var(--cct-warning)]' : 'text-[var(--cct-danger)]';
        return <span className={`font-semibold ${color}`}>{row.trust_score}</span>;
      }
    },
  ];

  return (
    <div>
      <PageHeader
        title="Parties"
        subtitle="Companies and contacts across your projects"
        actions={
          <Button onClick={() => setShowDialog(true)} className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)] font-medium">
            <Plus className="w-4 h-4 mr-2" /> Add Party
          </Button>
        }
      />

      <DataTable columns={columns} data={parties} emptyMessage="No parties yet." />

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Party</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <Label>Company Name *</Label>
              <Input value={form.company_name} onChange={e => setForm({ ...form, company_name: e.target.value })} />
            </div>
            <div>
              <Label>Contact Name</Label>
              <Input value={form.contact_name} onChange={e => setForm({ ...form, contact_name: e.target.value })} />
            </div>
            <div>
              <Label>Role</Label>
              <Select value={form.role_on_project} onValueChange={v => setForm({ ...form, role_on_project: v })}>
                <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
              <Button
                onClick={() => createMutation.mutate(form)}
                disabled={!form.company_name || createMutation.isPending}
                className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]"
              >
                Add Party
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}