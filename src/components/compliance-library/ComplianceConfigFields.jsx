import React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

const PROJECT_TYPES = [
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
  { value: 'federal_dot', label: 'Federal / DOT' },
];

const SOLD_TO_ROLES = [
  { value: 'owner', label: 'Owner' },
  { value: 'general_contractor', label: 'General Contractor' },
  { value: 'subcontractor', label: 'Subcontractor' },
  { value: 'supplier', label: 'Supplier' },
];

const COMPLIANCE_STAGES = [
  { value: 'pre_work', label: 'Pre-Work / Pre-Furnishing' },
  { value: 'during_project', label: 'During Project' },
  { value: 'pre_enforcement', label: 'Pre-Enforcement' },
  { value: 'enforcement', label: 'Enforcement' },
  { value: 'post_enforcement', label: 'Post-Enforcement / Closeout' },
];

function MultiCheckGroup({ label, options, selected, onChange }) {
  const toggle = (val) => {
    if (selected.includes(val)) {
      onChange(selected.filter(v => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div>
      <label className="text-xs font-semibold text-gray-500 block mb-1.5">{label} *</label>
      <div className="flex flex-wrap gap-1.5">
        {options.map(opt => {
          const isSelected = selected.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300 hover:bg-blue-50'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ComplianceConfigFields({ projectTypes, setProjectTypes, soldToRoles, setSoldToRoles, isRequired, setIsRequired, displayOrder, setDisplayOrder, complianceStage, setComplianceStage }) {
  return (
    <div className="space-y-4 border-t border-gray-200 pt-4 mt-4">
      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Compliance Configuration</p>

      <MultiCheckGroup
        label="Project Type"
        options={PROJECT_TYPES}
        selected={projectTypes}
        onChange={setProjectTypes}
      />

      <MultiCheckGroup
        label="Applies To (Sold-To Path)"
        options={SOLD_TO_ROLES}
        selected={soldToRoles}
        onChange={setSoldToRoles}
      />

      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-semibold text-gray-500">Required Document *</Label>
          <p className="text-[10px] text-gray-400 mt-0.5">
            {isRequired ? 'Always shown in compliance section' : 'Shown as optional / selectable'}
          </p>
        </div>
        <Switch checked={isRequired} onCheckedChange={setIsRequired} />
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-500 block mb-1">Compliance Stage *</label>
        <Select value={complianceStage} onValueChange={setComplianceStage}>
          <SelectTrigger className="text-sm"><SelectValue placeholder="Select stage…" /></SelectTrigger>
          <SelectContent>
            {COMPLIANCE_STAGES.map(s => (
              <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-500 block mb-1">Display Order (Sequence) *</label>
        <Input
          type="number"
          min={1}
          max={999}
          value={displayOrder}
          onChange={e => setDisplayOrder(e.target.value === '' ? '' : Number(e.target.value))}
          placeholder="e.g. 1 for prelims, 50 for liens"
          className="text-sm w-32"
        />
        <p className="text-[10px] text-gray-400 mt-0.5">Lower numbers appear first. Prelims: 1–10, Bond Claims: 20–30, Liens: 40+</p>
      </div>
    </div>
  );
}