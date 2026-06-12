import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {
  X, User, Search, Settings2, ChevronRight, Shield, ShieldOff,
  Mail, Calendar, FileText, AlertTriangle, Plus, Lock
} from 'lucide-react';
import ManageTeamAssignmentModal from './ManageTeamAssignmentModal';
import { format, differenceInDays, startOfWeek, startOfMonth } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { useCurrentUser } from '@/lib/useCurrentUser';

const ACTIVE_RESEARCH = ['research_in_progress', 'in_research_queue', 'in_research', 'pending_team_lead_review'];
const COMPLETED_RESEARCH = ['research_approved', 'ready_for_compliance'];

const HR_NOTE_LABELS = ['Note', 'Write-up', 'Warning', 'Performance Issue', 'Commendation', 'Other'];

function KpiCard({ label, value, color = 'text-gray-900' }) {
  return (
    <div className="bg-gray-50 rounded-lg p-3">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

function FileRow({ project, org, onClick }) {
  return (
    <button onClick={onClick} className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            {project.job_number && <span className="font-mono text-xs font-bold text-gray-700">{project.job_number}</span>}
            <span className="text-sm font-medium text-gray-800 truncate">{project.name}</span>
          </div>
          <p className="text-xs text-gray-400">
            {org?.name || '—'} · {project.state}
            {project.assigned_at && <span className="ml-2 text-gray-300">assigned {format(new Date(project.assigned_at), 'MMM d')}</span>}
          </p>
        </div>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
          project.workflow_status === 'pending_team_lead_review' ? 'bg-orange-50 text-orange-700' :
          project.workflow_status === 'in_research' ? 'bg-purple-50 text-purple-700' :
          project.workflow_status === 'in_research_queue' ? 'bg-blue-50 text-blue-700' :
          'bg-gray-100 text-gray-500'
        }`}>{project.workflow_status?.replace(/_/g, ' ')}</span>
      </div>
    </button>
  );
}

function AuditLogItem({ event }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-gray-50 last:border-0">
      <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
        <div className="w-1.5 h-1.5 rounded-full bg-gray-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-700">{event.details || event.action?.replace(/_/g, ' ')}</p>
        <p className="text-xs text-gray-400 mt-0.5">{event.created_date ? format(new Date(event.created_date), 'MMM d, yyyy h:mm a') : ''}</p>
      </div>
    </div>
  );
}

export default function UserDetailPanel({ selectedUser, allUsers, allProjects, organizations, deadlines, onClose }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useCurrentUser();
  const [activeTab, setActiveTab] = useState('overview');
  const [completedFilter, setCompletedFilter] = useState('month');
  const [savingCRM, setSavingCRM] = useState(false);
  const [fileSearch, setFileSearch] = useState('');
  const [localCRMEmail, setLocalCRMEmail] = useState(selectedUser?.assigned_crm_email || '__none__');
  const [localRole, setLocalRole] = useState(selectedUser?.role || '');
  const [savingRole, setSavingRole] = useState(false);
  const [managingMember, setManagingMember] = useState(null);

  // Account & HR state
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState(selectedUser?.email || '');
  const [savingEmail, setSavingEmail] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [systemAccess, setSystemAccess] = useState(selectedUser?.system_access_enabled !== false);
  const [savingAccess, setSavingAccess] = useState(false);
  const [hireDate, setHireDate] = useState(selectedUser?.hire_date || '');
  const [terminationDate, setTerminationDate] = useState(selectedUser?.termination_date || '');
  const [employmentStatus, setEmploymentStatus] = useState(selectedUser?.employment_status || 'active');
  const [savingEmployment, setSavingEmployment] = useState(false);
  const [hrNotes, setHrNotes] = useState(() => {
    try { return JSON.parse(selectedUser?.hr_notes || '[]'); } catch { return []; }
  });
  const [newNoteLabel, setNewNoteLabel] = useState('Note');
  const [newNoteText, setNewNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['user-audit', selectedUser?.email],
    queryFn: () => base44.entities.AuditEvent.filter({ user_email: selectedUser.email }),
    enabled: !!selectedUser?.email,
  });

  const { data: orgUsers = [] } = useQuery({
    queryKey: ['organization_users'],
    queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200),
  });

  if (!selectedUser) return null;

  const role = selectedUser.role;
  const isResearcher = role === 'researcher';
  const isCRM = role === 'crm';
  const isCompliance = role === 'compliance';
  const isMasterAdmin = role === 'master_admin';
  const viewerIsAdmin = currentUser?.role === 'admin';
  // Admin viewing a master_admin = restricted mode
  const isRestrictedView = viewerIsAdmin && isMasterAdmin;

  const crms = allUsers.filter(u => u.role === 'crm');

  const activeFiles = isResearcher ? allProjects.filter(p => p.assigned_researcher === selectedUser.email && ACTIVE_RESEARCH.includes(p.workflow_status)) : [];
  const allCompleted = isResearcher ? allProjects.filter(p => p.assigned_researcher === selectedUser.email && COMPLETED_RESEARCH.includes(p.workflow_status)) : [];
  const now = new Date();
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const completedFiltered = allCompleted.filter(p => {
    if (completedFilter === 'week') return p.updated_date && new Date(p.updated_date) >= weekStart;
    if (completedFilter === 'month') return p.updated_date && new Date(p.updated_date) >= monthStart;
    return true;
  });
  const rushFiles = activeFiles.filter(p => {
    const pd = deadlines.filter(d => d.project_id === p.id && d.status !== 'completed');
    const next = pd.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
    return next && differenceInDays(new Date(next.due_date), now) <= 7;
  });

  const crmClientIds = orgUsers.filter(ou => ou.role === 'owner' && ou.user_id === selectedUser.id).map(ou => ou.organization_id);
  const crmClients = organizations.filter(o => crmClientIds.includes(o.id));
  const crmProjects = allProjects.filter(p => crmClientIds.includes(p.organization_id));
  const crmActiveProjects = crmProjects.filter(p => p.status === 'active');
  const crmPendingApprovals = crmProjects.filter(p => p.workflow_status === 'pending_team_lead_review');
  const crmInResearch = crmProjects.filter(p => ACTIVE_RESEARCH.includes(p.workflow_status));
  const crmTeamMembers = allUsers.filter(u => {
    if (u.id === selectedUser.id) return false;
    if (['crm', 'admin', 'master_admin', 'client_admin', 'client_user'].includes(u.role)) return false;
    if (u.assigned_crm_email === selectedUser.email) return true;
    if (u.role === 'researcher' && crmClientIds.length > 0) return allProjects.some(p => crmClientIds.includes(p.organization_id) && p.assigned_researcher === u.email);
    return false;
  });

  // Only the 5 approved agency roles are selectable here
  const INTERNAL_ROLES = [
    { value: 'master_admin', label: 'Master Admin' },
    { value: 'admin',        label: 'Admin' },
    { value: 'crm',          label: 'CRM / Team Lead' },
    { value: 'researcher',   label: 'Researcher' },
    { value: 'compliance',   label: 'Compliance' },
  ];

  const logAudit = async (action, details) => {
    await base44.entities.AuditEvent.create({
      entity_type: 'User', entity_id: selectedUser.id,
      action, user_email: currentUser?.email || 'unknown', details,
    });
    queryClient.invalidateQueries({ queryKey: ['user-audit', selectedUser.email] });
  };

  const handleSaveRole = async (newRole) => {
    if (newRole === localRole || isRestrictedView) return;
    setSavingRole(true);
    const oldRole = localRole;
    setLocalRole(newRole);
    await base44.entities.User.update(selectedUser.id, { role: newRole });
    await logAudit('USER_ROLE_CHANGED', `Role changed from "${oldRole}" to "${newRole}" for ${selectedUser.full_name || selectedUser.email} by ${currentUser?.full_name || currentUser?.email}`);
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSavingRole(false);
  };

  const handleSaveCRM = async (value) => {
    setSavingCRM(true);
    setLocalCRMEmail(value);
    const isUnassign = value === '__none__';
    const previousCRM = selectedUser.assigned_crm_name || selectedUser.assigned_crm_email || 'None';
    const crmUser = isUnassign ? null : allUsers.find(u => u.email === value);
    await base44.entities.User.update(selectedUser.id, {
      assigned_crm_email: isUnassign ? null : value,
      assigned_crm_name: isUnassign ? null : (crmUser?.full_name || value),
    });
    await logAudit(
      isUnassign ? 'RESEARCHER_CRM_UNASSIGNED' : 'RESEARCHER_CRM_ASSIGNED',
      isUnassign
        ? `${selectedUser.full_name || selectedUser.email} removed from CRM team (was: ${previousCRM}) by ${currentUser?.full_name || currentUser?.email}`
        : `${selectedUser.full_name || selectedUser.email} assigned to CRM ${crmUser?.full_name || value} (previously: ${previousCRM}) by ${currentUser?.full_name || currentUser?.email}`
    );
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSavingCRM(false);
  };

  const handleSaveEmail = async () => {
    if (!emailDraft || emailDraft === selectedUser.email) { setEditingEmail(false); return; }
    setSavingEmail(true);
    await base44.entities.User.update(selectedUser.id, { email: emailDraft });
    await logAudit('USER_EMAIL_CHANGED', `Email updated from "${selectedUser.email}" to "${emailDraft}" by ${currentUser?.full_name || currentUser?.email}`);
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSavingEmail(false);
    setEditingEmail(false);
  };

  const handleSendPasswordReset = async () => {
    setSendingReset(true);
    try {
      await base44.integrations.Core.SendEmail({
        to: selectedUser.email,
        subject: 'Password Reset Request',
        body: `Hi ${selectedUser.full_name || 'there'},\n\nA password reset was requested for your account by an administrator.\n\nPlease contact your system administrator to complete the password reset process.\n\nIf you did not request this, please ignore this email.`,
      });
      await logAudit('PASSWORD_RESET_SENT', `Password reset email sent to ${selectedUser.email} by ${currentUser?.full_name || currentUser?.email}`);
      setResetSent(true);
      setTimeout(() => setResetSent(false), 3000);
    } catch (e) {
      console.error('Failed to send reset email', e);
    }
    setSendingReset(false);
  };

  const handleToggleAccess = async () => {
    if (isRestrictedView) return;
    const newAccess = !systemAccess;
    setSavingAccess(true);
    setSystemAccess(newAccess);
    await base44.entities.User.update(selectedUser.id, { system_access_enabled: newAccess });
    await logAudit(
      newAccess ? 'SYSTEM_ACCESS_ENABLED' : 'SYSTEM_ACCESS_REVOKED',
      `System access ${newAccess ? 'enabled' : 'revoked'} for ${selectedUser.full_name || selectedUser.email} by ${currentUser?.full_name || currentUser?.email}`
    );
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSavingAccess(false);
  };

  const handleSaveEmployment = async () => {
    setSavingEmployment(true);
    let status = employmentStatus;
    let access = systemAccess;
    if (terminationDate) {
      status = 'terminated';
      access = false;
      setEmploymentStatus('terminated');
      setSystemAccess(false);
    }
    await base44.entities.User.update(selectedUser.id, {
      hire_date: hireDate || null,
      termination_date: terminationDate || null,
      employment_status: status,
      system_access_enabled: access,
    });
    await logAudit('EMPLOYMENT_DETAILS_UPDATED', `Employment details updated for ${selectedUser.full_name || selectedUser.email}: status=${status}, hire=${hireDate || 'none'}, termination=${terminationDate || 'none'} by ${currentUser?.full_name || currentUser?.email}`);
    queryClient.invalidateQueries({ queryKey: ['all-users'] });
    setSavingEmployment(false);
  };

  const handleAddHrNote = async () => {
    if (!newNoteText.trim()) return;
    setSavingNote(true);
    const note = {
      label: newNoteLabel,
      text: newNoteText.trim(),
      timestamp: new Date().toISOString(),
      added_by: currentUser?.full_name || currentUser?.email || 'Unknown',
    };
    const updated = [note, ...hrNotes];
    setHrNotes(updated);
    setNewNoteText('');
    await base44.entities.User.update(selectedUser.id, { hr_notes: JSON.stringify(updated) });
    await logAudit('HR_NOTE_ADDED', `HR note (${newNoteLabel}) added to ${selectedUser.full_name || selectedUser.email} by ${currentUser?.full_name || currentUser?.email}`);
    setSavingNote(false);
  };

  const TABS = [
    { id: 'overview', label: 'Overview' },
    ...(!isMasterAdmin ? [{ id: 'files', label: isResearcher ? 'Files' : isCRM ? 'Clients & Projects' : 'Work Queue' }] : []),
    { id: 'account', label: 'Account & HR' },
    ...(!isMasterAdmin ? [{ id: 'audit', label: 'Activity Log' }] : []),
  ];

  const roleBadgeStyle = {
    master_admin: 'bg-red-50 text-red-700 border-red-200',
    admin:        'bg-gray-100 text-gray-700 border-gray-300',
    crm:          'bg-teal-50 text-teal-700 border-teal-200',
    researcher:   'bg-purple-50 text-purple-700 border-purple-200',
    compliance:   'bg-blue-50 text-blue-700 border-blue-200',
    client_admin: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    client_user:  'bg-gray-50 text-gray-700 border-gray-200',
  }[role] || 'bg-gray-100 text-gray-600 border-gray-200';

  const empStatusColor = {
    active: 'bg-green-50 text-green-700',
    inactive: 'bg-amber-50 text-amber-700',
    terminated: 'bg-red-50 text-red-700',
  }[employmentStatus] || 'bg-gray-100 text-gray-600';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-white shadow-2xl flex flex-col h-full overflow-hidden">

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
              <User className="w-5 h-5 text-gray-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900">{selectedUser.full_name || selectedUser.email}</h2>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-xs text-gray-400">{selectedUser.email}</p>
                {isRestrictedView ? (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleBadgeStyle}`}>Master Admin</span>
                ) : (
                  <Select value={localRole} onValueChange={handleSaveRole} disabled={savingRole}>
                    <SelectTrigger className={`h-6 px-2 py-0 text-[10px] font-semibold rounded-full border w-auto min-w-[90px] ${roleBadgeStyle} focus:ring-0`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERNAL_ROLES.map(r => (
                        <SelectItem key={r.value} value={r.value} className="text-xs">{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {savingRole && <span className="text-[10px] text-gray-400">Saving...</span>}
                {systemAccess === false && (
                  <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                    <ShieldOff className="w-2.5 h-2.5" /> Access Off
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 mt-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 px-6 flex-shrink-0 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`h-11 px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === t.id ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">

          {/* ── OVERVIEW TAB ── */}
          {activeTab === 'overview' && (
            <div className="p-6 space-y-5">
              {isResearcher && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <KpiCard label="Active Files" value={activeFiles.length} />
                    <KpiCard label="Rush Files" value={rushFiles.length} color={rushFiles.length > 0 ? 'text-red-600' : 'text-gray-900'} />
                    <KpiCard label="Completed (This Month)" value={allCompleted.filter(p => p.updated_date && new Date(p.updated_date) >= monthStart).length} color="text-teal-700" />
                    <KpiCard label="Total Completed" value={allCompleted.length} color="text-teal-700" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Workload Status</p>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${activeFiles.length >= 10 ? 'bg-red-500' : activeFiles.length >= 5 ? 'bg-amber-400' : 'bg-teal-500'}`}
                        style={{ width: `${Math.min((activeFiles.length / 15) * 100, 100)}%` }} />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      {activeFiles.length === 0 ? 'Available — no active files' : activeFiles.length <= 5 ? 'Normal workload' : activeFiles.length <= 10 ? 'Moderate workload' : 'Heavy workload'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Assigned CRM / Team Lead</p>
                    <div className="flex items-center gap-2">
                      <Select value={localCRMEmail} onValueChange={handleSaveCRM} disabled={savingCRM}>
                        <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__"><span className="text-gray-400 italic">No Assignment</span></SelectItem>
                          {crms.map(c => <SelectItem key={c.id} value={c.email}>{c.full_name || c.email}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {savingCRM && <span className="text-xs text-gray-400">Saving...</span>}
                    </div>
                  </div>
                </>
              )}

              {isCRM && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <KpiCard label="Assigned Clients" value={crmClients.length} />
                    <KpiCard label="Active Projects" value={crmActiveProjects.length} />
                    <KpiCard label="Pending Approvals" value={crmPendingApprovals.length} color={crmPendingApprovals.length > 0 ? 'text-orange-600' : 'text-gray-900'} />
                    <KpiCard label="In Research" value={crmInResearch.length} color="text-purple-600" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Team Members</p>
                    {crmTeamMembers.length === 0 ? (
                      <p className="text-xs text-gray-400 italic">No team members assigned to this CRM</p>
                    ) : (
                      <div className="space-y-2">
                        {crmTeamMembers.map(member => {
                          const isR = member.role === 'researcher';
                          const activeCount = isR ? crmInResearch.filter(p => p.assigned_researcher === member.email).length : 0;
                          const completedCount = isR ? allProjects.filter(p => p.assigned_researcher === member.email && COMPLETED_RESEARCH.includes(p.workflow_status)).length : 0;
                          const roleLabel = { researcher: 'Researcher', compliance: 'Compliance' }[member.role] || member.role;
                          const roleBadge = { researcher: 'bg-purple-50 text-purple-700', compliance: 'bg-blue-50 text-blue-700' }[member.role] || 'bg-gray-100 text-gray-600';
                          const workloadBadge = isR ? (activeCount >= 10 ? 'bg-red-50 text-red-600' : activeCount >= 5 ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700') : 'bg-gray-50 text-gray-500';
                          return (
                            <div key={member.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-white border border-gray-200 flex items-center justify-center flex-shrink-0">
                                  <span className="text-[10px] font-bold text-gray-500">{(member.full_name || member.email || '?')[0].toUpperCase()}</span>
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-sm font-medium text-gray-800">{member.full_name || member.email}</p>
                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${roleBadge}`}>{roleLabel}</span>
                                  </div>
                                  {isR && <p className="text-xs text-gray-400">{activeCount} active · {completedCount} completed</p>}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {isR && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${workloadBadge}`}>{activeCount} files</span>}
                                <button onClick={() => setManagingMember(member)} className="p-1 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-700 transition-colors" title="Manage Assignment">
                                  <Settings2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {isCompliance && (
                <div className="grid grid-cols-2 gap-3">
                  <KpiCard label="Role" value={role?.toUpperCase()} />
                  <KpiCard label="Audit Events" value={auditEvents.length} />
                </div>
              )}

              {(isMasterAdmin || role === 'admin') && (
                <div className="grid grid-cols-2 gap-3">
                  <KpiCard label="Role" value={role?.replace('_', ' ').toUpperCase()} />
                  <KpiCard label="Audit Events" value={auditEvents.length} />
                </div>
              )}
            </div>
          )}

          {/* ── FILES TAB ── */}
          {activeTab === 'files' && (
            <div className="flex flex-col h-full">
              {(isResearcher || isCompliance) && (
                <div className="px-6 pt-4 pb-2 border-b border-gray-100 flex-shrink-0">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                    <input type="text" placeholder="Search by file number, project name, or client..."
                      value={fileSearch} onChange={e => setFileSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-gray-300" />
                  </div>
                </div>
              )}

              {isResearcher && (() => {
                const q = fileSearch.toLowerCase();
                const filterFn = p => {
                  if (!q) return true;
                  const org = organizations.find(o => o.id === p.organization_id);
                  return (p.job_number || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q) || (org?.name || '').toLowerCase().includes(q);
                };
                const filteredActive = activeFiles.filter(filterFn);
                const filteredCompleted = completedFiltered.filter(filterFn);
                return (
                  <>
                    <div className="px-6 pt-5 pb-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Active Queue ({filteredActive.length})</p>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {filteredActive.length === 0 ? <p className="px-6 py-4 text-sm text-gray-400 italic">No active files</p> :
                        filteredActive.map(p => { const org = organizations.find(o => o.id === p.organization_id); return <FileRow key={p.id} project={p} org={org} onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))} />; })}
                    </div>
                    <div className="px-6 pt-5 pb-3 border-t border-gray-100 flex items-center justify-between">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Completed ({filteredCompleted.length})</p>
                      <Select value={completedFilter} onValueChange={setCompletedFilter}>
                        <SelectTrigger className="w-32 h-7 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="week">This Week</SelectItem>
                          <SelectItem value="month">This Month</SelectItem>
                          <SelectItem value="all">All Time</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {filteredCompleted.length === 0 ? <p className="px-6 py-4 text-sm text-gray-400 italic">No completed files</p> :
                        filteredCompleted.map(p => { const org = organizations.find(o => o.id === p.organization_id); return <FileRow key={p.id} project={p} org={org} onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))} />; })}
                    </div>
                  </>
                );
              })()}

              {isCRM && (
                <>
                  <div className="px-6 pt-5 pb-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Assigned Clients ({crmClients.length})</p>
                    <div className="space-y-2">
                      {crmClients.length === 0 ? <p className="text-sm text-gray-400 italic">No clients assigned</p> :
                        crmClients.map(client => {
                          const clientProjects = crmProjects.filter(p => p.organization_id === client.id);
                          const active = clientProjects.filter(p => p.status === 'active');
                          return (
                            <div key={client.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2.5">
                              <div>
                                <p className="text-sm font-semibold text-gray-800">{client.name}</p>
                                <p className="text-xs text-gray-400">{clientProjects.length} projects · {active.length} active</p>
                              </div>
                              <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl(`CRMProjects?client=${client.id}`))}>View <ChevronRight className="w-3 h-3 ml-1" /></Button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                  <div className="px-6 pt-4 pb-3 border-t border-gray-100">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Active Projects ({crmActiveProjects.length})</p>
                    <div className="divide-y divide-gray-50 -mx-6">
                      {crmActiveProjects.slice(0, 15).map(p => { const org = organizations.find(o => o.id === p.organization_id); return <FileRow key={p.id} project={p} org={org} onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))} />; })}
                    </div>
                  </div>
                </>
              )}

              {isCompliance && <p className="px-6 py-8 text-sm text-gray-400 italic text-center">Compliance work queue coming soon</p>}
            </div>
          )}

          {/* ── ACCOUNT & HR TAB ── */}
          {activeTab === 'account' && (
            <div className="p-6 space-y-6">

              {/* Account Settings */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> Account Settings
                </p>
                <div className="bg-gray-50 rounded-xl p-4 space-y-4">

                  {/* Email */}
                  <div>
                    <label className="text-xs font-medium text-gray-500 mb-1.5 block">Email Address</label>
                    {editingEmail ? (
                      <div className="flex gap-2">
                        <input type="email" value={emailDraft} onChange={e => setEmailDraft(e.target.value)}
                          className="flex-1 text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400" />
                        <Button size="sm" onClick={handleSaveEmail} disabled={savingEmail} className="bg-gray-900 hover:bg-gray-700 text-white">
                          {savingEmail ? 'Saving...' : 'Save'}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setEditingEmail(false); setEmailDraft(selectedUser.email); }}>Cancel</Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-gray-400" />
                          <span className="text-sm text-gray-800">{selectedUser.email}</span>
                        </div>
                        <button onClick={() => setEditingEmail(true)} className="text-xs text-blue-600 hover:underline">Edit</button>
                      </div>
                    )}
                  </div>

                  {/* Password Reset */}
                  <div>
                    <label className="text-xs font-medium text-gray-500 mb-1.5 block">Password</label>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-gray-400">Direct password editing is disabled for security.</p>
                      <Button size="sm" variant="outline" onClick={handleSendPasswordReset} disabled={sendingReset || resetSent}>
                        {resetSent ? '✓ Sent!' : sendingReset ? 'Sending...' : 'Send Reset Link'}
                      </Button>
                    </div>
                  </div>

                  {/* System Access */}
                  <div>
                    <label className="text-xs font-medium text-gray-500 mb-1.5 block">System Access</label>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{systemAccess ? 'Access Enabled' : 'Access Revoked'}</p>
                        <p className="text-xs text-gray-400">{systemAccess ? 'User can log in to the system' : 'User cannot log in — access is disabled'}</p>
                      </div>
                      {isRestrictedView ? (
                        <span className="flex items-center gap-1 text-[10px] text-gray-400 bg-gray-100 px-2 py-1 rounded-lg">
                          <Lock className="w-3 h-3" /> Locked
                        </span>
                      ) : (
                        <button
                          onClick={handleToggleAccess}
                          disabled={savingAccess}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${systemAccess ? 'bg-teal-500' : 'bg-gray-300'} ${savingAccess ? 'opacity-50' : ''}`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${systemAccess ? 'translate-x-6' : 'translate-x-1'}`} />
                        </button>
                      )}
                    </div>
                    {isRestrictedView && (
                      <p className="text-[10px] text-red-500 mt-1">Admins cannot modify Master Admin access settings.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Employment Details */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Employment Details
                </p>
                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Hire Date</label>
                      <input type="date" value={hireDate} onChange={e => setHireDate(e.target.value)}
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400 bg-white" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-500 mb-1 block">Termination Date</label>
                      <input type="date" value={terminationDate} onChange={e => setTerminationDate(e.target.value)}
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400 bg-white" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500 mb-1 block">Employment Status</label>
                    <Select value={employmentStatus} onValueChange={setEmploymentStatus} disabled={!!terminationDate}>
                      <SelectTrigger className="bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="terminated">Terminated</SelectItem>
                      </SelectContent>
                    </Select>
                    {terminationDate && <p className="text-[10px] text-amber-600 mt-1">Termination date set — status will be set to Terminated and access will be revoked on save.</p>}
                  </div>
                  <div className="flex justify-end">
                    <Button size="sm" onClick={handleSaveEmployment} disabled={savingEmployment} className="bg-gray-900 hover:bg-gray-700 text-white">
                      {savingEmployment ? 'Saving...' : 'Save Employment Details'}
                    </Button>
                  </div>
                </div>
              </div>

              {/* HR Notes */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> HR Notes
                </p>
                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                  <div className="flex gap-2">
                    <Select value={newNoteLabel} onValueChange={setNewNoteLabel}>
                      <SelectTrigger className="w-40 bg-white text-xs h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {HR_NOTE_LABELS.map(l => <SelectItem key={l} value={l} className="text-xs">{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <input type="text" placeholder="Add a note..." value={newNoteText} onChange={e => setNewNoteText(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddHrNote()}
                      className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-400 bg-white" />
                    <Button size="sm" onClick={handleAddHrNote} disabled={savingNote || !newNoteText.trim()} className="bg-gray-900 hover:bg-gray-700 text-white px-3">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>

                  {hrNotes.length === 0 ? (
                    <p className="text-xs text-gray-400 italic text-center py-3">No HR notes recorded</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {hrNotes.map((note, idx) => (
                        <div key={idx} className="bg-white rounded-lg px-3 py-2.5 border border-gray-100">
                          <div className="flex items-center justify-between mb-1">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              note.label === 'Warning' || note.label === 'Write-up' ? 'bg-red-50 text-red-700' :
                              note.label === 'Performance Issue' ? 'bg-amber-50 text-amber-700' :
                              note.label === 'Commendation' ? 'bg-green-50 text-green-700' :
                              'bg-gray-100 text-gray-600'
                            }`}>{note.label}</span>
                            <p className="text-[10px] text-gray-400">
                              {note.timestamp ? format(new Date(note.timestamp), 'MMM d, yyyy h:mm a') : ''} · {note.added_by}
                            </p>
                          </div>
                          <p className="text-sm text-gray-700">{note.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── AUDIT LOG TAB ── */}
          {activeTab === 'audit' && (
            <div className="p-6">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Activity History ({auditEvents.length})</p>
              {auditEvents.length === 0 ? (
                <p className="text-sm text-gray-400 italic">No activity recorded</p>
              ) : (
                <div>{auditEvents.slice(0, 50).map(e => <AuditLogItem key={e.id} event={e} />)}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {managingMember && (
        <ManageTeamAssignmentModal
          open={!!managingMember}
          onClose={() => setManagingMember(null)}
          member={managingMember}
          currentCRM={selectedUser}
          allCRMs={crms}
        />
      )}
    </div>
  );
}