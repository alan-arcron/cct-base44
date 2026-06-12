import React, { useState, useMemo, useCallback } from 'react';
import {
  CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp,
  MapPin, Users, FileText, Landmark, Zap, Send, Lock,
  Pencil, ShieldCheck, RotateCcw, Search
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import SLABadge from '@/components/workflow/SLABadge';
import AddPartyToProjectModal from '@/components/project/AddPartyToProjectModal';
import JobsiteResearchImages from '@/components/project/JobsiteResearchImages';
import ResearchFindingsGroup from '@/components/project/ResearchFindingsGroup';
import BondInfoResearchGroup from '@/components/research/BondInfoResearchGroup';
import { ROLE_LABELS, PARTY_ROLES } from '@/components/shared/partyRoles';

const NOC_STATES = new Set(['FL','GA','WI','NC','MA','OH','AZ','CO','MI','TX','AR','KY','LA','MN','MS','MO','NV','SC','VA','WV']); // eslint-disable-line
const LEGAL_DESC_STATES = new Set(['CA','TX','FL','NY','IL','PA','OH','GA','NC','CO','AZ','WA','NV','MN','WI','MO','IN','TN','MD','VA']);
const PARCEL_STATES = new Set(['CA','FL','TX','GA','OH','NC','CO','AZ','WA','NV','WI','IL','MO','MN','IN']);

// ── Helpers ────────────────────────────────────────────────────────────────
function loadVerifiedKeys(project) {
  try { return new Set(JSON.parse(project.research_verifications || '[]')); } catch { return new Set(); }
}

// ── Reusable item row ──────────────────────────────────────────────────────
function ItemRow({ itemKey, label, value, required, verified, onVerify, onEdit, editNode, children }) {
  const hasValue = !!value?.trim?.() || !!value;
  const status = verified ? 'verified' : hasValue ? 'unverified' : required ? 'missing' : 'optional';

  const statusIcon = {
    verified:  <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />,
    unverified:<AlertCircle  className="w-4 h-4 text-amber-400 flex-shrink-0" />,
    missing:   <XCircle      className="w-4 h-4 text-red-400   flex-shrink-0" />,
    optional:  <AlertCircle  className="w-4 h-4 text-gray-300  flex-shrink-0" />,
  }[status];

  const rowBg = {
    verified:  '',
    unverified:'bg-amber-50/40',
    missing:   'bg-red-50/40',
    optional:  '',
  }[status];

  return (
    <div className={`border-b border-gray-50 last:border-0 ${rowBg}`}>
      <div className="flex items-center gap-2.5 px-4 py-2.5">
        <div className="mt-0.5 flex-shrink-0">{statusIcon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-medium text-gray-800">{label}</span>
            {status === 'verified' && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full">Verified</span>
            )}
            {status === 'unverified' && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full">Not Verified</span>
            )}

          </div>
          {hasValue && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{typeof value === 'string' ? value : ''}</p>
          )}
          {!hasValue && required && (
            <p className="text-xs text-red-400 mt-0.5">Required — must be entered</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {onEdit && (
            <button onClick={onEdit} className="text-xs px-2 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center gap-1">
              <Pencil className="w-3 h-3" /> Edit
            </button>
          )}
          {hasValue && !verified && onVerify && (
            <button onClick={onVerify} className="text-xs px-2 py-1 rounded-lg border border-teal-300 bg-teal-50 text-teal-700 hover:bg-teal-100 flex items-center gap-1 font-semibold">
              <ShieldCheck className="w-3 h-3" /> Verify
            </button>
          )}
          {verified && onVerify && (
            <button onClick={onVerify} className="text-xs px-2 py-1 rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50 flex items-center gap-1">
              <RotateCcw className="w-3 h-3" /> Re-verify
            </button>
          )}
        </div>
      </div>
      {editNode}
      {children}
    </div>
  );
}

// ── Inline text editor ─────────────────────────────────────────────────────
function InlineEdit({ label, initialValue, onSave, onCancel, multiline }) {
  const [val, setVal] = useState(initialValue || '');
  const [saving, setSaving] = useState(false);
  const handle = async () => {
    setSaving(true);
    await onSave(val.trim());
    setSaving(false);
  };
  return (
    <div className="mx-4 mb-3 p-3 bg-white border border-purple-200 rounded-xl shadow-sm">
      <p className="text-xs font-semibold text-purple-600 mb-1.5">Edit: {label}</p>
      {multiline ? (
        <textarea
          autoFocus className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-200 mb-2"
          rows={3} value={val} onChange={e => setVal(e.target.value)}
        />
      ) : (
        <input
          autoFocus type="text" className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200 mb-2"
          value={val} onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === 'Enter' && handle()}
        />
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={handle} disabled={saving} className="bg-purple-600 hover:bg-purple-700 text-white h-7 text-xs">
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} className="h-7 text-xs">Cancel</Button>
      </div>
    </div>
  );
}

// ── Group wrapper ──────────────────────────────────────────────────────────
function TaskGroup({ icon: Icon, title, children, defaultOpen = true, stats }) {
  const [open, setOpen] = useState(defaultOpen);
  const { total, verified, missing } = stats;
  const allDone = total > 0 && missing === 0 && verified === total;

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mb-3">
      <button
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between px-4 py-3 border-b transition-colors ${
          allDone ? 'bg-green-50 border-green-100' : missing > 0 ? 'bg-red-50 border-red-100' : 'bg-amber-50 border-amber-100'
        }`}
      >
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${allDone ? 'text-green-600' : missing > 0 ? 'text-red-500' : 'text-amber-500'}`} />
          <span className="text-sm font-semibold text-gray-800">{title}</span>
          {missing > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">{missing} missing</span>}
          {!allDone && missing === 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">{total - verified} need verification</span>}
          {allDone && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-green-100 text-green-700">✓ Complete</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400">{verified}/{total}</span>
          {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </button>
      {open && <div className="bg-white">{children}</div>}
    </div>
  );
}

// ── Escalation Modal ───────────────────────────────────────────────────────
function EscalationModal({ project, user, onClose, onSent }) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const handle = async () => {
    if (!note.trim()) return;
    setSending(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'ESCALATED_TO_CRM', user_email: user?.email || 'unknown',
      organization_id: project.organization_id,
      details: `[Research Escalation] ${user?.full_name || user?.email}: ${note.trim()}`,
    });
    setSending(false);
    onSent();
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <h3 className="text-base font-bold text-gray-900 mb-1">Request CRM Review</h3>
        <p className="text-xs text-gray-500 mb-4">Describe the issue preventing research completion.</p>
        <textarea
          autoFocus className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-200 h-28 mb-4"
          value={note} onChange={e => setNote(e.target.value)}
          placeholder="Describe the issue that requires CRM guidance…"
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
          <Button onClick={handle} disabled={!note.trim() || sending} className="bg-blue-600 hover:bg-blue-700 text-white">
            <Send className="w-3.5 h-3.5 mr-1.5" />{sending ? 'Sending…' : 'Send to CRM'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Party Card ─────────────────────────────────────────────────────────────
function PartyCard({ pp, verifiedKeys, onVerify, onUnverify, onPartyFieldSaved, partyAddresses }) {
  const party = pp.party;

  // Prefer PartyAddress records (set during intake), fallback to Party entity fields
  const mailingAddr = (partyAddresses || []).find(a => a.party_id === party?.id && a.type === 'mailing')
    || (partyAddresses || []).find(a => a.party_id === party?.id);

  const addrLine1 = mailingAddr?.line1 || party?.address || '';
  const addrCity  = mailingAddr?.city  || party?.city   || '';
  const addrState = mailingAddr?.state || party?.state  || '';
  const addrZip   = mailingAddr?.zip   || party?.zip    || '';

  const roleKey = `party_role_${pp.id}`;
  const addrKey = `party_addr_${pp.id}`;
  const roleVerified = verifiedKeys.has(roleKey);
  const addrVerified = verifiedKeys.has(addrKey);
  const hasRole = pp.role_on_project && pp.role_on_project !== 'other';
  const hasAddress = addrLine1?.trim() && addrState?.trim();

  const [editingRole, setEditingRole] = useState(false);
  const [editingAddr, setEditingAddr] = useState(false);
  const [roleVal, setRoleVal] = useState(pp.role_on_project || '');
  const [addrForm, setAddrForm] = useState({ address: addrLine1, city: addrCity, state: addrState, zip: addrZip });
  const [saving, setSaving] = useState(false);

  const saveRole = async () => {
    setSaving(true);
    await base44.entities.ProjectParty.update(pp.id, { role_on_project: roleVal });
    const u = await base44.auth.me().catch(() => null);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: pp.project_id, action: 'ROLE_UPDATED',
      user_email: u?.email || 'unknown',
      details: `Updated role for ${party.company_name}: ${ROLE_LABELS[pp.role_on_project] || pp.role_on_project} → ${ROLE_LABELS[roleVal] || roleVal}`,
    });
    onPartyFieldSaved(roleKey);
    setSaving(false);
    setEditingRole(false);
    onUnverify(roleKey);
  };

  const saveAddress = async () => {
    setSaving(true);
    // Save to Party entity fields (fallback display)
    await base44.entities.Party.update(party.id, {
      address: addrForm.address, city: addrForm.city, state: addrForm.state, zip: addrForm.zip
    });
    // Also upsert PartyAddress record
    if (mailingAddr?.id) {
      await base44.entities.PartyAddress.update(mailingAddr.id, {
        line1: addrForm.address, city: addrForm.city, state: addrForm.state, zip: addrForm.zip
      });
    } else {
      await base44.entities.PartyAddress.create({
        party_id: party.id, type: 'mailing', is_primary: true,
        line1: addrForm.address, city: addrForm.city, state: addrForm.state, zip: addrForm.zip
      });
    }
    const u = await base44.auth.me().catch(() => null);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: pp.project_id, action: 'PARTY_ADDRESS_UPDATED',
      user_email: u?.email || 'unknown',
      details: `Updated address for ${party.company_name}: ${addrForm.address}, ${addrForm.city}, ${addrForm.state} ${addrForm.zip}`,
    });
    onPartyFieldSaved(addrKey);
    setSaving(false);
    setEditingAddr(false);
    onUnverify(addrKey);
  };

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mb-3">
      {/* Party header */}
      <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
        <Users className="w-3.5 h-3.5 text-gray-500" />
        <span className="text-sm font-semibold text-gray-800">{party.company_name}</span>
        {pp.is_primary_customer && (
          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-teal-100 text-teal-700 rounded-full">Primary Customer</span>
        )}
        {party.contact_name && <span className="text-xs text-gray-400 ml-auto">{party.contact_name}</span>}
      </div>

      {/* Role row */}
      <ItemRow
        itemKey={roleKey} label="Project Role"
        value={ROLE_LABELS[pp.role_on_project] || pp.role_on_project}
        required={true} verified={roleVerified}
        onVerify={() => hasRole ? onVerify(roleKey) : null}
        onEdit={() => { setEditingAddr(false); setEditingRole(o => !o); }}
        editNode={editingRole && (
          <div className="mx-4 mb-3 p-3 bg-white border border-purple-200 rounded-xl shadow-sm">
            <p className="text-xs font-semibold text-purple-600 mb-1.5">Edit Role for {party.company_name}</p>
            <select
              autoFocus value={roleVal} onChange={e => setRoleVal(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200 mb-2 bg-white"
            >
              <option value="">— Select role —</option>
              {PARTY_ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveRole} disabled={saving || !roleVal} className="bg-purple-600 hover:bg-purple-700 text-white h-7 text-xs">
                {saving ? 'Saving…' : 'Save Role'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditingRole(false)} className="h-7 text-xs">Cancel</Button>
            </div>
          </div>
        )}
      />

      {/* Address row */}
      <ItemRow
        itemKey={addrKey} label="Mailing Address"
        value={hasAddress ? `${addrLine1}${addrCity ? ', ' + addrCity : ''}, ${addrState} ${addrZip || ''}`.trim() : null}
        required={true} verified={addrVerified}
        onVerify={() => hasAddress ? onVerify(addrKey) : null}
        onEdit={() => { setEditingRole(false); setEditingAddr(o => !o); }}
        editNode={editingAddr && (
          <div className="mx-4 mb-3 p-3 bg-white border border-purple-200 rounded-xl shadow-sm">
            <p className="text-xs font-semibold text-purple-600 mb-1.5">Edit Mailing Address for {party.company_name}</p>
            <div className="grid grid-cols-2 gap-2 mb-2">
              {[
                { label: 'Street Address', key: 'address', colSpan: 'col-span-2' },
                { label: 'City', key: 'city' },
                { label: 'State', key: 'state' },
                { label: 'ZIP', key: 'zip' },
              ].map(f => (
                <input
                  key={f.key}
                  className={`px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200 ${f.colSpan || ''}`}
                  placeholder={f.label} value={addrForm[f.key]}
                  onChange={e => setAddrForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={saveAddress} disabled={saving} className="bg-purple-600 hover:bg-purple-700 text-white h-7 text-xs">
                {saving ? 'Saving…' : 'Save Address'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditingAddr(false)} className="h-7 text-xs">Cancel</Button>
            </div>
          </div>
        )}
      />
    </div>
  );
}

// ── NOC Section ────────────────────────────────────────────────────────────
function NOCSection({ project, state, verifiedKeys, onVerify, onSaveProject }) {
  const nocKey = 'state_noc';
  const nocVerified = verifiedKeys.has(nocKey);
  const [nocStatus, setNocStatus] = useState(project.research_noc_status || '');
  const [showDetails, setShowDetails] = useState(false);
  const [nocDate, setNocDate] = useState(project.noc_recording_date || '');
  const [nocInfo, setNocInfo] = useState(project.noc_recording_info || '');
  const [saving, setSaving] = useState(false);

  const isComplete = nocStatus === 'not_found' || nocStatus === 'not_applicable' ||
    (nocStatus === 'found' && (nocDate || nocInfo));

  const setStatus = async (s) => {
    setNocStatus(s);
    setSaving(true);
    await onSaveProject({ research_noc_status: s });
    setSaving(false);
    if (s === 'not_found' || s === 'not_applicable') onVerify(nocKey);
    else if (s === 'found') setShowDetails(true);
  };

  const saveDetails = async () => {
    setSaving(true);
    await onSaveProject({ noc_recording_date: nocDate, noc_recording_info: nocInfo, research_noc_status: 'found' });
    setSaving(false);
    setShowDetails(false);
    onVerify(nocKey);
  };

  const statusColors = {
    found: 'bg-amber-50 border-amber-200 text-amber-700',
    not_found: 'bg-green-50 border-green-200 text-green-700',
    not_applicable: 'bg-gray-50 border-gray-200 text-gray-600',
  };

  return (
    <div className={`border-b border-gray-50 last:border-0 ${!isComplete ? 'bg-red-50/30' : ''}`}>
      <div className="flex items-center gap-2.5 px-4 py-2.5">
        <div className="mt-0.5 flex-shrink-0">
          {nocVerified ? <CheckCircle2 className="w-4 h-4 text-green-500" />
            : isComplete ? <AlertCircle className="w-4 h-4 text-amber-400" />
            : <XCircle className="w-4 h-4 text-red-400" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-medium text-gray-800">{state} — Notice of Commencement (NOC)</span>
            {nocVerified && <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full">Verified</span>}
            {!nocVerified && isComplete && <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full">Not Verified</span>}
            {nocStatus && <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${statusColors[nocStatus] || ''}`}>{nocStatus.replace('_', ' ')}</span>}
          </div>
          {!nocStatus && <p className="text-xs text-red-400 mt-0.5">Must investigate and record NOC status for {state}</p>}
          {nocStatus === 'found' && nocDate && <p className="text-xs text-gray-500 mt-0.5">Recorded: {nocDate}{nocInfo ? ` · ${nocInfo}` : ''}</p>}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
          {!nocStatus && <>
            <button onClick={() => setStatus('found')} disabled={saving} className="text-xs px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 font-medium">NOC Found</button>
            <button onClick={() => setStatus('not_found')} disabled={saving} className="text-xs px-2 py-1 rounded-lg border border-green-300 bg-green-50 text-green-700 hover:bg-green-100 font-medium">Not Found</button>
            <button onClick={() => setStatus('not_applicable')} disabled={saving} className="text-xs px-2 py-1 rounded-lg border border-gray-300 bg-gray-50 text-gray-600 hover:bg-gray-100 font-medium">N/A</button>
          </>}
          {nocStatus === 'found' && !showDetails && (
            <button onClick={() => setShowDetails(true)} className="text-xs px-2 py-1 rounded-lg border border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100 flex items-center gap-1">
              <Pencil className="w-3 h-3" /> {nocDate ? 'Edit Details' : 'Enter Details'}
            </button>
          )}
          {nocStatus && !nocVerified && isComplete && (
            <button onClick={() => onVerify(nocKey)} className="text-xs px-2 py-1 rounded-lg border border-teal-300 bg-teal-50 text-teal-700 hover:bg-teal-100 flex items-center gap-1 font-semibold">
              <ShieldCheck className="w-3 h-3" /> Verify
            </button>
          )}
          {nocStatus && (
            <button onClick={() => { setNocStatus(''); setShowDetails(false); onSaveProject({ research_noc_status: '' }); onVerify(nocKey, false); }}
              className="text-xs px-2 py-1 rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50">Reset</button>
          )}
        </div>
      </div>
      {showDetails && (
        <div className="mx-4 mb-3 p-3 bg-white border border-amber-200 rounded-xl shadow-sm">
          <p className="text-xs font-semibold text-amber-700 mb-1.5">Enter NOC Details</p>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <input type="date" className="px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-200"
              placeholder="Recording Date" value={nocDate} onChange={e => setNocDate(e.target.value)} />
            <input type="text" className="px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-200"
              placeholder="Instrument / Document #" value={nocInfo} onChange={e => setNocInfo(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={saveDetails} disabled={saving} className="bg-amber-600 hover:bg-amber-700 text-white h-7 text-xs">{saving ? 'Saving…' : 'Save NOC Info'}</Button>
            <Button size="sm" variant="outline" onClick={() => setShowDetails(false)} className="h-7 text-xs">Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Panel ─────────────────────────────────────────────────────────────
export default function ResearchWorkflowPanel({ project, projectParties, allParties, currentUser, onProjectUpdated, readOnlyMode = false, adminView = false }) {
  const queryClient = useQueryClient();
  const [completing, setCompleting] = useState(false);
  const [showEscalation, setShowEscalation] = useState(false);
  const [inlineEdit, setInlineEdit] = useState(null);
  const [verifiedKeys, setVerifiedKeys] = useState(() => loadVerifiedKeys(project));
  const [attachmentImageCount, setAttachmentImageCount] = useState(0);
  const [showAddParty, setShowAddParty] = useState(false);

  const state = project.state || '';

  const partyIds = useMemo(() => projectParties.map(pp => pp.party_id).filter(Boolean), [projectParties]);

  // Fetch county library records for county search
  const { data: countyRecorders = [] } = useQuery({
    queryKey: ['county_recorders'],
    queryFn: () => base44.entities.CountyRecorder.list('-state_abbr', 5000),
  });

  const [countySearchTerm, setCountySearchTerm] = useState('');
  const [countyDropdownOpen, setCountyDropdownOpen] = useState(false);
  const [selectedCountyId, setSelectedCountyId] = useState(project.county_recorder_id || '');
  const [savingCounty, setSavingCounty] = useState(false);

  const filteredCounties = countySearchTerm
    ? countyRecorders.filter(c => {
        const term = countySearchTerm.toLowerCase();
        const combined = `${c.county_name}, ${c.state_abbr}`.toLowerCase();
        return (
          c.county_name?.toLowerCase().includes(term) ||
          c.state_abbr?.toLowerCase().includes(term) ||
          combined.includes(term)
        );
      })
    : countyRecorders.filter(c => !project.state || c.state_abbr === project.state);

  const handleCountySelect = (county) => {
    setSelectedCountyId(county.id);
    setCountySearchTerm(`${county.county_name}, ${county.state_abbr}`);
    setCountyDropdownOpen(false);
  };

  const handleCountySave = async () => {
    setSavingCounty(true);
    const county = countyRecorders.find(c => c.id === selectedCountyId);
    await base44.entities.Project.update(project.id, {
      county_recorder_id: selectedCountyId || null,
      county: county ? county.county_name : null,
    });
    setVerifiedKeys(prev => { const next = new Set(prev); next.delete('jobsite_county'); persistVerified(next); return next; });
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    onProjectUpdated?.();
    setSavingCounty(false);
    setInlineEdit(null);
  };

  // Fetch PartyAddress records for all parties on this project
  const { data: partyAddresses = [] } = useQuery({
    queryKey: ['party_addresses_research', partyIds.join(',')],
    queryFn: async () => {
      if (partyIds.length === 0) return [];
      const results = await Promise.all(partyIds.map(id => base44.entities.PartyAddress.filter({ party_id: id })));
      return results.flat();
    },
    enabled: partyIds.length > 0,
  });

  const enrichedParties = useMemo(() =>
    projectParties.map(pp => ({ ...pp, party: allParties.find(p => p.id === pp.party_id) })).filter(pp => pp.party),
    [projectParties, allParties]
  );

  // ── Persist verified keys to project ──────────────────────────────────
  const persistVerified = useCallback(async (newSet) => {
    await base44.entities.Project.update(project.id, {
      research_verifications: JSON.stringify([...newSet])
    });
  }, [project.id]);

  const handleVerify = useCallback(async (key, setVerified = true) => {
    setVerifiedKeys(prev => {
      const next = new Set(prev);
      if (setVerified) next.add(key); else next.delete(key);
      persistVerified(next);
      return next;
    });
  }, [persistVerified]);

  const handleUnverify = useCallback((key) => handleVerify(key, false), [handleVerify]);

  // ── Save project field inline ──────────────────────────────────────────
  const saveProjectField = useCallback(async (updates) => {
    await base44.entities.Project.update(project.id, updates);
    const changedFields = Object.keys(updates);
    const fieldToKey = {
      address: 'jobsite_address', city: 'jobsite_city', state: 'jobsite_state',
      county: 'jobsite_county', zip: 'jobsite_zip', parcel_numbers: 'property_parcel',
      legal_description: 'property_legal', labor_and_materials: 'property_labor',
      start_date: 'date_start', contract_date: 'date_contract', last_furnishing_date: 'date_last',
    };
    const keysToUnverify = changedFields.map(f => fieldToKey[f]).filter(Boolean);
    if (keysToUnverify.length > 0) {
      setVerifiedKeys(prev => {
        const next = new Set(prev);
        keysToUnverify.forEach(k => next.delete(k));
        persistVerified(next);
        return next;
      });
    }
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    onProjectUpdated?.();
  }, [project.id, persistVerified, queryClient, onProjectUpdated]);

  const startInlineEdit = (key, field, label, value, multiline = false) => {
    setInlineEdit({ key, field, label, value, multiline });
  };

  const finishInlineEdit = async (newVal) => {
    if (!inlineEdit) return;
    await saveProjectField({ [inlineEdit.field]: newVal });
    setInlineEdit(null);
  };

  // ── Group stats helper ─────────────────────────────────────────────────
  const groupStats = (items) => ({
    total: items.filter(i => i.required).length,
    verified: items.filter(i => i.required && i.verified).length,
    missing: items.filter(i => i.required && !i.hasValue).length,
  });

  // ── Jobsite items ──────────────────────────────────────────────────────
  const currentCounty = project.county_recorder_id
    ? countyRecorders.find(c => c.id === project.county_recorder_id)
    : null;
  const countyDisplayValue = currentCounty
    ? `${currentCounty.county_name}, ${currentCounty.state_abbr}`
    : project.county || null;

  const PROJECT_TYPE_OPTIONS = [
    { value: 'private', label: 'Private / Commercial' },
    { value: 'public', label: 'Public / Government' },
    { value: 'dot', label: 'DOT / Transportation' },
    { value: 'federal', label: 'Federal' },
    { value: 'residential', label: 'Residential' },
  ];
  const projectTypeLabel = PROJECT_TYPE_OPTIONS.find(o => o.value === project.project_type)?.label || project.project_type || null;

  const jobsiteItems = [
    { key: 'project_type', field: 'project_type', label: 'Project Type', value: projectTypeLabel, required: true },
    { key: 'jobsite_address', field: 'address', label: 'Street Address', value: project.address, required: true },
    { key: 'jobsite_city',    field: 'city',    label: 'City',           value: project.city,    required: true },
    { key: 'jobsite_state',   field: 'state',   label: 'State',          value: project.state,   required: true },
    { key: 'jobsite_county',  field: 'county',  label: 'County',         value: countyDisplayValue, required: true },
    { key: 'jobsite_zip',     field: 'zip',     label: 'ZIP Code',       value: project.zip,     required: true },
  ].map(i => ({ ...i, hasValue: !!i.value?.trim?.() || !!i.value, verified: verifiedKeys.has(i.key) }));

  // ── Party items (for stats) — use PartyAddress if available ───────────
  const partyItems = useMemo(() => {
    const items = [];
    enrichedParties.forEach(pp => {
      const mailingAddr = partyAddresses.find(a => a.party_id === pp.party_id && a.type === 'mailing')
        || partyAddresses.find(a => a.party_id === pp.party_id);
      const hasAddrData = !!(
        (mailingAddr?.line1 || pp.party?.address)?.trim() &&
        (mailingAddr?.state || pp.party?.state)?.trim()
      );
      items.push({ key: `party_role_${pp.id}`, required: true, hasValue: !!pp.role_on_project && pp.role_on_project !== 'other', verified: verifiedKeys.has(`party_role_${pp.id}`) });
      items.push({ key: `party_addr_${pp.id}`, required: true, hasValue: hasAddrData, verified: verifiedKeys.has(`party_addr_${pp.id}`) });
    });
    if (enrichedParties.length === 0) items.push({ key: 'party_none', required: true, hasValue: false, verified: false });
    return items;
  }, [enrichedParties, verifiedKeys, partyAddresses]);

  // ── Property items (merged into Group 1) ─────────────────────────────
  const needsParcel = PARCEL_STATES.has(state);
  const needsLegal = LEGAL_DESC_STATES.has(state);
  const propertyItems = [
    { key: 'property_parcel', field: 'parcel_numbers', label: 'Parcel Number(s)', value: project.parcel_numbers, required: needsParcel, multiline: false },
    { key: 'property_legal',  field: 'legal_description', label: 'Legal Description', value: project.legal_description, required: needsLegal, multiline: true },
  ].map(i => ({ ...i, hasValue: !!i.value?.trim(), verified: verifiedKeys.has(i.key) }));

  const jobsiteAndPropertyItems = [...jobsiteItems, ...propertyItems];

  // ── Date items ─────────────────────────────────────────────────────────
  const dateItems = [
    { key: 'property_labor', label: 'Labor and/or Materials', value: project.labor_and_materials, required: true },
    { key: 'date_start',    field: 'start_date',          label: 'Start Date (First Furnishing)', value: project.start_date, required: true },
    { key: 'date_contract', field: 'contract_date',       label: 'Contract Date',                 value: project.contract_date, required: false },
    { key: 'date_last',     field: 'last_furnishing_date', label: 'Last Furnishing Date',         value: project.last_furnishing_date, required: false },
  ].map(i => ({ ...i, hasValue: !!i.value, verified: true }));

  // ── NOC item (for stats) ───────────────────────────────────────────────
  const needsNOC = NOC_STATES.has(state);
  const nocComplete = !needsNOC || (project.research_noc_status && (
    project.research_noc_status === 'not_found' || project.research_noc_status === 'not_applicable' ||
    (project.research_noc_status === 'found' && (project.noc_recording_date || project.noc_recording_info))
  ));
  const nocItem = needsNOC ? [{ key: 'state_noc', required: true, hasValue: !!nocComplete, verified: verifiedKeys.has('state_noc') }] : [];

  // ── Overall completion ─────────────────────────────────────────────────
  const attachmentItem = { key: 'research_attachments', label: 'Research Attachments', required: true, hasValue: attachmentImageCount > 0, verified: attachmentImageCount > 0 };

  // Bond info item — required for public/dot/federal projects
  const isPublicProject = ['public', 'dot', 'federal'].includes(project.project_type);
  const bondInfoComplete = !isPublicProject || !!project.bond_info_waived ||
    project.bond_info_status === 'verified' ||
    (project.bond_info_status === 'foia_requested' && !!project.foia_submitted_date);
  const bondInfoVerified = !isPublicProject || !!project.bond_info_waived || project.bond_info_status === 'verified';
  const bondInfoItem = isPublicProject ? [{ key: 'bond_info', label: 'Bond / Surety Info', required: true, hasValue: bondInfoComplete, verified: bondInfoVerified }] : [];

  const allRequiredItems = [
    ...jobsiteAndPropertyItems.filter(i => i.required),
    ...partyItems.filter(i => i.required),
    attachmentItem,
    ...nocItem,
    ...bondInfoItem,
  ];
  const missingData = allRequiredItems.filter(i => !i.hasValue);
  const unverified = allRequiredItems.filter(i => i.hasValue && !i.verified);
  const totalVerified = allRequiredItems.filter(i => i.verified).length;

  // Each group must independently show "Complete" (all required items verified)
  const isGroupDone = (items) => {
    const req = items.filter(i => i.required);
    return req.length > 0 && req.every(i => i.verified);
  };
  const group1Done = isGroupDone(jobsiteAndPropertyItems);
  const group2Done = isGroupDone(partyItems);
  const group4Done = isGroupDone([attachmentItem]);
  const nocDone = !needsNOC || isGroupDone(nocItem);
  const canComplete = group1Done && group2Done && group4Done && nocDone;

  // ── Mark Complete ──────────────────────────────────────────────────────
  const handleMarkComplete = async () => {
    if (!canComplete) return;
    setCompleting(true);

    // Build verification summary for CRM sync
    const verifiedList = [...verifiedKeys];
    const totalRequired = allRequiredItems.length;
    const verifiedCount = allRequiredItems.filter(i => i.verified).length;
    const summaryLines = [
      `Verified by: ${currentUser?.full_name || currentUser?.email}`,
      `Fields verified: ${verifiedCount}/${totalRequired}`,
      `Research attachments: ${attachmentImageCount}`,
      `Verified keys: ${verifiedList.join(', ')}`,
      project.research_noc_status ? `NOC status: ${project.research_noc_status}` : null,
    ].filter(Boolean).join(' | ');

    // 1. Update project status
    await base44.entities.Project.update(project.id, {
      workflow_status: 'pending_crm_review',
      crm_review_tag: 'escalation',
      pre_review_status: 'in_research',
      pre_review_assignee: currentUser?.email,
    });

    // 2. Create WorkflowEvent for the transition (syncs to CRM timeline)
    await base44.entities.WorkflowEvent.create({
      project_id: project.id,
      organization_id: project.organization_id,
      from_status: 'in_research',
      to_status: 'pending_crm_review',
      triggered_by_email: currentUser?.email || 'unknown',
      triggered_by_name: currentUser?.full_name || currentUser?.email || 'unknown',
      review_tag: 'escalation',
      reason: summaryLines,
    });

    // 3. Rich audit event with full verification summary
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'RESEARCH_COMPLETE_SUBMITTED',
      user_email: currentUser?.email || 'unknown',
      organization_id: project.organization_id,
      details: summaryLines,
    });

    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    onProjectUpdated?.();
    setCompleting(false);
    toast.success('Research submitted for CRM review.');
  };

  return (
    <div className="space-y-0">

      {/* ── Header ── */}
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wide text-purple-600">Research Assignment</span>
              {project.is_rush && (
                <span className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                  <Zap className="w-2.5 h-2.5" /> RUSH
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1">
              <div>
                <span className="text-[10px] text-purple-400 uppercase tracking-wide">Assigned To</span>
                <p className="text-sm font-semibold text-purple-900">{project.assigned_researcher_name || project.assigned_researcher || 'Unassigned'}</p>
              </div>
              {project.assigned_crm_email && (
                <div>
                  <span className="text-[10px] text-purple-400 uppercase tracking-wide">CRM / Team Lead</span>
                  <p className="text-sm font-semibold text-purple-900">{project.assigned_crm_email}</p>
                </div>
              )}
            </div>
          </div>
          <SLABadge project={project} showTime={true} size="lg" />
        </div>
        <div className="mt-3">
          <div className="flex justify-between mb-1">
            <span className="text-[10px] font-semibold text-purple-400 uppercase tracking-wide">Verification Progress</span>
            <span className="text-[10px] font-bold text-purple-600">{totalVerified}/{allRequiredItems.length} verified</span>
          </div>
          <div className="h-2 bg-purple-200 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${canComplete ? 'bg-green-500' : 'bg-purple-500'}`}
              style={{ width: `${Math.round((totalVerified / Math.max(allRequiredItems.length, 1)) * 100)}%` }} />
          </div>
          {missingData.length > 0 && (
            <p className="text-[10px] text-red-500 mt-1">{missingData.length} item{missingData.length !== 1 ? 's' : ''} missing data · {unverified.length} item{unverified.length !== 1 ? 's' : ''} need verification</p>
          )}
          {missingData.length === 0 && unverified.length > 0 && (
            <p className="text-[10px] text-amber-600 mt-1">{unverified.length} item{unverified.length !== 1 ? 's' : ''} have data but need manual verification</p>
          )}
        </div>
      </div>

      {/* ── Group 1: Jobsite & Property ── */}
      <TaskGroup icon={MapPin} title="Group 1 — Jobsite & Property Verification"
        stats={groupStats(jobsiteAndPropertyItems)} defaultOpen={jobsiteAndPropertyItems.some(i => i.required && (!i.hasValue || !i.verified))}>
        {jobsiteAndPropertyItems.map(item => (
          <React.Fragment key={item.key}>
            <ItemRow
              itemKey={item.key} label={item.label} value={item.value}
              required={item.required} verified={item.verified}
              onVerify={() => item.hasValue && handleVerify(item.key)}
              onEdit={() => {
                if (item.key === 'jobsite_county') {
                  setCountySearchTerm(countyDisplayValue || '');
                  setSelectedCountyId(project.county_recorder_id || '');
                  setCountyDropdownOpen(false);
                  setInlineEdit(inlineEdit?.key === item.key ? null : { key: item.key });
                } else {
                  inlineEdit?.key === item.key ? setInlineEdit(null) : startInlineEdit(item.key, item.field, item.label, item.value, item.multiline);
                }
              }}
            />
            {inlineEdit?.key === item.key && item.key === 'project_type' && (
              <div className="mx-4 mb-3 p-3 bg-white border border-purple-200 rounded-xl shadow-sm">
                <p className="text-xs font-semibold text-purple-600 mb-1.5">Select Project Type</p>
                <select
                  autoFocus
                  className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200 mb-2 bg-white"
                  defaultValue={project.project_type || 'private'}
                  onChange={async (e) => {
                    const val = e.target.value;
                    await saveProjectField({ project_type: val });
                    setInlineEdit(null);
                  }}
                >
                  {[{value:'private',label:'Private / Commercial'},{value:'public',label:'Public / Government'},{value:'dot',label:'DOT / Transportation'},{value:'federal',label:'Federal'},{value:'residential',label:'Residential'}].map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <Button size="sm" variant="outline" onClick={() => setInlineEdit(null)} className="h-7 text-xs">Cancel</Button>
              </div>
            )}
            {inlineEdit?.key === item.key && item.key === 'jobsite_county' && (
              <div className="mx-4 mb-3 p-3 bg-white border border-purple-200 rounded-xl shadow-sm">
                <p className="text-xs font-semibold text-purple-600 mb-1.5">Select County from Library</p>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    autoFocus
                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200"
                    placeholder="Search county..."
                    value={countySearchTerm}
                    onChange={e => { setCountySearchTerm(e.target.value); setCountyDropdownOpen(true); }}
                    onFocus={() => setCountyDropdownOpen(true)}
                  />
                  {countyDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 max-h-52 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg">
                      {filteredCounties.length > 0 ? filteredCounties.slice(0, 50).map(county => (
                        <button key={county.id} onClick={() => handleCountySelect(county)}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-100 transition-colors">
                          {county.county_name}, {county.state_abbr}
                        </button>
                      )) : (
                        <div className="px-3 py-2 text-sm text-gray-400">No counties found</div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleCountySave} disabled={!selectedCountyId || savingCounty} className="bg-purple-600 hover:bg-purple-700 text-white h-7 text-xs">
                    {savingCounty ? 'Saving…' : 'Save'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setInlineEdit(null)} className="h-7 text-xs">Cancel</Button>
                </div>
              </div>
            )}
            {inlineEdit?.key === item.key && item.key !== 'jobsite_county' && item.key !== 'project_type' && (
              <InlineEdit label={item.label} initialValue={item.value}
                onSave={finishInlineEdit} onCancel={() => setInlineEdit(null)} multiline={item.multiline} />
            )}
          </React.Fragment>
        ))}
      </TaskGroup>

      {/* ── Group 2: Parties ── */}
      <TaskGroup icon={Users} title="Group 2 — Party Verification"
        stats={groupStats(partyItems)} defaultOpen={partyItems.some(i => i.required && (!i.hasValue || !i.verified))}>
        {enrichedParties.length === 0 ? (
          <div className="px-4 py-4 bg-red-50/40">
            <div className="flex items-start gap-2.5">
              <XCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-gray-800">No parties added</p>
                <p className="text-xs text-red-400 mt-0.5">Go to People & Parties tab to add Owner, GC, and other parties. Return here to verify each one.</p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="p-3 space-y-0">
              {enrichedParties.map(pp => (
                <PartyCard
                  key={pp.id} pp={pp} verifiedKeys={verifiedKeys}
                  onVerify={handleVerify} onUnverify={handleUnverify}
                  partyAddresses={partyAddresses}
                  onPartyFieldSaved={() => {
                    queryClient.invalidateQueries({ queryKey: ['parties'] });
                    queryClient.invalidateQueries({ queryKey: ['party_addresses_research', partyIds.join(',')] });
                    queryClient.invalidateQueries({ queryKey: ['project_parties_for_project', project.id] });
                    onProjectUpdated?.();
                  }}
                />
              ))}
            </div>
            <div className="px-4 pb-2">
              <button
                onClick={() => setShowAddParty(true)}
                className="text-xs font-semibold text-purple-600 hover:text-purple-800 border border-purple-200 hover:border-purple-400 bg-purple-50 hover:bg-purple-100 rounded-lg px-3 py-1.5 transition-colors"
              >
                + Add Party
              </button>
            </div>

          </>
        )}
      </TaskGroup>



      <ResearchFindingsGroup project={project} currentUser={currentUser} onProjectUpdated={onProjectUpdated} adminView={adminView} />

      {/* ── Group 4: Research Attachments ── */}
      <TaskGroup icon={FileText} title="Group 4 — Research Attachments"
        stats={groupStats([attachmentItem])} defaultOpen={attachmentImageCount === 0}>
        <div className="px-4 py-4">
          <p className="text-xs text-gray-500 mb-3">Upload screenshots, documents, and source proof from your research. At least one attachment is required to complete research.</p>
          <JobsiteResearchImages project={project} canEdit={true} group={null} onCountChange={setAttachmentImageCount} />
          {attachmentImageCount === 0 && (
            <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1">⚠ At least one attachment is required to complete research.</p>
          )}
        </div>
      </TaskGroup>

      {/* ── Group 4: State-Specific ── */}
      {needsNOC && (
        <TaskGroup icon={Landmark} title={`Group 5 — ${state} State Requirements`}
          stats={groupStats(nocItem)} defaultOpen={!nocItem[0]?.verified}>
          <NOCSection
            project={project} state={state} verifiedKeys={verifiedKeys}
            onVerify={handleVerify}
            onSaveProject={async (updates) => { await saveProjectField(updates); }}
          />
        </TaskGroup>
      )}

      {/* ── Blocking summary ── */}
      {!adminView && (missingData.length > 0 || unverified.length > 0) && (
        <div className={`rounded-xl p-4 mt-1 ${missingData.length > 0 ? 'bg-red-50 border border-red-200' : 'bg-amber-50 border border-amber-200'}`}>
          <p className={`text-xs font-semibold mb-2 flex items-center gap-1.5 ${missingData.length > 0 ? 'text-red-700' : 'text-amber-700'}`}>
            <Lock className="w-3.5 h-3.5" />
            Cannot Mark Complete —{' '}
            {missingData.length > 0 ? `${missingData.length} required field${missingData.length !== 1 ? 's' : ''} missing data` : `${unverified.length} item${unverified.length !== 1 ? 's' : ''} need manual verification`}
          </p>
          <div className="space-y-0.5">
            {missingData.slice(0, 5).map((item, i) => (
              <p key={i} className="text-xs text-red-600 flex items-center gap-1.5">
                <XCircle className="w-3 h-3 flex-shrink-0" /> {item.label || item.key}
              </p>
            ))}
            {unverified.slice(0, 4).map((item, i) => (
              <p key={i} className="text-xs text-amber-600 flex items-center gap-1.5">
                <AlertCircle className="w-3 h-3 flex-shrink-0" /> {item.label || item.key} — click Verify
              </p>
            ))}
          </div>
        </div>
      )}



      {showAddParty && (
        <AddPartyToProjectModal
          project={project}
          currentUser={currentUser}
          onClose={() => setShowAddParty(false)}
          onAdded={() => {
            queryClient.invalidateQueries({ queryKey: ['project_parties_for_project', project.id] });
            queryClient.invalidateQueries({ queryKey: ['all_project_parties'] });
            queryClient.invalidateQueries({ queryKey: ['parties'] });
            onProjectUpdated?.();
          }}
        />
      )}

      {showEscalation && (
        <EscalationModal project={project} user={currentUser}
          onClose={() => setShowEscalation(false)}
          onSent={() => { setShowEscalation(false); toast.success('Escalation sent to CRM.'); }} />
      )}
    </div>
  );
}