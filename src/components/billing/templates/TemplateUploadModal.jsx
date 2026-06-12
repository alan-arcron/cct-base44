import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Upload, FileText, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const CATEGORIES = [
  { value: 'standard', label: 'Standard' },
  { value: 'detailed', label: 'Detailed Itemized' },
  { value: 'simplified', label: 'Simplified' },
  { value: 'collections', label: 'Collections' },
  { value: 'client_specific', label: 'Client-Specific' },
  { value: 'custom', label: 'Custom' },
];

export default function TemplateUploadModal({ template, onClose, onSaved }) {
  const isEdit = !!template;
  const fileInputRef = useRef(null);
  const logoInputRef = useRef(null);

  const [form, setForm] = useState({
    name: template?.name || '',
    description: template?.description || '',
    category: template?.category || 'standard',
    company_name: template?.company_name || '',
    company_address: template?.company_address || '',
    company_phone: template?.company_phone || '',
    company_email: template?.company_email || '',
    payment_instructions: template?.payment_instructions || '',
    payment_terms_text: template?.payment_terms_text || '',
    remittance_info: template?.remittance_info || '',
    notes: template?.notes || '',
  });
  const [fileUrl, setFileUrl] = useState(template?.file_url || '');
  const [logoUrl, setLogoUrl] = useState(template?.logo_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleFileUpload = async (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    if (type === 'template') setFileUrl(file_url);
    else setLogoUrl(file_url);
    setUploading(false);
    toast.success(`${type === 'template' ? 'Template' : 'Logo'} uploaded`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Template name is required'); return; }
    setSaving(true);
    const user = await base44.auth.me().catch(() => null);

    const data = {
      ...form,
      file_url: fileUrl,
      logo_url: logoUrl,
      uploaded_by: user?.email || 'unknown',
    };

    if (isEdit) {
      data.version = (template.version || 1) + 1;
      await base44.entities.InvoiceTemplate.update(template.id, data);
      toast.success('Template updated');
    } else {
      data.version = 1;
      data.is_active = true;
      data.is_default = false;
      await base44.entities.InvoiceTemplate.create(data);
      toast.success('Template created');
    }

    await base44.entities.BillingAuditLog.create({
      action: isEdit ? 'product_updated' : 'product_created',
      user_email: user?.email || 'unknown',
      details: `Invoice template "${form.name}" ${isEdit ? 'updated to v' + ((template?.version || 1) + 1) : 'created'}`,
    });

    setSaving(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Template' : 'New Invoice Template'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X className="w-5 h-5" /></button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Name & Category */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Template Name *</label>
              <Input value={form.name} onChange={e => update('name', e.target.value)} placeholder="e.g. Standard CCT Invoice" className="text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Category</label>
              <Select value={form.category} onValueChange={v => update('category', v)}>
                <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value} className="text-xs">{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Description</label>
            <Input value={form.description} onChange={e => update('description', e.target.value)} placeholder="When to use this template" className="text-sm" />
          </div>

          {/* File uploads */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Template File</label>
              <input ref={fileInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={e => handleFileUpload(e, 'template')} />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-full h-20 border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-emerald-300 hover:text-emerald-600 transition-colors"
              >
                {fileUrl ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-600 font-medium">
                    <FileText className="w-4 h-4" /> File uploaded — click to replace
                  </div>
                ) : (
                  <>
                    <Upload className="w-5 h-5 mb-1" />
                    <span className="text-[10px]">{uploading ? 'Uploading...' : 'Upload PDF/Image'}</span>
                  </>
                )}
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Company Logo</label>
              <input ref={logoInputRef} type="file" accept=".png,.jpg,.jpeg,.svg" className="hidden" onChange={e => handleFileUpload(e, 'logo')} />
              <button
                onClick={() => logoInputRef.current?.click()}
                disabled={uploading}
                className="w-full h-20 border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-emerald-300 hover:text-emerald-600 transition-colors overflow-hidden"
              >
                {logoUrl ? (
                  <img src={logoUrl} alt="logo" className="max-h-16 max-w-full object-contain" />
                ) : (
                  <>
                    <Image className="w-5 h-5 mb-1" />
                    <span className="text-[10px]">{uploading ? 'Uploading...' : 'Upload Logo'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Company info */}
          <div className="border border-gray-100 rounded-xl p-3 space-y-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Company / Sender Details</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-gray-500 block mb-0.5">Company Name</label>
                <Input value={form.company_name} onChange={e => update('company_name', e.target.value)} className="text-xs h-8" placeholder="LienGuard LLC" />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block mb-0.5">Email</label>
                <Input value={form.company_email} onChange={e => update('company_email', e.target.value)} className="text-xs h-8" placeholder="AR@company.com" />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block mb-0.5">Address</label>
              <Input value={form.company_address} onChange={e => update('company_address', e.target.value)} className="text-xs h-8" placeholder="Full mailing address" />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block mb-0.5">Phone</label>
              <Input value={form.company_phone} onChange={e => update('company_phone', e.target.value)} className="text-xs h-8" placeholder="(630) 990-8778" />
            </div>
          </div>

          {/* Payment info */}
          <div className="border border-gray-100 rounded-xl p-3 space-y-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Payment / Remittance</p>
            <div>
              <label className="text-[10px] text-gray-500 block mb-0.5">Payment Instructions</label>
              <textarea value={form.payment_instructions} onChange={e => update('payment_instructions', e.target.value)} className="w-full text-xs border border-gray-200 rounded-lg p-2 h-16 resize-none focus:outline-none focus:ring-1 focus:ring-emerald-300" placeholder="Payment Method: Credit Card / Bank Transfer..." />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block mb-0.5">Payment Terms Text</label>
              <textarea value={form.payment_terms_text} onChange={e => update('payment_terms_text', e.target.value)} className="w-full text-xs border border-gray-200 rounded-lg p-2 h-12 resize-none focus:outline-none focus:ring-1 focus:ring-emerald-300" placeholder="Payment is due upon receipt..." />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block mb-0.5">Remittance / Bank Info</label>
              <textarea value={form.remittance_info} onChange={e => update('remittance_info', e.target.value)} className="w-full text-xs border border-gray-200 rounded-lg p-2 h-12 resize-none focus:outline-none focus:ring-1 focus:ring-emerald-300" placeholder="Bank Name, Account Number..." />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Internal Notes</label>
            <Input value={form.notes} onChange={e => update('notes', e.target.value)} className="text-sm" placeholder="Admin-only notes" />
          </div>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
            {saving ? 'Saving...' : isEdit ? 'Update Template' : 'Create Template'}
          </Button>
        </div>
      </div>
    </div>
  );
}