import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X, CheckCircle2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { resolveDocumentFields } from './complianceRules';

export default function MissingInfoModal({ doc, missingFields, project, resolvedParties = [], organization = null, onClose, onSaved }) {
  // Resolve initial values once - never changes
  const initialResolved = useRef(resolveDocumentFields(doc.id, project, resolvedParties, organization)).current;
  
  // Draft state - local only, committed only on button click
  const [draftValues, setDraftValues] = useState(initialResolved);
  const [saving, setSaving] = useState(false);

  // Fields computed from immutable initial resolved values
  const emptyFields = missingFields.filter(f => !initialResolved[f.key] || initialResolved[f.key] === '');
  const preFilledFields = missingFields.filter(f => initialResolved[f.key] && initialResolved[f.key] !== '');

  const handleSave = async () => {
    setSaving(true);

    try {
      // Identify which source each filled field belongs to
      const projectUpdates = {};
      const ownerUpdates = {};
      const gcUpdates = {};
      const suretyUpdates = {};
      const orgUpdates = {};

      missingFields.forEach(f => {
        const val = draftValues[f.key];
        if (!val) return;
        if (f.source === 'project') {
          projectUpdates[f.key] = val;
        } else if (f.source === 'owner_party') {
          ownerUpdates[f.key] = val;
        } else if (f.source === 'gc_party') {
          gcUpdates[f.key] = val;
        } else if (f.source === 'surety_party') {
          suretyUpdates[f.key] = val;
        } else if (f.source === 'claimant') {
          if (f.key === 'claimant_name') orgUpdates.name = val;
          if (f.key === 'claimant_address') orgUpdates.address = val;
          if (f.key === 'claimant_phone') orgUpdates.phone = val;
          if (f.key === 'claimant_signature') orgUpdates.signature_data_url = val;
        }
      });

      // Save project-level fields
      if (Object.keys(projectUpdates).length > 0) {
        await base44.entities.Project.update(project.id, projectUpdates);
      }

      // Save claimant fields back to organization profile
      if (Object.keys(orgUpdates).length > 0 && organization?.id) {
        await base44.entities.Organization.update(organization.id, orgUpdates);
      }

      // Helper: find party + save address if address field was filled
      const savePartyAddress = async (roleFilter, updates) => {
        const addrVal = updates['owner_address'] || updates['contractor_address'] || updates['surety_address'];
        if (!addrVal) return;

        const pp = resolvedParties.find(p => roleFilter(p.role_on_project));
        if (pp?.party?.id) {
          await base44.entities.PartyAddress.create({
            party_id: pp.party.id,
            type: 'mailing',
            line1: addrVal,
            is_primary: true,
          });
        }
      };

      if (Object.keys(ownerUpdates).length > 0) {
        await savePartyAddress(r => ['owner', 'reputed_owner'].includes(r), ownerUpdates);
      }
      if (Object.keys(gcUpdates).length > 0) {
        await savePartyAddress(r => r === 'general_contractor', gcUpdates);
      }
      if (Object.keys(suretyUpdates).length > 0) {
        await savePartyAddress(r => r === 'surety', suretyUpdates);
      }

      // Audit log
      const user = await base44.auth.me().catch(() => null);
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'COMPLIANCE_MISSING_INFO_SUPPLIED',
        user_email: user?.email || 'unknown',
        details: `Supplied missing info for ${doc.title}: ${emptyFields.map(f => f.label).join(', ')}`,
        organization_id: project.organization_id,
      });

      setSaving(false);
      onSaved(draftValues);
    } catch (err) {
      setSaving(false);
      console.error('Error saving:', err);
    }
  };

  // Validate draft values - only empty fields need to be filled
  const allFilled = emptyFields.every(f => draftValues[f.key] && draftValues[f.key] !== '');

  const sourceLabel = (source) => {
    const map = {
      project: 'saved to project',
      owner_party: 'saved to owner profile',
      gc_party: 'saved to GC profile',
      surety_party: 'saved to surety profile',
      project_meta: 'used for this document',
      claimant: 'saved to company profile',
    };
    return map[source] || 'for this document';
  };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Additional Information Needed</p>
              <p className="text-xs text-gray-500 mt-0.5">{doc.title}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Pre-filled notice */}
          {preFilledFields.length > 0 && (
            <div className="bg-green-50 border border-green-100 rounded-lg px-3 py-2.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Auto-filled from project records
              </div>
              <ul className="text-xs text-green-600 space-y-0.5 pl-5">
                {preFilledFields.map(f => (
                        <li key={f.key}>{f.label}: <span className="font-medium">{initialResolved[f.key]}</span></li>
                      ))}
              </ul>
            </div>
          )}

          {/* Fields that still need input */}
          {emptyFields.length > 0 && (
            <>
              <p className="text-sm text-gray-600">
                Please provide the following missing details to continue.
              </p>
              {emptyFields.map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    {f.label}
                    <span className="ml-1 font-normal text-gray-400">({sourceLabel(f.source)})</span>
                  </label>
                  {f.key === 'labor_and_materials' ? (
                    <textarea
                      rows={2}
                      value={draftValues[f.key] || ''}
                      onChange={e => setDraftValues(v => ({ ...v, [f.key]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 resize-none"
                      placeholder="e.g. framing labor, plumbing materials, labor and materials"
                    />
                  ) : (
                    <input
                      type={f.key.includes('date') ? 'date' : 'text'}
                      value={draftValues[f.key] || ''}
                      onChange={e => setDraftValues(v => ({ ...v, [f.key]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                      placeholder={f.label}
                    />
                  )}
                </div>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !allFilled}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save & Continue'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}