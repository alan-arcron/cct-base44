import React, { useState } from 'react';
import { BookmarkCheck, Play, Trash2, Share2, Clock, Search, Star } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function SavedReportsPanel({ savedReports = [], onRunSavedReport, onRefresh }) {
  const [search, setSearch] = useState('');

  const filtered = savedReports.filter(r => {
    if (!search) return true;
    const q = search.toLowerCase();
    return r.name.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q);
  });

  const handleDelete = async (report) => {
    if (!window.confirm(`Delete saved report "${report.name}"?`)) return;
    await base44.entities.SavedReport.delete(report.id);
    toast.success('Report deleted');
    onRefresh?.();
  };

  const handleToggleShare = async (report) => {
    await base44.entities.SavedReport.update(report.id, { is_shared: !report.is_shared });
    toast.success(report.is_shared ? 'Report is now private' : 'Report shared with team');
    onRefresh?.();
  };

  const handleToggleFavorite = async (report) => {
    await base44.entities.SavedReport.update(report.id, { is_favorite: !report.is_favorite });
    onRefresh?.();
  };

  if (savedReports.length === 0) {
    return (
      <div className="text-center py-20">
        <BookmarkCheck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <h3 className="text-base font-semibold text-gray-700 mb-1">No Saved Reports</h3>
        <p className="text-sm text-gray-400 max-w-sm mx-auto">
          Run a standard report or build a custom report and save it to see it here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search saved reports..." className="pl-10" />
        </div>
        <span className="text-xs text-gray-400">{filtered.length} saved reports</span>
      </div>

      <div className="space-y-3">
        {filtered.sort((a, b) => (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0)).map(report => {
          let config = {};
          try { config = JSON.parse(report.config_json || '{}'); } catch {}
          return (
            <div key={report.id} className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-sm font-semibold text-gray-900 truncate">{report.name}</h4>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      report.report_type === 'custom' ? 'bg-purple-100 text-purple-700'
                        : report.report_type === 'standard' ? 'bg-teal-100 text-teal-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}>
                      {report.report_type}
                    </span>
                    {report.is_shared && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700">Shared</span>
                    )}
                  </div>
                  {report.description && <p className="text-xs text-gray-500 mb-2">{report.description}</p>}
                  <div className="flex items-center gap-3 text-[10px] text-gray-400">
                    {report.category && <span className="capitalize">{report.category}</span>}
                    {config.source && <span>Source: {config.source}</span>}
                    {report.run_count > 0 && <span>Runs: {report.run_count}</span>}
                    {report.last_run_at && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Last: {format(new Date(report.last_run_at), 'MM/dd/yyyy')}
                      </span>
                    )}
                    <span>By: {report.created_by}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 ml-3 flex-shrink-0">
                  <button onClick={() => handleToggleFavorite(report)} className={`p-1.5 rounded ${report.is_favorite ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}>
                    <Star className={`w-3.5 h-3.5 ${report.is_favorite ? 'fill-amber-500' : ''}`} />
                  </button>
                  <button onClick={() => handleToggleShare(report)} className="p-1.5 rounded text-gray-400 hover:text-blue-500">
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(report)} className="p-1.5 rounded text-gray-400 hover:text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <Button size="sm" onClick={() => onRunSavedReport(report)} className="h-7 text-xs gap-1 ml-1 bg-[#7C3AED] hover:bg-[#6D28D9]">
                    <Play className="w-3 h-3" /> Run
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}