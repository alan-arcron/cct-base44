import React, { useState } from 'react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { Calendar, Clock, Pencil, StickyNote, Plus, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import EditDateModal from './EditDateModal';

function fmt(n) {
  if (n == null || n === '') return '—';
  return `$${Number(n).toLocaleString()}`;
}

// Which deadline types are triggered by each project date field
const DEADLINE_TRIGGERS = {
  start_date: ['preliminary_notice', 'lien_filing', 'bond_claim'],
  last_furnishing_date: ['lien_filing', 'bond_claim', 'lien_release', 'suit_deadline'],
  contract_date: ['preliminary_notice'],
};

// Given old date and new date, compute offset in days and apply to a deadline's due_date
function shiftDate(dueDateStr, oldTriggerStr, newTriggerStr) {
  if (!dueDateStr || !oldTriggerStr || !newTriggerStr) return dueDateStr;
  const dueDate = parseISO(dueDateStr);
  const oldTrigger = parseISO(oldTriggerStr);
  const newTrigger = parseISO(newTriggerStr);
  const offset = differenceInDays(newTrigger, oldTrigger);
  const shifted = new Date(dueDate);
  shifted.setDate(shifted.getDate() + offset);
  return shifted.toISOString().slice(0, 10);
}

import { canEditProjectFinancials } from '@/lib/rbac';
import { useCurrentUser } from '@/lib/useCurrentUser';

