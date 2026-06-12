import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { FileCheck, CheckCircle2, ChevronRight, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import useCRMScope from '@/hooks/useCRMScope';

export default function CRMApprovals() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState(null);

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['audit_events'],
    queryFn: () => base44.entities.AuditEvent.list('-created_date', 500),
  });

  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });

  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { scopedProjects } = useCRMScope(allProjects);
  const projects = scopedProjects;

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
  });

  // Files (projects) awaiting CRM approval
  const pendingApprovals = projects.filter(p => p.workflow_status === 'pending_crm_review');

  const handleApprove = async (file) => {
    setActionLoading(file.id);
    await base44.entities.Project.update(file.id, { workflow_status: 'client_document_creation' });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: file.id,
      action: 'CRM_APPROVED_FOR_PROCESSING',
      user_email: currentUser?.email || 'unknown',
      details: `File "${file.name}" approved by CRM and moved to Document Creation`,
      organization_id: file.organization_id,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setActionLoading(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Approvals</h1>
          <p className="text-xs text-gray-400">Documents awaiting CRM approval before mailing</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-orange-50 text-orange-700 border-orange-200">
        <FileCheck className="w-3 h-3 mr-1.5" /> {pendingApprovals.length} Files Pending
        </span>
      </div>

      <div className="p-8 max-w-[1200px]">
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-orange-50 border-b border-orange-100">
            <h3 className="text-sm font-semibold text-orange-900">Files Awaiting CRM Review</h3>
          </div>
          {pendingApprovals.length === 0 ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-gray-600">All caught up!</p>
              <p className="text-xs text-gray-400 mt-1">No documents pending your approval</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {pendingApprovals.map(file => {
                const org = organizations.find(o => o.id === file.organization_id);
                return (
                  <div key={file.id} className="px-5 py-5 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0">
                        <FileCheck className="w-5 h-5 text-orange-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-gray-900 mb-1">{file.name}</h3>
                        {file.job_number && (
                          <p className="text-xs text-gray-500 font-mono mb-1">{file.job_number}</p>
                        )}
                        {org && (
                          <p className="text-xs text-teal-600 font-medium mb-2">{org.name}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium capitalize">
                            {file.project_type || 'private'}
                          </span>
                          {file.assigned_researcher_name && (
                            <div className="flex items-center gap-1 text-gray-400">
                              <span>Researcher: {file.assigned_researcher_name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(createPageUrl(`ProjectProfile?id=${file.id}`))}
                        >
                          View File <ChevronRight className="w-3.5 h-3.5 ml-1" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}