import React from 'react';
import { X, Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

export default function TemplatePreviewDialog({ template, catalogEntry, onClose, onDownload }) {
  if (!template) return null;

  const isPdf = template.file_url?.toLowerCase().endsWith('.pdf') ||
    template.file_name?.toLowerCase().endsWith('.pdf');
  const isImage = /\.(png|jpg|jpeg|gif|webp)$/i.test(template.file_url || '');

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-900">{catalogEntry.name}</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {catalogEntry.stateCode} · {catalogEntry.templateCode} · v{template.version || 1}
              {template.created_date && ` · Uploaded ${format(new Date(template.created_date), 'MMM d, yyyy')}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={onDownload} className="gap-1.5 text-xs">
              <Download className="w-3.5 h-3.5" /> Download
            </Button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview area */}
        <div className="flex-1 overflow-hidden bg-gray-50 min-h-[500px]">
          {isPdf ? (
            <iframe
              src={template.file_url}
              className="w-full h-full border-0"
              style={{ minHeight: '500px' }}
              title="Template Preview"
            />
          ) : isImage ? (
            <div className="flex items-center justify-center h-full p-8">
              <img src={template.file_url} alt="Template" className="max-w-full max-h-full object-contain rounded shadow" />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full py-16 text-center">
              <FileText className="w-12 h-12 text-gray-300 mb-3" />
              <p className="text-sm font-semibold text-gray-500">Preview not available for this file type</p>
              <p className="text-xs text-gray-400 mt-1 mb-4">
                {template.file_name || 'Unknown file'} — use Download to view the file
              </p>
              <Button size="sm" variant="outline" onClick={onDownload} className="gap-1.5">
                <Download className="w-3.5 h-3.5" /> Download File
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}