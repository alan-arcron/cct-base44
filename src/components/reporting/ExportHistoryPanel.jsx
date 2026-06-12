import React from 'react';
import { History, Download, FileText, Clock, User, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

export default function ExportHistoryPanel({ exportLogs = [] }) {
  if (exportLogs.length === 0) {
    return (
      <div className="text-center py-20">
        <History className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <h3 className="text-base font-semibold text-gray-700 mb-1">No Export History</h3>
        <p className="text-sm text-gray-400 max-w-sm mx-auto">
          When you export reports, a record will appear here with details and download links.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Export History</h3>
        <span className="text-xs text-gray-400">{exportLogs.length} exports</span>
      </div>
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">Report</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">Type</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">Format</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">Rows</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">User</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">Date</th>
              <th className="px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody>
            {exportLogs.map((log) => (
              <tr key={log.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                <td className="px-4 py-2.5 font-medium text-gray-900">{log.report_name}</td>
                <td className="px-4 py-2.5 capitalize text-gray-600">{log.report_type}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                    log.format === 'csv' ? 'bg-green-100 text-green-700'
                    : log.format === 'pdf' ? 'bg-red-100 text-red-700'
                    : 'bg-gray-100 text-gray-600'
                  }`}>
                    {log.format}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-gray-600">{log.row_count?.toLocaleString() || '—'}</td>
                <td className="px-4 py-2.5 text-gray-600">{log.created_by}</td>
                <td className="px-4 py-2.5 text-gray-500">{format(new Date(log.created_date), 'MM/dd/yyyy h:mm a')}</td>
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                    log.status === 'completed' ? 'bg-green-100 text-green-700'
                    : log.status === 'failed' ? 'bg-red-100 text-red-700'
                    : 'bg-amber-100 text-amber-700'
                  }`}>
                    {log.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}