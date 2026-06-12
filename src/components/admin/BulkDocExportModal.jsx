import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, FileArchive, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function BulkDocExportModal({ open, onOpenChange, selectedProjects = [], organizations = [] }) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const getClientName = (orgId) => organizations.find(o => o.id === orgId)?.name || '—';

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setSuccess(false);

    try {
      const projectIds = selectedProjects.map(p => p.id);
      const response = await base44.functions.invoke('bulkExportProjectDocs', {
        projectIds,
        format: 'zip',
      });

      // The response should be a binary blob; download it
      if (response.data instanceof Blob) {
        const url = URL.createObjectURL(response.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = `project_documents_${new Date().toISOString().slice(0, 10)}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setSuccess(true);
      } else if (response.data?.error) {
        setError(response.data.error);
      } else {
        // Try to trigger download from raw response
        const blob = new Blob([JSON.stringify(response.data)], { type: 'application/json' });
        setError('Export returned unexpected format. The server may not have found finalized documents for these projects.');
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileArchive className="w-5 h-5 text-purple-600" />
            Bulk Export Documents
          </DialogTitle>
          <DialogDescription className="text-xs">
            Export all finalized (mailed/recorded) documents for the selected projects as a single ZIP file.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Project list */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Selected Projects ({selectedProjects.length})
            </p>
            <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-50">
              {selectedProjects.map(p => (
                <div key={p.id} className="flex items-center justify-between px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {p.job_number && (
                        <span className="text-[10px] font-mono text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                          {p.job_number}
                        </span>
                      )}
                      <span className="text-xs font-medium text-gray-900 truncate">{p.name}</span>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-0.5">{getClientName(p.organization_id)} · {p.state || '—'}</p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    p.status === 'active' ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-gray-50 text-gray-600 border-gray-200'
                  }`}>
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <p className="text-xs text-blue-700">
              <strong>Included:</strong> All documents with status "Mailed", "Served", "Recorded", or "Completed".
              Each project's documents will be organized into a separate folder within the ZIP.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-700">{error}</p>
            </div>
          )}

          {/* Success */}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <p className="text-xs text-green-700 font-medium">Export downloaded successfully!</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleExport}
              disabled={exporting || selectedProjects.length === 0}
              className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download ZIP
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}