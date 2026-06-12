import React, { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import {
  FileCheck, Clock, CheckCircle2, Mail, XCircle, 
  AlertTriangle, ChevronRight, Send, Upload
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { Button } from '@/components/ui/button';

export default function DashboardCompliance() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();

  const { data: allProcessingRequests = [] } = useQuery({ 
    queryKey: ['processing_requests'], 
    queryFn: () => base44.entities.ProcessingRequest.list('-created_date', 300) 
  });
  
  const { data: allProjects = [] } = useQuery({ 
    queryKey: ['all-projects'], 
    queryFn: () => base44.entities.Project.list('-created_date', 300) 
  });

  const { data: allDocuments = [] } = useQuery({ 
    queryKey: ['documents'], 
    queryFn: () => base44.entities.Document.list('-created_date', 300) 
  });

  const { data: allDeadlines = [] } = useQuery({ 
    queryKey: ['all-deadlines'], 
    queryFn: () => base44.entities.Deadline.list('-due_date', 300) 
  });

  // Assigned to me (projects routed to compliance via Document Assignment)
  const myComplianceProjects = allProjects.filter(p =>
    p.workflow_status === 'in_compliance' && p.assigned_compliance_email === user?.email
  );

  // PHASE 1 — PREP
  const prepQueue = allProcessingRequests.filter(r => r.status === 'in_compliance_prep');
  const waitingClient = allProcessingRequests.filter(r => r.status === 'waiting_client_approval');
  const revisionRequested = allProcessingRequests.filter(r => r.status === 'revision_requested');

  // PHASE 2 — EXECUTION
  const readyExecution = allProcessingRequests.filter(r => r.status === 'approved_for_execution');
  const inExecution = allProcessingRequests.filter(r => 
    ['mailed_to_county', 'submitted_simplifile', 'submitted_efile', 'submitted_for_service'].includes(r.status)
  );
  const rejected = allProcessingRequests.filter(r => r.status === 'rejected');
  const completed = allProcessingRequests.filter(r => r.status === 'recorded_completed');

  // Rush items (deadline within 7 days)
  const today = new Date();
  const rushItems = allProcessingRequests.filter(req => {
    const project = allProjects.find(p => p.id === req.project_id);
    if (!project) return false;
    const projectDeadlines = allDeadlines.filter(d => d.project_id === project.id && d.status !== 'completed');
    const nextDeadline = projectDeadlines.sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];
    if (!nextDeadline) return false;
    const daysLeft = differenceInDays(new Date(nextDeadline.due_date), today);
    return daysLeft <= 7 && daysLeft >= 0;
  }).length;

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Compliance Dashboard</h1>
          <p className="text-xs text-gray-400">Two-phase workflow: Preparation & Execution</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-amber-50 text-amber-700 border-amber-200">
          Compliance Team
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Rush Items (≤7 days)', value: rushItems, color: 'bg-red-50 border-red-200 text-red-700', icon: AlertTriangle },
            { label: 'Compliance Prep', value: myComplianceProjects.length + prepQueue.length + revisionRequested.length, color: 'bg-blue-50 border-blue-200 text-blue-700', icon: FileCheck },
            { label: 'Awaiting Client', value: waitingClient.length, color: 'bg-orange-50 border-orange-200 text-orange-700', icon: Clock },
            { label: 'Ready to Execute', value: readyExecution.length, color: 'bg-green-50 border-green-200 text-green-700', icon: CheckCircle2 },
          ].map(s => (
            <div key={s.label} className={`${s.color} border rounded-xl p-5 cursor-pointer hover:shadow-md transition-all`}>
              <div className="flex items-center gap-2 mb-2">
                <s.icon className="w-4 h-4" />
                <p className="text-xs font-medium uppercase tracking-wide">{s.label}</p>
              </div>
              <p className="text-2xl font-bold">{s.value}</p>
            </div>
          ))}
        </div>

        {/* Assigned to Me */}
        {myComplianceProjects.length > 0 && (
          <div className="bg-white border border-cyan-200 rounded-xl overflow-hidden mb-6">
            <div className="bg-cyan-50 border-b border-cyan-100 px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-cyan-800 uppercase tracking-wide flex items-center gap-2">
                <FileCheck className="w-4 h-4" /> Assigned to Me
              </h3>
              <span className="text-xs font-bold text-cyan-700 bg-cyan-100 px-2 py-0.5 rounded-full">{myComplianceProjects.length}</span>
            </div>
            <div className="divide-y divide-gray-50">
              {myComplianceProjects.map(p => (
                <div
                  key={p.id}
                  className="px-5 py-3 hover:bg-cyan-50/40 cursor-pointer flex items-center justify-between transition-colors"
                  onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{p.job_number ? `${p.job_number} — ` : ''}{p.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{p.state} · {p.project_type?.replace(/_/g, ' ') || 'Private'}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Two-Phase Workflow Widgets */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* PHASE 1 — PREP */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="bg-blue-50 border-b border-blue-100 px-5 py-4">
              <h3 className="text-sm font-bold text-blue-700 uppercase tracking-wide flex items-center gap-2">
                <FileCheck className="w-4 h-4" /> Phase 1: Compliance Prep
              </h3>
            </div>
            <div className="p-5 space-y-3">
              <QueueSummaryRow 
                label="Compliance Prep Queue" 
                count={myComplianceProjects.length} 
                icon={FileCheck}
                color="text-cyan-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
              <QueueSummaryRow 
                label="Processing Prep" 
                count={prepQueue.length} 
                icon={FileCheck}
                color="text-blue-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
              <QueueSummaryRow 
                label="Revision Requested" 
                count={revisionRequested.length} 
                icon={AlertTriangle}
                color="text-amber-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
              <QueueSummaryRow 
                label="Waiting on Client" 
                count={waitingClient.length} 
                icon={Clock}
                color="text-orange-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
            </div>
          </div>

          {/* PHASE 2 — EXECUTION */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="bg-green-50 border-b border-green-100 px-5 py-4">
              <h3 className="text-sm font-bold text-green-700 uppercase tracking-wide flex items-center gap-2">
                <Send className="w-4 h-4" /> Phase 2: Execution
              </h3>
            </div>
            <div className="p-5 space-y-3">
              <QueueSummaryRow 
                label="Ready for Execution" 
                count={readyExecution.length} 
                icon={CheckCircle2}
                color="text-green-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
              <QueueSummaryRow 
                label="In Processing" 
                count={inExecution.length} 
                icon={Mail}
                color="text-blue-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
              <QueueSummaryRow 
                label="Rejected" 
                count={rejected.length} 
                icon={XCircle}
                color="text-red-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
              <QueueSummaryRow 
                label="Completed" 
                count={completed.length} 
                icon={Upload}
                color="text-gray-600"
                onClick={() => navigate(createPageUrl('ComplianceProcessing'))}
              />
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700">Recent Activity</h3>
            <Button size="sm" variant="ghost" onClick={() => navigate(createPageUrl('ComplianceProcessing'))}>
              View All Queues <ChevronRight className="w-3 h-3 ml-1" />
            </Button>
          </div>
          <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
            {allProcessingRequests
              .sort((a, b) => new Date(b.updated_date || b.created_date) - new Date(a.updated_date || a.created_date))
              .slice(0, 10)
              .map(req => {
                const project = allProjects.find(p => p.id === req.project_id);
                const doc = allDocuments.find(d => d.id === req.document_id);
                return (
                  <div key={req.id} className="px-5 py-3 hover:bg-gray-50 cursor-pointer" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${req.project_id}`))}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-900">{project?.name || 'Unknown Project'}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {doc?.type?.replace(/_/g, ' ').toUpperCase() || 'Document'} · {req.status?.replace(/_/g, ' ')}
                        </p>
                      </div>
                      <span className="text-[10px] text-gray-400">{format(new Date(req.updated_date || req.created_date), 'MMM d, h:mm a')}</span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}

function QueueSummaryRow({ label, count, icon: Icon, color, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between p-3 rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all"
    >
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm font-medium text-gray-700">{label}</span>
      </div>
      <span className={`text-sm font-bold ${color}`}>{count}</span>
    </button>
  );
}