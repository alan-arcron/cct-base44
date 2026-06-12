import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { ScanSearch, CheckCircle2, AlertTriangle, XCircle, Loader2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

/**
 * PROJECT_FIELDS defines which project metadata fields are compared
 * against the document content during OCR verification.
 */
const PROJECT_FIELDS = [
  { key: 'parcel_numbers',      label: 'Parcel Number(s)',    critical: true },
  { key: 'legal_description',   label: 'Legal Description',   critical: true },
  { key: 'address',             label: 'Property Address',     critical: true },
  { key: 'city',                label: 'City',                 critical: false },
  { key: 'state',               label: 'State',                critical: false },
  { key: 'county',              label: 'County',               critical: true },
  { key: 'name',                label: 'Project Name',         critical: false },
  { key: 'total_contract_value',label: 'Contract Amount',      critical: false },
  { key: 'balance_due',         label: 'Balance Due',          critical: false },
  { key: 'labor_and_materials', label: 'Labor & Materials',    critical: false },
];

const RESULT_ICONS = {
  match: <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />,
  mismatch: <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />,
  not_found: <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />,
  not_applicable: <span className="w-4 h-4 text-gray-300 flex-shrink-0">—</span>,
};

const RESULT_COLORS = {
  match: 'bg-green-50 border-green-200',
  mismatch: 'bg-red-50 border-red-200',
  not_found: 'bg-amber-50 border-amber-200',
  not_applicable: 'bg-gray-50 border-gray-100',
};

const RESULT_LABELS = {
  match: 'Match',
  mismatch: 'Mismatch',
  not_found: 'Not Found in Document',
  not_applicable: 'N/A (no project data)',
};

export default function OCRVerificationTool({ activePrepDoc, project, currentUser, canAct, onVerificationComplete }) {
  const [verifying, setVerifying] = useState(false);
  const [results, setResults] = useState(null);
  const [expanded, setExpanded] = useState(true);
  const [error, setError] = useState(null);

  // Build the fields that have project data to compare
  const fieldsToCheck = useMemo(() => {
    return PROJECT_FIELDS.map(f => ({
      ...f,
      projectValue: project[f.key] != null && project[f.key] !== ''
        ? String(project[f.key])
        : null,
    }));
  }, [project]);

  const hasFileUrl = !!activePrepDoc?.file_url;

  const runVerification = async () => {
    if (!hasFileUrl) {
      toast.error('No document file to verify.');
      return;
    }

    setVerifying(true);
    setError(null);
    setResults(null);

    // Build the comparison prompt with all available project metadata
    const metadataLines = fieldsToCheck
      .filter(f => f.projectValue)
      .map(f => `- ${f.label}: "${f.projectValue}"`)
      .join('\n');

    const prompt = `You are a legal document verification specialist. I am providing you with a compliance/recording document and project metadata. Your job is to extract text from the document using OCR and compare it against the project metadata fields below.

PROJECT METADATA (ground truth):
${metadataLines}

INSTRUCTIONS:
1. Read/OCR the entire uploaded document carefully.
2. For EACH metadata field listed above, search the document for that information.
3. Compare what you find in the document against the project metadata value.
4. For each field, determine one of these statuses:
   - "match" — the document contains this field and it matches the project metadata (minor formatting differences are OK, e.g. different spacing or abbreviations)
   - "mismatch" — the document contains this field but the value is DIFFERENT from the project metadata
   - "not_found" — the document does not appear to contain this field at all

IMPORTANT for mismatch detection:
- Parcel numbers: even small digit differences are critical mismatches
- Legal descriptions: compare lot, block, plat, and subdivision names carefully
- Addresses: minor formatting differences (St vs Street) are OK; different numbers or street names are mismatches
- Dollar amounts: must match exactly

Return your analysis as JSON.`;

    const responseSchema = {
      type: 'object',
      properties: {
        fields: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              field_key: { type: 'string', description: 'The metadata field key' },
              field_label: { type: 'string', description: 'Human-readable label' },
              status: { type: 'string', enum: ['match', 'mismatch', 'not_found'] },
              project_value: { type: 'string', description: 'Value from project metadata' },
              document_value: { type: 'string', description: 'Value found in the document, or empty if not found' },
              notes: { type: 'string', description: 'Brief explanation of the comparison result or discrepancy' },
            },
            required: ['field_key', 'field_label', 'status', 'project_value', 'document_value', 'notes'],
          },
        },
        summary: {
          type: 'string',
          description: 'A brief overall summary of the verification results',
        },
        document_type_detected: {
          type: 'string',
          description: 'What type of document this appears to be (e.g. Claim of Lien, Preliminary Notice, etc.)',
        },
      },
      required: ['fields', 'summary', 'document_type_detected'],
    };

    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt,
        file_urls: [activePrepDoc.file_url],
        response_json_schema: responseSchema,
      });

      setResults(response);

      // Log the verification event
      const mismatches = (response.fields || []).filter(f => f.status === 'mismatch');
      const matches = (response.fields || []).filter(f => f.status === 'match');
      const notFound = (response.fields || []).filter(f => f.status === 'not_found');

      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: project.id,
        action: 'RECORDING_OCR_VERIFICATION',
        user_email: currentUser?.email || 'unknown',
        details: `OCR verification: ${matches.length} matches, ${mismatches.length} mismatches, ${notFound.length} not found. Doc: ${activePrepDoc.title || activePrepDoc.type}. By: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: project.organization_id,
      });

      if (mismatches.length > 0) {
        toast.error(`${mismatches.length} mismatch${mismatches.length !== 1 ? 'es' : ''} found — review flagged items.`);
      } else {
        toast.success('Verification complete — no mismatches detected.');
      }

      onVerificationComplete?.(response);
    } catch (err) {
      setError(err.message || 'Verification failed. Please try again.');
      toast.error('OCR verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  // Derive summary counts
  const counts = useMemo(() => {
    if (!results?.fields) return null;
    return {
      match: results.fields.filter(f => f.status === 'match').length,
      mismatch: results.fields.filter(f => f.status === 'mismatch').length,
      not_found: results.fields.filter(f => f.status === 'not_found').length,
    };
  }, [results]);

  const hasMismatches = counts?.mismatch > 0;

  return (
    <div className={`border rounded-xl overflow-hidden ${results ? (hasMismatches ? 'border-red-300 bg-red-50/20' : 'border-green-300 bg-green-50/20') : 'border-indigo-200 bg-indigo-50/30'}`}>
      {/* Header */}
      <div className={`px-4 py-3 flex items-center justify-between ${results ? '' : 'border-b border-indigo-100'}`}>
        <div className="flex items-center gap-2.5">
          <ScanSearch className={`w-5 h-5 ${hasMismatches ? 'text-red-500' : results ? 'text-green-600' : 'text-indigo-600'}`} />
          <div>
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Automated Document Verification</p>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {results ? (hasMismatches ? `${counts.mismatch} inconsistenc${counts.mismatch !== 1 ? 'ies' : 'y'} flagged` : 'All fields verified') : 'OCR comparison against project metadata'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {results && (
            <button onClick={() => setExpanded(!expanded)} className="text-gray-400 hover:text-gray-600 p-1">
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Run button or results */}
      <div className="px-4 pb-4">
        {!results && !verifying && (
          <div className="pt-3 space-y-3">
            {/* Fields preview */}
            <div className="flex flex-wrap gap-1.5">
              {fieldsToCheck.filter(f => f.projectValue).map(f => (
                <span key={f.key} className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${f.critical ? 'bg-red-50 text-red-700 border-red-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                  {f.label} {f.critical && '★'}
                </span>
              ))}
            </div>
            {!hasFileUrl && (
              <p className="text-xs text-amber-600 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> No file URL on the active document — upload a document first.
              </p>
            )}
            {canAct && (
              <Button onClick={runVerification} disabled={!hasFileUrl}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white h-9 font-semibold text-xs disabled:opacity-40">
                <ScanSearch className="w-3.5 h-3.5 mr-1.5" /> Run OCR Verification
              </Button>
            )}
          </div>
        )}

        {verifying && (
          <div className="pt-4 pb-2 text-center">
            <Loader2 className="w-8 h-8 text-indigo-500 mx-auto mb-2 animate-spin" />
            <p className="text-sm font-semibold text-indigo-700">Analyzing document...</p>
            <p className="text-xs text-gray-500 mt-0.5">Extracting text and comparing against project metadata</p>
          </div>
        )}

        {error && (
          <div className="pt-3">
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start gap-2.5">
              <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">Verification Failed</p>
                <p className="text-xs text-red-600 mt-0.5">{error}</p>
              </div>
            </div>
            {canAct && (
              <Button onClick={runVerification} variant="outline" className="mt-2 text-xs h-7">
                <RotateCcw className="w-3 h-3 mr-1" /> Retry
              </Button>
            )}
          </div>
        )}

        {results && expanded && (
          <div className="pt-3 space-y-3">
            {/* Summary counts */}
            <div className="flex items-center gap-3 flex-wrap">
              <CountBadge count={counts.match} label="Match" color="bg-green-100 text-green-700" />
              {counts.mismatch > 0 && <CountBadge count={counts.mismatch} label="Mismatch" color="bg-red-100 text-red-700" />}
              {counts.not_found > 0 && <CountBadge count={counts.not_found} label="Not Found" color="bg-amber-100 text-amber-700" />}
              {results.document_type_detected && (
                <span className="text-[10px] font-medium text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">
                  Detected: {results.document_type_detected}
                </span>
              )}
            </div>

            {/* Field results — mismatches first, then not_found, then matches */}
            <div className="space-y-1.5">
              {[...results.fields]
                .sort((a, b) => {
                  const order = { mismatch: 0, not_found: 1, match: 2 };
                  return (order[a.status] ?? 3) - (order[b.status] ?? 3);
                })
                .map((field, idx) => (
                  <VerificationRow key={idx} field={field} />
                ))}
            </div>

            {/* Overall summary */}
            {results.summary && (
              <div className="bg-white border border-gray-200 rounded-lg px-3 py-2.5">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Verification Summary</p>
                <p className="text-xs text-gray-700">{results.summary}</p>
              </div>
            )}

            {/* Re-run */}
            {canAct && (
              <Button onClick={runVerification} variant="outline" size="sm" className="text-xs h-7">
                <RotateCcw className="w-3 h-3 mr-1" /> Re-run Verification
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function VerificationRow({ field }) {
  const [showDetail, setShowDetail] = useState(false);
  const isMismatch = field.status === 'mismatch';

  return (
    <div className={`border rounded-lg px-3 py-2 ${RESULT_COLORS[field.status] || 'bg-gray-50 border-gray-100'}`}>
      <button onClick={() => setShowDetail(!showDetail)} className="w-full flex items-center gap-2.5 text-left">
        {RESULT_ICONS[field.status]}
        <span className="flex-1 text-xs font-medium text-gray-800">{field.field_label}</span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
          field.status === 'match' ? 'bg-green-200 text-green-800' :
          field.status === 'mismatch' ? 'bg-red-200 text-red-800' :
          'bg-amber-200 text-amber-800'
        }`}>
          {RESULT_LABELS[field.status]}
        </span>
        {(field.notes || isMismatch) && (
          showDetail ? <ChevronUp className="w-3 h-3 text-gray-400" /> : <ChevronDown className="w-3 h-3 text-gray-400" />
        )}
      </button>
      {showDetail && (
        <div className="mt-2 ml-6.5 space-y-1 border-t border-gray-100 pt-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase">Project Value</p>
              <p className="text-xs text-gray-700 mt-0.5 break-words">{field.project_value || '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase">Document Value</p>
              <p className={`text-xs mt-0.5 break-words ${isMismatch ? 'text-red-700 font-semibold' : 'text-gray-700'}`}>
                {field.document_value || '—'}
              </p>
            </div>
          </div>
          {field.notes && (
            <p className="text-[11px] text-gray-500 italic">{field.notes}</p>
          )}
        </div>
      )}
    </div>
  );
}

function CountBadge({ count, label, color }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>
      {count} {label}
    </span>
  );
}