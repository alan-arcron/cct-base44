import React from 'react';
import { PROJECT_TYPE_OPTIONS, getProjectTypeLabel } from '@/lib/projectTypeOptions';
import { Checkbox } from '@/components/ui/checkbox';

export default function ProjectTypeMultiSelect({ value = [], onChange }) {
  const selected = value || [];

  const handleToggle = (typeValue) => {
    if (selected.includes(typeValue)) {
      onChange(selected.filter(v => v !== typeValue));
    } else {
      onChange([...selected, typeValue]);
    }
  };

  return (
    <div className="space-y-2">
      {PROJECT_TYPE_OPTIONS.map(opt => (
        <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
          <Checkbox
            checked={selected.includes(opt.value)}
            onCheckedChange={() => handleToggle(opt.value)}
          />
          <span className="text-sm text-gray-700">{opt.label}</span>
        </label>
      ))}
      {selected.length === 0 && (
        <p className="text-[10px] text-gray-400 mt-1">No selection = applies to all project types</p>
      )}
    </div>
  );
}