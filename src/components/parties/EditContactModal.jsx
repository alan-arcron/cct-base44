import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';

export default function EditContactModal({ partyId, emails, phones, businessAddr, mailingAddr, onClose }) {
  const qc = useQueryClient();

  const [draftEmails, setDraftEmails] = useState(
    emails.length > 0 ? emails.map(e => ({ ...e })) : [{ value: '', label: '' }]
  );
  const [draftPhones, setDraftPhones] = useState(
    phones.length > 0 ? phones.map(p => ({ ...p })) : [{ value: '', label: '' }]
  );
  const [draftBusiness, setDraftBusiness] = useState(
    businessAddr ? { ...businessAddr, street: businessAddr.street || businessAddr.line1 || '', street2: businessAddr.street2 || businessAddr.line2 || '' } : { street: '', street2: '', city: '', state: '', zip: '' }
  );
  const [draftMailing, setDraftMailing] = useState(
    mailingAddr ? { ...mailingAddr, street: mailingAddr.street || mailingAddr.line1 || '', street2: mailingAddr.street2 || mailingAddr.line2 || '' } : { street: '', street2: '', city: '', state: '', zip: '' }
  );
  const [saving, setSaving] = useState(false);

  const updateEmail = (i, field, val) => setDraftEmails(prev => prev.map((e, idx) => idx === i ? { ...e, [field]: val } : e));
  const updatePhone = (i, field, val) => setDraftPhones(prev => prev.map((p, idx) => idx === i ? { ...p, [field]: val } : p));

  const handleSave = async () => {
    setSaving(true);

    // --- Emails ---
    // Delete all existing, recreate from draft
    await Promise.all(emails.map(e => base44.entities.PartyContact.delete(e.id)));
    for (const e of draftEmails.filter(e => e.value.trim())) {
      await base44.entities.PartyContact.create({ party_id: partyId, type: 'email', value: e.value.trim(), label: e.label || '', is_primary: draftEmails.indexOf(e) === 0 });
    }

    // --- Phones ---
    await Promise.all(phones.map(p => base44.entities.PartyContact.delete(p.id)));
    for (const ph of draftPhones.filter(p => p.value.trim())) {
      await base44.entities.PartyContact.create({ party_id: partyId, type: 'phone', value: ph.value.trim(), label: ph.label || '', is_primary: draftPhones.indexOf(ph) === 0 });
    }

    // --- Business Address ---
    if (businessAddr?.id) {
      if ((draftBusiness.street || '').trim()) {
        await base44.entities.Address.update(businessAddr.id, {
          street: draftBusiness.street || '',
          street2: draftBusiness.street2 || '',
          city: draftBusiness.city || '',
          state: draftBusiness.state || '',
          zip: draftBusiness.zip || '',
        });
      } else {
        await base44.entities.Address.delete(businessAddr.id);
      }
    } else if ((draftBusiness.street || '').trim()) {
      await base44.entities.Address.create({
        owner_id: partyId, owner_type: 'party', type: 'business',
        street: draftBusiness.street || '', street2: draftBusiness.street2 || '',
        city: draftBusiness.city || '', state: draftBusiness.state || '', zip: draftBusiness.zip || '',
        is_primary: true,
      });
    }

    // --- Mailing Address ---
    if (mailingAddr?.id) {
      if ((draftMailing.street || '').trim()) {
        await base44.entities.Address.update(mailingAddr.id, {
          street: draftMailing.street || '',
          street2: draftMailing.street2 || '',
          city: draftMailing.city || '',
          state: draftMailing.state || '',
          zip: draftMailing.zip || '',
        });
      } else {
        await base44.entities.Address.delete(mailingAddr.id);
      }
    } else if ((draftMailing.street || '').trim()) {
      await base44.entities.Address.create({
        owner_id: partyId, owner_type: 'party', type: 'mailing',
        street: draftMailing.street || '', street2: draftMailing.street2 || '',
        city: draftMailing.city || '', state: draftMailing.state || '', zip: draftMailing.zip || '',
        is_primary: true,
      });
    }

    qc.invalidateQueries({ queryKey: ['party_contacts', partyId] });
    qc.invalidateQueries({ queryKey: ['party_addresses', partyId] });
    setSaving(false);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Edit Contact Information</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Emails */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Emails</p>
            <div className="space-y-2">
              {draftEmails.map((e, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="email@company.com" value={e.value} onChange={ev => updateEmail(i, 'value', ev.target.value)} />
                  <input className="w-24 px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 text-gray-500" placeholder="Label" value={e.label} onChange={ev => updateEmail(i, 'label', ev.target.value)} />
                  {draftEmails.length > 1 && (
                    <button onClick={() => setDraftEmails(prev => prev.filter((_, idx) => idx !== i))} className="text-gray-300 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  )}
                </div>
              ))}
              <button onClick={() => setDraftEmails(prev => [...prev, { value: '', label: '' }])} className="text-xs text-[#7C3AED] hover:underline flex items-center gap-1">
                <Plus className="w-3 h-3" /> Add email
              </button>
            </div>
          </div>

          {/* Phones */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Phone Numbers</p>
            <div className="space-y-2">
              {draftPhones.map((p, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="(555) 000-0000" value={p.value} onChange={ev => updatePhone(i, 'value', ev.target.value)} />
                  <input className="w-24 px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 text-gray-500" placeholder="Label" value={p.label} onChange={ev => updatePhone(i, 'label', ev.target.value)} />
                  {draftPhones.length > 1 && (
                    <button onClick={() => setDraftPhones(prev => prev.filter((_, idx) => idx !== i))} className="text-gray-300 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  )}
                </div>
              ))}
              <button onClick={() => setDraftPhones(prev => [...prev, { value: '', label: '' }])} className="text-xs text-[#7C3AED] hover:underline flex items-center gap-1">
                <Plus className="w-3 h-3" /> Add phone
              </button>
            </div>
          </div>

          {/* Mailing Address */}
          <AddressSection label="Mailing Address" addr={draftMailing} onChange={setDraftMailing} />

          {/* Business Address */}
          <AddressSection label="Business Address" addr={draftBusiness} onChange={setDraftBusiness} />
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded-lg disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function AddressSection({ label, addr, onChange }) {
  const f = (field, val) => onChange(prev => ({ ...prev, [field]: val }));
  const street = addr.street || addr.line1 || '';
  const street2 = addr.street2 || addr.line2 || '';
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
      <div className="space-y-2">
        <input className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="Street Address" value={street} onChange={e => f('street', e.target.value)} />
        <input className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="Street Address 2" value={street2} onChange={e => f('street2', e.target.value)} />
        <div className="grid grid-cols-3 gap-2">
          <input className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="City" value={addr.city || ''} onChange={e => f('city', e.target.value)} />
          <input className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="State" value={addr.state || ''} onChange={e => f('state', e.target.value)} />
          <input className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="Zip" value={addr.zip || ''} onChange={e => f('zip', e.target.value)} />
        </div>
      </div>
    </div>
  );
}