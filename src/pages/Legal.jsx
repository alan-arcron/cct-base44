import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Scale, Plus, UserCheck, FileText, Clock } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from 'date-fns';
import PageHeader from '../components/shared/PageHeader';
import StatCard from '../components/shared/StatCard';
import DataTable from '../components/shared/DataTable';
import StatusBadge from '../components/shared/StatusBadge';

const STATUS_LABELS = {
  pre_legal: 'Pre-Legal',
  attorney_assigned: 'Attorney Assigned',
  filed: 'Filed',
  negotiation: 'Negotiation',
  closed: 'Closed',
};

export default function Legal() {
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ case_status: 'pre_legal', amount_at_stake: '', notes: '' });
  const queryClient = useQueryClient();

  const { data: matters = [] } = useQuery({
    queryKey: ['legal_matters'],
    queryFn: () => base44.entities.LegalMatter.list('-created_date', 100),
  });

  const createMatter = useMutation({
    mutationFn: (d) => base44.entities.LegalMatter.create(d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['legal_matters'] }); setShowCreate(false); },
  });

  const updateMatter = useMutation({
    mutationFn: ({ id, data }) => base44.entities.LegalMatter.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['legal_matters'] });
      setSelected(null);
    },
  });

  const requestAttorney = (matter) => {
    const newMilestones = [...(matter.milestones || []), {
      date: new Date().toISOString(),
      title: 'Attorney Assignment Requested',
      description: 'Request submitted for attorney assignment',
    }];
    updateMatter.mutate({ id: matter.id, data: { milestones: newMilestones, case_status: 'attorney_assigned' } });
  };

  const activeCases = matters.filter(m => m.case_status !== 'closed').length;
  const filedCases = matters.filter(m => m.case_status === 'filed').length;
  const totalAtStake = matters.filter(m => m.case_status !== 'closed').reduce((s, m) => s + (m.amount_at_stake || 0), 0);

  const columns = [
    { key: 'id', label: 'Matter', render: (r) => <span className="font-medium">LM-{r.id?.slice(-6)}</span> },
    { key: 'case_status', label: 'Status', render: (r) => <StatusBadge status={r.case_status} customLabel={STATUS_LABELS[r.case_status]} /> },
    { key: 'attorney_name', label: 'Attorney', render: (r) => r.attorney_name || <span className="text-[var(--cct-text-muted)]">Unassigned</span> },
    { key: 'attorney_firm', label: 'Firm', render: (r) => r.attorney_firm || '—' },
    { key: 'amount_at_stake', label: 'Amount at Stake', render: (r) => r.amount_at_stake ? `$${r.amount_at_stake.toLocaleString()}` : '—' },
    {
      key: 'created_date', label: 'Opened',
      render: (r) => r.created_date ? format(new Date(r.created_date), 'MMM d, yyyy') : '—'
    },
  ];

  if (selected) {
    return (
      <div>
        <div className="flex items-center gap-2 mb-6">
          <Button variant="ghost" onClick={() => setSelected(null)} className="text-sm">← Back</Button>
          <h1 className="text-xl font-bold">Matter LM-{selected.id?.slice(-6)}</h1>
          <StatusBadge status={selected.case_status} customLabel={STATUS_LABELS[selected.case_status]} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-[var(--cct-border)]">
              <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-[var(--cct-text-muted)]">Attorney:</span><p className="font-medium mt-0.5">{selected.attorney_name || 'Unassigned'}</p></div>
                  <div><span className="text-[var(--cct-text-muted)]">Firm:</span><p className="font-medium mt-0.5">{selected.attorney_firm || '—'}</p></div>
                  <div><span className="text-[var(--cct-text-muted)]">Amount at Stake:</span><p className="font-medium mt-0.5">{selected.amount_at_stake ? `$${selected.amount_at_stake.toLocaleString()}` : '—'}</p></div>
                </div>
                {selected.notes && <p className="text-sm text-[var(--cct-text-secondary)] mt-4 border-t pt-3">{selected.notes}</p>}
              </CardContent>
            </Card>

            <Card className="border-[var(--cct-border)]">
              <CardHeader><CardTitle className="text-base">Milestones</CardTitle></CardHeader>
              <CardContent>
                {(!selected.milestones || selected.milestones.length === 0) ? (
                  <p className="text-sm text-[var(--cct-text-muted)] text-center py-4">No milestones recorded</p>
                ) : (
                  <div className="space-y-4">
                    {selected.milestones.map((m, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-2 h-2 mt-2 rounded-full bg-[var(--cct-purple)] flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium">{m.title}</p>
                          {m.description && <p className="text-xs text-[var(--cct-text-muted)]">{m.description}</p>}
                          <p className="text-xs text-[var(--cct-text-muted)]">{m.date ? format(new Date(m.date), 'MMM d, yyyy') : ''}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-[var(--cct-border)] h-fit">
            <CardHeader><CardTitle className="text-base">Actions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {selected.case_status === 'pre_legal' && (
                <Button className="w-full bg-[var(--cct-purple)] hover:bg-[var(--cct-purple-dark)] text-white" onClick={() => requestAttorney(selected)}>
                  <UserCheck className="w-4 h-4 mr-2" /> Request Attorney
                </Button>
              )}
              <Button variant="outline" className="w-full" onClick={() => {
                const ms = [...(selected.milestones || []), { date: new Date().toISOString(), title: 'Status Update', description: 'Case reviewed' }];
                updateMatter.mutate({ id: selected.id, data: { milestones: ms } });
              }}>
                <FileText className="w-4 h-4 mr-2" /> Add Milestone
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Legal Hub"
        subtitle="Legal escalation and attorney activity tracking"
        actions={
          <Button onClick={() => setShowCreate(true)} className="bg-[var(--cct-purple)] hover:bg-[var(--cct-purple-dark)] text-white">
            <Plus className="w-4 h-4 mr-2" /> New Matter
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Active Matters" value={activeCases} icon={Scale} color="purple" />
        <StatCard title="Filed Cases" value={filedCases} icon={FileText} color="info" />
        <StatCard title="Amount at Stake" value={`$${totalAtStake.toLocaleString()}`} icon={Clock} color="warning" />
      </div>

      <DataTable columns={columns} data={matters} onRowClick={setSelected} emptyMessage="No legal matters" />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Legal Matter</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div><Label>Attorney Name</Label><Input value={form.attorney_name || ''} onChange={e => setForm({ ...form, attorney_name: e.target.value })} /></div>
            <div><Label>Attorney Firm</Label><Input value={form.attorney_firm || ''} onChange={e => setForm({ ...form, attorney_firm: e.target.value })} /></div>
            <div><Label>Amount at Stake</Label><Input type="number" value={form.amount_at_stake} onChange={e => setForm({ ...form, amount_at_stake: e.target.value })} /></div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button onClick={() => createMatter.mutate({ ...form, amount_at_stake: parseFloat(form.amount_at_stake) || undefined })} className="bg-[var(--cct-purple)] hover:bg-[var(--cct-purple-dark)] text-white">Create Matter</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}