import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { createPageUrl } from '@/utils';
import { format } from 'date-fns';
import {
  ArrowLeft, Building2, UserCheck, LayoutGrid, DollarSign, Bell, FileText,
  BarChart2, Settings, Plus, Upload, Trash2, CheckCircle, XCircle, Edit2,
  Save, X, ChevronRight, Users, Shield, Globe, Phone, Mail, MapPin, RefreshCw,
  StickyNote, Send, Clock, PenTool
} from 'lucide-react';
import ESignaturePad from '@/components/settings/ESignaturePad';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const MODULE_DEFS = [
  { key: 'compliance', label: 'Compliance', color: 'blue', description: 'Preliminary notices, liens, and compliance documents' },
  { key: 'collections', label: 'Collections', color: 'amber', description: 'AR collections and demand management' },
  { key: 'accounting', label: 'Accounting', color: 'green', description: 'Invoicing, billing, and financial tracking' },
  { key: 'legal', label: 'Legal', color: 'red', description: 'Legal escalation and attorney coordination' },
  { key: 'cct_complete', label: 'CCT Complete', color: 'purple', description: 'Full platform access — all modules included' },
];

const MODULE_COLOR = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  green: 'bg-green-50 text-green-700 border-green-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

const TABS = [
  { key: 'overview', label: 'Overview', icon: Building2 },
  { key: 'modules', label: 'Modules', icon: LayoutGrid },
  { key: 'agencies', label: 'Service Agencies', icon: Shield },
  { key: 'billing', label: 'Billing', icon: DollarSign },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'documents', label: 'Documents', icon: FileText },
  { key: 'notes', label: 'Notes & Activity', icon: StickyNote },
  { key: 'reports', label: 'Reports', icon: BarChart2 },
  { key: 'account', label: 'Account Controls', icon: Settings },
];

function SectionCard({ title, children, action }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

function EditableRow({ label, value, onSave, type = 'text', placeholder }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value || '');

  React.useEffect(() => { setVal(value || ''); }, [value]);

  const handleSave = () => { onSave(val); setEditing(false); };
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') { setVal(value || ''); setEditing(false); }
  };

  if (editing) {
    return (
      <div className="flex items-center gap-2 py-1.5">
        <span className="text-xs font-medium text-gray-400 w-36 flex-shrink-0">{label}</span>
        <input autoFocus type={type} value={val} onChange={e => setVal(e.target.value)} onKeyDown={handleKeyDown}
          placeholder={placeholder || label}
          className="flex-1 px-2 py-1 text-sm border border-purple-300 rounded-md focus:outline-none focus:ring-1 focus:ring-purple-400" />
        <button onClick={handleSave} className="text-purple-600 hover:text-purple-800"><Save className="w-3.5 h-3.5" /></button>
        <button onClick={() => { setVal(value || ''); setEditing(false); }} className="text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 py-1.5 group cursor-pointer rounded-md hover:bg-gray-50 px-1 -mx-1" onClick={() => setEditing(true)}>
      <span className="text-xs font-medium text-gray-400 w-36 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-gray-800 flex-1">{value || <span className="text-gray-300 italic">Click to edit...</span>}</span>
      <Edit2 className="w-3 h-3 text-gray-300 group-hover:text-purple-400 mt-0.5 flex-shrink-0" />
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <span className="text-xs font-medium text-gray-400 w-36 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-gray-800">{value || '—'}</span>
    </div>
  );
}

