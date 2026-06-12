import React from 'react';
import { getStatusConfig, CRM_REVIEW_TAGS } from '@/lib/workflowStatuses';

export default function WorkflowStatusBadge({ status, reviewTag, size = 'sm' }) {
  const cfg = getStatusConfig(status);
  const tagCfg = reviewTag ? CRM_REVIEW_TAGS[reviewTag] : null;
  const textSize = size === 'xs' ? 'text-[9px]' : 'text-[10px]';

  // Document Assignment tag shows as a completely different badge style
  if (status === 'pending_crm_review' && reviewTag === 'document_assignment') {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold border bg-cyan-50 text-cyan-800 border-cyan-300 ${textSize}`}>
        📋 Needs Review &amp; Assignment
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border ${cfg.color} ${textSize}`}>
      {cfg.label}
      {tagCfg && (
        <span className={`ml-1 px-1.5 py-0 rounded-full border ${tagCfg.color} text-[8px] font-bold`}>
          {tagCfg.label}
        </span>
      )}
    </span>
  );
}