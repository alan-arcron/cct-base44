import React, { useState } from 'react';
import { Shield, Pencil, Check, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';

function EditableRow({ label, value, field, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value || '');

  const handleSave = () => {
    onSave(field, draft);
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(value || '');
    setEditing(false);
  };

  return (
    <div className="flex items-start justify-between py-2.5 border-b border-gray-50 last:border-0 gap-3">
      <span className="text-sm text-gray-500 flex-shrink-0">{label}</span>
      {editing ? (
        <div className="flex items-center gap-1.5 flex-1 justify-end">
          <input
            className="text-sm border border-gray-300 rounded px-2 py-0.5 w-full max-w-[200px] focus:outline-none focus:ring-1 focus:ring-[#7C3AED]/30"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            autoFocus
            onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') handleCancel(); }}
          />
          <button onClick={handleSave} className="text-green-600 hover:text-green-700"><Check className="w-3.5 h-3.5" /></button>
          <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
        </div>
      ) : (
        <div className="flex items-center gap-2 group">
          <span className={`text-sm font-medium text-right ${value ? 'text-gray-800' : 'text-gray-300 italic'}`}>
            {value || 'Not set'}
          </span>
          <button
            onClick={() => { setDraft(value || ''); setEditing(true); }}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-[#7C3AED]"
          >
            <Pencil className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function SuretyBondSection({ project, onProjectUpdated }) {
  const qc = useQueryClient();

  const isPublicProject = ['public', 'dot', 'federal', 'Public', 'DOT', 'Federal'].includes(project?.project_type);
  if (!isPublicProject) return null;

  const handleSave = async (field, value) => {
    await base44.entities.Project.update(project.id, { [field]: value });
    await base44.entities.AuditEvent.create({
      action: `SURETY_BOND_UPDATED`,
      entity_type: 'Project',
      entity_id: project.id,
      details: `Updated ${field} to: ${value || '(cleared)'}`,
    });
    qc.invalidateQueries({ queryKey: ['project', project.id] });
    qc.invalidateQueries({ queryKey: ['projects'] });
    onProjectUpdated?.();
  };

  return (
    <div className="border border-orange-200 bg-orange-50/30 rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <Shield className="w-4 h-4 text-orange-500" />
        <p className="text-xs font-semibold text-orange-700 uppercase tracking-wide">Surety / Bond Information</p>
        <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded font-medium">Public Project</span>
      </div>

      {project.no_bond_info ? (
        <p className="text-xs text-gray-400 italic">No bond or surety information on file for this project.</p>
      ) : (
        <>
          <EditableRow label="Surety Name" value={project.surety_name} field="surety_name" onSave={handleSave} />
          <EditableRow label="Surety Address" value={project.surety_address} field="surety_address" onSave={handleSave} />
          <EditableRow label="Bond Number" value={project.bond_number} field="bond_number" onSave={handleSave} />
          <EditableRow label="Surety Email" value={project.surety_email} field="surety_email" onSave={handleSave} />
          <EditableRow label="Surety Phone" value={project.surety_phone} field="surety_phone" onSave={handleSave} />
        </>
      )}
    </div>
  );
}