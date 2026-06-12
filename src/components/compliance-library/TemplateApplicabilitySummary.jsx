import React from 'react';
import { Info } from 'lucide-react';

const PROJECT_TYPE_LABELS = { private: 'Private', public: 'Public', federal_dot: 'Federal / DOT' };
const SOLD_TO_LABELS = { owner: 'Owner', general_contractor: 'General Contractor', subcontractor: 'Subcontractor', supplier: 'Supplier' };
const STAGE_LABELS = { pre_work: 'Pre-Work / Pre-Furnishing', during_project: 'During Project', pre_enforcement: 'Pre-Enforcement', enforcement: 'Enforcement', post_enforcement: 'Post-Enforcement / Closeout' };

export default function TemplateApplicabilitySummary({ stateCode, projectTypes, soldToRoles, category, complianceStage, displayOrder, isRequired }) {
  const hasData = stateCode || projectTypes?.length || soldToRoles?.length || category || complianceStage;

  if (!hasData) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-3 text-xs text-gray-400 text-center">
        Fill in the fields above to see the applicability summary.
      </div>
    );
  }

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
      <div className="flex items-center gap-1.5 mb-2">
        <Info className="w-3.5 h-3.5 text-blue-500" />
        <span className="text-[11px] font-bold text-blue-700">This template will apply when:</span>
      </div>
      <ul className="space-y-1 text-xs text-blue-900">
        {stateCode && (
          <li>• <span className="font-semibold">State:</span> {stateCode === 'ALL' ? 'All States' : stateCode}</li>
        )}
        {projectTypes?.length > 0 && (
          <li>• <span className="font-semibold">Project Type:</span> {projectTypes.map(t => PROJECT_TYPE_LABELS[t] || t).join(', ')}</li>
        )}
        {soldToRoles?.length > 0 && (
          <li>• <span className="font-semibold">Sold-To:</span> {soldToRoles.map(r => SOLD_TO_LABELS[r] || r).join(', ')}</li>
        )}
        {category && (
          <li>• <span className="font-semibold">Category:</span> {category}</li>
        )}
        {complianceStage && (
          <li>• <span className="font-semibold">Stage:</span> {STAGE_LABELS[complianceStage] || complianceStage}</li>
        )}
        {displayOrder != null && displayOrder !== '' && (
          <li>• <span className="font-semibold">Order:</span> {displayOrder}</li>
        )}
        <li>• <span className="font-semibold">Requirement:</span> {isRequired ? 'Required document' : 'Optional document'}</li>
      </ul>
    </div>
  );
}