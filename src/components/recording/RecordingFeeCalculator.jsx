import React, { useState, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Calculator, DollarSign, FileText, AlertTriangle, ChevronDown, ChevronUp, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

/**
 * Parses the county enrichment recording_fees string into a structured fee schedule.
 * Uses LLM to extract rules from free-text county fee descriptions when needed,
 * but also supports a fast local parse for common patterns.
 */
function parseLocalFeeRules(feeText) {
  if (!feeText) return null;
  const text = feeText.toLowerCase();

  // Common pattern: "$X.XX first page, $Y.YY each additional page"
  const firstPageMatch = text.match(/\$?([\d,.]+)\s*(?:for\s*(?:the\s*)?)?first\s*page/i);
  const additionalMatch = text.match(/\$?([\d,.]+)\s*(?:for\s*)?(?:each\s*)?additional\s*page/i);
  // Pattern: "$X per page"
  const perPageMatch = text.match(/\$?([\d,.]+)\s*per\s*page/i);
  // Pattern: "flat fee $X" or "$X flat"
  const flatMatch = text.match(/(?:flat\s*(?:fee)?\s*\$?([\d,.]+)|\$?([\d,.]+)\s*flat)/i);
  // Surcharge patterns
  const surchargeMatch = text.match(/(?:surcharge|additional\s*fee|technology\s*fee|efile\s*fee)\s*(?:of\s*)?\$?([\d,.]+)/i);

  if (firstPageMatch && additionalMatch) {
    return {
      type: 'tiered',
      firstPage: parseFloat(firstPageMatch[1].replace(',', '')),
      additionalPage: parseFloat(additionalMatch[1].replace(',', '')),
      surcharge: surchargeMatch ? parseFloat(surchargeMatch[1].replace(',', '')) : 0,
      source: 'parsed',
    };
  }
  if (perPageMatch) {
    const perPage = parseFloat(perPageMatch[1].replace(',', ''));
    return {
      type: 'per_page',
      perPage,
      surcharge: surchargeMatch ? parseFloat(surchargeMatch[1].replace(',', '')) : 0,
      source: 'parsed',
    };
  }
  if (flatMatch) {
    const flat = parseFloat((flatMatch[1] || flatMatch[2]).replace(',', ''));
    return {
      type: 'flat',
      flatFee: flat,
      surcharge: surchargeMatch ? parseFloat(surchargeMatch[1].replace(',', '')) : 0,
      source: 'parsed',
    };
  }
  return null;
}

function calculateFee(rules, pageCount) {
  if (!rules || pageCount < 1) return 0;
  let fee = 0;
  if (rules.type === 'tiered') {
    fee = rules.firstPage + Math.max(0, pageCount - 1) * rules.additionalPage;
  } else if (rules.type === 'per_page') {
    fee = pageCount * rules.perPage;
  } else if (rules.type === 'flat') {
    fee = rules.flatFee;
  } else if (rules.type === 'llm_parsed') {
    // LLM-derived rules use same tiered structure
    fee = (rules.firstPage || 0) + Math.max(0, pageCount - 1) * (rules.additionalPage || 0);
  }
  fee += rules.surcharge || 0;
  return Math.round(fee * 100) / 100;
}

export default function RecordingFeeCalculator({ project, countyEnrichment, canAct }) {
  const [pageCount, setPageCount] = useState(1);
  const [actualFee, setActualFee] = useState(project.recording_fees_final || '');
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [llmRules, setLlmRules] = useState(null);
  const [llmLoading, setLlmLoading] = useState(false);

  const feeText = countyEnrichment?.recording_fees || '';

  // Try local parse first
  const localRules = useMemo(() => parseLocalFeeRules(feeText), [feeText]);

  // If local parse fails and we have fee text, use LLM to extract rules
  useEffect(() => {
    if (localRules || !feeText || llmRules || llmLoading) return;

    let cancelled = false;
    setLlmLoading(true);

    base44.integrations.Core.InvokeLLM({
      prompt: `Extract recording fee rules from this county fee description. Parse it into a structured fee schedule.

Fee description: "${feeText}"

Return the fee structure as JSON.`,
      response_json_schema: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['tiered', 'per_page', 'flat', 'unknown'] },
          first_page_fee: { type: 'number', description: 'Fee for the first page (tiered model)' },
          additional_page_fee: { type: 'number', description: 'Fee per additional page (tiered model)' },
          per_page_fee: { type: 'number', description: 'Fee per page (per_page model)' },
          flat_fee: { type: 'number', description: 'Flat fee amount (flat model)' },
          surcharge: { type: 'number', description: 'Any additional surcharges, technology fees, etc. (0 if none)' },
          notes: { type: 'string', description: 'Any caveats or special conditions' },
        },
        required: ['type'],
      },
    }).then(result => {
      if (cancelled) return;
      if (result.type === 'unknown') {
        setLlmRules(null);
      } else {
        setLlmRules({
          type: result.type === 'tiered' ? 'llm_parsed' : result.type,
          firstPage: result.first_page_fee || 0,
          additionalPage: result.additional_page_fee || 0,
          perPage: result.per_page_fee || 0,
          flatFee: result.flat_fee || 0,
          surcharge: result.surcharge || 0,
          notes: result.notes || '',
          source: 'llm',
        });
      }
    }).catch(() => {}).finally(() => {
      if (!cancelled) setLlmLoading(false);
    });

    return () => { cancelled = true; };
  }, [feeText, localRules, llmRules, llmLoading]);

  const activeRules = localRules || llmRules;
  const estimatedFee = useMemo(() => calculateFee(activeRules, pageCount), [activeRules, pageCount]);
  const actualFeeNum = parseFloat(actualFee) || 0;
  const hasDifference = actualFeeNum > 0 && Math.abs(actualFeeNum - estimatedFee) > 0.01;
  const differenceAmount = actualFeeNum - estimatedFee;

  const handleSaveActualFee = async () => {
    setSaving(true);
    await base44.entities.Project.update(project.id, { recording_fees_final: actualFee });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'RECORDING_FEE_SAVED',
      user_email: 'system',
      details: `Recording fee saved: $${actualFee}. Estimated: $${estimatedFee.toFixed(2)} (${pageCount} pages). County: ${countyEnrichment?.county_recorder_id || '—'}.`,
      organization_id: project.organization_id,
    });
    toast.success('Actual fee saved.');
    setSaving(false);
  };

  if (!feeText && !activeRules) return null;

  return (
    <div className="border border-indigo-200 rounded-xl overflow-hidden bg-indigo-50/20">
      <button onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-indigo-50/40 transition-colors">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-indigo-600" />
          <p className="text-xs font-semibold text-indigo-800 uppercase tracking-wide">Recording Fee Calculator</p>
          {estimatedFee > 0 && (
            <span className="text-xs font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
              Est: ${estimatedFee.toFixed(2)}
            </span>
          )}
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-indigo-100">
          {/* Fee rules display */}
          <div className="mt-3 bg-white border border-gray-200 rounded-lg px-3 py-2.5">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">County Fee Schedule</p>
            <p className="text-xs text-gray-700">{feeText}</p>
            {activeRules && (
              <div className="mt-2 flex flex-wrap gap-2">
                {activeRules.type === 'tiered' || activeRules.type === 'llm_parsed' ? (
                  <>
                    <RuleBadge label="First page" value={`$${(activeRules.firstPage || 0).toFixed(2)}`} />
                    <RuleBadge label="Each additional" value={`$${(activeRules.additionalPage || 0).toFixed(2)}`} />
                  </>
                ) : activeRules.type === 'per_page' ? (
                  <RuleBadge label="Per page" value={`$${(activeRules.perPage || 0).toFixed(2)}`} />
                ) : activeRules.type === 'flat' ? (
                  <RuleBadge label="Flat fee" value={`$${(activeRules.flatFee || 0).toFixed(2)}`} />
                ) : null}
                {activeRules.surcharge > 0 && (
                  <RuleBadge label="Surcharge" value={`+$${activeRules.surcharge.toFixed(2)}`} />
                )}
                <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded-full ${
                  activeRules.source === 'parsed' ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700'
                }`}>
                  {activeRules.source === 'parsed' ? 'Auto-parsed' : 'AI-parsed'}
                </span>
              </div>
            )}
            {llmLoading && (
              <p className="text-[10px] text-indigo-500 mt-1 animate-pulse">Analyzing fee schedule...</p>
            )}
            {!activeRules && !llmLoading && (
              <p className="text-[10px] text-amber-600 mt-1 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Could not parse fee rules — enter estimate manually below.
              </p>
            )}
            {activeRules?.notes && (
              <p className="text-[10px] text-gray-500 mt-1 italic">{activeRules.notes}</p>
            )}
          </div>

          {/* Page count + estimated fee */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide block mb-1">
                <FileText className="w-3 h-3 inline mr-1" />Document Page Count
              </label>
              <div className="flex items-center gap-1.5">
                <button onClick={() => setPageCount(Math.max(1, pageCount - 1))}
                  className="w-8 h-8 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 flex items-center justify-center text-sm font-bold">
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  value={pageCount}
                  onChange={e => setPageCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 h-8 text-center text-sm font-bold border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <button onClick={() => setPageCount(pageCount + 1)}
                  className="w-8 h-8 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 flex items-center justify-center text-sm font-bold">
                  +
                </button>
                <span className="text-xs text-gray-400 ml-1">pages</span>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide block mb-1">
                <DollarSign className="w-3 h-3 inline mr-1" />Estimated Total Fee
              </label>
              <div className={`h-8 rounded-lg border px-3 flex items-center text-sm font-bold ${
                activeRules ? 'bg-indigo-50 border-indigo-200 text-indigo-800' : 'bg-gray-50 border-gray-200 text-gray-400'
              }`}>
                {activeRules ? `$${estimatedFee.toFixed(2)}` : 'N/A'}
              </div>
            </div>
          </div>

          {/* Breakdown */}
          {activeRules && pageCount > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Breakdown</p>
              <div className="space-y-0.5 text-xs text-gray-600">
                {(activeRules.type === 'tiered' || activeRules.type === 'llm_parsed') && (
                  <>
                    <BreakdownRow label="First page" value={activeRules.firstPage} />
                    {pageCount > 1 && (
                      <BreakdownRow label={`${pageCount - 1} additional page${pageCount - 1 !== 1 ? 's' : ''} × $${activeRules.additionalPage.toFixed(2)}`} value={(pageCount - 1) * activeRules.additionalPage} />
                    )}
                  </>
                )}
                {activeRules.type === 'per_page' && (
                  <BreakdownRow label={`${pageCount} page${pageCount !== 1 ? 's' : ''} × $${activeRules.perPage.toFixed(2)}`} value={pageCount * activeRules.perPage} />
                )}
                {activeRules.type === 'flat' && (
                  <BreakdownRow label="Flat fee" value={activeRules.flatFee} />
                )}
                {activeRules.surcharge > 0 && (
                  <BreakdownRow label="Surcharge" value={activeRules.surcharge} />
                )}
                <div className="border-t border-gray-200 pt-1 mt-1 flex items-center justify-between font-bold text-gray-800">
                  <span>Total Estimated</span>
                  <span>${estimatedFee.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Actual fee input */}
          <div>
            <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide block mb-1">
              <DollarSign className="w-3 h-3 inline mr-1" />Actual Fee Paid
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={actualFee}
                  onChange={e => setActualFee(e.target.value)}
                  disabled={!canAct}
                  className="w-full h-9 pl-7 pr-3 text-sm font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-gray-50 disabled:text-gray-400"
                />
              </div>
              {canAct && (
                <Button onClick={handleSaveActualFee} disabled={saving || !actualFee} size="sm"
                  className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3">
                  <Save className="w-3.5 h-3.5 mr-1" /> Save
                </Button>
              )}
            </div>
          </div>

          {/* Difference callout */}
          {hasDifference && (
            <div className={`rounded-lg px-3 py-2.5 border flex items-start gap-2.5 ${
              Math.abs(differenceAmount) > 10 ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'
            }`}>
              <AlertTriangle className={`w-4 h-4 flex-shrink-0 mt-0.5 ${Math.abs(differenceAmount) > 10 ? 'text-red-500' : 'text-amber-500'}`} />
              <div>
                <p className={`text-xs font-bold ${Math.abs(differenceAmount) > 10 ? 'text-red-800' : 'text-amber-800'}`}>
                  Fee Discrepancy: {differenceAmount > 0 ? '+' : ''}${differenceAmount.toFixed(2)}
                </p>
                <p className="text-[11px] text-gray-600 mt-0.5">
                  Estimated ${estimatedFee.toFixed(2)} vs. Actual ${actualFeeNum.toFixed(2)}
                  {Math.abs(differenceAmount) > 10 && ' — significant difference, please verify.'}
                </p>
              </div>
            </div>
          )}
          {actualFeeNum > 0 && !hasDifference && estimatedFee > 0 && (
            <div className="rounded-lg px-3 py-2 border bg-green-50 border-green-200 flex items-center gap-2 text-xs text-green-700 font-medium">
              <DollarSign className="w-3.5 h-3.5" /> Actual fee matches estimated fee.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RuleBadge({ label, value }) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-gray-100 text-gray-700 border border-gray-200 px-1.5 py-0.5 rounded">
      <span className="text-gray-400">{label}:</span> {value}
    </span>
  );
}

function BreakdownRow({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <span className="font-medium">${value.toFixed(2)}</span>
    </div>
  );
}