export default function ClientProfile() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const queryClient = useQueryClient();
  const params = new URLSearchParams(window.location.search);
  const clientId = params.get('id') || user?.organization_id || null;
  const [activeTab, setActiveTab] = useState('overview');
  const [editingField, setEditingField] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef();

  const { data: org, refetch: refetchOrg } = useQuery({
    queryKey: ['org', clientId],
    queryFn: () => base44.entities.Organization.filter({ id: clientId }),
    select: r => Array.isArray(r) ? r[0] : r,
    enabled: !!clientId,
  });

  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 300),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list('-created_date', 200),
  });

  const { data: organizationUsers = [] } = useQuery({
    queryKey: ['organization_users'],
    queryFn: () => base44.entities.OrganizationUser.list('-created_date', 200),
  });

  const { data: subsidiaries = [] } = useQuery({
    queryKey: ['subsidiaries', clientId],
    queryFn: () => base44.entities.Subsidiary.filter({ organization_id: clientId }),
    enabled: !!clientId,
  });

  const { data: auditEvents = [], refetch: refetchAudit } = useQuery({
    queryKey: ['audit_org', clientId],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: clientId }),
    enabled: !!clientId,
  });

  const { data: allOrgs = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { data: clientDocuments = [], refetch: refetchDocs } = useQuery({
    queryKey: ['client_docs', clientId],
    queryFn: () => base44.entities.Document.filter({ organization_id: clientId, project_id: null }),
    enabled: !!clientId,
  });

  if (!org) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <p className="text-gray-400">Loading client profile...</p>
      </div>
    );
  }

  const clientProjects = allProjects.filter(p => p.organization_id === clientId);
  const activeProjects = clientProjects.filter(p => p.status === 'active');
  const lastActivity = clientProjects.sort((a, b) => new Date(b.updated_date) - new Date(a.updated_date))[0]?.updated_date;
  const enabledModules = org.enabled_modules || [];

  const crmOrgUser = organizationUsers.find(ou => ou.organization_id === clientId && ou.role === 'owner');
  const assignedCRM = crmOrgUser ? allUsers.find(u => u.id === crmOrgUser.user_id) : null;
  const crms = allUsers.filter(u => ['master_admin','admin','crm','researcher','compliance'].includes(u.role));
  const agencyOrgs = allOrgs.filter(o => o.type === 'agency');

  let serviceAgencies = {};
  try { serviceAgencies = JSON.parse(org.notes || '{}'); } catch {}
  const serviceAgencyMap = serviceAgencies.service_agencies || {};

  const updateOrg = async (data) => {
    setSaving(true);
    await base44.entities.Organization.update(clientId, data);
    await refetchOrg();
    queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
    setSaving(false);
    setEditingField(null);
  };

  const toggleModule = async (moduleKey) => {
    const current = org.enabled_modules || [];
    const next = current.includes(moduleKey)
      ? current.filter(m => m !== moduleKey)
      : [...current, moduleKey];
    await updateOrg({ enabled_modules: next });
    await base44.entities.AuditEvent.create({
      entity_type: 'Organization', entity_id: clientId,
      action: current.includes(moduleKey) ? 'MODULE_DISABLED' : 'MODULE_ENABLED',
      user_email: user?.email,
      details: `Module "${moduleKey}" ${current.includes(moduleKey) ? 'disabled' : 'enabled'} by ${user?.full_name || user?.email}`,
    });
  };

  const assignCRM = async (crmUserId) => {
    if (crmOrgUser) await base44.entities.OrganizationUser.delete(crmOrgUser.id);
    await base44.entities.OrganizationUser.create({ organization_id: clientId, user_id: crmUserId, role: 'owner', is_active: true });
    const crm = allUsers.find(u => u.id === crmUserId);
    await base44.entities.AuditEvent.create({ entity_type: 'Organization', entity_id: clientId, action: 'CRM_ASSIGNED', user_email: user?.email, details: `CRM assigned: ${crm?.full_name || crm?.email}` });
    queryClient.invalidateQueries({ queryKey: ['organization_users'] });
  };

  const updateServiceAgency = async (serviceLine, agencyId) => {
    let notes = {};
    try { notes = JSON.parse(org.notes || '{}'); } catch {}
    notes.service_agencies = { ...(notes.service_agencies || {}), [serviceLine]: agencyId };
    await updateOrg({ notes: JSON.stringify(notes) });
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    await base44.entities.Document.create({
      organization_id: clientId,
      type: 'other',
      title: file.name,
      file_url,
      status: 'completed',
    });
    refetchDocs();
  };

  const SERVICE_LINES = [
    { key: 'compliance', label: 'Compliance Agency' },
    { key: 'collections', label: 'Collections Agency' },
    { key: 'legal', label: 'Legal Agency' },
    { key: 'accounting', label: 'Accounting Agency' },
  ];

  const NOTIF_CATEGORIES = [
    { key: 'compliance_alerts', label: 'Compliance Alerts' },
    { key: 'collections_updates', label: 'Collections Updates' },
    { key: 'legal_updates', label: 'Legal Updates' },
    { key: 'accounting_updates', label: 'Accounting / AR Updates' },
    { key: 'project_notifications', label: 'Project Created / Updated' },
    { key: 'admin_notifications', label: 'Admin Notifications' },
  ];

  let notifSettings = {};
  try { notifSettings = JSON.parse(org.notes || '{}'); } catch {}
  const notifMap = notifSettings.notifications || {};

  const toggleNotif = async (key) => {
    let notes = {};
    try { notes = JSON.parse(org.notes || '{}'); } catch {}
    notes.notifications = { ...(notes.notifications || {}), [key]: !notifMap[key] };
    await updateOrg({ notes: JSON.stringify(notes) });
  };

  let billingSettings = {};
  try { billingSettings = JSON.parse(org.notes || '{}'); } catch {}
  const billing = billingSettings.billing || {};

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      {/* Top bar */}
      <div className="bg-white border-b border-gray-200 px-8 h-11 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-semibold text-gray-700">{org.name}</span>
      </div>

      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-5">
        <div className="max-w-[1200px] flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-teal-500 flex items-center justify-center flex-shrink-0">
              <span className="text-xl font-bold text-white">{org.name?.[0]?.toUpperCase()}</span>
            </div>
            <div className="flex-1">
              <EditableHeaderName org={org} updateOrg={updateOrg} />
              <EditableHeaderMeta org={org} updateOrg={updateOrg} />
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {enabledModules.map(m => {
                  const def = MODULE_DEFS.find(d => d.key === m);
                  return def ? (
                    <span key={m} className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${MODULE_COLOR[def.color]}`}>{def.label}</span>
                  ) : null;
                })}
                {enabledModules.length === 0 && <span className="text-xs text-gray-400">No modules enabled</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="text-right">
              <p className="text-xs text-gray-400">Active Projects</p>
              <p className="text-2xl font-bold text-gray-900">{activeProjects.length}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400">Total Projects</p>
              <p className="text-2xl font-bold text-gray-900">{clientProjects.length}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => navigate(createPageUrl(`AdminProjects?client=${clientId}`))}>
              View Projects <ChevronRight className="w-3 h-3 ml-1" />
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-[1200px] flex gap-0 mt-5 border-b-0 overflow-x-auto">
          {TABS.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-1.5 h-9 px-4 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === t.key ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-8 py-6 max-w-[1200px] space-y-5">

        {/* ── OVERVIEW TAB ── */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-3 gap-5">
            <div className="col-span-2 space-y-5">
              <SectionCard title="Company Information">
                <EditableRow label="Legal Name" value={org.name} onSave={v => updateOrg({ name: v })} />
                <EditableRow label="Street Address" value={org.address} onSave={v => updateOrg({ address: v })} />
                <EditableRow label="City" value={org.city} onSave={v => updateOrg({ city: v })} />
                <EditableRow label="State" value={org.state} onSave={v => updateOrg({ state: v })} />
                <EditableRow label="ZIP" value={org.zip} onSave={v => updateOrg({ zip: v })} />
                <EditableRow label="Phone" value={org.phone} onSave={v => updateOrg({ phone: v })} type="tel" />
                <EditableRow label="Address Line 2" value={org.address_line2} onSave={v => updateOrg({ address_line2: v })} />
                <EditableRow label="Website" value={org.website} onSave={v => updateOrg({ website: v })} />
                <InfoRow label="Account Created" value={org.created_date ? format(new Date(org.created_date), 'MMM d, yyyy') : '—'} />
                <InfoRow label="Last Activity" value={lastActivity ? format(new Date(lastActivity), 'MMM d, yyyy') : '—'} />
              </SectionCard>

              <SectionCard title="Submitting Entities / Subsidiaries" action={
                <span className="text-xs text-gray-400">{subsidiaries.length} entities</span>
              }>
                {subsidiaries.length === 0 ? (
                  <p className="text-sm text-gray-400">No subsidiaries configured. Subsidiaries are managed from the Subsidiaries section.</p>
                ) : (
                  <div className="space-y-2">
                    {subsidiaries.map(s => (
                      <div key={s.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                        <div>
                          <p className="text-sm font-medium text-gray-800">{s.name}</p>
                          {s.city && <p className="text-xs text-gray-400">{s.city}{s.state ? `, ${s.state}` : ''}</p>}
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${s.is_active !== false ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                          {s.is_active !== false ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Recent Account Activity">
                {auditEvents.length === 0 ? (
                  <p className="text-sm text-gray-400">No activity recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {auditEvents.filter(e => e.action !== 'NOTE_ADDED').slice(0, 8).map(e => (
                      <div key={e.id} className="flex items-start gap-3 py-1.5 border-b border-gray-50 last:border-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-2 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-xs font-medium text-gray-700">{e.action?.replace(/_/g, ' ')}</p>
                          {e.details && <p className="text-xs text-gray-400">{e.details}</p>}
                        </div>
                        <span className="text-[10px] text-gray-400 flex-shrink-0">{e.created_date ? format(new Date(e.created_date), 'MMM d') : ''}</span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>

            <div className="space-y-5">
              <SectionCard title="Assigned CRM">
                {assignedCRM ? (
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-full bg-teal-100 flex items-center justify-center">
                      <span className="text-sm font-bold text-teal-700">{(assignedCRM.full_name || assignedCRM.email)?.[0]?.toUpperCase()}</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{assignedCRM.full_name || assignedCRM.email}</p>
                      <p className="text-xs text-gray-400">{assignedCRM.email}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-red-500 font-medium mb-3">No CRM Assigned</p>
                )}
                <Select onValueChange={assignCRM} value={assignedCRM?.id || ''}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Reassign CRM" /></SelectTrigger>
                  <SelectContent>
                    {crms.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.full_name || c.email}</SelectItem>)}
                  </SelectContent>
                </Select>
              </SectionCard>

              <SectionCard title="Account Status">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Account</span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">Active</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Active Projects</span>
                    <span className="text-sm font-bold text-gray-900">{activeProjects.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Modules Enabled</span>
                    <span className="text-sm font-bold text-gray-900">{enabledModules.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Subsidiaries</span>
                    <span className="text-sm font-bold text-gray-900">{subsidiaries.length}</span>
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="Quick Actions">
                <div className="space-y-2">
                  <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => navigate(createPageUrl(`AdminProjects?client=${clientId}`))}>
                    <ChevronRight className="w-3 h-3 mr-1" /> View All Projects
                  </Button>
                  <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => setActiveTab('modules')}>
                    <LayoutGrid className="w-3 h-3 mr-1" /> Manage Modules
                  </Button>
                  <Button variant="outline" size="sm" className="w-full justify-start text-xs" onClick={() => setActiveTab('notes')}>
                    <StickyNote className="w-3 h-3 mr-1" /> Notes & Activity
                  </Button>
                </div>
              </SectionCard>

              <FileNumberSettings org={org} clientProjects={clientProjects} updateOrg={updateOrg} queryClient={queryClient} />

              <SectionCard title="E-Signature" action={
                org.signature_data_url ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">
                    <CheckCircle className="w-2.5 h-2.5" /> Saved
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                    Not Set
                  </span>
                )
              }>
                <p className="text-xs text-gray-400 mb-3">This signature is used on compliance documents (preliminary notices, liens, etc.) generated for this client.</p>
                <ESignaturePad
                  existingSignature={org.signature_data_url || null}
                  onSave={(dataUrl) => updateOrg({ signature_data_url: dataUrl || '' })}
                />
              </SectionCard>
            </div>
          </div>
        )}

        {/* ── MODULES TAB ── */}
        {activeTab === 'modules' && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
              Modules control which features and service lines are accessible for this client. Disabling a module hides the feature but does not delete existing data.
            </div>
            <div className="grid grid-cols-1 gap-4">
              {MODULE_DEFS.map(mod => {
                const enabled = enabledModules.includes(mod.key);
                return (
                  <div key={mod.key} className={`bg-white border rounded-xl p-5 flex items-center justify-between ${enabled ? 'border-gray-200' : 'border-gray-100 opacity-75'}`}>
                    <div className="flex items-start gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${enabled ? MODULE_COLOR[mod.color].split(' ').slice(0,1).join(' ') : 'bg-gray-100'}`}>
                        <LayoutGrid className={`w-5 h-5 ${enabled ? MODULE_COLOR[mod.color].split(' ').slice(1,2).join(' ') : 'text-gray-400'}`} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{mod.label}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{mod.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${enabled ? MODULE_COLOR[mod.color] : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                        {enabled ? 'Enabled' : 'Disabled'}
                      </span>
                      <Button
                        size="sm"
                        variant={enabled ? 'outline' : 'default'}
                        className={enabled ? '' : 'bg-purple-600 hover:bg-purple-700 text-white'}
                        onClick={() => toggleModule(mod.key)}
                        disabled={saving}
                      >
                        {enabled ? 'Disable' : 'Enable'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── SERVICE AGENCIES TAB ── */}
        {activeTab === 'agencies' && (
          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700">
              Each service line can be assigned to a different agency. CCT is the default for all lines unless reassigned.
            </div>
            <div className="grid grid-cols-1 gap-4">
              {SERVICE_LINES.map(sl => {
                const currentAgencyId = serviceAgencyMap[sl.key] || org.agency_id;
                const currentAgency = agencyOrgs.find(a => a.id === currentAgencyId);
                return (
                  <div key={sl.key} className="bg-white border border-gray-200 rounded-xl p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{sl.label}</p>
                        <p className="text-xs text-gray-400 mt-0.5">Current: {currentAgency?.name || 'Default Agency'}</p>
                      </div>
                      <div className="w-56">
                        <Select
                          value={serviceAgencyMap[sl.key] || org.agency_id || ''}
                          onValueChange={v => updateServiceAgency(sl.key, v)}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Select agency" />
                          </SelectTrigger>
                          <SelectContent>
                            {agencyOrgs.map(a => (
                              <SelectItem key={a.id} value={a.id} className="text-xs">{a.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── BILLING TAB ── */}
        {activeTab === 'billing' && (
          <div className="grid grid-cols-2 gap-5">
            <SectionCard title="Billing Settings">
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">Billing Status</label>
                  <Select
                    value={billing.status || 'active'}
                    onValueChange={v => {
                      let notes = {}; try { notes = JSON.parse(org.notes || '{}'); } catch {}
                      notes.billing = { ...(notes.billing || {}), status: v };
                      updateOrg({ notes: JSON.stringify(notes) });
                    }}
                  >
                    <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="paused">Paused</SelectItem>
                      <SelectItem value="overdue">Overdue</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Payment Terms</label>
                  <Select
                    value={billing.payment_terms || ''}
                    onValueChange={v => {
                      let notes = {}; try { notes = JSON.parse(org.notes || '{}'); } catch {}
                      notes.billing = { ...(notes.billing || {}), payment_terms: v };
                      updateOrg({ notes: JSON.stringify(notes) });
                    }}
                  >
                    <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="Select terms" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="net_15">Net 15</SelectItem>
                      <SelectItem value="net_30">Net 30</SelectItem>
                      <SelectItem value="net_45">Net 45</SelectItem>
                      <SelectItem value="net_60">Net 60</SelectItem>
                      <SelectItem value="due_on_receipt">Due on Receipt</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Billing Contact Name</label>
                  <BillingField org={org} field="billing_contact" label="Billing Contact" billing={billing} updateOrg={updateOrg} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Billing Email</label>
                  <BillingField org={org} field="billing_email" label="Billing Email" billing={billing} updateOrg={updateOrg} />
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Billing Notes">
              <BillingTextarea org={org} billing={billing} updateOrg={updateOrg} />
            </SectionCard>

            <SectionCard title="Module Billing Summary" action={<span className="text-xs text-gray-400">Per active module</span>}>
              {enabledModules.length === 0 ? (
                <p className="text-sm text-gray-400">No modules enabled.</p>
              ) : (
                <div className="space-y-2">
                  {enabledModules.map(m => {
                    const def = MODULE_DEFS.find(d => d.key === m);
                    return def ? (
                      <div key={m} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${MODULE_COLOR[def.color]}`}>{def.label}</span>
                        <span className="text-xs text-gray-400">Active</span>
                      </div>
                    ) : null;
                  })}
                </div>
              )}
            </SectionCard>
          </div>
        )}

        {/* ── NOTIFICATIONS TAB ── */}
        {activeTab === 'notifications' && (
          <div className="space-y-4">
            <SectionCard title="Notification Categories">
              <div className="space-y-3">
                {NOTIF_CATEGORIES.map(cat => (
                  <div key={cat.key} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                    <span className="text-sm text-gray-700">{cat.label}</span>
                    <button
                      onClick={() => toggleNotif(cat.key)}
                      className={`w-11 h-6 rounded-full transition-colors relative ${notifMap[cat.key] !== false ? 'bg-purple-600' : 'bg-gray-200'}`}
                    >
                      <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${notifMap[cat.key] !== false ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Notification Recipients">
              <p className="text-xs text-gray-400 mb-3">Notification emails for this client account. Add recipients who should receive platform alerts.</p>
              <NotifRecipientsEditor org={org} billing={billing} updateOrg={updateOrg} />
            </SectionCard>
          </div>
        )}

        {/* ── DOCUMENTS TAB ── */}
        {activeTab === 'documents' && (
          <SectionCard title="Account Documents" action={
            <div>
              <input type="file" ref={fileInputRef} className="hidden" onChange={handleDocUpload} />
              <Button size="sm" className="bg-purple-600 hover:bg-purple-700 text-white" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-3.5 h-3.5 mr-1" /> Upload Document
              </Button>
            </div>
          }>
            <p className="text-xs text-gray-400 mb-4">Account-level documents: signed contracts, engagement/service/billing agreements, and internal reference files. Separate from project documents.</p>
            {clientDocuments.length === 0 ? (
              <div className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center">
                <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No documents uploaded yet</p>
                <button onClick={() => fileInputRef.current?.click()} className="mt-3 text-xs text-purple-600 hover:underline">Upload your first document</button>
              </div>
            ) : (
              <div className="space-y-2">
                {clientDocuments.map(d => (
                  <div key={d.id} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-gray-400" />
                      <div>
                        <p className="text-sm font-medium text-gray-800">{d.title}</p>
                        <p className="text-xs text-gray-400">{d.created_date ? format(new Date(d.created_date), 'MMM d, yyyy') : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {d.file_url && (
                        <a href={d.file_url} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="outline" className="text-xs">Open</Button>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        )}

        {/* ── NOTES & ACTIVITY TAB ── */}
        {activeTab === 'notes' && (
          <ClientNotesActivity clientId={clientId} auditEvents={auditEvents} user={user} queryClient={queryClient} />
        )}

        {/* ── REPORTS TAB ── */}
        {activeTab === 'reports' && (
          <div className="space-y-5">
            <SectionCard title="Client Summary Report">
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: 'Total Projects', value: clientProjects.length },
                  { label: 'Active Projects', value: activeProjects.length },
                  { label: 'Completed', value: clientProjects.filter(p => p.status === 'completed').length },
                  { label: 'On Hold', value: clientProjects.filter(p => p.status === 'on_hold').length },
                ].map(s => (
                  <div key={s.label} className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                    <p className="text-xs text-gray-400 mt-1">{s.label}</p>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Project Workflow Breakdown">
              {['in_research', 'pending_crm_review', 'client_document_creation', 'ready_to_mail', 'mailed', 'in_compliance', 'recording_complete', 'completed'].map(status => {
                const count = clientProjects.filter(p => p.workflow_status === status).length;
                if (count === 0) return null;
                return (
                  <div key={status} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                    <span className="text-sm text-gray-600 capitalize">{status.replace(/_/g, ' ')}</span>
                    <span className="text-sm font-bold text-gray-900">{count}</span>
                  </div>
                );
              })}
              {clientProjects.length === 0 && <p className="text-sm text-gray-400">No projects yet.</p>}
            </SectionCard>

            <SectionCard title="Financial Summary">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Total Contract Value', value: clientProjects.reduce((s, p) => s + (p.total_contract_value || 0), 0) },
                  { label: 'Total Balance Due', value: clientProjects.reduce((s, p) => s + (p.balance_due || 0), 0) },
                  { label: 'Payments Received', value: clientProjects.reduce((s, p) => s + (p.payments_received || 0), 0) },
                ].map(s => (
                  <div key={s.label} className="bg-gray-50 rounded-xl p-4">
                    <p className="text-xs text-gray-400 mb-1">{s.label}</p>
                    <p className="text-lg font-bold text-gray-900">${s.value.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </SectionCard>

            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={() => navigate(createPageUrl(`AdminProjects?client=${clientId}`))}>
                <BarChart2 className="w-3.5 h-3.5 mr-1" /> View Full Project List
              </Button>
            </div>
          </div>
        )}

        {/* ── ACCOUNT CONTROLS TAB ── */}
        {activeTab === 'account' && (
          <div className="grid grid-cols-2 gap-5">
            <SectionCard title="Account Actions">
              <div className="space-y-3">
                <div className="flex items-center justify-between py-3 border-b border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-800">Reassign CRM</p>
                    <p className="text-xs text-gray-400">Change the CRM / Team Lead for this client</p>
                  </div>
                  <Select onValueChange={assignCRM} value={assignedCRM?.id || ''}>
                    <SelectTrigger className="w-44 h-8 text-xs"><SelectValue placeholder="Select CRM" /></SelectTrigger>
                    <SelectContent>
                      {crms.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.full_name || c.email}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-800">Module Management</p>
                    <p className="text-xs text-gray-400">{enabledModules.length} modules currently enabled</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setActiveTab('modules')}>Manage Modules</Button>
                </div>
                <div className="flex items-center justify-between py-3 border-b border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-800">Service Agency Assignments</p>
                    <p className="text-xs text-gray-400">Assign agencies per service line</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setActiveTab('agencies')}>Manage</Button>
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-800">View Projects</p>
                    <p className="text-xs text-gray-400">{clientProjects.length} total projects</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate(createPageUrl(`AdminProjects?client=${clientId}`))}>Open</Button>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Audit History">
              {auditEvents.length === 0 ? (
                <p className="text-sm text-gray-400">No account-level audit events recorded.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {auditEvents.filter(e => e.action !== 'NOTE_ADDED').map(e => (
                    <div key={e.id} className="py-2 border-b border-gray-50 last:border-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-gray-700">{e.action?.replace(/_/g, ' ')}</p>
                        <span className="text-[10px] text-gray-400 flex-shrink-0">{e.created_date ? format(new Date(e.created_date), 'MMM d, yyyy') : ''}</span>
                      </div>
                      {e.details && <p className="text-xs text-gray-400 mt-0.5">{e.details}</p>}
                      {e.user_email && <p className="text-[10px] text-gray-300 mt-0.5">by {e.user_email}</p>}
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Danger Zone">
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-red-700">Deactivate Client Account</p>
                    <p className="text-xs text-gray-400">Pauses access without deleting data</p>
                  </div>
                  <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">Deactivate</Button>
                </div>
              </div>
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Notes & Activity Tab Component ──
function ClientNotesActivity({ clientId, auditEvents, user, queryClient }) {
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);

  const notes = auditEvents.filter(e => e.action === 'NOTE_ADDED');
  const log = auditEvents.filter(e => e.action !== 'NOTE_ADDED');

  const handleSave = async () => {
    if (!noteText.trim()) return;
    setSaving(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Organization',
      entity_id: clientId,
      action: 'NOTE_ADDED',
      user_email: user?.full_name || user?.email || 'unknown',
      details: noteText.trim(),
    });
    setNoteText('');
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['audit_org', clientId] });
  };

  return (
    <div className="grid grid-cols-2 gap-5">
      <div>
        <SectionCard title="Internal Notes" action={
          <span className="text-xs text-gray-400">{notes.length} note{notes.length !== 1 ? 's' : ''}</span>
        }>
          <div className="flex gap-2 mb-4">
            <textarea
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-purple-300 h-20"
              placeholder="Add an internal note about this client..."
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) handleSave(); }}
            />
            <button
              onClick={handleSave}
              disabled={saving || !noteText.trim()}
              className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white text-xs font-medium rounded-lg self-end"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
          {notes.length === 0 ? (
            <p className="text-sm text-gray-400">No notes yet. Add the first note above.</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {notes.map(n => (
                <div key={n.id} className="bg-yellow-50 border border-yellow-100 rounded-lg p-3">
                  <p className="text-sm text-gray-800">{n.details}</p>
                  <p className="text-xs text-gray-400 mt-1.5">
                    {n.user_email} &middot; {n.created_date ? format(new Date(n.created_date), 'MMM d, yyyy h:mm a') : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div>
        <SectionCard title="Audit Log" action={
          <span className="text-xs text-gray-400">{log.length} event{log.length !== 1 ? 's' : ''}</span>
        }>
          {log.length === 0 ? (
            <p className="text-sm text-gray-400">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
              {log.map(e => (
                <div key={e.id} className="flex items-start gap-2.5 py-2 border-b border-gray-50 last:border-0">
                  <div className="w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center mt-0.5 flex-shrink-0">
                    <Clock className="w-2.5 h-2.5 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-700">{e.action?.replace(/_/g, ' ')}</p>
                    {e.details && <p className="text-xs text-gray-500 mt-0.5">{e.details}</p>}
                    <p className="text-[10px] text-gray-300 mt-0.5">
                      {e.user_email || 'System'} &middot; {e.created_date ? format(new Date(e.created_date), 'MMM d, yyyy h:mm a') : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

// Editable header sub-components
function EditableHeaderName({ org, updateOrg }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(org.name || '');
  useEffect(() => setVal(org.name || ''), [org.name]);
  if (editing) {
    return (
      <div className="flex items-center gap-2 mb-1">
        <input autoFocus className="text-xl font-bold border-b-2 border-purple-400 focus:outline-none bg-transparent text-gray-900 w-full max-w-xs"
          value={val} onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { updateOrg({ name: val }); setEditing(false); } if (e.key === 'Escape') { setVal(org.name); setEditing(false); } }} />
        <button onClick={() => { updateOrg({ name: val }); setEditing(false); }} className="text-purple-600"><Save className="w-4 h-4" /></button>
        <button onClick={() => { setVal(org.name); setEditing(false); }} className="text-gray-400"><X className="w-4 h-4" /></button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 mb-1 group cursor-pointer" onClick={() => setEditing(true)}>
      <h1 className="text-xl font-bold text-gray-900">{org.name}</h1>
      <Edit2 className="w-3.5 h-3.5 text-gray-300 group-hover:text-purple-400" />
    </div>
  );
}

function EditableHeaderMeta({ org, updateOrg }) {
  const [editingKey, setEditingKey] = useState(null);
  const [vals, setVals] = useState({ city: org.city || '', state: org.state || '', phone: org.phone || '', website: org.website || '' });
  useEffect(() => setVals({ city: org.city || '', state: org.state || '', phone: org.phone || '', website: org.website || '' }), [org]);

  const save = (key) => {
    if (key === 'location') updateOrg({ city: vals.city, state: vals.state });
    else updateOrg({ [key]: vals[key] });
    setEditingKey(null);
  };

  return (
    <div className="flex items-center gap-3 mt-1 flex-wrap">
      {editingKey === 'location' ? (
        <div className="flex items-center gap-1">
          <input autoFocus className="w-24 px-2 py-0.5 text-xs border border-purple-300 rounded" placeholder="City" value={vals.city} onChange={e => setVals(p => ({ ...p, city: e.target.value }))} />
          <input className="w-12 px-2 py-0.5 text-xs border border-purple-300 rounded" placeholder="ST" value={vals.state} onChange={e => setVals(p => ({ ...p, state: e.target.value }))} />
          <button onClick={() => save('location')} className="text-purple-600"><Save className="w-3 h-3" /></button>
          <button onClick={() => setEditingKey(null)} className="text-gray-400"><X className="w-3 h-3" /></button>
        </div>
      ) : (
        <span onClick={() => setEditingKey('location')} className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer hover:text-purple-600">
          <MapPin className="w-3 h-3" />{[org.city, org.state].filter(Boolean).join(', ') || 'Add city, state'}
        </span>
      )}
      {['phone', 'website'].map(key => (
        editingKey === key ? (
          <div key={key} className="flex items-center gap-1">
            <input autoFocus className="w-36 px-2 py-0.5 text-xs border border-purple-300 rounded" value={vals[key]} onChange={e => setVals(p => ({ ...p, [key]: e.target.value }))}
              onKeyDown={e => { if (e.key === 'Enter') save(key); if (e.key === 'Escape') setEditingKey(null); }} />
            <button onClick={() => save(key)} className="text-purple-600"><Save className="w-3 h-3" /></button>
            <button onClick={() => setEditingKey(null)} className="text-gray-400"><X className="w-3 h-3" /></button>
          </div>
        ) : (
          <span key={key} onClick={() => setEditingKey(key)} className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer hover:text-purple-600">
            {key === 'phone' ? <Phone className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
            {org[key] || `Add ${key}`}
          </span>
        )
      ))}
    </div>
  );
}

function BillingField({ org, field, billing, updateOrg }) {
  const [val, setVal] = useState(billing[field] || '');
  return (
    <div className="flex gap-2 mt-1">
      <Input className="h-8 text-xs" value={val} onChange={e => setVal(e.target.value)} placeholder={`Enter ${field}`} />
      <Button size="sm" onClick={() => {
        let notes = {}; try { notes = JSON.parse(org.notes || '{}'); } catch {}
        notes.billing = { ...(notes.billing || {}), [field]: val };
        updateOrg({ notes: JSON.stringify(notes) });
      }}>Save</Button>
    </div>
  );
}

function BillingTextarea({ org, billing, updateOrg }) {
  const [val, setVal] = useState(billing.notes || '');
  return (
    <div className="space-y-2">
      <textarea
        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none h-32 focus:outline-none focus:ring-1 focus:ring-purple-300"
        placeholder="Internal billing notes, special terms, payment history notes..."
        value={val}
        onChange={e => setVal(e.target.value)}
      />
      <Button size="sm" className="bg-purple-600 hover:bg-purple-700 text-white" onClick={() => {
        let notes = {}; try { notes = JSON.parse(org.notes || '{}'); } catch {}
        notes.billing = { ...(notes.billing || {}), notes: val };
        updateOrg({ notes: JSON.stringify(notes) });
      }}>Save Notes</Button>
    </div>
  );
}

function NotifRecipientsEditor({ org, billing, updateOrg }) {
  let notes = {}; try { notes = JSON.parse(org.notes || '{}'); } catch {}
  const recipients = notes.notif_recipients || [];
  const [newEmail, setNewEmail] = useState('');

  const add = async () => {
    if (!newEmail.trim()) return;
    let n = {}; try { n = JSON.parse(org.notes || '{}'); } catch {}
    n.notif_recipients = [...(n.notif_recipients || []), newEmail.trim()];
    await updateOrg({ notes: JSON.stringify(n) });
    setNewEmail('');
  };

  const remove = async (email) => {
    let n = {}; try { n = JSON.parse(org.notes || '{}'); } catch {}
    n.notif_recipients = (n.notif_recipients || []).filter(e => e !== email);
    await updateOrg({ notes: JSON.stringify(n) });
  };

  return (
    <div className="space-y-2">
      {recipients.map(email => (
        <div key={email} className="flex items-center justify-between py-1.5 border-b border-gray-50">
          <span className="text-sm text-gray-700 flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-gray-400" />{email}</span>
          <button onClick={() => remove(email)} className="text-red-400 hover:text-red-600"><X className="w-3.5 h-3.5" /></button>
        </div>
      ))}
      <div className="flex gap-2 mt-2">
        <Input className="h-8 text-xs" placeholder="Add email address..." value={newEmail} onChange={e => setNewEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
        <Button size="sm" onClick={add}><Plus className="w-3.5 h-3.5" /></Button>
      </div>
    </div>
  );
}

function FileNumberSettings({ org, clientProjects, updateOrg, queryClient }) {
  let orgNotes = {};
  try { orgNotes = JSON.parse(org.notes || '{}'); } catch {}
  const sortedProjects = [...clientProjects].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
  const existingPrefix = orgNotes.file_number_prefix || sortedProjects.find(p => p.client_prefix)?.client_prefix || null;
  const nextSeq = clientProjects.filter(p => p.client_prefix === existingPrefix).length + 1;
  const nextJobNumber = existingPrefix ? `${existingPrefix}-${String(nextSeq).padStart(4, '0')}` : null;

  const [editing, setEditing] = useState(false);
  const [prefixVal, setPrefixVal] = useState(existingPrefix || '');
  const [savedPrefix, setSavedPrefix] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!editing) setPrefixVal(existingPrefix || ''); }, [existingPrefix, editing]);

  const handleSavePrefix = async () => {
    if (!prefixVal.trim()) return;
    const clean = prefixVal.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    setSaving(true);
    let notes = {};
    try { notes = JSON.parse(org.notes || '{}'); } catch {}
    notes.file_number_prefix = clean;
    await base44.entities.Organization.update(org.id, { notes: JSON.stringify(notes) });
    for (const p of clientProjects.filter(p => p.client_prefix)) {
      const seq = p.job_number?.split('-')[1];
      if (seq) {
        await base44.entities.Project.update(p.id, {
          client_prefix: clean,
          job_number: `${clean}-${seq}`,
        });
      }
    }
    await base44.entities.AuditEvent.create({
      entity_type: 'Organization', entity_id: org.id,
      action: 'FILE_NUMBER_PREFIX_CHANGED',
      details: `File number prefix changed from "${existingPrefix}" to "${clean}"`,
    });
    setSavedPrefix(clean);
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    queryClient.invalidateQueries({ queryKey: ['org', org.id] });
    queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
    setSaving(false);
    setEditing(false);
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-800">File Number Settings</h3>
        {!editing && (
          <button onClick={() => setEditing(true)} className="text-xs text-purple-600 hover:underline flex items-center gap-1">
            <Edit2 className="w-3 h-3" /> Edit
          </button>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="text-xs font-medium text-gray-400 w-36 flex-shrink-0 pt-0.5">Current Prefix</span>
          {editing ? (
            <div className="flex items-center gap-2 flex-1">
              <input
                autoFocus
                className="px-2 py-1 text-sm border border-purple-300 rounded-md focus:outline-none focus:ring-1 focus:ring-purple-400 uppercase w-28"
                value={prefixVal}
                maxLength={10}
                onChange={e => setPrefixVal(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="e.g. WW"
              />
              <button onClick={handleSavePrefix} disabled={saving} className="text-purple-600 hover:text-purple-800">
                <Save className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => { setPrefixVal(existingPrefix || ''); setEditing(false); }} className="text-gray-400 hover:text-gray-600">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-sm font-mono font-bold text-gray-900">{savedPrefix ?? existingPrefix ?? <span className="text-gray-300 italic font-normal">Auto-generated on first project</span>}</span>
          )}
        </div>

        <div className="flex items-start gap-3">
          <span className="text-xs font-medium text-gray-400 w-36 flex-shrink-0 pt-0.5">Next File #</span>
          <span className="text-sm font-mono text-gray-600">{nextJobNumber || '—'}</span>
        </div>

        <div className="flex items-start gap-3">
          <span className="text-xs font-medium text-gray-400 w-36 flex-shrink-0 pt-0.5">Total Files</span>
          <span className="text-sm text-gray-700">{clientProjects.filter(p => p.job_number).length} numbered projects</span>
        </div>

        {editing && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-2">
            <p className="text-xs text-amber-700">
              <strong>Warning:</strong> Changing the prefix will update all {clientProjects.filter(p => p.client_prefix).length} existing job numbers for this client.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}