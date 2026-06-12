import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Clock, CheckCircle2, Download, Eye } from 'lucide-react';
import { format } from 'date-fns';

export default function TemplateHistoryDialog({ catalogEntry, versions, onClose, onPreview, onDownload, onActivate }) {
  const sorted = [...versions].sort((a, b) => (b.version || 1) - (a.version || 1));

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-600" />
            Version History — {catalogEntry.name}
          </DialogTitle>
        </DialogHeader>
        <div className="mt-2 space-y-2 max-h-[60vh] overflow-y-auto">
          {sorted.map(v => (
            <div
              key={v.id}
              className={`border rounded-lg px-4 py-3 ${v.is_active ? 'border-green-200 bg-green-50/50' : 'border-gray-200 bg-white'}`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-gray-900">v{v.version || 1}</span>
                  {v.is_active && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700 border border-green-200">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Active
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {v.file_url && (
                    <>
                      <button onClick={() => onPreview(v)} className="p-1 text-gray-400 hover:text-blue-600" title="Preview">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => onDownload(v)} className="p-1 text-gray-400 hover:text-gray-600" title="Download">
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  {!v.is_active && onActivate && (
                    <Button size="sm" variant="outline" onClick={() => onActivate(v)} className="text-[10px] h-6 px-2">
                      Reactivate
                    </Button>
                  )}
                </div>
              </div>
              <div className="text-xs text-gray-500 space-y-0.5">
                <p>{v.file_name || 'Unknown file'}</p>
                <p>
                  Uploaded {v.created_date ? format(new Date(v.created_date), 'MMM d, yyyy h:mm a') : '—'}
                  {v.uploaded_by && ` by ${v.uploaded_by}`}
                </p>
                {v.notes && <p className="text-gray-600 italic mt-1">{v.notes}</p>}
              </div>
            </div>
          ))}
          {sorted.length === 0 && (
            <p className="text-center py-6 text-sm text-gray-400">No versions found.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}