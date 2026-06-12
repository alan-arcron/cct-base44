import React, { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { AlertTriangle, CheckCircle2, RefreshCw, ArrowRight, User, Clock } from 'lucide-react';
import { ProjectTitle } from '@/components/shared/FileNumberBadge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import useCRMScope from '@/hooks/useCRMScope';

export default function CRMEscalations() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [resolvingEscalation, setResolvingEscalation] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [returningEscalation, setReturningEscalation] = useState(null);
  const [returnNotes, setReturnNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  const { data: allProjects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });

  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['escalation-events'],
    queryFn: () => base44.entities.AuditEvent.filter({ action: 'ESCALATED_TO_CRM' }),
  });

  const { scopedProjects } = useCRMScope(allProjects);
  const projects = scopedProjects;

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
  });

  // ESCALATIONS: agency role manually pushed the file to CRM with a review note (ESCALATED_TO_CRM audit event)
  const escalatedProjectIds = new Set(auditEvents.map(e => e.entity_id));
  const escalatedProjects = projects.filter(p =>
    escalatedProjectIds.has(p.id) && p.workflow_status !== 'pending_crm_review'
  );

  // PENDING CRM REVIEW: file work is complete and CRM must review for accuracy/completion
  const pendingCRMReviewProjects = projects.filter(p => p.workflow_status === 'pending_crm_review');

  const getEscalationDetails = (projectId) => {
    const escalationEvent = auditEvents
      .filter(e => e.entity_id === projectId)
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0];
    
    return escalationEvent || null;
  };

  const handleComplete = async (project) => {
    setActionLoading(project.id + '_resolve');
    // Determine next step: pending_crm_review projects move to ready_for_compliance;
    // research-stage projects move to pending_crm_review → ready_for_compliance
    const nextStatus = 'ready_for_compliance';
    await base44.entities.Project.update(project.id, { workflow_status: nextStatus, crm_review_tag: null, crm_review_reason: null });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'CRM_REVIEW_COMPLETED',
      user_email: currentUser?.email || 'unknown',
      details: `CRM review completed${resolutionNotes ? `: ${resolutionNotes}` : ''}. Project moved to Ready for Compliance.`,
      organization_id: project.organization_id,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    queryClient.invalidateQueries({ queryKey: ['escalation-events'] });
    setResolvingEscalation(null);
    setResolutionNotes('');
    setActionLoading(null);
  };

  const handleReturn = async (project) => {
    setActionLoading(project.id + '_return');
    // Return to the status the project was in before CRM review, or fall back to in_research
    const returnStatus = project.pre_review_status || 'in_research';
    await base44.entities.Project.update(project.id, { workflow_status: returnStatus, crm_review_tag: null, crm_review_reason: null });
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'RETURNED_TO_RESEARCH',
      user_email: currentUser?.email || 'unknown',
      details: `Returned to research by CRM${returnNotes ? `: ${returnNotes}` : ' for revision'}`,
      organization_id: project.organization_id,
    });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    queryClient.invalidateQueries({ queryKey: ['escalation-events'] });
    setReturningEscalation(null);
    setReturnNotes('');
    setActionLoading(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">CRM Queue</h1>
          <p className="text-xs text-gray-400">Escalations from your team · Files ready for CRM review</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-red-50 text-red-700 border-red-200">
            <AlertTriangle className="w-3 h-3 mr-1.5" /> {escalatedProjects.length} Escalation{escalatedProjects.length !== 1 ? 's' : ''}
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-orange-50 text-orange-700 border-orange-200">
            <CheckCircle2 className="w-3 h-3 mr-1.5" /> {pendingCRMReviewProjects.length} Pending Review
          </span>
        </div>
      </div>

      <div className="p-8 max-w-[1200px] space-y-6">

        {/* ── Section 1: Escalations ─── */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-red-50 border-b border-red-100">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-red-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Escalations
                  <span className="ml-1 text-xs font-bold bg-red-200 text-red-800 rounded-full px-2 py-0.5">{escalatedProjects.length}</span>
                </h3>
                <p className="text-xs text-red-700 mt-0.5">An agency team member manually flagged this file for CRM attention and provided a review note.</p>
              </div>
            </div>
          </div>
          {escalatedProjects.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-7 h-7 text-green-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No active escalations</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {escalatedProjects.map(project => {
                const escalation = getEscalationDetails(project.id);
                return (
                  <div key={project.id} className="px-5 py-5 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                        <AlertTriangle className="w-5 h-5 text-red-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <ProjectTitle
                            jobNumber={project.job_number}
                            projectName={project.name}
                            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                          />
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">Escalated by Team</span>
                        </div>
                        {escalation && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3">
                            <p className="text-xs font-semibold text-amber-900 mb-1">Review Note from {escalation.user_email}:</p>
                            <p className="text-sm text-amber-800">{escalation.details || 'No reason provided'}</p>
                          </div>
                        )}
                        <div className="flex items-center gap-4 text-xs text-gray-400">
                          {escalation?.created_date && (
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{format(new Date(escalation.created_date), 'MMM d, yyyy h:mm a')}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button size="sm" variant="outline" onClick={() => setReturningEscalation(project)}
                          disabled={actionLoading === project.id + '_return'}
                          className="text-orange-600 border-orange-200 hover:bg-orange-50">
                          <RefreshCw className="w-3.5 h-3.5 mr-1" />
                          {actionLoading === project.id + '_return' ? '...' : 'Return to Team'}
                        </Button>
                        <Button size="sm" onClick={() => setResolvingEscalation(project)}
                          className="bg-green-600 hover:bg-green-700">
                          <ArrowRight className="w-3.5 h-3.5 mr-1" /> Resolve
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Section 2: Pending CRM Review ─── */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-orange-50 border-b border-orange-100">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-orange-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Pending CRM Review
                  <span className="ml-1 text-xs font-bold bg-orange-200 text-orange-800 rounded-full px-2 py-0.5">{pendingCRMReviewProjects.length}</span>
                </h3>
                <p className="text-xs text-orange-700 mt-0.5">File work is complete. CRM must review for accuracy and completeness before advancing.</p>
              </div>
            </div>
          </div>
          {pendingCRMReviewProjects.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-7 h-7 text-green-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No files pending CRM review</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {pendingCRMReviewProjects.map(project => {
                const org = organizations.find(o => o.id === project.organization_id);
                return (
                  <div key={project.id} className="px-5 py-5 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0">
                        <CheckCircle2 className="w-5 h-5 text-orange-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <ProjectTitle
                            jobNumber={project.job_number}
                            projectName={project.name}
                            onClick={() => navigate(createPageUrl(`ProjectProfile?id=${project.id}`))}
                          />
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200">Ready for CRM Review</span>
                        </div>
                        {org && <p className="text-xs text-teal-600 font-medium">{org.name}</p>}
                        {project.crm_review_reason && (
                          <p className="text-xs text-gray-500 mt-1">{project.crm_review_reason}</p>
                        )}
                        <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                          <span>{project.state}</span>
                          {project.assigned_researcher_name && <><span>·</span><span>Researcher: {project.assigned_researcher_name}</span></>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button size="sm" variant="outline" onClick={() => setReturningEscalation(project)}
                          disabled={actionLoading === project.id + '_return'}
                          className="text-orange-600 border-orange-200 hover:bg-orange-50">
                          <RefreshCw className="w-3.5 h-3.5 mr-1" />
                          {actionLoading === project.id + '_return' ? '...' : 'Return'}
                        </Button>
                        <Button size="sm" onClick={() => setResolvingEscalation(project)}
                          className="bg-green-600 hover:bg-green-700">
                          <ArrowRight className="w-3.5 h-3.5 mr-1" /> Approve & Advance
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

      {/* Return to Research Dialog */}
      {returningEscalation && (
        <Dialog open={!!returningEscalation} onOpenChange={() => { setReturningEscalation(null); setReturnNotes(''); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Return to Research</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <div className="mb-2">
                  <ProjectTitle jobNumber={returningEscalation.job_number} projectName={returningEscalation.name} size="sm" />
                </div>
                <p className="text-xs text-gray-500">
                  Return this project to the research team for revision. A note is required so the researcher knows what needs to be addressed.
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">Return Notes <span className="text-red-500">*</span></label>
                <Textarea
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  placeholder="Describe what needs to be corrected or addressed by the researcher..."
                  rows={4}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => { setReturningEscalation(null); setReturnNotes(''); }}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => handleReturn(returningEscalation)}
                  disabled={actionLoading === returningEscalation.id + '_return' || !returnNotes.trim()}
                  className="flex-1 bg-orange-600 hover:bg-orange-700"
                >
                  {actionLoading === returningEscalation.id + '_return' ? 'Returning...' : 'Return to Research'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Complete (advance) Dialog */}
      {resolvingEscalation && (
        <Dialog open={!!resolvingEscalation} onOpenChange={() => { setResolvingEscalation(null); setResolutionNotes(''); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Complete CRM Review</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <div className="mb-2">
                  <ProjectTitle jobNumber={resolvingEscalation.job_number} projectName={resolvingEscalation.name} size="sm" />
                </div>
                <p className="text-xs text-gray-500">
                  Complete this CRM review and advance the project to <strong>Ready for Compliance</strong>.
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">Notes (Optional)</label>
                <Textarea
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Add any notes about the outcome of this review..."
                  rows={4}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => { setResolvingEscalation(null); setResolutionNotes(''); }}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => handleComplete(resolvingEscalation)}
                  disabled={actionLoading === resolvingEscalation.id + '_resolve'}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {actionLoading === resolvingEscalation.id + '_resolve' ? 'Completing...' : 'Complete & Advance'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}