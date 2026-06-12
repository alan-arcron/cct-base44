import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Clock, Search, Filter, DollarSign, Plus, X, Ban, FileText, LayoutTemplate } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CHARGE_STATUS_LABELS, BILLING_CATEGORIES, getChargeStatusColor, generateInvoiceNumber } from '@/lib/billingEngine';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function ChargeQueue({ charges, products, organizations, invoices, onRefresh }) {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [showManualCharge, setShowManualCharge] = useState(false);
  const [manualForm, setManualForm] = useState({ organization_id: '', billing_product_id: '', quantity: 1, notes: '' });
  const [invoiceTemplateOverride, setInvoiceTemplateOverride] = useState('__auto__');

  const { data: invoiceTemplates = [] } = useQuery({
    queryKey: ['invoice-templates'],
    queryFn: () => base44.entities.InvoiceTemplate.list('-created_date', 100),
  });
  const { data: clientSettings = [] } = useQuery({
    queryKey: ['client-billing-settings'],
    queryFn: () => base44.entities.ClientBillingSettings.list('-created_date', 200),
    staleTime: 60_000,
  });

  // Resolve the correct template for a given org using priority: manual > client > system default
  const resolveTemplate = (orgId) => {
    if (invoiceTemplateOverride !== '__auto__') {
      return invoiceTemplates.find(t => t.id === invoiceTemplateOverride) || null;
    }
    const cs = clientSettings.find(s => s.organization_id === orgId);
    if (cs?.default_template_id) {
      const clientTpl = invoiceTemplates.find(t => t.id === cs.default_template_id && t.is_active);
      if (clientTpl) return clientTpl;
    }
    return invoiceTemplates.find(t => t.is_default && t.is_active) || null;
  };

  const filtered = useMemo(() => {
    return charges.filter(c => {
      const matchStatus = statusFilter === '__all__' || c.status === statusFilter;
      const matchSearch = !search ||
        c.product_name?.toLowerCase().includes(search.toLowerCase()) ||
        c.product_code?.toLowerCase().includes(search.toLowerCase()) ||
        organizations.find(o => o.id === c.organization_id)?.name?.toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [charges, statusFilter, search, organizations]);

  const getOrgName = (id) => organizations.find(o => o.id === id)?.name || '—';
  const getProduct = (id) => products.find(p => p.id === id);

  const handleWaive = async (charge) => {
    await base44.entities.BillingCharge.update(charge.id, { status: 'waived', final_amount: 0 });
    await base44.entities.BillingAuditLog.create({
      action: 'charge_waived', charge_id: charge.id, organization_id: charge.organization_id,
      old_value: String(charge.final_amount), new_value: '0', details: `Waived charge: ${charge.product_name}`,
    });
    toast.success('Charge waived');
    onRefresh();
  };

  const handleCancel = async (charge) => {
    await base44.entities.BillingCharge.update(charge.id, { status: 'canceled_no_charge', final_amount: 0 });
    await base44.entities.BillingAuditLog.create({
      action: 'charge_canceled', charge_id: charge.id, organization_id: charge.organization_id,
      old_value: String(charge.final_amount), new_value: '0', details: `Canceled charge: ${charge.product_name}`,
    });
    toast.success('Charge canceled');
    onRefresh();
  };

  const handleGenerateInvoice = async (orgId) => {
    const orgCharges = charges.filter(c => c.organization_id === orgId && ['pending', 'queued'].includes(c.status));
    if (orgCharges.length === 0) { toast.error('No pending charges for this client'); return; }

    const invNum = await generateInvoiceNumber();
    const subtotal = orgCharges.reduce((s, c) => s + (c.final_amount || 0), 0);

    const template = resolveTemplate(orgId);

    const invoice = await base44.entities.BillingInvoice.create({
      invoice_number: invNum,
      organization_id: orgId,
      status: 'draft',
      template_id: template?.id || '',
      template_version: template?.version || 0,
      period_start: orgCharges.reduce((min, c) => c.created_date < min ? c.created_date : min, orgCharges[0].created_date),
      period_end: new Date().toISOString(),
      subtotal: Math.round(subtotal * 100) / 100,
      total: Math.round(subtotal * 100) / 100,
      balance_due: Math.round(subtotal * 100) / 100,
      line_item_count: orgCharges.length,
    });

    for (const c of orgCharges) {
      await base44.entities.BillingCharge.update(c.id, { status: 'invoiced', invoice_id: invoice.id });
    }

    await base44.entities.BillingAuditLog.create({
      action: 'invoice_generated', invoice_id: invoice.id, organization_id: orgId,
      new_value: invNum, details: `Generated invoice ${invNum} with ${orgCharges.length} line items, total $${subtotal.toFixed(2)}`,
    });
    toast.success(`Invoice ${invNum} created`);
    onRefresh();
  };

  const handleManualCharge = async () => {
    const prod = products.find(p => p.id === manualForm.billing_product_id);
    if (!prod || !manualForm.organization_id) { toast.error('Select a client and product'); return; }
    const qty = manualForm.quantity || 1;
    const total = Math.round(prod.default_price * qty * 100) / 100;

    await base44.entities.BillingCharge.create({
      organization_id: manualForm.organization_id,
      billing_product_id: prod.id,
      product_name: prod.name,
      product_code: prod.code,
      unit_price: prod.default_price,
      quantity: qty,
      subtotal: total,
      final_amount: total,
      original_amount: total,
      status: 'pending',
      billing_trigger: 'manual_only',
      trigger_timestamp: new Date().toISOString(),
      triggered_by: 'admin',
      notes: manualForm.notes,
    });
    await base44.entities.BillingAuditLog.create({
      action: 'manual_charge_added', organization_id: manualForm.organization_id, product_id: prod.id,
      new_value: String(total), details: `Manual charge: ${prod.name} x${qty} = $${total}`,
    });
    toast.success('Manual charge added');
    setShowManualCharge(false);
    setManualForm({ organization_id: '', billing_product_id: '', quantity: 1, notes: '' });
    onRefresh();
  };

  // Group by org for invoice generation
  const orgGroups = useMemo(() => {
    const map = {};
    charges.filter(c => ['pending', 'queued'].includes(c.status)).forEach(c => {
      if (!map[c.organization_id]) map[c.organization_id] = { count: 0, total: 0 };
      map[c.organization_id].count++;
      map[c.organization_id].total += c.final_amount || 0;
    });
    return map;
  }, [charges]);

  const clientOrgs = organizations.filter(o => o.type === 'client');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <Clock className="w-4 h-4 text-gray-400" /> Charge Queue ({filtered.length})
        </h3>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowManualCharge(true)} className="gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" /> Manual Charge
          </Button>
        </div>
      </div>

      {/* Invoice generation cards */}
      {Object.keys(orgGroups).length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-amber-800">Uninvoiced Charges by Client</p>
            {invoiceTemplates.length > 0 && (
              <div className="flex items-center gap-2">
                <LayoutTemplate className="w-3.5 h-3.5 text-amber-600" />
                <Select value={invoiceTemplateOverride} onValueChange={setInvoiceTemplateOverride}>
                  <SelectTrigger className="w-[180px] text-[10px] h-7 bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto__" className="text-xs">Auto (client/system default)</SelectItem>
                    {invoiceTemplates.filter(t => t.is_active).map(t => (
                      <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}{t.is_default ? ' ★' : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(orgGroups).map(([orgId, g]) => (
              <div key={orgId} className="bg-white border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-3">
                <div>
                  <p className="text-xs font-semibold text-gray-900">{getOrgName(orgId)}</p>
                  <p className="text-[10px] text-gray-500">{g.count} charges · ${g.total.toFixed(2)}</p>
                </div>
                <Button size="sm" onClick={() => handleGenerateInvoice(orgId)} className="h-7 text-[10px] bg-emerald-600 hover:bg-emerald-700">
                  <FileText className="w-3 h-3 mr-1" /> Generate Invoice
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="pl-9 text-sm" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__" className="text-xs">All Statuses</SelectItem>
            {Object.entries(CHARGE_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Date</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Client</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Product</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Trigger</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Qty</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Rate</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Amount</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Status</th>
                <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 100).map(c => (
                <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="px-4 py-2.5 text-gray-500">{format(new Date(c.created_date), 'MM/dd/yy')}</td>
                  <td className="px-4 py-2.5 font-medium text-gray-900">{getOrgName(c.organization_id)}</td>
                  <td className="px-4 py-2.5">
                    <span className="font-mono text-purple-600 text-[10px]">{c.product_code}</span>
                    <span className="ml-1 text-gray-700">{c.product_name}</span>
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 capitalize">{(c.billing_trigger || '').replace(/_/g, ' ')}</td>
                  <td className="px-4 py-2.5">{c.quantity}</td>
                  <td className="px-4 py-2.5">${c.unit_price?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 font-semibold">${c.final_amount?.toFixed(2)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getChargeStatusColor(c.status)}`}>
                      {CHARGE_STATUS_LABELS[c.status] || c.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    {['pending', 'queued'].includes(c.status) && (
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleWaive(c)} className="p-1 text-gray-400 hover:text-amber-600" title="Waive">
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleCancel(c)} className="p-1 text-gray-400 hover:text-red-500" title="Cancel">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400">No charges found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Charge Dialog */}
      <Dialog open={showManualCharge} onOpenChange={setShowManualCharge}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Manual Charge</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Client *</label>
              <Select value={manualForm.organization_id} onValueChange={v => setManualForm(p => ({ ...p, organization_id: v }))}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Select client..." /></SelectTrigger>
                <SelectContent>
                  {clientOrgs.map(o => <SelectItem key={o.id} value={o.id} className="text-xs">{o.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Product *</label>
              <Select value={manualForm.billing_product_id} onValueChange={v => setManualForm(p => ({ ...p, billing_product_id: v }))}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Select product..." /></SelectTrigger>
                <SelectContent>
                  {products.filter(p => p.is_active).map(p => <SelectItem key={p.id} value={p.id} className="text-xs">{p.code} — {p.name} (${p.default_price})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Quantity</label>
              <Input type="number" value={manualForm.quantity} onChange={e => setManualForm(p => ({ ...p, quantity: parseInt(e.target.value) || 1 }))} className="text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Notes</label>
              <Input value={manualForm.notes} onChange={e => setManualForm(p => ({ ...p, notes: e.target.value }))} className="text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setShowManualCharge(false)}>Cancel</Button>
              <Button size="sm" onClick={handleManualCharge} className="bg-emerald-600 hover:bg-emerald-700">Add Charge</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}