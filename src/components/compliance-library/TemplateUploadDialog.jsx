import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import DetectedPlaceholdersPanel from './DetectedPlaceholdersPanel';
import ProjectTypeMultiSelect from './ProjectTypeMultiSelect';

export default function TemplateUploadDialog({ catalogEntry, existingTemplate, allVersions, currentUser, onClose, onSaved }) {
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState(null);
  const [notes, setNotes] = useState('');
  const [scanning, setScanning] = useState(false);
  const [detected, setDetected] = useState(null); // null = not scanned, [] = scanned but empty
  const [placeholderMappings, setPlaceholderMappings] = useState({});
  const [placeholderTypes, setPlaceholderTypes] = useState({});
  const [allPlaceholders, setAllPlaceholders] = useState(null);
  const [applicableProjectTypes, setApplicableProjectTypes] = useState(
    existingTemplate?.applicable_project_types || []
  );
  const fileRef = useRef();

  const isReplace = !!existingTemplate?.file_url;
  const nextVersion = allVersions.length > 0
    ? Math.max(...allVersions.map(v => v.version || 1)) + 1
    : 1;

  const handleFileChange = async (e) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setDetected(null);
      setFileUrl(null);
      // Auto-scan for placeholders
      setScanning(true);
      const res = await base44.integrations.Core.UploadFile({ file: f });
      setFileUrl(res.file_url);
      const result = await base44.functions.invoke('parseTemplatePlaceholders', { file_url: res.file_url });
      const found = result.data?.placeholders || [];
      setDetected(found);
      setScanning(false);
      if (found.length > 0) {
        toast.success(`Found ${found.length} placeholders in file`);
      }
    }
  };

  const handleSave = async () => {
    if (!file) { toast.error('Please select a file'); return; }
    setSaving(true);

    // Upload file if not already done during scan
    let url = fileUrl;
    if (!url) {
      setUploading(true);
      const res = await base44.integrations.Core.UploadFile({ file });
      url = res.file_url;
      setUploading(false);
    }

    // If replacing, deactivate old active version
    if (isReplace && existingTemplate) {
      await base44.entities.ComplianceDocTemplate.update(existingTemplate.id, { is_active: false });
    }

    // Build placeholders from detected scan mappings
    const currentPlaceholders = allPlaceholders || detected || [];
    const finalPlaceholders = currentPlaceholders.map(p => {
      const mapping = placeholderMappings[p.normalized];
      const type = placeholderTypes[p.normalized] || p.type || 'text';
      if (mapping) {
        return { key: mapping, label: mapping.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), detected: p.normalized, type, isCustom: !!p.isCustom };
      }
      return { key: p.normalized, label: p.inner, detected: p.normalized, unmapped: true, type, isCustom: !!p.isCustom };
    });

    await base44.entities.ComplianceDocTemplate.create({
      template_code: catalogEntry.templateCode,
      doc_name: catalogEntry.name,
      state_code: catalogEntry.stateCode,
      version: nextVersion,
      is_active: true,
      file_url: url,
      file_name: file.name,
      placeholders_json: JSON.stringify(finalPlaceholders),
      uploaded_by: currentUser?.email || 'unknown',
      notes,
      applicable_project_types: applicableProjectTypes.length > 0 ? applicableProjectTypes : null,
    });

    toast.success(isReplace ? `Template replaced (v${nextVersion})` : 'Template uploaded');
    setSaving(false);
    onSaved();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className={detected && detected.length > 0 ? "max-w-2xl" : "max-w-md"}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-600" />
            {isReplace ? 'Replace Template' : 'Upload Template'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* Doc info */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
            <p className="text-xs text-gray-400 font-semibold">Document</p>
            <p className="text-sm font-bold text-gray-900">{catalogEntry.name}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {catalogEntry.stateCode} · {catalogEntry.templateCode} · Version {nextVersion}
            </p>
          </div>

          {isReplace && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800">
              Current version (v{existingTemplate.version || 1}) will be deactivated and kept in history.
            </div>
          )}

          {/* File picker */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Template File *</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-200 rounded-lg p-6 text-center cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/30 transition-colors"
            >
              {file ? (
                <div className="flex items-center gap-2 justify-center">
                  <FileText className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm font-medium text-gray-900">{file.name}</span>
                  <span className="text-xs text-gray-400">({(file.size / 1024).toFixed(0)} KB)</span>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500">Click to select file (PDF, DOCX, etc.)</p>
                </>
              )}
            </div>
            <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx,.html,.htm" />
          </div>

          {/* Scanning indicator */}
          {scanning && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-blue-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Scanning file for placeholders…
            </div>
          )}

          {/* Detected placeholders panel */}
          {detected !== null && detected.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-gray-500 block mb-2">Detected Placeholders</label>
              <DetectedPlaceholdersPanel
                detectedPlaceholders={detected}
                onMappingsChange={setPlaceholderMappings}
                onTypesChange={setPlaceholderTypes}
                onPlaceholdersChange={setAllPlaceholders}
              />
            </div>
          )}

          {detected !== null && detected.length === 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-500 text-center">
              No bracket-enclosed placeholders found in this file. You can still upload it.
            </div>
          )}

          {/* Project Types */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Applicable Project Types</label>
            <ProjectTypeMultiSelect value={applicableProjectTypes} onChange={setApplicableProjectTypes} />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Notes (optional)</label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Updated header format" className="text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!file || saving}
              className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? 'Uploading…' : saving ? 'Saving…' : isReplace ? 'Replace Template' : 'Upload Template'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}