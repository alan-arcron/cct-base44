import React from 'react';
import { FileText, Upload, Eye, Download, List, Clock, CheckCircle2, XCircle, Code2, Pencil, Activity, Settings } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { getProjectTypeLabel } from '@/lib/projectTypeOptions';

export default function TemplateCard({ catalogEntry, activeTemplate, versionCount, hasBuiltIn, onUpload, onPreview, onDownload, onPlaceholders, onEditPlaceholders, onHistory, onSettings, usageStats }) {
  const hasUploadedFile = !!activeTemplate?.file_url;
  // A template is "active" if it has an uploaded file OR a built-in code renderer
  const isActive = hasUploadedFile || hasBuiltIn;

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                {catalogEntry.templateCode}
              </span>
              <span className="text-[10px] text-gray-400 uppercase font-semibold">{catalogEntry.category}</span>
            </div>
            <h4 className="text-sm font-bold text-gray-900 leading-tight">{catalogEntry.name}</h4>
          </div>
          {/* Status indicator */}
          <div className="flex-shrink-0">
            {hasUploadedFile ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-50 text-green-700 border border-green-200">
                <CheckCircle2 className="w-2.5 h-2.5" /> Uploaded
              </span>
            ) : hasBuiltIn ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                <Code2 className="w-2.5 h-2.5" /> Built-in Template
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-500 border border-gray-200">
                <XCircle className="w-2.5 h-2.5" /> No Template
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Template info */}
      <div className="px-4 py-3">
        {hasUploadedFile ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <div>
                <span className="text-gray-400 font-semibold">File:</span>
                <span className="ml-1 text-gray-700 truncate">{activeTemplate.file_name || 'Uploaded file'}</span>
              </div>
              <div>
                <span className="text-gray-400 font-semibold">Version:</span>
                <span className="ml-1 text-gray-700">v{activeTemplate.version || 1}</span>
              </div>
              <div>
                <span className="text-gray-400 font-semibold">Uploaded:</span>
                <span className="ml-1 text-gray-700">
                  {activeTemplate.created_date ? format(new Date(activeTemplate.created_date), 'MMM d, yyyy') : '—'}
                </span>
              </div>
              <div>
                <span className="text-gray-400 font-semibold">By:</span>
                <span className="ml-1 text-gray-700 truncate">{activeTemplate.uploaded_by || '—'}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <List className="w-3 h-3 text-gray-400" />
              <span className="text-gray-500">
                {(() => {
                  try { return JSON.parse(activeTemplate.placeholders_json || '[]').length; } catch { return 0; }
                })()} placeholders configured
              </span>
            </div>
            {activeTemplate.applicable_project_types && activeTemplate.applicable_project_types.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs mt-1">
                <span className="text-gray-400 font-medium">Applies to:</span>
                <span className="text-gray-600">
                  {activeTemplate.applicable_project_types.map(t => getProjectTypeLabel(t)).join(', ')}
                </span>
              </div>
            )}
          </div>
        ) : hasBuiltIn ? (
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <Code2 className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-gray-700">Auto-generated from project data</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  This template is rendered dynamically using project, party, and organization data. No file upload needed.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <List className="w-3 h-3 text-gray-400" />
              <span className="text-gray-500">
                {catalogEntry.placeholders?.length || 0} data fields auto-populated
              </span>
            </div>
          </div>
        ) : (
          <div className="text-center py-3">
            <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-xs text-gray-400">No template configured yet</p>
            <p className="text-[10px] text-gray-300 mt-0.5">Upload a file or request a built-in renderer</p>
          </div>
        )}
      </div>

      {/* Usage Stats */}
      <div className="px-4 py-2.5 border-t border-gray-100 bg-blue-50/30">
        <div className="flex items-center gap-1.5 mb-1.5">
          <Activity className="w-3 h-3 text-blue-400" />
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Usage</span>
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex gap-6">
            <div>
              <span className="text-gray-400 font-semibold text-[10px]">Times Used</span>
              <p className="font-bold text-gray-800 mt-0.5">{usageStats?.times_used || 0}</p>
            </div>
            <div>
              <span className="text-gray-400 font-semibold text-[10px]">Last Used</span>
              <p className="font-semibold text-gray-700 mt-0.5 text-[11px]">
                {usageStats?.last_used_at
                  ? format(new Date(usageStats.last_used_at), 'MMM d, yyyy')
                  : 'Never'}
              </p>
            </div>
          </div>
          <div>
            <span className="text-gray-400 font-semibold text-[10px]">Last Used On</span>
            <p className="font-semibold text-gray-700 mt-0.5 text-[11px] truncate" title={usageStats?.last_used_project || '—'}>
              {usageStats?.last_used_project || '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/50 flex items-center gap-1.5 flex-wrap">
        {hasUploadedFile ? (
          <>
            <Button size="sm" variant="outline" onClick={onPreview} className="text-[11px] h-7 px-2.5 gap-1">
              <Eye className="w-3 h-3" /> Preview
            </Button>
            <Button size="sm" variant="outline" onClick={onDownload} className="text-[11px] h-7 px-2.5 gap-1">
              <Download className="w-3 h-3" /> Download
            </Button>
            <Button size="sm" variant="outline" onClick={onUpload} className="text-[11px] h-7 px-2.5 gap-1 border-amber-200 text-amber-700 hover:bg-amber-50">
              <Upload className="w-3 h-3" /> Replace
            </Button>
            {onEditPlaceholders && (
              <Button size="sm" variant="outline" onClick={onEditPlaceholders} className="text-[11px] h-7 px-2.5 gap-1 border-blue-200 text-blue-700 hover:bg-blue-50">
                <Pencil className="w-3 h-3" /> Edit Placeholders
              </Button>
            )}
            {onSettings && (
              <Button size="sm" variant="outline" onClick={onSettings} className="text-[11px] h-7 px-2.5 gap-1 border-slate-200 text-slate-700 hover:bg-slate-50">
                <Settings className="w-3 h-3" /> Settings
              </Button>
            )}
          </>
        ) : (
          <>
            <Button size="sm" variant="outline" onClick={onUpload} className="text-[11px] h-7 px-2.5 gap-1">
              <Upload className="w-3 h-3" /> Upload Override
            </Button>
            {onSettings && (
              <Button size="sm" variant="outline" onClick={onSettings} className="text-[11px] h-7 px-2.5 gap-1 border-slate-200 text-slate-700 hover:bg-slate-50">
                <Settings className="w-3 h-3" /> Settings
              </Button>
            )}
          </>
        )}
        <Button size="sm" variant="outline" onClick={onPlaceholders} className="text-[11px] h-7 px-2.5 gap-1">
          <List className="w-3 h-3" /> Placeholders
        </Button>
        {versionCount > 1 && (
          <Button size="sm" variant="outline" onClick={onHistory} className="text-[11px] h-7 px-2.5 gap-1">
            <Clock className="w-3 h-3" /> History ({versionCount})
          </Button>
        )}
      </div>
    </div>
  );
}