import React, { useState } from 'react';
import { X, ChevronDown, ChevronUp } from 'lucide-react';
import PartyAutocomplete from './PartyAutocomplete';
import ContactFieldsBlock, { AddressBlock } from './ContactFieldsBlock';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PARTY_ROLES as ROLE_OPTIONS } from '@/components/shared/partyRoles';

export default function PartyEntryBlock({ party, allParties, showRemove, onRemove, onChange, onSelect, index }) {
  const [expanded, setExpanded] = useState(false);
  const [sameAddress, setSameAddress] = useState(false);

  const roleLabelMap = Object.fromEntries(ROLE_OPTIONS.map(r => [r.value, r.label]));
  const roleLabel = party.role ? (roleLabelMap[party.role] || party.role) : 'Select role';
  const nameDisplay = party.name || `Party ${index + 1}`;

  const handleSameAddress = (checked) => {
    setSameAddress(checked);
    onChange('sameAddress', checked);
    if (checked) {
      onChange('businessAddr', party.mailingAddr || {});
    }
  };

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      {/* Collapsed header */}
      <div
        className="flex items-center gap-3 px-3 py-2.5 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium text-gray-800 truncate block">{nameDisplay}</span>
          <span className="text-xs text-gray-400">{roleLabel}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {showRemove && (
            <button
              type="button"
              onClick={e => { e.stopPropagation(); onRemove(); }}
              className="text-gray-300 hover:text-red-400 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {expanded
            ? <ChevronUp className="w-4 h-4 text-gray-400" />
            : <ChevronDown className="w-4 h-4 text-gray-400" />
          }
        </div>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="p-3 space-y-3 border-t border-gray-100">
          {/* Name */}
          <div>
            <label className="text-xs font-medium text-gray-600">Party / Company Name *</label>
            <div className="mt-1">
              <PartyAutocomplete
                parties={allParties}
                value={party.name}
                onChange={v => onChange('name', v)}
                onSelect={p => { onChange('name', p.company_name); onSelect(p); }}
                placeholder="Company or party name"
              />
            </div>
          </div>

          {/* Role */}
          <div>
            <label className="text-xs font-medium text-gray-600">Project Role *</label>
            <Select value={party.role} onValueChange={v => onChange('role', v)}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Mailing Address */}
          <div>
            <label className="text-xs font-medium text-gray-600">Mailing Address</label>
            <div className="mt-1">
              <AddressBlock
                address={party.mailingAddr || {}}
                onChange={v => onChange('mailingAddr', v)}
              />
            </div>
          </div>

          {/* Business Address */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-600">Business Address</label>
              <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sameAddress}
                  onChange={e => handleSameAddress(e.target.checked)}
                  className="rounded"
                />
                Same as mailing
              </label>
            </div>
            {sameAddress ? (
              <div className="px-3 py-2 text-xs text-gray-400 bg-gray-50 border border-gray-100 rounded-lg">
                Using mailing address as business address
              </div>
            ) : (
              <AddressBlock
                address={party.businessAddr || {}}
                onChange={v => onChange('businessAddr', v)}
              />
            )}
          </div>

          {/* Contacts */}
          <ContactFieldsBlock
            emails={party.emails || [{ value: '', label: '' }]}
            phones={party.phones || [{ value: '', label: '' }]}
            onEmailsChange={v => onChange('emails', v)}
            onPhonesChange={v => onChange('phones', v)}
          />
        </div>
      )}
    </div>
  );
}