import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Pencil, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import DetectedPlaceholdersPanel from './DetectedPlaceholdersPanel';

export default function EditPlaceholdersDialog({ template, onClose, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [customPlaceholders, setCustomPlaceholders] = useState(null); // null = not changed

  // Parse existing placeholders and pre-populate mappings/types from saved data
  const [detected, setDetected] = useState(() => {
    try {
      const existing = JSON.parse(template.placeholders_json || '[]');
      return existing.map(p => ({
        raw: p.detected ? `{${p.label || p.detected}}` : `{${p.key}}`,
        inner: p.label || p.key?.replace(/_/g, ' ') || p.detected,
        normalized: p.detected || p.key,
        count: 1,
        type: p.type || undefined,
        isCustom: !!p.isCustom,
        existingKey: p.unmapped ? null : (p.key || null), // preserve existing mapping
      }));
    } catch { return []; }
  });

  const [placeholderMappings, setPlaceholderMappings] = useState(() => {
    const initial = {};
    detected.forEach(p => {
      if (p.existingKey) initial[p.normalized] = p.existingKey;
    });
    return initial;
  });

  const [placeholderTypes, setPlaceholderTypes] = useState(() => {
    const initial = {};
    detected.forEach(p => {
      if (p.type) initial[p.normalized] = p.type;
    });
    return initial;
  });

  const handleRescan = async () => {
    if (!template.file_url) { toast.error('No file URL available'); return; }
    setRescanning(true);
    const result = await base44.functions.invoke('parseTemplatePlaceholders', { file_url: template.file_url });
    const found = result.data?.placeholders || [];
    // Preserve any custom placeholders that were manually added
    const customs = (customPlaceholders || detected).filter(p => p.isCustom);
    setDetected([...found, ...customs]);
    setPlaceholderMappings({});
    setPlaceholderTypes({});
    setRescanning(false);
    if (found.length > 0) {
      toast.success(`Found ${found.length} placeholders in file${customs.length ? ` (+ ${customs.length} custom)` : ''}`);
    } else {
      toast.info('No placeholders detected in file');
    }
  };

  const handlePlaceholdersChange = (updated) => {
    setCustomPlaceholders(updated);
  };

  const handleSave = async () => {
    setSaving(true);
    // Use the latest placeholder list from the child panel, falling back to the initial detected set
    const allPlaceholders = customPlaceholders || detected;

    const finalPlaceholders = allPlaceholders.map(p => {
      const mapping = placeholderMappings[p.normalized];
      const type = placeholderTypes[p.normalized] || p.type || 'text';
      if (mapping) {
        return {
          key: mapping,
          label: mapping.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
          detected: p.normalized,
          type,
          isCustom: !!p.isCustom,
        };
      }
      return {
        key: p.normalized,
        label: p.inner,
        detected: p.normalized,
        unmapped: true,
        type,
        isCustom: !!p.isCustom,
      };
    });

    await base44.entities.ComplianceDocTemplate.update(template.id, {
      placeholders_json: JSON.stringify(finalPlaceholders),
    });

    toast.success(`Updated ${finalPlaceholders.length} placeholders`);
    setSaving(false);
    onSaved();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-blue-600" />
            Edit Placeholders — {template.doc_name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* Template info */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-gray-900">{template.doc_name}</p>
              <p className="text-xs text-gray-500">
                {template.state_code} · {template.template_code} · v{template.version || 1} · {template.file_name || 'Uploaded file'}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRescan}
              disabled={rescanning}
              className="gap-1.5 text-xs"
            >
              {rescanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Re-scan File
            </Button>
          </div>

          {rescanning && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-blue-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Scanning file for placeholders…
            </div>
          )}

          {!rescanning && (
            <DetectedPlaceholdersPanel
              detectedPlaceholders={detected}
              initialMappings={placeholderMappings}
              initialTypes={placeholderTypes}
              onMappingsChange={setPlaceholderMappings}
              onTypesChange={setPlaceholderTypes}
              onPlaceholdersChange={handlePlaceholdersChange}
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving}
              className="bg-blue-600 hover:bg-blue-700 gap-1.5"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Pencil className="w-3.5 h-3.5" />}
              {saving ? 'Saving…' : 'Save Placeholders'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}