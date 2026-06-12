import React from 'react';
import { Check, HelpCircle, Link2, Tag, Trash2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KNOWN_FIELDS, ALL_FIELDS, PLACEHOLDER_TYPES, detectPlaceholderType } from '@/lib/placeholderFields';

export default function PlaceholderRow({ placeholder, mapping, type, onMappingChange, onTypeChange, onRemove, isCustom }) {
  const isMapped = !!mapping;
  const detectedType = type || detectPlaceholderType(placeholder.normalized);

  const typeConfig = PLACEHOLDER_TYPES.find(t => t.value === detectedType) || PLACEHOLDER_TYPES[0];

  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
        isMapped ? 'bg-green-50/50 border-green-200' : 'bg-amber-50/50 border-amber-200'
      }`}
    >
      {/* Detected placeholder name */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <Tag className={`w-3 h-3 flex-shrink-0 ${isMapped ? 'text-green-500' : 'text-amber-500'}`} />
        <span className="text-xs font-mono text-gray-700 truncate" title={placeholder.raw}>
          {placeholder.raw}
        </span>
        {placeholder.count > 1 && (
          <span className="text-[9px] text-gray-400 flex-shrink-0">×{placeholder.count}</span>
        )}
        {isCustom && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-600 border border-violet-200 font-semibold flex-shrink-0">
            Custom
          </span>
        )}
      </div>

      {/* Type badge */}
      <div className="flex-shrink-0">
        <Select value={detectedType} onValueChange={(v) => onTypeChange(placeholder.normalized, v)}>
          <SelectTrigger className={`h-6 w-[82px] text-[10px] font-semibold border ${typeConfig.color}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PLACEHOLDER_TYPES.map(t => (
              <SelectItem key={t.value} value={t.value} className="text-[11px]">{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Arrow */}
      <Link2 className="w-3 h-3 text-gray-300 flex-shrink-0" />

      {/* Mapping selector */}
      <div className="w-[180px] flex-shrink-0">
        <Select
          value={mapping || '__unmapped__'}
          onValueChange={(v) => onMappingChange(placeholder.normalized, v === '__unmapped__' ? null : v)}
        >
          <SelectTrigger className="h-7 text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__unmapped__" className="text-[11px] text-gray-400">
              — Not mapped —
            </SelectItem>
            {KNOWN_FIELDS.map(group => (
              <React.Fragment key={group.group}>
                <div className="px-2 py-1 text-[9px] font-bold text-gray-400 uppercase tracking-wider">
                  {group.group}
                </div>
                {group.fields.map(f => (
                  <SelectItem key={f.key} value={f.key} className="text-[11px]">
                    {f.label}
                  </SelectItem>
                ))}
              </React.Fragment>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Status / delete */}
      <div className="w-5 flex-shrink-0 flex items-center justify-center">
        {isCustom ? (
          <button onClick={() => onRemove(placeholder.normalized)} className="text-gray-400 hover:text-red-500 transition-colors" title="Remove custom placeholder">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        ) : isMapped ? (
          <Check className="w-3.5 h-3.5 text-green-500" />
        ) : (
          <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
        )}
      </div>
    </div>
  );
}