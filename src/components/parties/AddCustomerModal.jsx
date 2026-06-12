import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Upload, FileText, ChevronRight, ChevronLeft, Check, Trash2 } from 'lucide-react';

const STEPS = [
  { id: 1, label: 'Company' },
  { id: 2, label: 'Billing' },
  { id: 3, label: 'Address' },
  { id: 4, label: 'Credit' },
  { id: 5, label: 'Documents' },
];

const EMPTY_FORM = {
  company_name: '', contact_name: '', email: '', phone: '', website: '', customer_type: '',
  billing_contact_name: '', billing_email: '', billing_phone: '', payment_terms: '', credit_limit: '', tax_id: '',
  address: '', city: '', state: '', zip: '',
  internal_credit_rating: '', collections_status: '', internal_notes: '',
};

const c = {
  input: "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20",
  select: "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 bg-white",
  label: "block text-xs font-semibold text-gray-500 mb-1",
  section: "text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4",
};

function Field({ label, required, children }) {
  return (
    <div>
      <label className={c.label}>{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
      {children}
    </div>
  );
}

function Step1({ form, set }) {
  return (
    <div className="space-y-4">
      <p className={c.section}>Basic Company Information</p>
      <Field label="Company / Customer Name" required>
        <input className={c.input} placeholder="e.g. ABC Construction" value={form.company_name} onChange={e => set('company_name', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Contact Name">
          <input className={c.input} placeholder="John Smith" value={form.contact_name} onChange={e => set('contact_name', e.target.value)} />
        </Field>
        <Field label="Customer Type">
          <select className={c.select} value={form.customer_type} onChange={e => set('customer_type', e.target.value)}>
            <option value="">Select type...</option>
            <option value="general_contractor">General Contractor</option>
            <option value="subcontractor">Subcontractor</option>
            <option value="developer_owner">Developer / Owner</option>
            <option value="property_manager">Property Manager</option>
            <option value="supplier">Supplier</option>
            <option value="other">Other</option>
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email">
          <input type="email" className={c.input} placeholder="email@example.com" value={form.email} onChange={e => set('email', e.target.value)} />
        </Field>
        <Field label="Phone">
          <input type="tel" className={c.input} placeholder="(555) 000-0000" value={form.phone} onChange={e => set('phone', e.target.value)} />
        </Field>
      </div>
      <Field label="Website">
        <input className={c.input} placeholder="https://example.com" value={form.website} onChange={e => set('website', e.target.value)} />
      </Field>
    </div>
  );
}

function Step2({ form, set }) {
  return (
    <div className="space-y-4">
      <p className={c.section}>Billing / Account Information</p>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Billing Contact Name">
          <input className={c.input} placeholder="Billing contact" value={form.billing_contact_name} onChange={e => set('billing_contact_name', e.target.value)} />
        </Field>
        <Field label="Billing Email">
          <input type="email" className={c.input} placeholder="billing@example.com" value={form.billing_email} onChange={e => set('billing_email', e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Billing Phone">
          <input type="tel" className={c.input} placeholder="(555) 000-0000" value={form.billing_phone} onChange={e => set('billing_phone', e.target.value)} />
        </Field>
        <Field label="Payment Terms">
          <select className={c.select} value={form.payment_terms} onChange={e => set('payment_terms', e.target.value)}>
            <option value="">Select terms...</option>
            <option value="net_15">Net 15</option>
            <option value="net_30">Net 30</option>
            <option value="net_45">Net 45</option>
            <option value="net_60">Net 60</option>
            <option value="custom">Custom</option>
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Credit Limit ($)">
          <input type="number" className={c.input} placeholder="0.00" value={form.credit_limit} onChange={e => set('credit_limit', e.target.value)} />
        </Field>
        <Field label="Tax ID / EIN">
          <input className={c.input} placeholder="XX-XXXXXXX" value={form.tax_id} onChange={e => set('tax_id', e.target.value)} />
        </Field>
      </div>
    </div>
  );
}

function Step3({ form, set }) {
  return (
    <div className="space-y-4">
      <p className={c.section}>Address Information</p>
      <Field label="Street Address">
        <input className={c.input} placeholder="123 Main St" value={form.address} onChange={e => set('address', e.target.value)} />
      </Field>
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-1">
          <Field label="City">
            <input className={c.input} placeholder="Miami" value={form.city} onChange={e => set('city', e.target.value)} />
          </Field>
        </div>
        <Field label="State">
          <input className={c.input} placeholder="FL" value={form.state} onChange={e => set('state', e.target.value)} />
        </Field>
        <Field label="ZIP">
          <input className={c.input} placeholder="33101" value={form.zip} onChange={e => set('zip', e.target.value)} />
        </Field>
      </div>
    </div>
  );
}

function Step4({ form, set }) {
  return (
    <div className="space-y-4">
      <p className={c.section}>Credit Health / Account Notes</p>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Internal Credit Rating">
          <select className={c.select} value={form.internal_credit_rating} onChange={e => set('internal_credit_rating', e.target.value)}>
            <option value="">Select rating...</option>
            <option value="excellent">Excellent</option>
            <option value="good">Good</option>
            <option value="fair">Fair</option>
            <option value="risky">Risky</option>
            <option value="high_risk">High Risk</option>
          </select>
        </Field>
        <Field label="Collections Status">
          <select className={c.select} value={form.collections_status} onChange={e => set('collections_status', e.target.value)}>
            <option value="">Select status...</option>
            <option value="current">Current</option>
            <option value="slow_pay">Slow Pay</option>
            <option value="past_due">Past Due</option>
            <option value="in_collections">In Collections</option>
            <option value="legal_escalation">Legal Escalation</option>
          </select>
        </Field>
      </div>
      <Field label="Internal Notes">
        <textarea
          rows={5}
          className={`${c.input} resize-none`}
          placeholder="Payment history, collections notes, account observations..."
          value={form.internal_notes}
          onChange={e => set('internal_notes', e.target.value)}
        />
      </Field>
    </div>
  );
}

function Step5({ files, onFileSelect, onRemove }) {
  return (
    <div className="space-y-4">
      <p className={c.section}>Supporting Documents</p>
      <p className="text-xs text-gray-500 leading-relaxed">
        Upload credit applications, signed contracts, statements, invoices, or any supporting documents.
        Files will be stored in the customer's profile and available for download.
      </p>
      <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-[#7C3AED]/40 hover:bg-purple-50/30 transition-colors">
        <Upload className="w-6 h-6 text-gray-400 mb-2" />
        <span className="text-sm text-gray-500 font-medium">Click to upload files</span>
        <span className="text-xs text-gray-400 mt-0.5">PDF, Word, Excel, images, and more</span>
        <input type="file" multiple className="hidden" onChange={onFileSelect} />
      </label>
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((f, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 bg-gray-50 border border-gray-200 rounded-lg">
              <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span className="text-sm text-gray-700 flex-1 truncate">{f.name}</span>
              <button onClick={() => onRemove(i)} className="text-gray-400 hover:text-red-500 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AddCustomerModal({ open, onClose, onSuccess }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleFileSelect = (e) => {
    const selected = Array.from(e.target.files);
    setFiles(prev => [...prev, ...selected.map(f => ({ file: f, name: f.name }))]);
    e.target.value = '';
  };

  const handleClose = () => {
    setForm(EMPTY_FORM);
    setFiles([]);
    setStep(1);
    onClose();
  };

  const handleSave = async () => {
    if (!form.company_name.trim()) return;
    setSaving(true);
    try {
      const currentUser = await base44.auth.me();
      const party = await base44.entities.Party.create({
        ...form,
        credit_limit: form.credit_limit ? Number(form.credit_limit) : null,
        organization_id: currentUser?.organization_id || null,
        role_on_project: 'other',
      });

      for (const fileObj of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file: fileObj.file });
        await base44.entities.PartyDocument.create({
          party_id: party.id,
          organization_id: currentUser?.organization_id || null,
          file_name: fileObj.name,
          file_url,
          category: 'other',
        });
      }

      handleClose();
      onSuccess?.();
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl mx-4 overflow-hidden flex flex-col" style={{ maxHeight: '90vh' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
          <h2 className="text-base font-semibold text-gray-900">Add Customer</h2>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="px-6 py-3 border-b border-gray-100 flex-shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            {STEPS.map((s, i) => (
              <React.Fragment key={s.id}>
                <button
                  onClick={() => s.id < step ? setStep(s.id) : undefined}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    step === s.id ? 'bg-[#7C3AED] text-white' :
                    step > s.id ? 'bg-green-50 text-green-700 hover:bg-green-100 cursor-pointer' :
                    'bg-gray-100 text-gray-400 cursor-default'
                  }`}
                >
                  {step > s.id ? <Check className="w-3 h-3" /> : <span>{s.id}</span>}
                  {s.label}
                </button>
                {i < STEPS.length - 1 && <div className="w-3 h-px bg-gray-200 flex-shrink-0" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto flex-1">
          {step === 1 && <Step1 form={form} set={set} />}
          {step === 2 && <Step2 form={form} set={set} />}
          {step === 3 && <Step3 form={form} set={set} />}
          {step === 4 && <Step4 form={form} set={set} />}
          {step === 5 && (
            <Step5
              files={files}
              onFileSelect={handleFileSelect}
              onRemove={(i) => setFiles(prev => prev.filter((_, idx) => idx !== i))}
            />
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50 flex-shrink-0">
          <button
            onClick={() => step > 1 ? setStep(s => s - 1) : handleClose()}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 flex items-center gap-1"
          >
            {step > 1 && <ChevronLeft className="w-4 h-4" />}
            {step > 1 ? 'Back' : 'Cancel'}
          </button>
          {step < STEPS.length ? (
            <button
              onClick={() => setStep(s => s + 1)}
              disabled={step === 1 && !form.company_name.trim()}
              className="px-4 py-2 text-sm font-medium bg-[#7C3AED] text-white rounded-lg hover:bg-[#6D28D9] disabled:opacity-50 flex items-center gap-1"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[#7C3AED] text-white rounded-lg hover:bg-[#6D28D9] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Customer'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}