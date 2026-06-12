import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CheckCircle2, AlertTriangle, Lock, MapPin, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import RecordingFeeCalculator from './RecordingFeeCalculator';

export default function CountyFilingReview({ project, countyRecorder, countyEnrichment, stepStatuses, currentUser, canAct, onRefresh }) {
  const { docApproved, countyReviewComplete } = stepStatuses;
  const isLocked = !docApproved;
  const [loading, setLoading] = useState(false);

  // Determine completeness of county data
  const hasRecorder = !!countyRecorder;
  const hasAddress = !!countyRecorder?.address;
  const hasPhone = !!countyRecorder?.phone;
  const hasWebsite = !!countyRecorder?.website;
  const hasFees = !!countyEnrichment?.recording_fees;
  const hasCoverSheets = countyEnrichment?.cover_sheets?.length > 0;

  const blockers = [];
  if (!hasRecorder) blockers.push('No county recorder linked to project');
  if (hasRecorder && !hasAddress) blockers.push('County recorder address missing');
  if (hasRecorder && !hasFees) blockers.push('Recording fees not documented');

  // Filing method — derive from county enrichment or project
  const filingMethod = project.recording_method || 'Not set';
  const filingMethodLabel = { mail_to_county: 'Mail to County', simplifile: 'Simplifile (eFiling)', efile: 'eFiling', in_person: 'In Person' }[filingMethod] || filingMethod;

  const handleMarkComplete = async () => {
    if (blockers.length > 0) { toast.error('Cannot complete — resolve blocking issues first.'); return; }
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_COUNTY_REVIEW_COMPLETE',
      user_email: currentUser?.email || 'unknown',
      details: `County filing review complete. County: ${countyRecorder?.county_name || '—'}, ${countyRecorder?.state_abbr || '—'}. Method: ${filingMethodLabel}. By: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('County filing review marked complete.');
    setLoading(false);
    onRefresh();
  };

  const handleReset = async () => {
    setLoading(true);
    await base44.entities.AuditEvent.create({
      entity_type: 'Project', entity_id: project.id,
      action: 'RECORDING_COUNTY_REVIEW_RESET',
      user_email: currentUser?.email || 'unknown',
      details: `County filing review reset by: ${currentUser?.full_name || currentUser?.email}`,
      organization_id: project.organization_id,
    });
    toast.success('County review reset.');
    setLoading(false);
    onRefresh();
  };

  const statusColor = isLocked ? 'bg-gray-50 border-gray-200' : countyReviewComplete ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200';
  const statusIcon = isLocked ? <Lock className="w-5 h-5 text-gray-400" /> : countyReviewComplete ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <MapPin className="w-5 h-5 text-amber-500" />;

  return (
    <div className={`bg-white border border-gray-200 rounded-xl overflow-hidden ${isLocked ? 'opacity-60' : ''}`}>
      <div className={`px-4 py-3 border-b flex items-center justify-between ${statusColor}`}>
        <div className="flex items-center gap-2">
          {statusIcon}
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Step 3 — County Filing Profile Review</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {isLocked ? 'Locked — complete document review first' : countyReviewComplete ? 'Complete' : 'Pending review'}
            </p>
          </div>
        </div>
      </div>

      {isLocked ? (
        <div className="px-4 py-6 text-center">
          <Lock className="w-6 h-6 text-gray-300 mx-auto mb-1.5" />
          <p className="text-sm text-gray-400">Complete Document Accuracy Review first.</p>
        </div>
      ) : (
        <div className="p-4 space-y-3">
          {/* County data grid */}
          {hasRecorder ? (
            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="County" value={`${countyRecorder.county_name}, ${countyRecorder.state_abbr}`} />
              <FieldRow label="Office" value={countyRecorder.recorder_office_name} />
              <FieldRow label="Address" value={countyRecorder.address} warn={!hasAddress} />
              <FieldRow label="Phone" value={countyRecorder.phone} />
              <FieldRow label="Filing Method" value={filingMethodLabel} />
              <FieldRow label="Recording Fees" value={countyEnrichment?.recording_fees || '—'} warn={!hasFees} />
              <FieldRow label="Website" value={countyRecorder.website} link />
              <FieldRow label="Cover Sheets" value={hasCoverSheets ? `${countyEnrichment.cover_sheets.length} uploaded` : 'None'} />
            </div>
          ) : (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">No County Recorder Linked</p>
                <p className="text-xs text-red-600 mt-0.5">Link a county recorder on the Jobsite tab before completing county review.</p>
              </div>
            </div>
          )}

          {/* Filing tips */}
          {countyRecorder?.filing_tips?.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2.5">
              <p className="text-[10px] font-semibold text-blue-600 uppercase tracking-wide mb-1">County-Specific Instructions</p>
              <ul className="text-xs text-blue-800 space-y-0.5">
                {countyRecorder.filing_tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-1.5"><span className="text-blue-400 mt-0.5">•</span>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Recording Fee Calculator */}
          {hasRecorder && (
            <RecordingFeeCalculator
              project={project}
              countyEnrichment={countyEnrichment}
              canAct={canAct}
            />
          )}

          {/* Internal notes from enrichment */}
          {countyEnrichment?.internal_notes && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2.5">
              <p className="text-[10px] font-semibold text-yellow-700 uppercase tracking-wide mb-1">Internal Notes</p>
              <p className="text-xs text-yellow-800">{countyEnrichment.internal_notes}</p>
            </div>
          )}

          {/* Blockers */}
          {blockers.length > 0 && (
            <div className="space-y-1">
              {blockers.map((b, i) => (
                <p key={i} className="text-xs text-red-600 flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3 flex-shrink-0" /> {b}
                </p>
              ))}
            </div>
          )}

          {/* Actions */}
          {canAct && !countyReviewComplete && (
            <Button onClick={handleMarkComplete} disabled={loading || blockers.length > 0}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-9 font-semibold text-xs disabled:opacity-40">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Mark County Review Complete
            </Button>
          )}
          {canAct && countyReviewComplete && (
            <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle2 className="w-4 h-4" /> County filing review complete.
              </div>
              <Button size="sm" variant="outline" onClick={handleReset} disabled={loading}
                className="border-amber-300 text-amber-700 hover:bg-amber-50 text-xs h-7">
                Reset Review
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FieldRow({ label, value, warn, link }) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      {link && value && value !== '—' ? (
        <a href={value.startsWith('http') ? value : `https://${value}`} target="_blank" rel="noreferrer"
          className="text-sm text-blue-600 hover:underline flex items-center gap-1 truncate">
          <ExternalLink className="w-3 h-3 flex-shrink-0" /> {value}
        </a>
      ) : (
        <p className={`text-sm mt-0.5 ${warn ? 'text-red-500 font-medium' : 'text-gray-800'}`}>
          {value || <span className="text-gray-300 italic">Not set</span>}
          {warn && ' ⚠'}
        </p>
      )}
    </div>
  );
}