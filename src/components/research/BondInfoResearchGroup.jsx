import React, { useState, useRef } from 'react';
import { Shield, CheckCircle2, AlertCircle, Clock, XCircle, Pencil, ChevronDown, ChevronUp, Upload, X, ExternalLink, Ban } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { useQueryClient } from '@tanstack/react-query';

const PUBLIC_TYPES = new Set(['public', 'dot', 'federal']);

export default function BondInfoResearchGroup({ project, currentUser, onProjectUpdated, adminView = false }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef();
  const [open, setOpen] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showFoiaDate, setShowFoiaDate] = useState(false);
  const [foiaDate, setFoiaDate] = useState(project.foia_submitted_date || '');
  const [suretyForm, setSuretyForm] = useState({
    surety_name: project.surety_name || '',
    surety_address: project.surety_address || '',
    bond_number: project.bond_number || '',
    surety_email: project.surety_email || '',
    surety_phone: project.surety_phone || '',
  });
  const [copyFile, setCopyFile] = useState(null);
  const [saving, setSaving] = useState(false);

  // Only show for public/dot/federal projects
  if (!PUBLIC_TYPES.has(project.project_type)) return null;

  const status = project.bond_info_status || 'not_required';
  const isWaived = !!project.bond_info_waived;
  const isFOIA = status === 'foia_requested';
  const isProvided = status === 'provided';
  const isVerified = status === 'verified';
  const hasBondInfo = !!(project.surety_name && project.bond_number);
  const hasCopy = !!project.bond_copy_url;
  const isNotStarted = !isWaived && !isFOIA && !isProvided && !isVerified;

  // Header style based on state
  const headerCfg = isWaived
    ? { bg: 'bg-gray-50 border-gray-200', icon: 'text-gray-400', badge: 'bg-gray-100 text-gray-500 border-gray-200', badgeLabel: 'Waived' }
    : isVerified
      ? { bg: 'bg-green-50 border-green-100', icon: 'text-green-600', badge: 'bg-green-100 text-green-700 border-green-200', badgeLabel: 'Verified' }
      : isProvided
        ? { bg: 'bg-blue-50 border-blue-100', icon: 'text-blue-500', badge: 'bg-blue-100 text-blue-700 border-blue-200', badgeLabel: hasCopy ? 'Awaiting Verification' : 'Copy Required' }
        : isFOIA
          ? { bg: 'bg-orange-50 border-orange-100', icon: 'text-orange-500', badge: 'bg-orange-100 text-orange-700 border-orange-200', badgeLabel: 'FOIA Submitted' }
          : { bg: 'bg-red-50 border-red-100', icon: 'text-red-500', badge: 'bg-red-100 text-red-700 border-red-200', badgeLabel: 'Action Required' };

  const handleSaveBondInfo = async () => {
    setSaving(true);
    let bond_copy_url = project.bond_copy_url || null;
    if (copyFile) {
      const res = await base44.integrations.Core.UploadFile({ file: copyFile });
      bond_copy_url = res.file_url;
    }
    await base44.entities.Project.update(project.id, {
      ...suretyForm,
      bond_copy_url,
      bond_info_status: 'provided',
      bond_info_source: isFOIA ? 'foia_response' : 'client_provided',
      bond_verification_status: 'pending_research',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'BOND_INFO_UPDATED',
      user_email: currentUser?.email || 'unknown',
      details: `Bond/surety info ${isFOIA ? 'entered via FOIA response' : 'entered by researcher'}. Surety: ${suretyForm.surety_name}, Bond#: ${suretyForm.bond_number}${bond_copy_url ? ', copy attached' : ''}`,
    });
    setSaving(false);
    setShowForm(false);
    setCopyFile(null);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  const handleSaveFoiaDate = async () => {
    if (!foiaDate) return;
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      foia_submitted_date: foiaDate,
      bond_info_status: 'foia_requested',
      bond_info_source: 'foia_requested',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'FOIA_SUBMITTED',
      user_email: currentUser?.email || 'unknown',
      details: `FOIA request submitted on ${foiaDate} for bond/surety information.`,
    });
    setSaving(false);
    setShowFoiaDate(false);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  const handleWaive = async () => {
    if (!confirm('Are you sure you want to waive the bond/surety info requirement for this project?')) return;
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      bond_info_waived: true,
      bond_info_status: 'not_required',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'BOND_INFO_WAIVED',
      user_email: currentUser?.email || 'unknown',
      details: 'Bond/surety info requirement waived by researcher.',
    });
    setSaving(false);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  const handleUnwaive = async () => {
    setSaving(true);
    await base44.entities.Project.update(project.id, { bond_info_waived: false });
    setSaving(false);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  const handleVerify = async () => {
    if (!hasCopy) { alert('A copy of the bond document must be attached before verifying.'); return; }
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      bond_info_status: 'verified',
      bond_verification_status: 'verified',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'BOND_INFO_VERIFIED',
      user_email: currentUser?.email || 'unknown',
      details: 'Bond/surety information verified. Copy confirmed on file.',
    });
    setSaving(false);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  const handleReject = async () => {
    setSaving(true);
    await base44.entities.Project.update(project.id, {
      bond_verification_status: 'rejected',
      bond_info_status: 'provided',
    });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'BOND_INFO_REJECTED',
      user_email: currentUser?.email || 'unknown',
      details: 'Bond/surety information rejected — corrections required.',
    });
    setSaving(false);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  const handleUploadCopyOnly = async () => {
    if (!copyFile) return;
    setSaving(true);
    const res = await base44.integrations.Core.UploadFile({ file: copyFile });
    await base44.entities.Project.update(project.id, { bond_copy_url: res.file_url });
    setSaving(false);
    setCopyFile(null);
    onProjectUpdated?.();
    queryClient.invalidateQueries({ queryKey: ['project', project.id] });
  };

  return (
    <div className={`border rounded-xl overflow-hidden mb-3 ${isWaived ? 'border-gray-200' : isVerified ? 'border-green-200' : isFOIA ? 'border-orange-200' : isProvided ? 'border-blue-200' : 'border-red-200'}`}>
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between px-4 py-3 border-b transition-colors ${headerCfg.bg}`}
      >
        <div className="flex items-center gap-2">
          <Shield className={`w-4 h-4 ${headerCfg.icon}`} />
          <span className="text-sm font-semibold text-gray-800">Bond / Surety Information</span>
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${headerCfg.badge}`}>
            {headerCfg.badgeLabel}
          </span>
          {isFOIA && project.foia_submitted_date && (
            <span className="text-[10px] text-orange-600 font-medium">
              Submitted: {format(new Date(project.foia_submitted_date + 'T12:00:00'), 'MMM d, yyyy')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isVerified && <CheckCircle2 className="w-4 h-4 text-green-500" />}
          {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </button>

      {open && (
        <div className="bg-white p-4 space-y-3">

          {/* === WAIVED === */}
          {isWaived && (
            <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg p-3">
              <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold">
                <Ban className="w-4 h-4" /> Bond/surety info requirement has been waived for this project.
              </div>
              <button onClick={handleUnwaive} disabled={saving} className="text-xs text-gray-400 hover:text-gray-700 underline">Undo</button>
            </div>
          )}

          {/* === NOT STARTED → action prompt === */}
          {isNotStarted && (
            <div className="space-y-3">
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-red-800 mb-1">⚠ Bond / Surety Info Required</p>
                <p className="text-xs text-red-700">
                  This is a <strong>{project.project_type}</strong> project. Bond and surety information must be entered, a copy attached, and verified — OR a FOIA request submitted — before research can be completed.
                </p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button size="sm" onClick={() => setShowForm(true)}
                  className="bg-orange-600 hover:bg-orange-700 text-white h-8 text-xs">
                  ✏️ Enter Bond Info
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowFoiaDate(true)}
                  className="border-orange-300 text-orange-700 hover:bg-orange-50 h-8 text-xs">
                  📋 Submit FOIA Request
                </Button>
                <Button size="sm" variant="outline" onClick={handleWaive} disabled={saving}
                  className="border-gray-300 text-gray-500 hover:bg-gray-50 h-8 text-xs">
                  <Ban className="w-3 h-3 mr-1" /> Waive Requirement
                </Button>
              </div>
            </div>
          )}

          {/* === FOIA SUBMITTED === */}
          {isFOIA && (
            <div className="space-y-2">
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-orange-800 mb-1">📋 FOIA Request Pending</p>
                <p className="text-xs text-orange-700">
                  A FOIA request was submitted{project.foia_submitted_date ? ` on ${format(new Date(project.foia_submitted_date + 'T12:00:00'), 'MMMM d, yyyy')}` : ''}. When the response is received, enter the bond information below.
                </p>
              </div>
              {!hasBondInfo && (
                <Button size="sm" onClick={() => setShowForm(true)}
                  className="bg-orange-600 hover:bg-orange-700 text-white h-7 text-xs">
                  📥 Enter FOIA Response (Bond Info)
                </Button>
              )}
            </div>
          )}

          {/* === FOIA DATE FORM === */}
          {showFoiaDate && (
            <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg space-y-2">
              <p className="text-xs font-semibold text-orange-700">Enter FOIA Submission Date</p>
              <input
                type="date"
                value={foiaDate}
                onChange={e => setFoiaDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSaveFoiaDate} disabled={!foiaDate || saving}
                  className="bg-orange-600 hover:bg-orange-700 text-white h-7 text-xs">
                  {saving ? 'Saving…' : 'Save FOIA Date'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowFoiaDate(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {/* === BOND INFO DISPLAY (when provided or verified) === */}
          {hasBondInfo && !showForm && (
            <div className="bg-gray-50 rounded-lg p-3 space-y-1">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-gray-700">Bond Information on File</p>
                {!isVerified && (
                  <button onClick={() => setShowForm(o => !o)}
                    className="text-xs text-purple-600 hover:text-purple-800 flex items-center gap-1">
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-600"><span className="font-medium">Surety:</span> {project.surety_name}</p>
              {project.surety_address && <p className="text-xs text-gray-600"><span className="font-medium">Address:</span> {project.surety_address}</p>}
              <p className="text-xs text-gray-600"><span className="font-medium">Bond #:</span> {project.bond_number}</p>
              {project.surety_email && <p className="text-xs text-gray-600"><span className="font-medium">Email:</span> {project.surety_email}</p>}
              {project.surety_phone && <p className="text-xs text-gray-600"><span className="font-medium">Phone:</span> {project.surety_phone}</p>}
              {project.bond_info_source && (
                <p className="text-xs text-gray-400 mt-1">Source: {project.bond_info_source.replace(/_/g, ' ')}</p>
              )}
            </div>
          )}

          {/* === COPY ATTACHMENT === */}
          {(isProvided || isVerified) && (
            <div className={`rounded-lg p-3 border ${hasCopy ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-300'}`}>
              <p className={`text-xs font-semibold mb-1 ${hasCopy ? 'text-green-800' : 'text-amber-800'}`}>
                {hasCopy ? '✅ Bond Document Copy Attached' : '⚠ Bond Document Copy Required'}
              </p>
              {hasCopy ? (
                <div className="flex items-center gap-2">
                  <a href={project.bond_copy_url} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1 text-xs text-green-700 hover:underline">
                    <ExternalLink className="w-3 h-3" /> View Copy
                  </a>
                  {!isVerified && (
                    <button onClick={() => fileInputRef.current?.click()}
                      className="text-xs text-gray-400 hover:text-gray-600 underline ml-2">Replace</button>
                  )}
                </div>
              ) : (
                <div>
                  <p className="text-xs text-amber-700 mb-2">A copy of the bond/surety document must be attached before verification.</p>
                  <button onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-amber-300 rounded-lg bg-white hover:bg-amber-50 text-amber-700 font-medium">
                    <Upload className="w-3.5 h-3.5" /> {copyFile ? copyFile.name : 'Attach Bond Copy'}
                  </button>
                  {copyFile && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-xs text-gray-600">{copyFile.name}</span>
                      <Button size="sm" onClick={handleUploadCopyOnly} disabled={saving}
                        className="bg-amber-600 hover:bg-amber-700 text-white h-6 text-xs px-2">
                        {saving ? 'Uploading…' : 'Upload'}
                      </Button>
                      <button onClick={() => setCopyFile(null)} className="text-gray-400 hover:text-red-500">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              )}
              <input ref={fileInputRef} type="file" className="hidden"
                onChange={e => setCopyFile(e.target.files[0] || null)} />
            </div>
          )}

          {/* === ENTER / EDIT BOND INFO FORM === */}
          {showForm && (
            <div className="p-3 bg-white border border-purple-200 rounded-xl space-y-2">
              <p className="text-xs font-semibold text-purple-700">
                {isFOIA && !hasBondInfo ? '📥 Enter FOIA Response — Bond Information:' : '✏️ Update Bond Information:'}
              </p>
              <input className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="Surety Name *" value={suretyForm.surety_name}
                onChange={e => setSuretyForm(p => ({ ...p, surety_name: e.target.value }))} />
              <input className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="Surety Address" value={suretyForm.surety_address}
                onChange={e => setSuretyForm(p => ({ ...p, surety_address: e.target.value }))} />
              <input className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="Bond Number *" value={suretyForm.bond_number}
                onChange={e => setSuretyForm(p => ({ ...p, bond_number: e.target.value }))} />
              <div className="grid grid-cols-2 gap-2">
                <input type="email" className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-300"
                  placeholder="Surety Email" value={suretyForm.surety_email}
                  onChange={e => setSuretyForm(p => ({ ...p, surety_email: e.target.value }))} />
                <input type="tel" className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-300"
                  placeholder="Surety Phone" value={suretyForm.surety_phone}
                  onChange={e => setSuretyForm(p => ({ ...p, surety_phone: e.target.value }))} />
              </div>
              {/* Copy attachment in form */}
              <div>
                <p className="text-xs text-gray-500 mb-1">Bond Document Copy <span className="text-amber-600 font-medium">(required for verification)</span></p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600">
                    <Upload className="w-3.5 h-3.5" />
                    {copyFile ? copyFile.name : project.bond_copy_url ? '📎 Replace copy' : 'Attach copy...'}
                  </button>
                  {copyFile && <button onClick={() => setCopyFile(null)} className="text-gray-400 hover:text-red-500"><X className="w-3.5 h-3.5" /></button>}
                  {project.bond_copy_url && !copyFile && (
                    <a href={project.bond_copy_url} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1 text-xs text-green-600 hover:underline">
                      <ExternalLink className="w-3 h-3" /> View existing
                    </a>
                  )}
                </div>
                <input ref={fileInputRef} type="file" className="hidden"
                  onChange={e => setCopyFile(e.target.files[0] || null)} />
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={handleSaveBondInfo}
                  disabled={saving || !suretyForm.surety_name.trim() || !suretyForm.bond_number.trim()}
                  className="bg-orange-600 hover:bg-orange-700 text-white h-7 text-xs">
                  {saving ? 'Saving…' : isFOIA && !hasBondInfo ? 'Save FOIA Response' : 'Save Bond Info'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowForm(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {/* === PROVIDED — status notice + verify/reject === */}
          {!adminView && isProvided && hasBondInfo && !showForm && (
            <div className="space-y-2">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-xs font-semibold text-blue-800 mb-0.5">⏳ Awaiting Research Verification</p>
                <p className="text-xs text-blue-700">
                  Bond/surety info has been entered. Attach a copy above, then verify to unlock full document generation.
                </p>
              </div>
              <div className="flex gap-2 border-t border-gray-100 pt-2">
                <Button size="sm" onClick={handleVerify} disabled={saving || !hasCopy}
                  className={`h-8 text-xs ${hasCopy ? 'bg-teal-600 hover:bg-teal-700 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                  title={!hasCopy ? 'Attach a copy first' : ''}>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Verify Bond Info
                </Button>
                <Button size="sm" variant="outline" onClick={handleReject} disabled={saving}
                  className="border-red-200 text-red-600 hover:bg-red-50 h-8 text-xs">
                  <XCircle className="w-3.5 h-3.5 mr-1" /> Reject / Needs Correction
                </Button>
              </div>
            </div>
          )}

          {/* === VERIFIED === */}
          {isVerified && (
            <div className="flex items-center gap-2 text-green-700 text-xs font-semibold bg-green-50 border border-green-200 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              Bond/surety information verified with copy on file — full document generation is unlocked.
            </div>
          )}

          {/* Waive option (shown when not waived) */}
          {!isWaived && !isVerified && (
            <div className="border-t border-gray-100 pt-2">
              <button onClick={handleWaive} disabled={saving}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors">
                <Ban className="w-3 h-3" /> Waive bond info requirement for this project
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}