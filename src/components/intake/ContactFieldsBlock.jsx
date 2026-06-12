import React from 'react';
import { Plus, X, Mail, Phone } from 'lucide-react';

function RepeatingField({ items, onChange, type, placeholder, icon: Icon }) {
  const add = () => onChange([...items, { value: '', label: '' }]);
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));
  const update = (i, field, val) => onChange(items.map((item, idx) => idx === i ? { ...item, [field]: val } : item));

  return (
    <div className="space-y-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex gap-2 items-center">
          <div className="relative flex-1">
            <Icon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
            <input
              className="w-full pl-7 pr-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40"
              placeholder={placeholder}
              value={item.value}
              onChange={e => update(i, 'value', e.target.value)}
            />
          </div>
          <input
            className="w-24 px-2 py-1.5 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40 text-gray-500"
            placeholder="Label"
            value={item.label}
            onChange={e => update(i, 'label', e.target.value)}
          />
          {items.length > 1 && (
            <button type="button" onClick={() => remove(i)} className="text-gray-400 hover:text-red-500">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={add} className="text-xs text-[#7C3AED] hover:underline flex items-center gap-1 mt-1">
        <Plus className="w-3 h-3" /> Add {type}
      </button>
    </div>
  );
}

export function AddressBlock({ address, onChange, label }) {
  const f = (field, val) => onChange({ ...address, [field]: val });
  const street = address.street || address.line1 || '';
  const street2 = address.street2 || address.line2 || '';
  return (
    <div className="space-y-1.5">
      {label && <p className="text-xs font-medium text-gray-600">{label}</p>}
      <input className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40" placeholder="Street Address" value={street} onChange={e => f('street', e.target.value)} />
      <input className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40" placeholder="Street Address 2" value={street2} onChange={e => f('street2', e.target.value)} />
      <div className="grid grid-cols-3 gap-2">
        <input className="px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40" placeholder="City" value={address.city || ''} onChange={e => f('city', e.target.value)} />
        <input className="px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40" placeholder="State" value={address.state || ''} onChange={e => f('state', e.target.value)} />
        <input className="px-3 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/40" placeholder="Zip" value={address.zip || ''} onChange={e => f('zip', e.target.value)} />
      </div>
    </div>
  );
}

export default function ContactFieldsBlock({ emails, phones, onEmailsChange, onPhonesChange }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-medium text-gray-600 mb-1.5">Emails</p>
        <RepeatingField items={emails} onChange={onEmailsChange} type="email" placeholder="email@company.com" icon={Mail} />
      </div>
      <div>
        <p className="text-xs font-medium text-gray-600 mb-1.5">Phone Numbers</p>
        <RepeatingField items={phones} onChange={onPhonesChange} type="phone" placeholder="(555) 000-0000" icon={Phone} />
      </div>
    </div>
  );
}