import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PLACEHOLDER_TYPES } from '@/lib/placeholderFields';

export default function AddCustomPlaceholderRow({ onAdd, existingKeys }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('text');

  const normalized = name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const isDuplicate = existingKeys.has(normalized);

  const handleAdd = () => {
    if (!normalized || isDuplicate) return;
    onAdd({
      raw: `{${name.trim()}}`,
      inner: name.trim(),
      normalized,
      count: 1,
      isCustom: true,
    }, type);
    setName('');
    setType('text');
  };

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-gray-300 bg-gray-50/50">
      <div className="flex-1 min-w-0">
        <Input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Custom placeholder name…"
          className="h-7 text-xs"
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
      </div>
      <Select value={type} onValueChange={setType}>
        <SelectTrigger className="h-7 w-[82px] text-[10px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PLACEHOLDER_TYPES.map(t => (
            <SelectItem key={t.value} value={t.value} className="text-[11px]">{t.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        size="sm"
        variant="outline"
        onClick={handleAdd}
        disabled={!normalized || isDuplicate}
        className="h-7 px-2.5 text-[11px] gap-1"
      >
        <Plus className="w-3 h-3" /> Add
      </Button>
      {isDuplicate && name.trim() && (
        <span className="text-[9px] text-red-500 flex-shrink-0">Duplicate</span>
      )}
    </div>
  );
}