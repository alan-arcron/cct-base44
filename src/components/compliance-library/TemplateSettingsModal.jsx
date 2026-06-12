import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Settings, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import ProjectTypeMultiSelect from './ProjectTypeMultiSelect';
import { Checkbox } from '@/components/ui/checkbox';

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY'
];

const CATEGORIES = [
  'Preliminary Notice',
  'Notice of Intent',
  'Mechanics Lien',
  'Bond Preliminary',
  'Bond Claim',
  'Recorded Notice',
  'Release',
  'Demand Letter',
  'Other',
];

const COMPLIANCE_STAGES = [
  { value: 'pre_work',   label: 'Pre-Work' },
  { value: 'active',     label: 'Active / In Progress' },
  { value: 'closeout',   label: 'Closeout' },
  { value: 'post_close', label: 'Post-Closeout' },
];

const SOLD_TO_ROLES = [
  { value: 'owner',         label: 'Owner' },
  { value: 'gc',            label: 'General Contractor' },
  { value: 'subcontractor', label: 'Subcontractor' },
  { value: 'supplier',      label: 'Supplier' },
];

export default function TemplateSettingsModal({ template, catalogEntry, onClose, onSaved }) {
  const [templateCode, setTemplateCode] = useState(template?.template_code || catalogEntry?.templateCode || '');
  const [docName, setDocName]           = useState(template?.doc_name || catalogEntry?.name || '');
  const [stateCode, setStateCode]       = useState(template?.state_code || catalogEntry?.stateCode || '');
  const [category, setCategory]         = useState(() => {
    // Try to infer category from notes if stored there
    if (template?.notes) {
      const match = template.notes.match(/^Category: ([^—]+)/);
      if (match) return match[1].trim();
    }
    return catalogEntry?.category || '';
  });
  const [notes, setNotes]               = useState(() => {
    if (template?.notes) {
      return template.notes.replace(/^Category: [^—]+ — /, '').replace(/^Category: [^—]+$/, '').trim();
    }
    return template?.notes || '';
  });
  const [applicableProjectTypes, setApplicableProjectTypes] = useState(template?.applicable_project_types || []);
  const [soldToRoles, setSoldToRoles]   = useState(template?.sold_to_roles || []);
  const [isRequired, setIsRequired]     = useState(template?.is_required ?? false);
  const [complianceStage, setComplianceStage] = useState(template?.compliance_stage || '');
  const [displayOrder, setDisplayOrder] = useState(template?.display_order ?? '');
  const [saving, setSaving]             = useState(false);

  const toggleRole = (val) => {
    setSoldToRoles(prev =>
      prev.includes(val) ? prev.filter(r => r !== val) : [...prev, val]
    );
  };

  const handleSave = async () => {
    setSaving(true);

    const notesValue = [category ? `Category: ${category}` : '', notes].filter(Boolean).join(' — ');

    const payload = {
      template_code: templateCode.trim().toUpperCase(),
      doc_name:      docName.trim(),
      state_code:    stateCode,
      notes:         notesValue || null,
      applicable_project_types: applicableProjectTypes.length > 0 ? applicableProjectTypes : null,
      sold_to_roles:            soldToRoles.length > 0 ? soldToRoles : null,
      is_required:              isRequired,
      compliance_stage:         complianceStage || null,
      display_order:            displayOrder !== '' ? Number(displayOrder) : null,
    };

    if (template?.id) {
      await base44.entities.ComplianceDocTemplate.update(template.id, payload);
    } else {
      // No template record exists yet — create one with settings
      await base44.entities.ComplianceDocTemplate.create({
        ...payload,
        is_active: true,
        version: 1,
      });
    }

    toast.success('Template settings saved');
    setSaving(false);
    onSaved();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-600" />
            Template Settings
          </DialogTitle>
        </DialogHeader>

        {!template?.id && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800 mb-2">
            This template hasn't been uploaded yet — settings will apply after a file is uploaded.
          </div>
        )}

        <div className="space-y-4 mt-1">
          {/* Identity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">State</label>
              <Select value={stateCode} onValueChange={setStateCode}>
                <SelectTrigger className="text-sm h-8"><SelectValue placeholder="State…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">Generic / Multi-State</SelectItem>
                  {US_STATES.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-1">Template Code</label>
              <Input
                value={templateCode}
                onChange={e => setTemplateCode(e.target.value)}
                className="text-sm font-mono h-8"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Document Name</label>
            <Input value={docName} onChange={e => setDocName(e.target.value)} className="text-sm h-8" />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Category</label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="text-sm h-8"><SelectValue placeholder="Select category…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={null} className="text-xs">— None —</SelectItem>
                {CATEGORIES.map(c => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Applicability</p>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-2">Project Types</label>
                <ProjectTypeMultiSelect value={applicableProjectTypes} onChange={setApplicableProjectTypes} />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-2">Sold-To / Role Applicability</label>
                <div className="space-y-1.5">
                  {SOLD_TO_ROLES.map(r => (
                    <label key={r.value} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={soldToRoles.includes(r.value)}
                        onCheckedChange={() => toggleRole(r.value)}
                      />
                      <span className="text-sm text-gray-700">{r.label}</span>
                    </label>
                  ))}
                  {soldToRoles.length === 0 && (
                    <p className="text-[10px] text-gray-400 mt-1">No selection = applies to all roles</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Compliance Logic</p>

            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={isRequired} onCheckedChange={setIsRequired} />
                <span className="text-sm font-medium text-gray-700">Required (vs. Optional)</span>
              </label>

              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Compliance Stage</label>
                <Select value={complianceStage} onValueChange={setComplianceStage}>
                  <SelectTrigger className="text-sm h-8"><SelectValue placeholder="Select stage…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null} className="text-xs">— None —</SelectItem>
                    {COMPLIANCE_STAGES.map(s => <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Display Order / Sequence</label>
                <Input
                  type="number"
                  min="0"
                  value={displayOrder}
                  onChange={e => setDisplayOrder(e.target.value)}
                  placeholder="e.g. 1, 2, 10"
                  className="text-sm h-8 w-32"
                />
                <p className="text-[10px] text-gray-400 mt-0.5">Lower numbers appear first</p>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Notes</label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Internal notes…" className="text-sm h-8" />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving}
              className="bg-slate-700 hover:bg-slate-800 gap-1.5"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Settings className="w-3.5 h-3.5" />}
              {saving ? 'Saving…' : 'Save Settings'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}