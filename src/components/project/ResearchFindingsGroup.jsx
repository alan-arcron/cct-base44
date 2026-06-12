import React, { useState, useRef } from 'react';
import BondInfoResearchGroup from '@/components/research/BondInfoResearchGroup';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { FileSearch, Plus, Trash2, Upload, ExternalLink, X, FileText, ChevronDown, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

const DOC_TYPE_OPTIONS = [
  { value: 'deed',         label: 'Deed' },
  { value: 'mortgage',     label: 'Mortgage' },
  { value: 'noc',          label: 'Notice of Commencement (NOC)' },
  { value: 'lien',         label: 'Lien' },
  { value: 'easement',     label: 'Easement' },
  { value: 'judgment',     label: 'Judgment' },
  { value: 'lis_pendens',  label: 'Lis Pendens' },
  { value: 'cc_rs',        label: "CC&R's" },
  { value: 'plat',         label: 'Plat Map' },
  { value: 'other',        label: 'Other' },
];

const DOC_LABELS = Object.fromEntries(DOC_TYPE_OPTIONS.map(d => [d.value, d.label]));

const EMPTY_FORM = { document_type: '', document_number: '', recording_date: '', notes: '' };

function AddFindingForm({ projectId, organizationId, onCancel, onSaved }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef();

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!form.document_type) return;
    setSaving(true);
    const user = await base44.auth.me().catch(() => null);
    let attachment_url = null;
    let attachment_name = null;
    if (file) {
      const res = await base44.integrations.Core.UploadFile({ file });
      attachment_url = res.file_url;
      attachment_name = file.name;
    }
    await base44.entities.ResearchFinding.create({
      project_id: projectId,
      organization_id: organizationId,
      document_type: form.document_type,
      document_number: form.document_number || null,
      recording_date: form.recording_date || null,
      notes: form.notes || null,
      attachment_url,
      attachment_name,
      added_by_email: user?.email || '',
      added_by_name: user?.full_name || user?.email || '',
    });
    setSaving(false);
    onSaved();
  };

  return (
    <div className="mx-4 mb-3 p-4 bg-white border border-blue-200 rounded-xl shadow-sm">
      <p className="text-xs font-semibold text-blue-600 mb-3">Add Document Finding</p>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div className="col-span-2">
          <label className="text-xs text-gray-500 mb-0.5 block">Document Type <span className="text-red-400">*</span></label>
          <select
            value={form.document_type}
            onChange={e => set('document_type', e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white"
          >
            <option value="">— Select type —</option>
            {DOC_TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-0.5 block">Document / Instrument #</label>
          <input
            className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="e.g. 2024-001234"
            value={form.document_number}
            onChange={e => set('document_number', e.target.value)}
          />
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-0.5 block">Recording Date</label>
          <input
            type="date"
            className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200"
            value={form.recording_date}
            onChange={e => set('recording_date', e.target.value)}
          />
        </div>
        <div className="col-span-2">
          <label className="text-xs text-gray-500 mb-0.5 block">Notes</label>
          <input
            className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="Optional notes..."
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
          />
        </div>
        <div className="col-span-2">
          <label className="text-xs text-gray-500 mb-0.5 block">Attachment (optional)</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600"
            >
              <Upload className="w-3.5 h-3.5" />
              {file ? file.name : 'Attach file...'}
            </button>
            {file && (
              <button onClick={() => setFile(null)} className="text-gray-400 hover:text-red-500">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <input ref={fileInputRef} type="file" className="hidden" onChange={e => setFile(e.target.files[0] || null)} />
          </div>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <Button size="sm" onClick={handleSave} disabled={!form.document_type || saving}
          className="bg-blue-600 hover:bg-blue-700 text-white h-7 text-xs">
          {saving ? 'Saving…' : 'Save Finding'}
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} className="h-7 text-xs">Cancel</Button>
      </div>
    </div>
  );
}

export default function ResearchFindingsGroup({ project, currentUser, onProjectUpdated, adminView = false }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const { data: findings = [] } = useQuery({
    queryKey: ['research_findings', project.id],
    queryFn: () => base44.entities.ResearchFinding.filter({ project_id: project.id }),
  });

  const handleDelete = async (id) => {
    await base44.entities.ResearchFinding.delete(id);
    queryClient.invalidateQueries({ queryKey: ['research_findings', project.id] });
  };

  const handleSaved = () => {
    setShowForm(false);
    queryClient.invalidateQueries({ queryKey: ['research_findings', project.id] });
  };

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mb-3">
      {/* Header */}
      <button
        onClick={() => setCollapsed(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 border-b bg-blue-50 border-blue-100 hover:bg-blue-100 transition-colors"
      >
        <div className="flex items-center gap-2">
          {collapsed ? <ChevronRight className="w-4 h-4 text-blue-500" /> : <ChevronDown className="w-4 h-4 text-blue-500" />}
          <FileSearch className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-semibold text-gray-800">Group 3 - Additional Verification</span>
          {findings.length > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700">{findings.length} found</span>
          )}
        </div>
        <div onClick={e => e.stopPropagation()}>
          {!collapsed && (
            <button
              onClick={() => setShowForm(o => !o)}
              className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-blue-300 bg-white text-blue-700 hover:bg-blue-50 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Document
            </button>
          )}
        </div>
      </button>

      {!collapsed && (
      <div className="bg-white">
        <div className="px-4 pt-4">
          <BondInfoResearchGroup project={project} currentUser={currentUser} onProjectUpdated={onProjectUpdated} adminView={adminView} />
        </div>
        {showForm && (
          <AddFindingForm
            projectId={project.id}
            organizationId={project.organization_id}
            onCancel={() => setShowForm(false)}
            onSaved={handleSaved}
          />
        )}

        {findings.length === 0 && !showForm ? (
          <div className="px-4 py-5 text-center">
            <FileText className="w-6 h-6 text-gray-300 mx-auto mb-1.5" />
            <p className="text-sm text-gray-400">No document findings recorded yet.</p>
            <p className="text-xs text-gray-300 mt-0.5">Add deeds, mortgages, NOCs, and other recorded documents found during research.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {findings.map(f => (
              <div key={f.id} className="flex items-start gap-3 px-4 py-3 group">
                <FileText className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-gray-800">{DOC_LABELS[f.document_type] || f.document_type}</span>
                    {f.document_number && (
                      <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded font-mono">{f.document_number}</span>
                    )}
                    {f.recording_date && (
                      <span className="text-xs text-gray-400">Recorded: {format(new Date(f.recording_date), 'MMM d, yyyy')}</span>
                    )}
                  </div>
                  {f.notes && <p className="text-xs text-gray-500 mt-0.5">{f.notes}</p>}
                  <div className="flex items-center gap-3 mt-1">
                    {f.attachment_url && (
                      <a href={f.attachment_url} target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-xs text-blue-600 hover:underline">
                        <ExternalLink className="w-3 h-3" /> {f.attachment_name || 'View attachment'}
                      </a>
                    )}
                    <span className="text-[10px] text-gray-300">{f.added_by_name}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(f.id)}
                  className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-opacity flex-shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}