export default function ProjectOverviewTab({ project, invoices, auditEvents, deadlines = [], onProjectUpdated, allUsers = [] }) {
  const { user } = useCurrentUser();
  const canEditFinancials = canEditProjectFinancials(user);
  const [editingField, setEditingField] = useState(null);
  const [saving, setSaving] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [lmText, setLmText] = useState(project.labor_and_materials || '');
  const [savingLm, setSavingLm] = useState(false);
  const [lmSaved, setLmSaved] = useState(false);
  const [clientJobNum, setClientJobNum] = useState(project.client_job_number || '');
  const [savingCjn, setSavingCjn] = useState(false);
  const [cjnSaved, setCjnSaved] = useState(false);

  const totalContract = project.total_contract_value || 0;
  const paymentsReceived = project.payments_received || 0;
  const progressPct = totalContract > 0 ? Math.round((paymentsReceived / totalContract) * 100) : 0;
  const invoiced = invoices.reduce((s, i) => s + (i.amount || 0), 0);

  // Get impacted deadlines for the currently editing field
  const getImpactedDeadlines = (field) => {
    const triggered = DEADLINE_TRIGGERS[field] || [];
    return deadlines.filter(d => triggered.includes(d.type) && d.status !== 'completed' && d.status !== 'waived');
  };

  const DATE_FIELDS = [
    { label: 'Contract Date', field: 'contract_date', value: project.contract_date },
    { label: 'Start Date', field: 'start_date', value: project.start_date },
    { label: 'End Date', field: 'last_furnishing_date', value: project.last_furnishing_date },
  ];

  const handleSave = async (newDateStr) => {
    if (!editingField) return;
    setSaving(true);

    const fieldConfig = DATE_FIELDS.find(f => f.field === editingField);
    const oldValue = fieldConfig?.value;
    const oldFormatted = oldValue ? format(parseISO(oldValue.slice(0, 10)), 'MMM d, yyyy') : '—';
    const newFormatted = newDateStr ? format(parseISO(newDateStr), 'MMM d, yyyy') : '—';

    // 1. Save to project record
    await base44.entities.Project.update(project.id, { [editingField]: newDateStr });

    // 2. Recalculate affected deadlines
    const impacted = getImpactedDeadlines(editingField);
    let recalcCount = 0;

    for (const deadline of impacted) {
      const newDueDate = shiftDate(deadline.due_date, oldValue, newDateStr);
      if (newDueDate && newDueDate !== deadline.due_date) {
        await base44.entities.Deadline.update(deadline.id, { due_date: newDueDate });
        recalcCount++;
      }
    }

    // 3. Audit log: date change
    const user = await base44.auth.me().catch(() => null);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: `DATE_UPDATED_${editingField.toUpperCase()}`,
      user_email: user?.email || 'unknown',
      details: `Updated ${fieldConfig?.label}: ${oldFormatted} → ${newFormatted}`,
    });

    // 4. Audit log: recalculation if applicable
    if (recalcCount > 0) {
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'DEADLINES_RECALCULATED',
        user_email: user?.email || 'system',
        details: `Recalculated ${recalcCount} compliance deadline${recalcCount !== 1 ? 's' : ''} after ${fieldConfig?.label} change`,
      });
    }

    setSaving(false);
    setEditingField(null);
    onProjectUpdated && onProjectUpdated();
  };

  const editingConfig = editingField ? DATE_FIELDS.find(f => f.field === editingField) : null;

  const handleSaveLm = async () => {
    setSavingLm(true);
    await base44.entities.Project.update(project.id, { labor_and_materials: lmText.trim() || null });
    const user = await base44.auth.me().catch(() => null);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'LABOR_MATERIALS_UPDATED',
      user_email: user?.email || 'unknown',
      details: `Updated Labor and/or Materials Provided: "${lmText.trim()}"`,
    });
    setSavingLm(false);
    setLmSaved(true);
    setTimeout(() => setLmSaved(false), 2500);
    onProjectUpdated && onProjectUpdated();
  };

  const handleSaveNote = async () => {
    if (!noteText.trim()) return;
    setSavingNote(true);
    const user = await base44.auth.me().catch(() => null);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'NOTE_ADDED',
      user_email: user?.full_name || user?.email || 'unknown',
      details: noteText.trim(),
      organization_id: project.organization_id,
    });
    setNoteText('');
    setSavingNote(false);
    onProjectUpdated && onProjectUpdated();
  };

  const notes = auditEvents.filter(e => e.action === 'NOTE_ADDED');
  const activityLog = auditEvents.filter(e => e.action !== 'NOTE_ADDED');

  return (
    <div className="space-y-5">
      {/* Assigned CRM */}
      {project.assigned_crm_email && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
            <span className="text-teal-700 text-xs font-bold">{(project.assigned_crm_name || project.assigned_crm_email || '?')[0].toUpperCase()}</span>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-teal-500 uppercase tracking-wide">Assigned CRM</p>
            <p className="text-sm font-semibold text-teal-800">{project.assigned_crm_name || project.assigned_crm_email}</p>
          </div>
        </div>
      )}

      {/* Payment Progress */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-gray-700">Payments Received</p>
          <p className="text-sm text-gray-500">{fmt(paymentsReceived)} of {fmt(totalContract)}</p>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all"
            style={{ width: `${Math.min(progressPct, 100)}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Project Dates */}
        <div className="bg-gray-50 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Project Dates</p>
          <div className="space-y-1">
            {DATE_FIELDS.map(({ label, field, value }) => (
              <button
                key={field}
                onClick={() => setEditingField(field)}
                className="w-full flex items-center justify-between group rounded-lg px-2 py-1.5 hover:bg-white hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  {label}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-gray-800">
                    {value ? format(parseISO(value.slice(0, 10)), 'MMM d, yyyy') : '—'}
                  </span>
                  <Pencil className="w-3 h-3 text-gray-300 group-hover:text-[#7C3AED] transition-colors" />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Budget Snapshot */}
        {canEditFinancials && (
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Budget</p>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Budget Utilized</span>
                <span className="text-sm font-semibold text-gray-800">{progressPct}%</span>
              </div>
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#7C3AED] rounded-full" style={{ width: `${Math.min(progressPct, 100)}%` }} />
              </div>
              <div className="pt-1 space-y-1.5">
                {[
                  { label: 'Total Budget', value: project.total_contract_value },
                  { label: 'Change Orders', value: project.change_orders },
                  { label: 'Retainage', value: project.retainage },
                  { label: 'Invoiced', value: invoiced || null },
                  { label: 'Amount Paid', value: project.payments_received },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between text-sm">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-medium text-gray-800">{fmt(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Client Job / Reference Number */}
      <div className="border border-gray-100 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
          Your Job / Reference Number
        </p>
        <p className="text-xs text-gray-400 mb-2">Your internal job or reference number for this project (optional).</p>
        <div className="flex gap-2">
          <input
            className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            placeholder="e.g. JOB-2024-001"
            value={clientJobNum}
            onChange={e => setClientJobNum(e.target.value)}
          />
          <button
            onClick={async () => {
              setSavingCjn(true);
              await base44.entities.Project.update(project.id, { client_job_number: clientJobNum.trim() || null });
              setSavingCjn(false);
              setCjnSaved(true);
              setTimeout(() => setCjnSaved(false), 2500);
              onProjectUpdated && onProjectUpdated();
            }}
            disabled={savingCjn || clientJobNum.trim() === (project.client_job_number || '')}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white text-xs font-medium rounded-lg self-end"
          >
            <Send className="w-3.5 h-3.5" />
            {cjnSaved ? 'Saved ✓' : savingCjn ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Labor and/or Materials */}
      <div className="border border-gray-100 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
          Labor and/or Materials Provided
        </p>
        <p className="text-xs text-gray-400 mb-2">Describe the labor, materials, or both furnished on this project.</p>
        <div className="flex gap-2">
          <textarea
            className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            rows={2}
            placeholder="e.g. framing labor, plumbing materials, labor and materials"
            value={lmText}
            onChange={e => setLmText(e.target.value)}
          />
          <button
            onClick={handleSaveLm}
            disabled={savingLm || lmText.trim() === (project.labor_and_materials || '')}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white text-xs font-medium rounded-lg self-end"
          >
            <Send className="w-3.5 h-3.5" />
            {lmSaved ? 'Saved ✓' : savingLm ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Notes */}
      <div className="border border-gray-100 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
          <StickyNote className="w-3.5 h-3.5" /> Notes
        </p>

        {/* Existing notes */}
        {notes.length > 0 && (
          <div className="space-y-3 mb-4">
            {notes.map(note => (
              <div key={note.id} className="bg-yellow-50 border border-yellow-100 rounded-lg p-3">
                <p className="text-sm text-gray-800">{note.details}</p>
                <p className="text-xs text-gray-400 mt-1.5">
                  {note.user_email || 'Unknown'} · {note.created_date ? format(new Date(note.created_date), 'MMM d, yyyy h:mm a') : ''}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Add note */}
        <div className="flex gap-2">
          <textarea
            className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            rows={2}
            placeholder="Add a note..."
            value={noteText}
            onChange={e => setNoteText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) handleSaveNote(); }}
          />
          <button
            onClick={handleSaveNote}
            disabled={savingNote || !noteText.trim()}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white text-xs font-medium rounded-lg self-end"
          >
            <Send className="w-3.5 h-3.5" />
            {savingNote ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Activity Audit Log */}
      {activityLog.length > 0 && (
        <div className="border border-gray-100 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Activity Audit Log
          </p>
          <div className="space-y-3">
            {activityLog.slice(0, 10).map(evt => (
              <div key={evt.id} className="flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center mt-0.5 flex-shrink-0">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                </div>
                <div>
                  <p className="text-sm text-gray-700">{evt.details || evt.action}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {evt.user_email || 'System'} · {evt.created_date ? format(new Date(evt.created_date), 'MMM d, yyyy h:mm a') : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Date Modal */}
      {editingField && editingConfig && (
        <EditDateModal
          field={editingField}
          label={editingConfig.label}
          currentValue={editingConfig.value}
          impactedDeadlines={getImpactedDeadlines(editingField)}
          onSave={handleSave}
          onClose={() => setEditingField(null)}
          saving={saving}
        />
      )}
    </div>
  );
}