import React, { useState, useMemo } from 'react';
import { Archive, ChevronRight, Search } from 'lucide-react';
import { format } from 'date-fns';
import { createPageUrl } from '@/utils';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';
import { Input } from '@/components/ui/input';

const WORKFLOW_LABELS = {
  pending_crm_review: 'Pending CRM Review',
  ready_for_compliance: 'Ready for Compliance',
  client_document_creation: 'Document Creation',
  ready_to_mail: 'Ready to Mail',
  in_compliance: 'In Compliance',
  pending_client_review: 'Client Review',
  compliance_post_signature: 'Post-Signature',
  submitted_for_recording: 'Recording',
  recording_complete: 'Recorded',
  completed: 'Completed',
};

const WORKFLOW_COLORS = {
  pending_crm_review: 'bg-orange-50 text-orange-700 border-orange-200',
  ready_for_compliance: 'bg-teal-50 text-teal-700 border-teal-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
};

export default function CompletedFilesSection({ projects, navigate, allProjectParties, allParties }) {
  const [search, setSearch] = useState('');

  const enriched = useMemo(() => {
    return projects.map(p => {
      const pp = allProjectParties.find(x => x.project_id === p.id && x.is_primary_customer);
      const primaryCustomer = pp ? allParties.find(x => x.id === pp.party_id) : null;
      return { ...p, primaryCustomer };
    });
  }, [projects, allProjectParties, allParties]);

  const filtered = useMemo(() => {
    if (!search.trim()) return enriched;
    const q = search.toLowerCase();
    return enriched.filter(p =>
      p.job_number?.toLowerCase().includes(q) ||
      p.name?.toLowerCase().includes(q) ||
      p.primaryCustomer?.company_name?.toLowerCase().includes(q)
    );
  }, [enriched, search]);

  if (projects.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
        <Archive className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-base font-semibold text-gray-600">No completed files yet</p>
        <p className="text-sm text-gray-400 mt-1">Files will appear here once research is marked complete</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search completed files..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="bg-gray-50 border-b border-gray-200 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-gray-500" />
            <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wide">Completed Research</h3>
          </div>
          <span className="text-xs font-semibold text-gray-500">{filtered.length} file{filtered.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="divide-y divide-gray-50">
          {filtered.map(p => {
            const statusColor = WORKFLOW_COLORS[p.workflow_status] || 'bg-gray-50 text-gray-600 border-gray-200';
            const statusLabel = WORKFLOW_LABELS[p.workflow_status] || p.workflow_status;

            return (
              <div key={p.id} className="px-5 py-4 hover:bg-gray-50 transition-colors border-l-4 border-l-gray-300">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <ProjectTitle
                        jobNumber={p.job_number}
                        projectName={p.name}
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                        size="md"
                      />
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${statusColor}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <div>
                        <span className="text-gray-400">Customer:</span>{' '}
                        <span className="text-gray-700 font-medium">{p.primaryCustomer?.company_name || '—'}</span>
                      </div>
                      <div>
                        <span className="text-gray-400">State:</span>{' '}
                        <span className="text-gray-700 font-medium">{p.state || '—'}</span>
                      </div>
                      <div>
                        <span className="text-gray-400">Type:</span>{' '}
                        <span className="text-gray-700 font-medium capitalize">{p.project_type || 'Private'}</span>
                      </div>
                      {p.updated_date && (
                        <div>
                          <span className="text-gray-400">Completed:</span>{' '}
                          <span className="text-gray-700 font-medium">{format(new Date(p.updated_date), 'MMM d, yyyy')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                    className="text-xs px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium flex items-center gap-1 flex-shrink-0"
                  >
                    View <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}