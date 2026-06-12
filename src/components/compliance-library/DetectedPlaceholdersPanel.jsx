import React, { useState, useMemo } from 'react';
import { Check, AlertTriangle, Search, Filter } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { ALL_FIELDS, KNOWN_FIELDS, autoMatch, detectPlaceholderType, PLACEHOLDER_TYPES } from '@/lib/placeholderFields';
import PlaceholderRow from './PlaceholderRow';
import AddCustomPlaceholderRow from './AddCustomPlaceholderRow';

export default function DetectedPlaceholdersPanel({ detectedPlaceholders, initialMappings, initialTypes, onMappingsChange, onTypesChange, onPlaceholdersChange }) {
  const [mappings, setMappings] = useState(() => {
    // If initial mappings are provided (e.g. from existing saved data), use them as base
    // then fill in any auto-matches for items not already mapped
    const base = initialMappings ? { ...initialMappings } : {};
    detectedPlaceholders.forEach(p => {
      if (!base[p.normalized]) {
        const match = autoMatch(p.normalized);
        if (match) base[p.normalized] = match;
      }
    });
    setTimeout(() => onMappingsChange?.(base), 0);
    return base;
  });

  const [types, setTypes] = useState(() => {
    const base = initialTypes ? { ...initialTypes } : {};
    detectedPlaceholders.forEach(p => {
      if (!base[p.normalized]) {
        const matchedKey = mappings?.[p.normalized] || autoMatch(p.normalized);
        const field = matchedKey ? ALL_FIELDS.find(f => f.key === matchedKey) : null;
        base[p.normalized] = field?.type || p.type || detectPlaceholderType(p.normalized);
      }
    });
    setTimeout(() => onTypesChange?.(base), 0);
    return base;
  });

  const [allPlaceholders, setAllPlaceholders] = useState(detectedPlaceholders);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | mapped | unmapped
  const [typeFilter, setTypeFilter] = useState('all');

  const handleMapping = (normalized, fieldKey) => {
    const updated = { ...mappings };
    if (fieldKey) {
      updated[normalized] = fieldKey;
      // Auto-set type from field definition
      const field = ALL_FIELDS.find(f => f.key === fieldKey);
      if (field?.type) {
        const updatedTypes = { ...types, [normalized]: field.type };
        setTypes(updatedTypes);
        onTypesChange?.(updatedTypes);
      }
    } else {
      delete updated[normalized];
    }
    setMappings(updated);
    onMappingsChange?.(updated);
  };

  const handleTypeChange = (normalized, newType) => {
    const updated = { ...types, [normalized]: newType };
    setTypes(updated);
    onTypesChange?.(updated);
  };

  const handleAddCustom = (placeholder, type) => {
    const updated = [...allPlaceholders, placeholder];
    setAllPlaceholders(updated);
    const updatedTypes = { ...types, [placeholder.normalized]: type };
    setTypes(updatedTypes);
    onTypesChange?.(updatedTypes);
    onPlaceholdersChange?.(updated);
  };

  const handleRemoveCustom = (normalized) => {
    const updated = allPlaceholders.filter(p => p.normalized !== normalized);
    setAllPlaceholders(updated);
    const { [normalized]: _, ...updatedMappings } = mappings;
    setMappings(updatedMappings);
    onMappingsChange?.(updatedMappings);
    const { [normalized]: __, ...updatedTypes } = types;
    setTypes(updatedTypes);
    onTypesChange?.(updatedTypes);
    onPlaceholdersChange?.(updated);
  };

  const handleBulkMap = () => {
    const updated = { ...mappings };
    allPlaceholders.forEach(p => {
      if (!updated[p.normalized]) {
        const match = autoMatch(p.normalized);
        if (match) updated[p.normalized] = match;
      }
    });
    setMappings(updated);
    onMappingsChange?.(updated);
  };

  const handleBulkClear = () => {
    setMappings({});
    onMappingsChange?.({});
  };

  const mapped = allPlaceholders.filter(p => mappings[p.normalized]);
  const unmapped = allPlaceholders.filter(p => !mappings[p.normalized]);
  const existingKeys = useMemo(() => new Set(allPlaceholders.map(p => p.normalized)), [allPlaceholders]);

  // Filtered list
  const filtered = useMemo(() => {
    return allPlaceholders.filter(p => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesRaw = p.raw?.toLowerCase().includes(q);
        const matchesNorm = p.normalized?.toLowerCase().includes(q);
        const matchedField = mappings[p.normalized] ? ALL_FIELDS.find(f => f.key === mappings[p.normalized]) : null;
        const matchesField = matchedField?.label?.toLowerCase().includes(q);
        if (!matchesRaw && !matchesNorm && !matchesField) return false;
      }
      if (statusFilter === 'mapped' && !mappings[p.normalized]) return false;
      if (statusFilter === 'unmapped' && mappings[p.normalized]) return false;
      if (typeFilter !== 'all') {
        const pType = types[p.normalized] || detectPlaceholderType(p.normalized);
        if (pType !== typeFilter) return false;
      }
      return true;
    });
  }, [allPlaceholders, searchQuery, statusFilter, typeFilter, mappings, types]);

  return (
    <div className="space-y-3">
      {/* Summary badges */}
      <div className="flex items-center gap-3 text-xs flex-wrap">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-green-50 text-green-700 border border-green-200">
          <Check className="w-2.5 h-2.5" /> {mapped.length} mapped
        </span>
        {unmapped.length > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-2.5 h-2.5" /> {unmapped.length} unmapped
          </span>
        )}
        <span className="text-gray-400">{allPlaceholders.length} total</span>
        <div className="ml-auto flex gap-1.5">
          <Button variant="ghost" size="sm" onClick={handleBulkMap} className="h-6 text-[10px] px-2 text-blue-600 hover:text-blue-700">
            Auto-map All
          </Button>
          <Button variant="ghost" size="sm" onClick={handleBulkClear} className="h-6 text-[10px] px-2 text-gray-500 hover:text-gray-700">
            Clear All
          </Button>
        </div>
      </div>

      {/* Search + filters */}
      <div className="flex gap-2 items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
          <Input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search placeholders…"
            className="h-7 text-[11px] pl-7"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-7 w-[100px] text-[10px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-[11px]">All Status</SelectItem>
            <SelectItem value="mapped" className="text-[11px]">Mapped</SelectItem>
            <SelectItem value="unmapped" className="text-[11px]">Unmapped</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-7 w-[90px] text-[10px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-[11px]">All Types</SelectItem>
            {PLACEHOLDER_TYPES.map(t => (
              <SelectItem key={t.value} value={t.value} className="text-[11px]">{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Placeholder list */}
      <div className="max-h-[280px] overflow-y-auto space-y-1.5 pr-1">
        {filtered.map(p => (
          <PlaceholderRow
            key={p.normalized}
            placeholder={p}
            mapping={mappings[p.normalized]}
            type={types[p.normalized]}
            onMappingChange={handleMapping}
            onTypeChange={handleTypeChange}
            onRemove={handleRemoveCustom}
            isCustom={!!p.isCustom}
          />
        ))}
        {filtered.length === 0 && allPlaceholders.length > 0 && (
          <div className="text-center py-3 text-xs text-gray-400">
            No placeholders match the current filters.
          </div>
        )}
      </div>

      {/* Add custom placeholder */}
      <div>
        <p className="text-[10px] font-semibold text-gray-500 uppercase mb-1.5">Add Custom Placeholder</p>
        <AddCustomPlaceholderRow onAdd={handleAddCustom} existingKeys={existingKeys} />
      </div>

      {allPlaceholders.length === 0 && (
        <div className="text-center py-4 text-xs text-gray-400">
          No placeholders detected. You can add custom ones below.
        </div>
      )}
    </div>
  );
}

export { ALL_FIELDS, KNOWN_FIELDS, autoMatch };