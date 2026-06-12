import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';

export default function CountyRecorderImport({ open, onOpenChange }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const isValid = selectedFile.name.endsWith('.xlsx') || 
                      selectedFile.name.endsWith('.xls') || 
                      selectedFile.name.endsWith('.csv');
      
      if (!isValid) {
        setError('Please upload an Excel (.xlsx, .xls) or CSV (.csv) file');
        return;
      }
      
      setFile(selectedFile);
      setError(null);
      setImportResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      // Upload file
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      setUploading(false);
      setImporting(true);

      // Import via backend function
      const result = await base44.functions.invoke('importCountyRecorders', { file_url });

      setImporting(false);
      setImportResult(result.data);
      
      if (result.data.success) {
        setTimeout(() => {
          onOpenChange(false);
          setFile(null);
          setImportResult(null);
        }, 3000);
      }
    } catch (err) {
      setUploading(false);
      setImporting(false);
      
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else {
        setError(err.message || 'Import failed');
      }
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setFile(null);
    setError(null);
    setImportResult(null);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import County Recorder Dataset</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* File Upload */}
          {!importResult && (
            <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-gray-300 transition-colors">
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                <div className="w-12 h-12 rounded-lg bg-purple-50 flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-6 h-6 text-purple-600" />
                </div>
                {file ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-gray-500" />
                      <p className="text-sm font-medium text-gray-900">{file.name}</p>
                    </div>
                    <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-1">
                      Click to upload file
                    </p>
                    <p className="text-xs text-gray-400">
                      Excel (.xlsx, .xls) or CSV (.csv)
                    </p>
                  </div>
                )}
              </label>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-900 mb-1">Import Failed</p>
                  <p className="text-xs text-red-700">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Progress Display */}
          {(uploading || importing) && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <div>
                  <p className="text-sm font-semibold text-blue-900">
                    {uploading ? 'Uploading file...' : 'Importing records...'}
                  </p>
                  <p className="text-xs text-blue-700">
                    {importing && 'Processing in batches to avoid timeout. This may take a moment.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Success/Result Display */}
          {importResult && (
            <div className={`border rounded-lg p-4 ${
              importResult.success 
                ? 'bg-green-50 border-green-200' 
                : 'bg-amber-50 border-amber-200'
            }`}>
              <div className="flex items-start gap-3">
                {importResult.success ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className={`text-sm font-semibold mb-2 ${
                    importResult.success ? 'text-green-900' : 'text-amber-900'
                  }`}>
                    {importResult.message}
                  </p>
                  
                  {importResult.summary && (
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Total Rows:</span>
                        <span className="font-semibold text-gray-900">{importResult.summary.total_rows_found}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-green-600">Imported (New):</span>
                        <span className="font-semibold text-green-700">{importResult.summary.total_imported}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-blue-600">Updated (Existing):</span>
                        <span className="font-semibold text-blue-700">{importResult.summary.total_updated}</span>
                      </div>
                      {importResult.summary.total_failed > 0 && (
                        <div className="flex justify-between">
                          <span className="text-red-600">Failed:</span>
                          <span className="font-semibold text-red-700">{importResult.summary.total_failed}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {importResult.failed_batches && importResult.failed_batches.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-amber-200">
                      <p className="text-xs font-semibold text-amber-900 mb-1">Failed Batches:</p>
                      {importResult.failed_batches.map((fb, idx) => (
                        <p key={idx} className="text-xs text-amber-700">
                          Batch {fb.batch}: {fb.error}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={handleClose}>
              {importResult ? 'Close' : 'Cancel'}
            </Button>
            {!importResult && (
              <Button
                onClick={handleImport}
                disabled={!file || uploading || importing}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                {uploading || importing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {uploading ? 'Uploading...' : 'Importing...'}
                  </>
                ) : (
                  <>Import Dataset</>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}