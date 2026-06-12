import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Users, Edit2, Plus, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CADENCE_LABELS } from '@/lib/billingEngine';
import { toast } from 'sonner';

function SettingsForm({ settings, products, templates, onSave, onClose }) {
  const [form, setForm] = useState(settings || {
    billing_cadence: '24_hours', custom_cadence_days: 0, discount_percent: 0, discount_flat: 0,
    payment_terms: 'net_30', billing_contact_name: '', billing_contact_email: '', billing_notes: '',
    internal_notes: '', tax_exempt: false, price_overrides_json: '{}', is_active: true,
    default_template_id: '',
  });
  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  // Price overrides
  const [overrides, setOverrides] = useState(() => {
    try { return JSON.parse(form.price_overrides_json || '{}'); } catch { return {}; }
  });
  const updateOverride = (productId, price) => {
    const next = { ...overrides };
    if (price === '' || price === null) delete next[productId];
    else next[productId] = parseFloat(price);
    setOverrides(next);
  };

  const handleSave = () => {
    onSave({ ...form, price_overrides_json: JSON.stringify(overrides) });
    onClose();
  };

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Billing Cadence</label>
          <Select value={form.billing_cadence} onValueChange={v => update('billing_cadence', v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(CADENCE_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {form.billing_cadence === 'custom' && (
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Custom Days</label>
            <Input type="number" value={form.custom_cadence_days} onChange={e => update('custom_cadence_days', parseInt(e.target.value) || 0)} className="text-sm" />
          </div>
        )}
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Payment Terms</label>
          <Select value={form.payment_terms} onValueChange={v => update('payment_terms', v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="due_on_receipt" className="text-xs">Due on Receipt</SelectItem>
              <SelectItem value="net_15" className="text-xs">Net 15</SelectItem>
              <SelectItem value="net_30" className="text-xs">Net 30</SelectItem>
              <SelectItem value="net_45" className="text-xs">Net 45</SelectItem>
              <SelectItem value="net_60" className="text-xs">Net 60</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Discount % (0-100)</label>
          <Input type="number" value={form.discount_percent} onChange={e => update('discount_percent', parseFloat(e.target.value) || 0)} className="text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Flat Discount ($)</label>
          <Input type="number" step="0.01" value={form.discount_flat} onChange={e => update('discount_flat', parseFloat(e.target.value) || 0)} className="text-sm" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Billing Contact</label>
          <Input value={form.billing_contact_name || ''} onChange={e => update('billing_contact_name', e.target.value)} className="text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Billing Email</label>
          <Input value={form.billing_contact_email || ''} onChange={e => update('billing_contact_email', e.target.value)} className="text-sm" />
        </div>
      </div>
      <div>
        <label className="text-xs font-semibold text-gray-500 block mb-1">Billing Notes</label>
        <Input value={form.billing_notes || ''} onChange={e => update('billing_notes', e.target.value)} className="text-sm" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={form.tax_exempt} onChange={e => update('tax_exempt', e.target.checked)} className="rounded" />
          Tax Exempt
        </label>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Invoice Template</label>
          <Select value={form.default_template_id || '__system__'} onValueChange={v => update('default_template_id', v === '__system__' ? '' : v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__system__" className="text-xs">System Default</SelectItem>
              {templates.filter(t => t.is_active).map(t => (
                <SelectItem key={t.id} value={t.id} className="text-xs">
                  {t.name}{t.is_default ? ' ★' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Price Overrides */}
      <div>
        <p className="text-xs font-semibold text-gray-500 mb-2">Client-Specific Price Overrides</p>
        <div className="space-y-1 max-h-40 overflow-y-auto">
          {products.filter(p => p.is_active).map(p => (
            <div key={p.id} className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-purple-600 w-16">{p.code}</span>
              <span className="text-xs text-gray-700 flex-1 truncate">{p.name}</span>
              <span className="text-[10px] text-gray-400">${p.default_price}</span>
              <Input
                type="number"
                step="0.01"
                placeholder="Override"
                value={overrides[p.id] ?? ''}
                onChange={e => updateOverride(p.id, e.target.value)}
                className="text-xs w-24 h-7"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700">Save Settings</Button>
      </div>
    </div>
  );
}

export default function ClientBillingOverview({ clientSettings, organizations, products, charges, onRefresh }) {
  const [editOrgId, setEditOrgId] = useState(null);
  const clientOrgs = organizations.filter(o => o.type === 'client');

  const { data: invoiceTemplates = [] } = useQuery({
    queryKey: ['invoice-templates'],
    queryFn: () => base44.entities.InvoiceTemplate.list('-created_date', 100),
  });

  const getSettings = (orgId) => clientSettings.find(s => s.organization_id === orgId);
  const getChargeCount = (orgId) => charges.filter(c => c.organization_id === orgId && ['pending', 'queued'].includes(c.status)).length;
  const getTotal = (orgId) => charges.filter(c => c.organization_id === orgId && c.status === 'invoiced').reduce((s, c) => s + (c.final_amount || 0), 0);

  const handleSave = async (form) => {
    const existing = getSettings(editOrgId);
    if (existing) {
      const { id, created_date, updated_date, created_by, ...data } = form;
      await base44.entities.ClientBillingSettings.update(existing.id, data);
    } else {
      await base44.entities.ClientBillingSettings.create({ ...form, organization_id: editOrgId });
    }
    await base44.entities.BillingAuditLog.create({
      action: 'client_settings_changed', organization_id: editOrgId,
      details: `Updated billing settings for ${organizations.find(o => o.id === editOrgId)?.name}`,
    });
    toast.success('Billing settings saved');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
        <Users className="w-4 h-4 text-gray-400" /> Client Billing Settings
      </h3>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Client</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Cadence</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Discount</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Terms</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Uninvoiced</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Total Billed</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clientOrgs.map(org => {
              const settings = getSettings(org.id);
              return (
                <tr key={org.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="px-4 py-2.5 font-medium text-gray-900">{org.name}</td>
                  <td className="px-4 py-2.5 text-gray-600">{CADENCE_LABELS[settings?.billing_cadence] || 'Not configured'}</td>
                  <td className="px-4 py-2.5 text-gray-600">
                    {settings?.discount_percent ? `${settings.discount_percent}%` : '—'}
                    {settings?.discount_flat ? ` + $${settings.discount_flat}` : ''}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600 capitalize">{(settings?.payment_terms || '—').replace(/_/g, ' ')}</td>
                  <td className="px-4 py-2.5">
                    <span className={`font-semibold ${getChargeCount(org.id) > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                      {getChargeCount(org.id)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-gray-900">${getTotal(org.id).toFixed(2)}</td>
                  <td className="px-4 py-2.5">
                    <button onClick={() => setEditOrgId(org.id)} className="p-1 text-gray-400 hover:text-emerald-600">
                      {settings ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editOrgId && (
        <Dialog open={!!editOrgId} onOpenChange={() => setEditOrgId(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-emerald-600" />
                Billing Settings — {organizations.find(o => o.id === editOrgId)?.name}
              </DialogTitle>
            </DialogHeader>
            <SettingsForm
              settings={getSettings(editOrgId)}
              products={products}
              templates={invoiceTemplates}
              onSave={handleSave}
              onClose={() => setEditOrgId(null)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}