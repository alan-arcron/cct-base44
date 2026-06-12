import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { BarChart3, Plus, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { STANDARD_REPORTS } from '@/lib/reportingConfig';

import ReportingNavTabs from '@/components/reporting/ReportingNavTabs';
import ReportingGlobalFilters from '@/components/reporting/ReportingGlobalFilters';
import AdminReportsOverview from '@/components/admin/AdminReportsOverview';
import StandardReportsLibrary from '@/components/reporting/StandardReportsLibrary';
import StandardReportRunner from '@/components/reporting/StandardReportRunner';
import CustomReportBuilder from '@/components/reporting/CustomReportBuilder';
import SavedReportsPanel from '@/components/reporting/SavedReportsPanel';
import ExportHistoryPanel from '@/components/reporting/ExportHistoryPanel';
import AuditActivityPanel from '@/components/reporting/AuditActivityPanel';

export default function AdminReports() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [globalFilters, setGlobalFilters] = useState({});
  const [runningReport, setRunningReport] = useState(null);

  // ── Data Fetching ──
  const { data: allProjects = [] } = useQuery({ queryKey: ['all-projects'], queryFn: () => base44.entities.Project.list('-created_date', 500) });
  const { data: organizations = [] } = useQuery({ queryKey: ['all-organizations'], queryFn: () => base44.entities.Organization.list('-created_date', 200) });
  const { data: deadlines = [] } = useQuery({ queryKey: ['all-deadlines'], queryFn: () => base44.entities.Deadline.list('-due_date', 500) });
  const { data: allParties = [] } = useQuery({ queryKey: ['parties'], queryFn: () => base44.entities.Party.list('-created_date', 500) });
  const { data: allProjectParties = [] } = useQuery({ queryKey: ['all_project_parties'], queryFn: () => base44.entities.ProjectParty.list('-created_date', 500) });
  const { data: documents = [] } = useQuery({ queryKey: ['all-documents'], queryFn: () => base44.entities.Document.list('-created_date', 500) });
  const { data: invoices = [] } = useQuery({ queryKey: ['all-invoices'], queryFn: () => base44.entities.Invoice.list('-created_date', 500) });
  const { data: collections = [] } = useQuery({ queryKey: ['all-collections'], queryFn: () => base44.entities.CollectionCase.list('-created_date', 500) });
  const { data: auditEvents = [] } = useQuery({ queryKey: ['all-audit-events'], queryFn: () => base44.entities.AuditEvent.list('-created_date', 500) });
  const { data: users = [] } = useQuery({ queryKey: ['all-users'], queryFn: () => base44.entities.User.list('-created_date', 200) });
  const { data: savedReports = [], refetch: refetchSaved } = useQuery({ queryKey: ['saved-reports'], queryFn: () => base44.entities.SavedReport.list('-created_date', 200) });
  const { data: exportLogs = [], refetch: refetchExports } = useQuery({ queryKey: ['export-logs'], queryFn: () => base44.entities.ReportExportLog.list('-created_date', 200) });

  // Aggregate all data sources for builder/runner
  const allData = {
    projects: allProjects,
    parties: allParties,
    documents,
    invoices,
    collections,
    deadlines,
    audit_events: auditEvents,
    organizations,
  };

  // ── Handlers ──
  const handleRunStandardReport = useCallback((report) => {
    setRunningReport(report);
    setActiveTab('running');
  }, []);

  const handleRunSavedReport = useCallback((saved) => {
    let config = {};
    try { config = JSON.parse(saved.config_json || '{}'); } catch {}

    if (config.reportId) {
      // Standard report
      const stdReport = STANDARD_REPORTS.find(r => r.id === config.reportId);
      if (stdReport) {
        if (config.filters) setGlobalFilters(config.filters);
        setRunningReport(stdReport);
        setActiveTab('running');
      }
    } else if (config.source) {
      // Custom report — switch to builder
      setActiveTab('builder');
    }

    // Update run count
    base44.entities.SavedReport.update(saved.id, {
      last_run_at: new Date().toISOString(),
      run_count: (saved.run_count || 0) + 1,
    });
  }, []);

  const handleSaveCustomReport = useCallback(async (reportData) => {
    await base44.entities.SavedReport.create(reportData);
    toast.success('Report saved');
    refetchSaved();
  }, [refetchSaved]);

  const handleLogExport = useCallback(async (logData) => {
    await base44.entities.ReportExportLog.create(logData);
    refetchExports();
  }, [refetchExports]);

  const handleDrilldown = useCallback((reportId) => {
    const report = STANDARD_REPORTS.find(r => r.id === reportId);
    if (report) {
      setRunningReport(report);
      setActiveTab('running');
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-purple-600" />
              Reporting Center
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Dashboards, operational reports, custom queries, and exports</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setActiveTab('builder')}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" /> Create Report
            </Button>
          </div>
        </div>
        <ReportingNavTabs activeTab={activeTab === 'running' ? 'standard' : activeTab} onTabChange={(t) => { setActiveTab(t); setRunningReport(null); }} />
      </div>

      {/* Filters */}
      <div className="px-8 pt-4">
        <ReportingGlobalFilters
          filters={globalFilters}
          onFilterChange={setGlobalFilters}
          organizations={organizations}
          users={users}
        />
      </div>

      {/* Content */}
      <div className="px-8 py-5 max-w-[1800px]">
        {activeTab === 'overview' && (
          <AdminReportsOverview
            projects={allProjects}
            organizations={organizations}
            deadlines={deadlines}
            parties={allParties}
            projectParties={allProjectParties}
            documents={documents}
            invoices={invoices}
            onDrilldown={handleDrilldown}
          />
        )}

        {activeTab === 'standard' && !runningReport && (
          <StandardReportsLibrary
            onRunReport={handleRunStandardReport}
            savedReports={savedReports}
          />
        )}

        {activeTab === 'running' && runningReport && (
          <StandardReportRunner
            report={runningReport}
            allData={allData}
            globalFilters={globalFilters}
            onBack={() => { setRunningReport(null); setActiveTab('standard'); }}
            onLogExport={handleLogExport}
          />
        )}

        {activeTab === 'builder' && (
          <CustomReportBuilder
            allData={allData}
            onSaveReport={handleSaveCustomReport}
          />
        )}

        {activeTab === 'saved' && (
          <SavedReportsPanel
            savedReports={savedReports}
            onRunSavedReport={handleRunSavedReport}
            onRefresh={refetchSaved}
          />
        )}

        {activeTab === 'exports' && (
          <ExportHistoryPanel exportLogs={exportLogs} />
        )}

        {activeTab === 'audit' && (
          <AuditActivityPanel auditEvents={auditEvents} />
        )}
      </div>
    </div>
  );
}