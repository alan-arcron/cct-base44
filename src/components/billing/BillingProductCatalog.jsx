import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Package, Plus, Edit2, ToggleLeft, ToggleRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BILLING_CATEGORIES, TRIGGER_LABELS } from '@/lib/billingEngine';
import { toast } from 'sonner';

const CANCEL_RULES = { full_refund: 'Full Refund', no_refund: 'No Refund', partial_refund: 'Partial Refund', admin_review: 'Admin Review' };

function ProductForm({ product, onSave, onClose }) {
  const [form, setForm] = useState(product || {
    name: '', code: '', category: 'mailing_documents', linked_doc_type: '', linked_workflow_type: 'service',
    billing_trigger: 'queued_for_mailing', default_price: 0, unit_type: 'per_document',
    invoice_description: '', cancellation_rule: 'full_refund', partial_cancel_percent: 0, partial_cancel_flat: 0,
    is_active: true, is_taxable: false, sort_order: 0, notes: '',
  });
  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleSave = async () => {
    if (!form.name || !form.code) { toast.error('Name and code are required'); return; }
    await onSave(form);
    onClose();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Product Name *</label>
          <Input value={form.name} onChange={e => update('name', e.target.value)} className="text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Code / SKU *</label>
          <Input value={form.code} onChange={e => update('code', e.target.value)} className="text-sm" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Category</label>
          <Select value={form.category} onValueChange={v => update('category', v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(BILLING_CATEGORIES).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Billing Trigger</label>
          <Select value={form.billing_trigger} onValueChange={v => update('billing_trigger', v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(TRIGGER_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Default Price ($)</label>
          <Input type="number" step="0.01" value={form.default_price} onChange={e => update('default_price', parseFloat(e.target.value) || 0)} className="text-sm" />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Unit Type</label>
          <Select value={form.unit_type} onValueChange={v => update('unit_type', v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="per_document" className="text-xs">Per Document</SelectItem>
              <SelectItem value="per_project" className="text-xs">Per Project</SelectItem>
              <SelectItem value="per_request" className="text-xs">Per Request</SelectItem>
              <SelectItem value="per_hour" className="text-xs">Per Hour</SelectItem>
              <SelectItem value="flat_fee" className="text-xs">Flat Fee</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 block mb-1">Cancellation Rule</label>
          <Select value={form.cancellation_rule} onValueChange={v => update('cancellation_rule', v)}>
            <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(CANCEL_RULES).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      {form.cancellation_rule === 'partial_refund' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Partial Cancel % (0-100)</label>
            <Input type="number" value={form.partial_cancel_percent} onChange={e => update('partial_cancel_percent', parseFloat(e.target.value) || 0)} className="text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Partial Cancel Flat ($)</label>
            <Input type="number" step="0.01" value={form.partial_cancel_flat} onChange={e => update('partial_cancel_flat', parseFloat(e.target.value) || 0)} className="text-sm" />
          </div>
        </div>
      )}
      <div>
        <label className="text-xs font-semibold text-gray-500 block mb-1">Linked Document Type</label>
        <Input value={form.linked_doc_type || ''} onChange={e => update('linked_doc_type', e.target.value)} placeholder="e.g. preliminary_notice, claim_of_lien" className="text-sm" />
      </div>
      <div>
        <label className="text-xs font-semibold text-gray-500 block mb-1">Invoice Description</label>
        <Input value={form.invoice_description || ''} onChange={e => update('invoice_description', e.target.value)} className="text-sm" />
      </div>
      <div>
        <label className="text-xs font-semibold text-gray-500 block mb-1">Notes</label>
        <Input value={form.notes || ''} onChange={e => update('notes', e.target.value)} className="text-sm" />
      </div>

      {/* Auto-trigger / Surcharge Settings */}
      <div className="border border-gray-200 rounded-lg p-3 space-y-3 bg-gray-50/50">
        <p className="text-xs font-semibold text-gray-600">Automatic Surcharge Settings</p>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={form.auto_trigger_enabled || false} onChange={e => update('auto_trigger_enabled', e.target.checked)} className="rounded" />
          Enable automatic trigger
        </label>
        {form.auto_trigger_enabled && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Trigger Type</label>
                <Select value={form.auto_trigger_type || 'deadline_proximity'} onValueChange={v => update('auto_trigger_type', v)}>
                  <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="deadline_proximity" className="text-xs">Deadline Proximity</SelectItem>
                    <SelectItem value="amount_threshold" className="text-xs">Amount Threshold</SelectItem>
                    <SelectItem value="custom" className="text-xs">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Threshold (Days)</label>
                <Input type="number" value={form.auto_trigger_threshold_days || 7} onChange={e => update('auto_trigger_threshold_days', parseInt(e.target.value) || 7)} className="text-sm" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={form.require_user_acknowledgment || false} onChange={e => update('require_user_acknowledgment', e.target.checked)} className="rounded" />
              Require user confirmation popup
            </label>
            {form.require_user_acknowledgment && (
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Custom Popup Message (optional)</label>
                <Input value={form.acknowledgment_message || ''} onChange={e => update('acknowledgment_message', e.target.value)} placeholder="Leave blank for system default" className="text-sm" />
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={form.is_active} onChange={e => update('is_active', e.target.checked)} className="rounded" />
          Active
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={form.is_taxable} onChange={e => update('is_taxable', e.target.checked)} className="rounded" />
          Taxable
        </label>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700">Save Product</Button>
      </div>
    </div>
  );
}

export default function BillingProductCatalog({ products, onRefresh }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('__all__');
  const [editProduct, setEditProduct] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const filtered = products.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.code.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === '__all__' || p.category === catFilter;
    return matchSearch && matchCat;
  });

  const handleSave = async (form) => {
    if (form.id) {
      const { id, created_date, updated_date, created_by, ...data } = form;
      await base44.entities.BillingProduct.update(id, data);
      await base44.entities.BillingAuditLog.create({ action: 'product_updated', details: `Updated product: ${form.name}`, product_id: id });
      toast.success('Product updated');
    } else {
      const created = await base44.entities.BillingProduct.create(form);
      await base44.entities.BillingAuditLog.create({ action: 'product_created', details: `Created product: ${form.name}`, product_id: created.id });
      toast.success('Product created');
    }
    onRefresh();
  };

  const toggleActive = async (product) => {
    await base44.entities.BillingProduct.update(product.id, { is_active: !product.is_active });
    toast.success(product.is_active ? 'Product deactivated' : 'Product activated');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <Package className="w-4 h-4 text-gray-400" />
          Billing Products & Services ({filtered.length})
        </h3>
        <Button size="sm" onClick={() => setShowCreate(true)} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700">
          <Plus className="w-3.5 h-3.5" /> Add Product
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..." className="pl-9 text-sm" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[200px] text-sm"><SelectValue placeholder="All Categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__" className="text-xs">All Categories</SelectItem>
            {Object.entries(BILLING_CATEGORIES).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Code</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Product Name</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Category</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Trigger</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Price</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Cancel Rule</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                <td className="px-4 py-2.5 font-mono text-purple-600">{p.code}</td>
                <td className="px-4 py-2.5 font-medium text-gray-900">{p.name}</td>
                <td className="px-4 py-2.5 text-gray-600">{BILLING_CATEGORIES[p.category] || p.category}</td>
                <td className="px-4 py-2.5 text-gray-600">{TRIGGER_LABELS[p.billing_trigger] || p.billing_trigger}</td>
                <td className="px-4 py-2.5 font-semibold text-gray-900">${p.default_price?.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-gray-600 capitalize">{(p.cancellation_rule || '').replace(/_/g, ' ')}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${p.is_active ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                    {p.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1">
                    <button onClick={() => setEditProduct(p)} className="p-1 text-gray-400 hover:text-blue-600"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => toggleActive(p)} className="p-1 text-gray-400 hover:text-emerald-600">
                      {p.is_active ? <ToggleRight className="w-4 h-4 text-green-500" /> : <ToggleLeft className="w-4 h-4" />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-400">No products found. Add your first billing product.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={showCreate || !!editProduct} onOpenChange={(open) => { if (!open) { setShowCreate(false); setEditProduct(null); } }}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editProduct ? 'Edit Product' : 'Add Billing Product'}</DialogTitle>
          </DialogHeader>
          <ProductForm product={editProduct} onSave={handleSave} onClose={() => { setShowCreate(false); setEditProduct(null); }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}