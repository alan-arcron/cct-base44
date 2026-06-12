import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Banknote, Plus, Send, Scale, CheckCircle, Clock } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { format } from 'date-fns';
import PageHeader from '../components/shared/PageHeader';
import StatCard from '../components/shared/StatCard';
import DataTable from '../components/shared/DataTable';
import StatusBadge from '../components/shared/StatusBadge';

export default function Collections() {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCase, setSelectedCase] = useState(null);
  const [form, setForm] = useState({ amount: '', status: 'open', notes: '' });
  const [actionNote, setActionNote] = useState('');
  const queryClient = useQueryClient();

  const { data: cases = [] } = useQuery({
    queryKey: ['collection_cases'],
    queryFn: () => base44.entities.CollectionCase.list('-created_date', 100),
  });

  const createCase = useMutation({
    mutationFn: (d) => base44.entities.CollectionCase.create(d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['collection_cases'] }); setShowCreate(false); },
  });

  const updateCase = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CollectionCase.update(id, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['collection_cases'] });
      setSelectedCase(prev => prev ? { ...prev, ...vars.data } : null);
    },
  });

  const addTimelineEvent = (caseItem, action) => {
    const newHistory = [...(caseItem.demand_history || []), {
      date: new Date().toISOString(),
      action,
      notes: actionNote,
    }];
    let newStatus = caseItem.status;
    if (action === 'demand_sent') newStatus = 'demand_sent';
    if (action === 'sent_to_collections') newStatus = 'in_collections';
    if (action === 'escalated_legal') newStatus = 'escalated_legal';
    if (action === 'settlement_proposed') newStatus = 'negotiation';
    if (action === 'settlement_approved') newStatus = 'settled';

    updateCase.mutate({
      id: caseItem.id,
      data: { demand_history: newHistory, status: newStatus },
    });
    setActionNote('');
  };

  const totalAmount = cases.reduce((s, c) => s + (c.amount || 0), 0);
  const recovered = cases.reduce((s, c) => s + (c.amount_recovered || 0), 0);
  const openCount = cases.filter(c => !['settled', 'closed'].includes(c.status)).length;

  const columns = [
    { key: 'id', label: 'Case', render: (r) => <span className="font-medium text-[var(--cct-text)]">#{r.id?.slice(-6)}</span> },
    { key: 'amount', label: 'Amount', render: (r) => <span className="font-semibold">${(r.amount || 0).toLocaleString()}</span> },
    { key: 'amount_recovered', label: 'Recovered', render: (r) => `$${(r.amount_recovered || 0).toLocaleString()}` },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'created_date', label: 'Opened',
      render: (r) => r.created_date ? format(new Date(r.created_date), 'MMM d, yyyy') : '—'
    },
  ];

  if (selectedCase) {
    return (
      <div>
        <div className="flex items-center gap-2 mb-6">
          <Button variant="ghost" onClick={() => setSelectedCase(null)} className="text-sm">← Back</Button>
          <h1 className="text-xl font-bold">Case #{selectedCase.id?.slice(-6)}</h1>
          <StatusBadge status={selectedCase.status} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card className="border-[var(--cct-border)] mb-6">
              <CardHeader><CardTitle className="text-base">Case Details</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-[var(--cct-text-muted)]">Amount:</span> <span className="font-semibold ml-2">${(selectedCase.amount || 0).toLocaleString()}</span></div>
                  <div><span className="text-[var(--cct-text-muted)]">Recovered:</span> <span className="font-semibold ml-2">${(selectedCase.amount_recovered || 0).toLocaleString()}</span></div>
                </div>
                {selectedCase.notes && <p className="text-sm text-[var(--cct-text-secondary)] mt-3">{selectedCase.notes}</p>}
              </CardContent>
            </Card>

            {/* Timeline */}
            <Card className="border-[var(--cct-border)]">
              <CardHeader><CardTitle className="text-base">Case Timeline</CardTitle></CardHeader>
              <CardContent>
                {(!selectedCase.demand_history || selectedCase.demand_history.length === 0) ? (
                  <p className="text-sm text-[var(--cct-text-muted)] text-center py-4">No activity yet</p>
                ) : (
                  <div className="space-y-4">
                    {selectedCase.demand_history.map((ev, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-2 h-2 mt-2 rounded-full bg-[var(--cct-teal)] flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium">{ev.action?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</p>
                          {ev.notes && <p className="text-xs text-[var(--cct-text-muted)]">{ev.notes}</p>}
                          <p className="text-xs text-[var(--cct-text-muted)]">{ev.date ? format(new Date(ev.date), 'MMM d, h:mm a') : ''}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Actions */}
          <div>
            <Card className="border-[var(--cct-border)]">
              <CardHeader><CardTitle className="text-base">Actions</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Textarea placeholder="Add a note for this action..." value={actionNote} onChange={e => setActionNote(e.target.value)} className="text-sm" />
                <Button className="w-full bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]" onClick={() => addTimelineEvent(selectedCase, 'demand_sent')}>
                  <Send className="w-4 h-4 mr-2" /> Send Demand
                </Button>
                <Button variant="outline" className="w-full" onClick={() => addTimelineEvent(selectedCase, 'sent_to_collections')}>
                  <Banknote className="w-4 h-4 mr-2" /> Send to Collections
                </Button>
                <Button variant="outline" className="w-full" onClick={() => addTimelineEvent(selectedCase, 'settlement_proposed')}>
                  <CheckCircle className="w-4 h-4 mr-2" /> Propose Settlement
                </Button>
                <Button variant="outline" className="w-full text-[var(--cct-danger)] border-[var(--cct-danger)]/30" onClick={() => addTimelineEvent(selectedCase, 'escalated_legal')}>
                  <Scale className="w-4 h-4 mr-2" /> Escalate to Legal
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Collections"
        subtitle="Recovery workflows and payment enforcement"
        actions={
          <Button onClick={() => setShowCreate(true)} className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]">
            <Plus className="w-4 h-4 mr-2" /> New Case
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Open Cases" value={openCount} icon={Clock} color="info" />
        <StatCard title="Total in Collections" value={`$${totalAmount.toLocaleString()}`} icon={Banknote} color="purple" />
        <StatCard title="Recovered" value={`$${recovered.toLocaleString()}`} icon={CheckCircle} color="success" />
      </div>

      <DataTable columns={columns} data={cases} onRowClick={setSelectedCase} emptyMessage="No collection cases" />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Collection Case</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div><Label>Amount *</Label><Input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="0.00" /></div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button onClick={() => createCase.mutate({ ...form, amount: parseFloat(form.amount) || 0 })} disabled={!form.amount} className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]">Create Case</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}