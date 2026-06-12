import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BILLING_CATEGORIES, TRIGGER_LABELS } from '@/lib/billingEngine';
import { toast } from 'sonner';

const CANCEL_RULES = { full_refund: 'Full Refund', no_refund: 'No Refund', partial_refund: 'Partial Refund', admin_review: 'Admin Review' };

export default function ProductFormInline({ product, onSave, onClose }) {
  const [form, setForm] = useState({
    name: '', code: '', category: 'mailing_documents', linked_doc_type: '', linked_workflow_type: 'service',
    billing_trigger: 'queued_for_mailing', default_price: 0, unit_type: 'per_document',
    invoice_description: '', cancellation_rule: 'full_refund', partial_cancel_percent: 0, partial_cancel_flat: 0,
    is_active: true, is_taxable: false, sort_order: 0, notes: '',
    ...product,
  });
  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleSave = () => {
    if (!form.name || !form.code) { toast.error('Name and code are required'); return; }
    if (form.default_price <= 0) { toast.error('Set a price before saving'); return; }
    onSave(form);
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
          <label className="text-xs font-semibold text-gray-500 block mb-1">Default Price ($) *</label>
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
      <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700">
          {form.is_active ? 'Save & Activate' : 'Save Product'}
        </Button>
      </div>
    </div>
  );
}