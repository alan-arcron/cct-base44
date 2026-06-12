import React, { useState, useMemo } from 'react';
import { ArrowLeft, Download, Save, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DATA_SOURCES, applyFilters, exportToCSV } from '@/lib/reportingConfig';
import ReportDataTable from './ReportDataTable';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { differenceInDays, format, subDays } from 'date-fns';

/**
 * Runs a standard report by applying source-specific logic,
 * then renders results in a data table with export.
 */
export default function StandardReportRunner({ report, allData = {}, globalFilters = {}, onBack, onLogExport }) {
  const [saving, setSaving] = useState(false);

  const source = DATA_SOURCES[report.dataSource];
  const rawData = allData[report.dataSource] || [];

  // Apply global filters to data
  const filteredData = useMemo(() => {
    let rows = [...rawData];
    const f = globalFilters;

    // Date range filter
    if (f.dateRange && f.dateRange !== 'all') {
      const now = new Date();
      const cutoffMap = { '7d': 7, '30d': 30, '90d': 90, '6mo': 180, '12mo': 365 };
      const days = cutoffMap[f.dateRange];
      if (days) {
        const cutoff = subDays(now, days);
        rows = rows.filter(r => new Date(r.created_date) >= cutoff);
      }
      if (f.dateRange === 'ytd') {
        const yearStart = new Date(now.getFullYear(), 0, 1);
        rows = rows.filter(r => new Date(r.created_date) >= yearStart);
      }
    }

    // Client filter
    if (f.client) rows = rows.filter(r => r.organization_id === f.client);
    // State filter
    if (f.state) rows = rows.filter(r => r.state === f.state);
    // Project type
    if (f.projectType) rows = rows.filter(r => r.project_type === f.projectType);
    // Status
    if (f.status) rows = rows.filter(r => r.status === f.status);
    // Researcher
    if (f.researcher) rows = rows.filter(r => r.assigned_researcher === f.researcher);
    // CRM
    if (f.crm) rows = rows.filter(r => r.assigned_crm_email === f.crm);

    // Report-specific transformations
    switch (report.id) {
      case 'comp_overdue': {
        const today = new Date();
        rows = rows.filter(r => r.status !== 'completed' && r.status !== 'waived' && differenceInDays(new Date(r.due_date), today) < 0);
        break;
      }
      case 'comp_deadlines': {
        const today = new Date();
        rows = rows.filter(r => {
          if (r.status === 'completed' || r.status === 'waived') return false;
          const days = differenceInDays(new Date(r.due_date), today);
          return days >= 0 && days <= 30;
        });
        break;
      }
      case 'comp_docs_generated':
      case 'comp_notices':
        rows = rows.filter(r => r.status !== 'draft');
        break;
      case 'comp_liens':
        rows = rows.filter(r => r.type === 'mechanics_lien');
        break;
      case 'acct_ar':
        rows = rows.filter(r => r.status !== 'paid' && r.status !== 'written_off');
        break;
      case 'coll_open':
        rows = rows.filter(r => r.status !== 'closed' && r.status !== 'settled');
        break;
      case 'ops_active_projects':
        rows = rows.filter(r => r.status === 'active');
        break;
      case 'ops_completed':
        rows = rows.filter(r => r.status === 'completed');
        break;
      case 'client_new': {
        const cutoff = subDays(new Date(), 90);
        rows = rows.filter(r => r.type === 'client' && new Date(r.created_date) >= cutoff);
        break;
      }
      default:
        break;
    }

    return rows;
  }, [rawData, globalFilters, report.id]);

  const columns = source?.fields || [];

  const handleExport = () => {
    exportToCSV(filteredData, columns, report.id);
    onLogExport?.({ report_name: report.name, report_type: 'standard', format: 'csv', row_count: filteredData.length });
    toast.success(`Exported ${filteredData.length} rows`);
  };

  const handleSave = async () => {
    setSaving(true);
    await base44.entities.SavedReport.create({
      name: report.name,
      description: report.description,
      category: report.category,
      report_type: 'standard',
      config_json: JSON.stringify({ reportId: report.id, filters: globalFilters }),
      last_run_at: new Date().toISOString(),
      run_count: 1,
    });
    setSaving(false);
    toast.success('Report saved');
  };

  return (
    <div className="space-y-4">
      {/* Report Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button size="sm" variant="ghost" onClick={onBack} className="h-8 text-xs gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Button>
            <div>
              <h3 className="text-base font-semibold text-gray-900">{report.name}</h3>
              <p className="text-xs text-gray-400">{report.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleSave} disabled={saving} className="h-8 text-xs gap-1">
              <Save className="w-3.5 h-3.5" /> Save
            </Button>
            <Button size="sm" variant="outline" onClick={handleExport} className="h-8 text-xs gap-1">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Results */}
      <ReportDataTable
        data={filteredData}
        columns={columns}
        title={report.name}
        exportFilename={report.id}
      />
    </div>
  );
}