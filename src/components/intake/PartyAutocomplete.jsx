import React, { useState, useRef, useEffect } from 'react';
import { Search, Building2 } from 'lucide-react';

export default function PartyAutocomplete({ parties = [], value, onChange, onSelect, placeholder = 'Search or enter party name...' }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const ref = useRef();

  useEffect(() => { setQuery(value || ''); }, [value]);

  const filtered = query.length > 1
    ? parties.filter(p => p.company_name?.toLowerCase().includes(query.toLowerCase())).slice(0, 6)
    : [];

  const handleClickOutside = (e) => {
    if (ref.current && !ref.current.contains(e.target)) setOpen(false);
  };
  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
        <input
          className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
          placeholder={placeholder}
          value={query}
          onChange={(e) => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
      </div>
      {open && filtered.length > 0 && (
        <div className="absolute z-50 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          {filtered.map(p => (
            <button
              key={p.id}
              type="button"
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 text-left"
              onClick={() => { onSelect(p); setQuery(p.company_name); setOpen(false); }}
            >
              <div className="w-7 h-7 rounded bg-gray-100 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-3.5 h-3.5 text-gray-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">{p.company_name}</p>
                {(p.city || p.state) && (
                  <p className="text-xs text-gray-400">{[p.city, p.state].filter(Boolean).join(', ')}</p>
                )}
              </div>
              <span className="ml-auto text-[10px] text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded font-medium">In Directory</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}