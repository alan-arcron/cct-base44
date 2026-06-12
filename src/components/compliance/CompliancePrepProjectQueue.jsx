import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { AlertCircle, Clock, ChevronRight, Shield } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';

/**
 * CompliancePrepProjectQueue
 * 
 * Shows projects assigned to the compliance team (workflow_status === 'in_compliance')
 * where the compliance user needs to review documents.
 */
export default function CompliancePrepProjectQueue({ projects }) {
  const navigate = useNavigate();

  const { data: allDeadlines = [] } = useQuery({
    queryKey: ['all-deadlines'],
    queryFn: () => base44.entities.Deadline.list('-due_date', 500),
  });

  const { data: allDocuments = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 500),
  });

  const today = new Date();

  const enriched = projects.map(p => {
    const projectDeadlines = allDeadlines.filter(d => d.project_id === p.id && !['completed', 'waived'].includes(d.status));
    const nextDeadline = projectDeadlines.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
    const daysToDeadline = nextDeadline ? differenceInDays(new Date(nextDeadline.due_date), today) : null;
    const docCount = allDocuments.filter(d => d.project_id === p.id && ['draft', 'ready'].includes(d.status)).length;
    return { ...p, nextDeadline, daysToDeadline, docCount };
  }).sort((a, b) => {
    // Rush items first
    if (a.daysToDeadline !== null && b.daysToDeadline !== null) return a.daysToDeadline - b.daysToDeadline;
    if (a.daysToDeadline !== null) return -1;
    if (b.daysToDeadline !== null) return 1;
    return new Date(b.created_date) - new Date(a.created_date);
  });

  if (enriched.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl py-12 text-center">
        <Shield className="w-8 h-8 text-gray-300 mx-auto mb-3" />
        <p className="text-sm text-gray-400">No files in compliance prep queue</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {enriched.map(p => {
        const isRush = p.daysToDeadline !== null && p.daysToDeadline <= 7;
        const isOverdue = p.daysToDeadline !== null && p.daysToDeadline < 0;
        return (
          <div
            key={p.id}
            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
            className={`bg-white border rounded-xl p-4 cursor-pointer hover:shadow-md transition-all ${
              isOverdue ? 'border-red-300 bg-red-50/30' : isRush ? 'border-amber-300 bg-amber-50/30' : 'border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-sm font-bold text-gray-900 truncate">
                    {p.job_number ? `${p.job_number} — ` : ''}{p.name}
                  </span>
                  {isOverdue && (
                    <span className="text-[10px] font-bold text-red-700 bg-red-100 border border-red-200 px-2 py-0.5 rounded-full">OVERDUE</span>
                  )}
                  {isRush && !isOverdue && (
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full animate-pulse">RUSH</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <span>{p.state}</span>
                  <span>•</span>
                  <span className="capitalize">{p.project_type?.replace(/_/g, ' ') || 'Private'}</span>
                  {p.docCount > 0 && (
                    <>
                      <span>•</span>
                      <span>{p.docCount} doc{p.docCount !== 1 ? 's' : ''}</span>
                    </>
                  )}
                  {p.assigned_compliance_name && (
                    <>
                      <span>•</span>
                      <span>Assigned: {p.assigned_compliance_name}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {p.nextDeadline && (
                  <div className={`text-xs font-medium flex items-center gap-1 ${isOverdue ? 'text-red-600' : isRush ? 'text-amber-600' : 'text-gray-500'}`}>
                    <Clock className="w-3.5 h-3.5" />
                    {isOverdue
                      ? `${Math.abs(p.daysToDeadline)}d overdue`
                      : `${p.daysToDeadline}d to deadline`
                    }
                  </div>
                )}
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}