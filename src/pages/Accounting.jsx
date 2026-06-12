import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Receipt, Plus, DollarSign, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format, differenceInDays } from 'date-fns';
import PageHeader from '../components/shared/PageHeader';
import StatCard from '../components/shared/StatCard';
import DataTable from '../components/shared/DataTable';
import StatusBadge from '../components/shared/StatusBadge';
import ArAgingChart from '../components/dashboard/ArAgingChart';

function calculateAgingBucket(dueDate) {
  if (!dueDate) return 'current';
  const days = differenceInDays(new Date(), new Date(dueDate));
  if (days <= 0) return 'current';
  if (days <= 30) return '1_30';
  if (days <= 60) return '31_60';
  if (days <= 90) return '61_90';
  return '90_plus';
}

export default function Accounting() {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ invoice_number: '', amount: '', due_date: '', description: '', status: 'sent' });
  const queryClient = useQueryClient();

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date', 200),
  });

  const createInvoice = useMutation({
    mutationFn: (d) => base44.entities.Invoice.create(d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['invoices'] }); setShowCreate(false); setForm({ invoice_number: '', amount: '', due_date: '', description: '', status: 'sent' }); },
  });

  const markPaid = useMutation({
    mutationFn: (inv) => base44.entities.Invoice.update(inv.id, { status: 'paid', amount_paid: inv.amount }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invoices'] }),
  });

  const totalOutstanding = invoices.filter(i => i.status !== 'paid').reduce((s, i) => s + ((i.amount || 0) - (i.amount_paid || 0)), 0);
  const totalPaid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.amount || 0), 0);
  const overdueCount = invoices.filter(i => i.status === 'overdue' || (i.due_date && new Date(i.due_date) < new Date() && i.status !== 'paid')).length;

  const columns = [
    { key: 'invoice_number', label: 'Invoice #', render: (r) => <span className="font-medium">{r.invoice_number}</span> },
    { key: 'description', label: 'Description', render: (r) => <span className="text-[var(--cct-text-secondary)] truncate block max-w-[200px]">{r.description || '—'}</span> },
    { key: 'amount', label: 'Amount', render: (r) => <span className="font-semibold">${(r.amount || 0).toLocaleString()}</span> },
    { key: 'amount_paid', label: 'Paid', render: (r) => `$${(r.amount_paid || 0).toLocaleString()}` },
    {
      key: 'due_date', label: 'Due Date',
      render: (r) => r.due_date ? format(new Date(r.due_date), 'MMM d, yyyy') : '—'
    },
    {
      key: 'aging_bucket', label: 'Aging',
      render: (r) => <StatusBadge status={r.aging_bucket || calculateAgingBucket(r.due_date)} />
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions', label: '',
      render: (r) => r.status !== 'paid' ? (
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); markPaid.mutate(r); }} className="text-xs text-[var(--cct-success)]">
          Mark Paid
        </Button>
      ) : null
    },
  ];

  return (
    <div>
      <PageHeader
        title="Accounting / AR"
        subtitle="Accounts receivable visibility and payment tracking"
        actions={
          <Button onClick={() => setShowCreate(true)} className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]">
            <Plus className="w-4 h-4 mr-2" /> New Invoice
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Outstanding" value={`$${totalOutstanding.toLocaleString()}`} icon={DollarSign} color="warning" />
        <StatCard title="Collected" value={`$${totalPaid.toLocaleString()}`} icon={CheckCircle} color="success" />
        <StatCard title="Overdue" value={overdueCount} icon={AlertTriangle} color="danger" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-3">
          <ArAgingChart invoices={invoices} />
        </div>
      </div>

      <DataTable columns={columns} data={invoices} emptyMessage="No invoices yet" />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Invoice</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div><Label>Invoice # *</Label><Input value={form.invoice_number} onChange={e => setForm({ ...form, invoice_number: e.target.value })} placeholder="INV-001" /></div>
            <div><Label>Amount *</Label><Input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="0.00" /></div>
            <div><Label>Due Date</Label><Input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} /></div>
            <div><Label>Description</Label><Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button
                onClick={() => createInvoice.mutate({ ...form, amount: parseFloat(form.amount) || 0, aging_bucket: calculateAgingBucket(form.due_date) })}
                disabled={!form.invoice_number || !form.amount}
                className="bg-[var(--cct-teal)] hover:bg-[var(--cct-teal-dark)] text-[var(--cct-navy)]"
              >Create Invoice</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}