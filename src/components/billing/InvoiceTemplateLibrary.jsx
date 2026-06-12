import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {
  FileText, Plus, Star, StarOff, Eye, Edit2, Trash2, Upload, ToggleLeft, ToggleRight,
  CheckCircle2, Search
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { toast } from 'sonner';

import TemplateUploadModal from './templates/TemplateUploadModal';
import TemplatePreviewModal from './templates/TemplatePreviewModal';

const CATEGORY_LABELS = {
  standard: 'Standard',
  detailed: 'Detailed Itemized',
  simplified: 'Simplified',
  collections: 'Collections',
  client_specific: 'Client-Specific',
  custom: 'Custom',
};

const CATEGORY_COLORS = {
  standard: 'bg-blue-50 text-blue-700 border-blue-200',
  detailed: 'bg-purple-50 text-purple-700 border-purple-200',
  simplified: 'bg-teal-50 text-teal-700 border-teal-200',
  collections: 'bg-red-50 text-red-700 border-red-200',
  client_specific: 'bg-amber-50 text-amber-700 border-amber-200',
  custom: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function InvoiceTemplateLibrary() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [editTemplate, setEditTemplate] = useState(null);
  const [previewTemplate, setPreviewTemplate] = useState(null);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['invoice-templates'],
    queryFn: () => base44.entities.InvoiceTemplate.list('-created_date', 100),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['invoice-templates'] });

  const filtered = templates.filter(t =>
    !search || t.name?.toLowerCase().includes(search.toLowerCase()) ||
    t.description?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSetDefault = async (template) => {
    // Clear existing defaults
    const currentDefaults = templates.filter(t => t.is_default && t.id !== template.id);
    for (const d of currentDefaults) {
      await base44.entities.InvoiceTemplate.update(d.id, { is_default: false });
    }
    await base44.entities.InvoiceTemplate.update(template.id, { is_default: !template.is_default });
    toast.success(template.is_default ? 'Default removed' : `"${template.name}" set as default`);
    refresh();
  };

  const handleToggleActive = async (template) => {
    await base44.entities.InvoiceTemplate.update(template.id, { is_active: !template.is_active });
    toast.success(template.is_active ? 'Template deactivated' : 'Template activated');
    refresh();
  };

  const handleDelete = async (template) => {
    if (!window.confirm(`Delete "${template.name}"? This cannot be undone.`)) return;
    await base44.entities.InvoiceTemplate.delete(template.id);
    toast.success('Template deleted');
    refresh();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <FileText className="w-4 h-4 text-gray-400" /> Invoice Templates ({templates.length})
        </h3>
        <Button size="sm" onClick={() => { setEditTemplate(null); setShowUpload(true); }} className="bg-emerald-600 hover:bg-emerald-700 gap-1.5">
          <Plus className="w-3.5 h-3.5" /> New Template
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search templates..." className="pl-9 text-sm" />
      </div>

      {/* Template Grid */}
      {isLoading ? (
        <div className="py-12 text-center text-gray-400 text-sm">Loading templates...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-12 text-center">
          <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-gray-500">No templates yet</p>
          <p className="text-xs text-gray-400 mt-1 mb-4">Upload your first invoice template to get started</p>
          <Button size="sm" onClick={() => setShowUpload(true)} className="bg-emerald-600 hover:bg-emerald-700 gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Upload Template
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(t => (
            <div
              key={t.id}
              className={`bg-white border rounded-xl p-4 transition-all hover:shadow-md ${
                !t.is_active ? 'opacity-60 border-gray-200' : t.is_default ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-gray-200'
              }`}
            >
              {/* Thumbnail / icon */}
              <div className="w-full h-32 rounded-lg bg-gray-50 border border-gray-100 mb-3 flex items-center justify-center overflow-hidden">
                {t.file_url ? (
                  <img src={t.file_url} alt={t.name} className="w-full h-full object-contain" onError={e => { e.target.style.display = 'none'; }} />
                ) : (
                  <FileText className="w-10 h-10 text-gray-300" />
                )}
              </div>

              {/* Info */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-gray-900 truncate">{t.name}</h4>
                  {t.description && <p className="text-[10px] text-gray-400 truncate mt-0.5">{t.description}</p>}
                </div>
                {t.is_default && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold flex-shrink-0">
                    <Star className="w-2.5 h-2.5" /> Default
                  </span>
                )}
              </div>

              {/* Meta row */}
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${CATEGORY_COLORS[t.category] || CATEGORY_COLORS.custom}`}>
                  {CATEGORY_LABELS[t.category] || t.category}
                </span>
                <span className="text-[10px] text-gray-400">v{t.version || 1}</span>
                {t.is_active ? (
                  <span className="text-[10px] text-green-600 font-semibold">Active</span>
                ) : (
                  <span className="text-[10px] text-gray-400 font-semibold">Inactive</span>
                )}
                {t.created_date && (
                  <span className="text-[10px] text-gray-400">{format(new Date(t.created_date), 'MMM d, yyyy')}</span>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 border-t border-gray-100 pt-3">
                <button onClick={() => setPreviewTemplate(t)} className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50" title="Preview">
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => { setEditTemplate(t); setShowUpload(true); }} className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50" title="Edit">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => handleSetDefault(t)} className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50" title={t.is_default ? 'Remove default' : 'Set as default'}>
                  {t.is_default ? <StarOff className="w-3.5 h-3.5" /> : <Star className="w-3.5 h-3.5" />}
                </button>
                <button onClick={() => handleToggleActive(t)} className="p-1.5 rounded-lg text-gray-400 hover:text-teal-600 hover:bg-teal-50" title={t.is_active ? 'Deactivate' : 'Activate'}>
                  {t.is_active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                </button>
                <div className="flex-1" />
                <button onClick={() => handleDelete(t)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50" title="Delete">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Edit Modal */}
      {showUpload && (
        <TemplateUploadModal
          template={editTemplate}
          onClose={() => { setShowUpload(false); setEditTemplate(null); }}
          onSaved={() => { setShowUpload(false); setEditTemplate(null); refresh(); }}
        />
      )}

      {/* Preview Modal */}
      {previewTemplate && (
        <TemplatePreviewModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
        />
      )}
    </div>
  );
}