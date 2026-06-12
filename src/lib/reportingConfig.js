/**
 * Centralized reporting configuration — data sources, standard reports catalog,
 * field definitions, and filter presets.
 */

// ─── Data Source Definitions ─────────────────────────────────────────────────
export const DATA_SOURCES = {
  projects: {
    key: 'projects',
    label: 'Projects',
    entity: 'Project',
    fields: [
      { key: 'name', label: 'Project Name', type: 'text' },
      { key: 'job_number', label: 'Job Number', type: 'text' },
      { key: 'status', label: 'Status', type: 'enum', options: ['future','active','on_hold','completed','cancelled'] },
      { key: 'workflow_status', label: 'Workflow Status', type: 'enum', options: ['in_research','pending_crm_review','client_document_creation','ready_to_mail','in_compliance','pending_client_review','compliance_post_signature','submitted_for_recording','recording_complete','completed'] },
      { key: 'project_type', label: 'Project Type', type: 'enum', options: ['private','public','dot','federal','residential'] },
      { key: 'state', label: 'State', type: 'text' },
      { key: 'city', label: 'City', type: 'text' },
      { key: 'county', label: 'County', type: 'text' },
      { key: 'total_contract_value', label: 'Contract Value', type: 'number' },
      { key: 'balance_due', label: 'Balance Due', type: 'number' },
      { key: 'payments_received', label: 'Payments Received', type: 'number' },
      { key: 'assigned_researcher', label: 'Researcher', type: 'text' },
      { key: 'assigned_crm_email', label: 'CRM Assigned', type: 'text' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
      { key: 'start_date', label: 'Start Date', type: 'date' },
      { key: 'contract_date', label: 'Contract Date', type: 'date' },
      { key: 'last_furnishing_date', label: 'Last Furnishing', type: 'date' },
      { key: 'organization_id', label: 'Client Org ID', type: 'text' },
    ],
  },
  parties: {
    key: 'parties',
    label: 'Parties',
    entity: 'Party',
    fields: [
      { key: 'company_name', label: 'Company Name', type: 'text' },
      { key: 'contact_name', label: 'Contact Name', type: 'text' },
      { key: 'role_on_project', label: 'Role', type: 'enum', options: ['owner','reputed_owner','general_contractor','subcontractor','supplier','lender','surety','other'] },
      { key: 'customer_type', label: 'Customer Type', type: 'enum', options: ['general_contractor','subcontractor','developer_owner','property_manager','supplier','other'] },
      { key: 'state', label: 'State', type: 'text' },
      { key: 'city', label: 'City', type: 'text' },
      { key: 'email', label: 'Email', type: 'text' },
      { key: 'phone', label: 'Phone', type: 'text' },
      { key: 'payment_terms', label: 'Payment Terms', type: 'enum', options: ['net_15','net_30','net_45','net_60','custom'] },
      { key: 'collections_status', label: 'Collections Status', type: 'enum', options: ['current','slow_pay','past_due','in_collections','legal_escalation'] },
      { key: 'credit_limit', label: 'Credit Limit', type: 'number' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
    ],
  },
  documents: {
    key: 'documents',
    label: 'Documents',
    entity: 'Document',
    fields: [
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'type', label: 'Doc Type', type: 'enum', options: ['preliminary_notice','notice_of_intent','mechanics_lien','bond_claim','lien_release','demand_letter','other'] },
      { key: 'status', label: 'Status', type: 'enum', options: ['draft','ready','sent','served','recorded','completed'] },
      { key: 'generated_at', label: 'Generated At', type: 'date' },
      { key: 'served_at', label: 'Served At', type: 'date' },
      { key: 'recorded_at', label: 'Recorded At', type: 'date' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
    ],
  },
  invoices: {
    key: 'invoices',
    label: 'Invoices',
    entity: 'Invoice',
    fields: [
      { key: 'invoice_number', label: 'Invoice #', type: 'text' },
      { key: 'amount', label: 'Amount', type: 'number' },
      { key: 'amount_paid', label: 'Amount Paid', type: 'number' },
      { key: 'status', label: 'Status', type: 'enum', options: ['draft','sent','paid','partial','overdue','written_off'] },
      { key: 'due_date', label: 'Due Date', type: 'date' },
      { key: 'issue_date', label: 'Issue Date', type: 'date' },
      { key: 'aging_bucket', label: 'Aging Bucket', type: 'enum', options: ['current','1_30','31_60','61_90','90_plus'] },
      { key: 'description', label: 'Description', type: 'text' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
    ],
  },
  collections: {
    key: 'collections',
    label: 'Collections',
    entity: 'CollectionCase',
    fields: [
      { key: 'amount', label: 'Amount', type: 'number' },
      { key: 'amount_recovered', label: 'Recovered', type: 'number' },
      { key: 'status', label: 'Status', type: 'enum', options: ['open','demand_sent','in_collections','negotiation','settled','escalated_legal','closed'] },
      { key: 'settlement_amount', label: 'Settlement', type: 'number' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
    ],
  },
  deadlines: {
    key: 'deadlines',
    label: 'Deadlines',
    entity: 'Deadline',
    fields: [
      { key: 'type', label: 'Type', type: 'enum', options: ['preliminary_notice','lien_filing','bond_claim','lien_release','suit_deadline','other'] },
      { key: 'due_date', label: 'Due Date', type: 'date' },
      { key: 'status', label: 'Status', type: 'enum', options: ['upcoming','due_soon','overdue','completed','waived'] },
      { key: 'rule_source', label: 'Rule Source', type: 'text' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
    ],
  },
  audit_events: {
    key: 'audit_events',
    label: 'Audit Events',
    entity: 'AuditEvent',
    fields: [
      { key: 'user_email', label: 'User', type: 'text' },
      { key: 'action', label: 'Action', type: 'text' },
      { key: 'entity_type', label: 'Entity Type', type: 'text' },
      { key: 'entity_id', label: 'Entity ID', type: 'text' },
      { key: 'details', label: 'Details', type: 'text' },
      { key: 'created_date', label: 'Timestamp', type: 'date' },
    ],
  },
  organizations: {
    key: 'organizations',
    label: 'Organizations',
    entity: 'Organization',
    fields: [
      { key: 'name', label: 'Name', type: 'text' },
      { key: 'type', label: 'Type', type: 'enum', options: ['agency','client'] },
      { key: 'city', label: 'City', type: 'text' },
      { key: 'state', label: 'State', type: 'text' },
      { key: 'phone', label: 'Phone', type: 'text' },
      { key: 'created_date', label: 'Created Date', type: 'date' },
    ],
  },
};

// ─── Standard Reports Catalog ────────────────────────────────────────────────
export const STANDARD_REPORTS = [
  // Executive
  { id: 'exec_performance', name: 'Agency Performance Summary', description: 'High-level KPIs, volume trends, and operational health.', category: 'executive', dataSource: 'projects', icon: 'TrendingUp' },
  { id: 'exec_client_portfolio', name: 'Client Portfolio Summary', description: 'All clients with project counts, balances, and status breakdown.', category: 'executive', dataSource: 'organizations', icon: 'Building2' },
  { id: 'exec_monthly', name: 'Monthly Operational Summary', description: 'Month-over-month volume of projects, documents, and compliance actions.', category: 'executive', dataSource: 'projects', icon: 'BarChart3' },
  { id: 'exec_queue_health', name: 'Queue Health Summary', description: 'Workflow queue distribution, aging, and bottleneck analysis.', category: 'executive', dataSource: 'projects', icon: 'Activity' },
  { id: 'exec_exception', name: 'Exception Summary', description: 'Missing info, overdue deadlines, and stalled files across all projects.', category: 'executive', dataSource: 'projects', icon: 'AlertTriangle' },

  // Operations
  { id: 'ops_active_projects', name: 'Active Project List', description: 'All active projects with status, assignments, and key dates.', category: 'operations', dataSource: 'projects', icon: 'FolderKanban' },
  { id: 'ops_status', name: 'Project Status Report', description: 'Projects grouped by status with counts and trends.', category: 'operations', dataSource: 'projects', icon: 'GitBranch' },
  { id: 'ops_queue_aging', name: 'Queue Aging Report', description: 'How long files have sat in each workflow stage.', category: 'operations', dataSource: 'projects', icon: 'Clock' },
  { id: 'ops_turnaround', name: 'Turnaround Time Report', description: 'Average processing time from intake to completion.', category: 'operations', dataSource: 'projects', icon: 'Timer' },
  { id: 'ops_workload', name: 'User Workload Report', description: 'Files assigned per researcher, CRM, and compliance user.', category: 'operations', dataSource: 'projects', icon: 'Users' },
  { id: 'ops_completed', name: 'Files Completed by Date Range', description: 'Projects completed within a selected date range.', category: 'operations', dataSource: 'projects', icon: 'CheckCircle2' },

  // Compliance
  { id: 'comp_dashboard', name: 'Compliance Dashboard Report', description: 'Overall compliance status, pending reviews, and document pipeline.', category: 'compliance', dataSource: 'documents', icon: 'ShieldCheck' },
  { id: 'comp_missing', name: 'Missing Information Report', description: 'Projects with incomplete data blocking compliance actions.', category: 'compliance', dataSource: 'projects', icon: 'AlertCircle' },
  { id: 'comp_deadlines', name: 'Upcoming Deadlines Report', description: 'Compliance deadlines due within configurable timeframes.', category: 'compliance', dataSource: 'deadlines', icon: 'Calendar' },
  { id: 'comp_overdue', name: 'Overdue Deadline Risk Report', description: 'All overdue compliance deadlines with risk severity.', category: 'compliance', dataSource: 'deadlines', icon: 'AlertTriangle' },
  { id: 'comp_docs_generated', name: 'Document Generation Report', description: 'Documents generated by type, state, and date range.', category: 'compliance', dataSource: 'documents', icon: 'FileText' },
  { id: 'comp_notices', name: 'Notices Sent Report', description: 'All sent preliminary notices, NOIs, and bond claims.', category: 'compliance', dataSource: 'documents', icon: 'Send' },
  { id: 'comp_liens', name: 'Lien Filings Report', description: 'Mechanics lien filings by status, state, and date.', category: 'compliance', dataSource: 'documents', icon: 'FileCheck' },
  { id: 'comp_state_volume', name: 'State-by-State Compliance Volume', description: 'Compliance volume broken down by state.', category: 'compliance', dataSource: 'projects', icon: 'MapPin' },

  // Collections
  { id: 'coll_open', name: 'Open Collections Inventory', description: 'All open collection cases with amounts and aging.', category: 'collections', dataSource: 'collections', icon: 'TrendingDown' },
  { id: 'coll_debtor', name: 'Debtor Status Report', description: 'Debtor/customer payment status and collections pipeline.', category: 'collections', dataSource: 'parties', icon: 'Users' },
  { id: 'coll_recovery', name: 'Recovery Trend Report', description: 'Collections recovery amounts and trends over time.', category: 'collections', dataSource: 'collections', icon: 'TrendingUp' },
  { id: 'coll_aging', name: 'Aging by Debtor/Customer', description: 'Outstanding amounts grouped by aging bucket per debtor.', category: 'collections', dataSource: 'invoices', icon: 'Clock' },

  // Accounting / AR
  { id: 'acct_open_balance', name: 'Open Balance Report', description: 'All outstanding balances by project and client.', category: 'accounting', dataSource: 'projects', icon: 'DollarSign' },
  { id: 'acct_payments', name: 'Payments Received Report', description: 'Payment history with dates, amounts, and methods.', category: 'accounting', dataSource: 'invoices', icon: 'CreditCard' },
  { id: 'acct_ar', name: 'Outstanding Receivables Report', description: 'All unpaid invoices with aging analysis.', category: 'accounting', dataSource: 'invoices', icon: 'FileText' },
  { id: 'acct_reconciliation', name: 'Payment Reconciliation Report', description: 'Invoice vs. payment matching and discrepancies.', category: 'accounting', dataSource: 'invoices', icon: 'Scale' },

  // Client
  { id: 'client_activity', name: 'Client Activity Summary', description: 'Activity log for a specific client organization.', category: 'client', dataSource: 'projects', icon: 'Activity' },
  { id: 'client_portfolio', name: 'Client Portfolio Report', description: 'All projects, statuses, and balances for a client.', category: 'client', dataSource: 'projects', icon: 'Briefcase' },
  { id: 'client_new', name: 'New Client Report', description: 'Recently onboarded client organizations.', category: 'client', dataSource: 'organizations', icon: 'UserPlus' },

  // Team Performance
  { id: 'team_research', name: 'Research Productivity Report', description: 'Researcher throughput, completion rates, and turnaround times.', category: 'team', dataSource: 'projects', icon: 'Search' },
  { id: 'team_crm', name: 'CRM Review Report', description: 'CRM review volumes, approval rates, and response times.', category: 'team', dataSource: 'projects', icon: 'UserCheck' },
  { id: 'team_files_by_staff', name: 'Files by Assigned Staff', description: 'Active file count per team member with capacity analysis.', category: 'team', dataSource: 'projects', icon: 'Users' },

  // Audit
  { id: 'audit_user_activity', name: 'User Activity Log', description: 'All user actions with timestamps and details.', category: 'audit', dataSource: 'audit_events', icon: 'Activity' },
  { id: 'audit_project_trail', name: 'Project Audit Trail', description: 'Full history of changes for selected projects.', category: 'audit', dataSource: 'audit_events', icon: 'History' },
  { id: 'audit_status_changes', name: 'Status Change History', description: 'All workflow and status transitions.', category: 'audit', dataSource: 'audit_events', icon: 'GitBranch' },
  { id: 'audit_export_log', name: 'Export Log', description: 'History of all report exports and downloads.', category: 'audit', dataSource: 'audit_events', icon: 'Download' },
];

export const REPORT_CATEGORIES = [
  { key: 'executive', label: 'Executive Reports', icon: 'TrendingUp', color: 'bg-purple-100 text-purple-700' },
  { key: 'operations', label: 'Operations Reports', icon: 'FolderKanban', color: 'bg-teal-100 text-teal-700' },
  { key: 'compliance', label: 'Compliance Reports', icon: 'ShieldCheck', color: 'bg-blue-100 text-blue-700' },
  { key: 'collections', label: 'Collections Reports', icon: 'TrendingDown', color: 'bg-amber-100 text-amber-700' },
  { key: 'accounting', label: 'Accounting / AR Reports', icon: 'DollarSign', color: 'bg-green-100 text-green-700' },
  { key: 'client', label: 'Client Reports', icon: 'Building2', color: 'bg-indigo-100 text-indigo-700' },
  { key: 'team', label: 'Team Performance', icon: 'Users', color: 'bg-cyan-100 text-cyan-700' },
  { key: 'audit', label: 'Audit & Activity', icon: 'Activity', color: 'bg-gray-100 text-gray-700' },
];

// ─── Filter Operators ────────────────────────────────────────────────────────
export const FILTER_OPERATORS = {
  text: [
    { key: 'equals', label: 'Equals' },
    { key: 'not_equals', label: 'Does not equal' },
    { key: 'contains', label: 'Contains' },
    { key: 'starts_with', label: 'Starts with' },
    { key: 'is_blank', label: 'Is blank' },
    { key: 'is_not_blank', label: 'Is not blank' },
  ],
  number: [
    { key: 'equals', label: 'Equals' },
    { key: 'not_equals', label: 'Does not equal' },
    { key: 'gt', label: 'Greater than' },
    { key: 'lt', label: 'Less than' },
    { key: 'gte', label: 'Greater or equal' },
    { key: 'lte', label: 'Less or equal' },
    { key: 'is_blank', label: 'Is blank' },
  ],
  enum: [
    { key: 'equals', label: 'Equals' },
    { key: 'not_equals', label: 'Does not equal' },
    { key: 'in', label: 'Is any of' },
    { key: 'is_blank', label: 'Is blank' },
  ],
  date: [
    { key: 'equals', label: 'On date' },
    { key: 'before', label: 'Before' },
    { key: 'after', label: 'After' },
    { key: 'between', label: 'Between' },
    { key: 'last_7', label: 'Last 7 days' },
    { key: 'last_30', label: 'Last 30 days' },
    { key: 'last_90', label: 'Last 90 days' },
    { key: 'this_month', label: 'This month' },
    { key: 'this_year', label: 'This year' },
    { key: 'is_blank', label: 'Is blank' },
  ],
};

// ─── CSV Export Helper ───────────────────────────────────────────────────────
export function exportToCSV(rows, columns, filename) {
  if (!rows || rows.length === 0) return;
  const headers = columns.map(c => c.label || c.key);
  const csvRows = rows.map(row =>
    columns.map(c => {
      const val = row[c.key];
      if (val == null) return '';
      const str = String(val).replace(/"/g, '""');
      return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str}"` : str;
    }).join(',')
  );
  const csv = [headers.join(','), ...csvRows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Filter Application Helper ───────────────────────────────────────────────
export function applyFilters(data, filters) {
  if (!filters || filters.length === 0) return data;
  return data.filter(row => {
    return filters.every(f => {
      const val = row[f.field];
      const fv = f.value;
      switch (f.operator) {
        case 'equals': return String(val || '') === String(fv || '');
        case 'not_equals': return String(val || '') !== String(fv || '');
        case 'contains': return String(val || '').toLowerCase().includes(String(fv || '').toLowerCase());
        case 'starts_with': return String(val || '').toLowerCase().startsWith(String(fv || '').toLowerCase());
        case 'gt': return Number(val || 0) > Number(fv || 0);
        case 'lt': return Number(val || 0) < Number(fv || 0);
        case 'gte': return Number(val || 0) >= Number(fv || 0);
        case 'lte': return Number(val || 0) <= Number(fv || 0);
        case 'in': return Array.isArray(fv) ? fv.includes(val) : String(val || '') === String(fv || '');
        case 'is_blank': return val == null || val === '';
        case 'is_not_blank': return val != null && val !== '';
        case 'before': return new Date(val) < new Date(fv);
        case 'after': return new Date(val) > new Date(fv);
        case 'last_7': return val && (new Date() - new Date(val)) / 86400000 <= 7;
        case 'last_30': return val && (new Date() - new Date(val)) / 86400000 <= 30;
        case 'last_90': return val && (new Date() - new Date(val)) / 86400000 <= 90;
        case 'this_month': {
          const d = new Date(val);
          const now = new Date();
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
        case 'this_year': return new Date(val).getFullYear() === new Date().getFullYear();
        default: return true;
      }
    });
  });
}