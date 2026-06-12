import React, { useState } from 'react';
import { X, AlertTriangle, FileSearch, Edit3, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';

export default function MissingBondInfoModal({ project, docTitle, onClose, onResolved }) {
  const [choice, setChoice] = useState(null); // 'foia' | 'enter'
  const [suretyForm, setSuretyForm] = useState({
    surety_name: project.surety_name || '',
    surety_address: project.surety_address || '',
    bond_number: project.bond_number || '',
    surety_email: project.surety_email || '',
    surety_phone: project.surety_phone || '',
  });
  const [saving, setSaving] = useState(false);

  const handleFOIA = async () => {
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      bond_info_status: 'foia_requested',
      bond_info_source: 'foia_requested',
      workflow_status: 'in_research',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'BOND_FOIA_REQUESTED',
      details: 'FOIA request initiated for bond information. Project returned to research for tracking.',
    });
    setSaving(false);
    onResolved({ action: 'foia', allowPartial: true });
  };

  const handleEnterNow = async () => {
    if (!suretyForm.surety_name.trim() || !suretyForm.bond_number.trim()) return;
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      ...suretyForm,
      bond_info_status: 'provided',
      bond_info_source: 'client_provided',
      bond_verification_status: 'pending_research',
      workflow_status: 'in_research',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'BOND_INFO_PROVIDED',
      details: `Bond/surety information entered. Project returned to research for verification. Surety: ${suretyForm.surety_name}, Bond#: ${suretyForm.bond_number}`,
    });
    setSaving(false);
    onResolved({ action: 'entered' });
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-100 bg-amber-50 rounded-t-2xl sticky top-0">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-amber-900">Missing Bond / Surety Information</h2>
              <p className="text-xs text-amber-700">Required to generate: <span className="font-semibold">{docTitle}</span></p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 flex-shrink-0 ml-3">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">

          {/* Option selection */}
          {!choice && (
            <>
              <p className="text-sm text-gray-600">
                This document requires bond/surety information. Please select how you would like to proceed:
              </p>

              {/* Option A: FOIA */}
              <button
                onClick={() => setChoice('foia')}
                className="w-full text-left p-4 rounded-xl border-2 border-gray-200 hover:border-orange-400 bg-white hover:bg-orange-50 transition-all"
              >
                <div className="flex items-start gap-3">
                  <FileSearch className="w-5 h-5 text-orange-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-gray-800">Request Bond Info via FOIA</p>
                    <p className="text-xs text-gray-500 mt-0.5">Submit a FOIA request to obtain bond/surety information. You may generate a partial bond claim (excluding surety) in the meantime.</p>
                    <p className="text-xs text-amber-600 mt-1 font-medium">⚠ This process may take longer than 30 days. Applicable fees may apply.</p>
                  </div>
                </div>
              </button>

              {/* Option B: Enter Now */}
              <button
                onClick={() => setChoice('enter')}
                className="w-full text-left p-4 rounded-xl border-2 border-gray-200 hover:border-teal-400 bg-white hover:bg-teal-50 transition-all"
              >
                <div className="flex items-start gap-3">
                  <Edit3 className="w-5 h-5 text-teal-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-gray-800">Enter Bond Info Now</p>
                    <p className="text-xs text-gray-500 mt-0.5">Provide surety name, address, and bond number. The project will return to research for verification. Document generation unlocks once verified.</p>
                  </div>
                </div>
              </button>

              {/* Option C: Cancel */}
              <button
                onClick={onClose}
                className="w-full py-3 text-sm text-gray-500 hover:text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Cancel — Return to Compliance
              </button>
            </>
          )}

          {/* FOIA confirmation */}
          {choice === 'foia' && (
            <>
              <button onClick={() => setChoice(null)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>

              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3">
                <p className="text-sm font-semibold text-orange-800">FOIA Request for Bond Information</p>
                <p className="text-xs text-orange-700">
                  A FOIA request will be submitted to obtain bond/surety information. <strong>This process may take longer than 30 days.</strong> Applicable fees may apply. The research team will track this task.
                </p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-blue-800 mb-1">📄 Partial Bond Claim Available</p>
                  <p className="text-xs text-blue-700">
                    You may proceed to generate a <strong>Partial Bond Claim</strong> that excludes surety fields. It will be sent to all applicable non-surety parties and marked as <span className="font-semibold">FOIA Pending</span>.
                  </p>
                </div>
                <p className="text-xs text-gray-500">
                  Once the FOIA response is received, the research team will enter the bond information. After verification, the full document can be regenerated at no additional charge.
                </p>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
                <Button
                  onClick={handleFOIA}
                  disabled={saving}
                  className="bg-orange-600 hover:bg-orange-700 text-white"
                >
                  {saving ? 'Submitting…' : '📋 Submit FOIA & Generate Partial'}
                </Button>
              </div>
            </>
          )}

          {/* Enter bond info form */}
          {choice === 'enter' && (
            <>
              <button onClick={() => setChoice(null)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-xs text-blue-800">
                  <strong>Note:</strong> After submission, the project will return to research for bond information verification.
                  Document generation will be unlocked once the research team verifies the information.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Surety Name *</label>
                  <input
                    className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-300"
                    placeholder="e.g. Travelers Casualty & Surety"
                    value={suretyForm.surety_name}
                    onChange={e => setSuretyForm(p => ({ ...p, surety_name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Surety Address</label>
                  <input
                    className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-300"
                    placeholder="Street, City, State ZIP"
                    value={suretyForm.surety_address}
                    onChange={e => setSuretyForm(p => ({ ...p, surety_address: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Bond Number *</label>
                  <input
                    className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-300"
                    placeholder="Bond #"
                    value={suretyForm.bond_number}
                    onChange={e => setSuretyForm(p => ({ ...p, bond_number: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium text-gray-700">Surety Email</label>
                    <input
                      type="email"
                      className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-300"
                      placeholder="email@surety.com"
                      value={suretyForm.surety_email}
                      onChange={e => setSuretyForm(p => ({ ...p, surety_email: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-700">Surety Phone</label>
                    <input
                      type="tel"
                      className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-300"
                      placeholder="(555) 000-0000"
                      value={suretyForm.surety_phone}
                      onChange={e => setSuretyForm(p => ({ ...p, surety_phone: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
                <Button
                  onClick={handleEnterNow}
                  disabled={saving || !suretyForm.surety_name.trim() || !suretyForm.bond_number.trim()}
                  className="bg-teal-600 hover:bg-teal-700 text-white"
                >
                  {saving ? 'Saving…' : 'Submit & Return to Research'}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}