import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, FileText, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import DetectedPlaceholdersPanel from './DetectedPlaceholdersPanel';
import ProjectTypeMultiSelect from './ProjectTypeMultiSelect';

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

export default function NewTemplateUploadDialog({ currentUser, onClose, onSaved }) {
  const [templateCode, setTemplateCode] = useState('');
  const [docName, setDocName] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [applicableProjectTypes, setApplicableProjectTypes] = useState([]);
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [detected, setDetected] = useState(null);
  const [placeholderMappings, setPlaceholderMappings] = useState({});
  const [placeholderTypes, setPlaceholderTypes] = useState({});
  const [allPlaceholders, setAllPlaceholders] = useState(null);
  const fileRef = useRef();

  const handleFileChange = async (e) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setDetected(null);
      setFileUrl(null);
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
    if (!templateCode.trim()) { toast.error('Enter a template code'); return; }
    if (!docName.trim()) { toast.error('Enter a document name'); return; }
    if (!stateCode) { toast.error('Select a state'); return; }
    if (!file) { toast.error('Select a file to upload'); return; }

    setSaving(true);
    let url = fileUrl;
    if (!url) {
      setUploading(true);
      const res = await base44.integrations.Core.UploadFile({ file });
      url = res.file_url;
      setUploading(false);
    }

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
      template_code: templateCode.trim().toUpperCase(),
      doc_name: docName.trim(),
      state_code: stateCode,
      version: 1,
      is_active: true,
      file_url: url,
      file_name: file.name,
      placeholders_json: JSON.stringify(finalPlaceholders),
      uploaded_by: currentUser?.email || 'unknown',
      notes: [category ? `Category: ${category}` : '', notes].filter(Boolean).join(' — '),
      applicable_project_types: applicableProjectTypes.length > 0 ? applicableProjectTypes : null,
    });

    toast.success('New template uploaded');
    setSaving(false);
    onSaved();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className={detected && detected.length > 0 ? "max-w-2xl" : "max-w-md"}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-600" />
            Upload New Template
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* State */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">State *</label>
            <Select value={stateCode} onValueChange={setStateCode}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select state…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">Generic / Multi-State</SelectItem>
                {US_STATES.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Template Code */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Template Code *</label>
            <Input
              value={templateCode}
              onChange={e => setTemplateCode(e.target.value)}
              placeholder="e.g. TX-3, GA-NTO, CUSTOM-01"
              className="text-sm font-mono"
            />
            <p className="text-[10px] text-gray-400 mt-0.5">Unique identifier for this template type</p>
          </div>

          {/* Document Name */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Document Name *</label>
            <Input
              value={docName}
              onChange={e => setDocName(e.target.value)}
              placeholder="e.g. Notice to Owner, Claim of Lien"
              className="text-sm"
            />
          </div>

          {/* Category */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Category</label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select category…" /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map(c => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Project Types */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Applicable Project Types</label>
            <ProjectTypeMultiSelect value={applicableProjectTypes} onChange={setApplicableProjectTypes} />
          </div>

          {/* File picker */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Template File *</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-200 rounded-lg p-5 text-center cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/30 transition-colors"
            >
              {file ? (
                <div className="flex items-center gap-2 justify-center">
                  <FileText className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm font-medium text-gray-900">{file.name}</span>
                  <span className="text-xs text-gray-400">({(file.size / 1024).toFixed(0)} KB)</span>
                </div>
              ) : (
                <>
                  <Upload className="w-7 h-7 text-gray-300 mx-auto mb-1.5" />
                  <p className="text-xs text-gray-500">Click to select file (PDF, DOCX, etc.)</p>
                </>
              )}
            </div>
            <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx,.html,.htm" />
          </div>

          {scanning && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-blue-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Scanning file for placeholders…
            </div>
          )}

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

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Notes (optional)</label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Source, revision notes" className="text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!file || !templateCode || !docName || !stateCode || saving}
              className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? 'Uploading…' : saving ? 'Saving…' : 'Upload Template'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}