import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import {
  Mail, FileText, ShieldCheck, ChevronRight, Clock,
  Building2, Eye, Printer, Download, PenTool, Stamp, AlertCircle, CheckCircle2, Package, XCircle, Truck
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { canExecuteProcessing, canCancelProject } from '@/lib/rbac';
import MailingDocViewer from '@/components/mailing/MailingDocViewer';
import CancelMailingDocModal from '@/components/mailing/CancelMailingDocModal';
import AddTrackingModal from '@/components/mailing/AddTrackingModal';
import TrackingStatusBadge from '@/components/mailing/TrackingStatusBadge';
import TrackingDashboardTab from '@/components/mailing/TrackingDashboardTab';
import useCRMScope from '@/hooks/useCRMScope';
import { resolvePostMailingStatus } from '@/lib/postMailingWorkflow';
import { toast } from 'sonner';

// Document types that require manual prep before mailing (recording, wet sig, notary)
const REQUIRES_MANUAL_PREP_TYPES = new Set(['mechanics_lien', 'lien_release', 'bond_claim']);

// What manual steps each type needs
function getProcessingReasons(docType) {
  switch (docType) {
    case 'mechanics_lien':
      return ['Needs Recording', 'Needs Notary'];
    case 'lien_release':
      return ['Needs Recording', 'Needs Wet Signature'];
    case 'bond_claim':
      return ['Needs Recording', 'Needs Notary'];
    default:
      return ['Needs Manual Prep'];
  }
}

// A doc is "ready" (approved, finalized) when status is 'ready'
// Route to Ready for Processing if it needs manual prep
// Route to Mailing if it's standard mail-ready
function classifyDoc(doc) {
  if (doc.status !== 'ready') return null;
  if (REQUIRES_MANUAL_PREP_TYPES.has(doc.type)) return 'processing';
  return 'mailing';
}

function ProcessingReasonTag({ label }) {
  const cfg = {
    'Needs Recording': { color: 'bg-purple-50 text-purple-700 border-purple-200', icon: Building2 },
    'Needs Notary': { color: 'bg-amber-50 text-amber-700 border-amber-200', icon: Stamp },
    'Needs Wet Signature': { color: 'bg-blue-50 text-blue-700 border-blue-200', icon: PenTool },
    'Needs Manual Prep': { color: 'bg-gray-100 text-gray-600 border-gray-200', icon: AlertCircle },
  };
  const c = cfg[label] || cfg['Needs Manual Prep'];
  const Icon = c.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${c.color}`}>
      <Icon className="w-2.5 h-2.5" /> {label}
    </span>
  );
}

async function buildMailingPackage(mailingDocs, projects) {
  // Open a new window with all document PDFs listed for printing
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) { alert('Please allow popups to use bulk print.'); return; }

  const docRows = mailingDocs.map((doc, i) => {
    const project = projects.find(p => p.id === doc.project_id);
    return `
      <tr style="border-bottom:1px solid #e5e7eb">
        <td style="padding:8px 12px;font-weight:600">${i + 1}</td>
        <td style="padding:8px 12px">${doc.title || doc.type}</td>
        <td style="padding:8px 12px">${project?.name || '—'}</td>
        <td style="padding:8px 12px">${project?.state || '—'}</td>
        <td style="padding:8px 12px">${doc.generated_at ? new Date(doc.generated_at).toLocaleDateString() : '—'}</td>
        <td style="padding:8px 12px">${doc.file_url ? `<a href="${doc.file_url}" target="_blank" style="color:#0d9488">Open PDF</a>` : '—'}</td>
      </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <title>Mailing Package — ${new Date().toLocaleDateString()}</title>
  <style>
    body { font-family: Inter, sans-serif; padding: 32px; color: #111827; }
    h1 { font-size: 20px; font-weight: 700; margin-bottom: 4px; }
    p.sub { color: #6b7280; font-size: 13px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #f9fafb; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
    .footer { margin-top: 32px; font-size: 11px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 12px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <h1>📬 Mailing Package</h1>
  <p class="sub">Generated: ${new Date().toLocaleString()} &nbsp;|&nbsp; ${mailingDocs.length} document${mailingDocs.length !== 1 ? 's' : ''}</p>
  <div class="no-print" style="margin-bottom:20px;display:flex;gap:8px">
    <button onclick="window.print()" style="background:#0d9488;color:#fff;border:none;padding:8px 18px;border-radius:6px;font-size:13px;cursor:pointer;font-weight:600">🖨 Print This Page</button>
    <span style="font-size:12px;color:#6b7280;align-self:center">Open each PDF link below to print individual documents.</span>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th><th>Document</th><th>Project</th><th>State</th><th>Date</th><th>File</th>
      </tr>
    </thead>
    <tbody>
      ${docRows}
    </tbody>
  </table>
  <div class="footer">
    CCT Internal — Mailing Queue Package &nbsp;|&nbsp; Do not share externally.
    This manifest lists all documents currently queued for mailing. Open each PDF link to print individually.
    Confirm mailing separately via the Mailing Queue after sending.
  </div>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
}

export default function CRMMailingQueue() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState('mailing');
  const [printLoading, setPrintLoading] = useState(false);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [cancelingDoc, setCancelingDoc] = useState(null);
  const [addTrackingDoc, setAddTrackingDoc] = useState(null);
  const queryClient = useQueryClient();
  const isReadOnly = !canExecuteProcessing(user);
  const canCancel = canCancelProject(user);

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 300),
  });

  const { data: allProjectsRaw = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 200),
  });
  const { scopedProjects } = useCRMScope(allProjectsRaw);
  const projects = scopedProjects;

  const { data: deadlines = [] } = useQuery({
    queryKey: ['all-deadlines'],
    queryFn: () => base44.entities.Deadline.list('-due_date', 200),
  });

  const { data: auditEvents = [] } = useQuery({
    queryKey: ['mailing_audit_events'],
    queryFn: () => base44.entities.AuditEvent.filter({ action: 'MAILING_CANCELED' }),
  });

  const { data: trackers = [] } = useQuery({
    queryKey: ['mailing-trackers'],
    queryFn: () => base44.entities.MailingTracker.list('-created_date', 500),
  });


  // History: mailed docs + canceled docs from audit log
  const mailedHistory = documents.filter(d => d.notes?.startsWith('Mailing:') && d.status === 'sent');
  const canceledHistory = auditEvents.filter(e => e.action === 'MAILING_CANCELED');

  // Only include documents whose project is in the 'ready_to_mail' workflow stage
  const readyToMailProjectIds = new Set(projects.filter(p => p.workflow_status === 'ready_to_mail').map(p => p.id));

  // Classify docs — only from ready_to_mail projects, and only docs created via the approval flow
  // (identified by notes starting with 'Mailing:' set in DocumentPreviewModal.doSubmit)
  const isApprovalDoc = (d) => d.notes?.startsWith('Mailing:');
  const processingDocs = documents.filter(d => readyToMailProjectIds.has(d.project_id) && isApprovalDoc(d) && classifyDoc(d) === 'processing');
  const mailingDocs = documents
    .filter(d => readyToMailProjectIds.has(d.project_id) && isApprovalDoc(d) && classifyDoc(d) === 'mailing')
    .sort((a, b) => {
      // Sort by nearest deadline first, then by generation date
      const da = deadlines.find(dl => dl.project_id === a.project_id && dl.status !== 'completed');
      const db = deadlines.find(dl => dl.project_id === b.project_id && dl.status !== 'completed');
      if (da && db) return new Date(da.due_date) - new Date(db.due_date);
      if (da) return -1;
      if (db) return 1;
      return new Date(a.generated_at || 0) - new Date(b.generated_at || 0);
    });

  // Recording: already sent/served/being-recorded documents of recording types
  const recordingDocs = documents.filter(d =>
    ['sent', 'served', 'recorded'].includes(d.status) &&
    ['mechanics_lien', 'bond_claim', 'lien_release'].includes(d.type)
  );

  const handleMarkMailed = async (doc) => {
    const mailedAt = new Date().toISOString();
    const project = projects.find(p => p.id === doc.project_id);

    // 1. Update document status
    await base44.entities.Document.update(doc.id, { status: 'sent', served_at: mailedAt });

    // 2. Audit: document mailed
    await base44.entities.AuditEvent.create({
      entity_type: 'Document',
      entity_id: doc.id,
      action: 'DOCUMENT_MAILED',
      user_email: user?.email || 'unknown',
      details: `Document "${doc.title}" marked as mailed by ${user?.full_name || user?.email}`,
    });

    // 3. Resolve next workflow status based on remaining compliance work
    let newWorkflowStatus = 'client_document_creation';
    let statusReason = 'Returned to Client Document Creation (default).';

    if (project) {
      // Fetch project parties to evaluate applicable compliance docs
      const projectParties = await base44.entities.ProjectParty.filter({ project_id: project.id }).catch(() => []);
      const allProjectDocs = documents.filter(d => d.project_id === project.id);
      // Include the doc we just marked as sent
      const updatedDocs = allProjectDocs.map(d => d.id === doc.id ? { ...d, status: 'sent' } : d);

      const result = resolvePostMailingStatus({
        project,
        mailedDoc: doc,
        allProjectDocs: updatedDocs,
        projectParties,
      });
      newWorkflowStatus = result.status;
      statusReason = result.reason;
    }

    await base44.entities.Project.update(doc.project_id, {
      workflow_status: newWorkflowStatus,
      ...(newWorkflowStatus === 'completed' ? { status: 'completed' } : {}),
    });

    // 4. Audit: workflow transition with reason
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: doc.project_id,
      action: 'POST_MAILING_STATUS_CHANGE',
      user_email: user?.email || 'unknown',
      organization_id: project?.organization_id,
      details: statusReason,
    });

    toast.success(newWorkflowStatus === 'completed' ? 'Document mailed — file marked Completed.' : 'Document marked as mailed.');
    queryClient.invalidateQueries({ queryKey: ['documents'] });
    queryClient.invalidateQueries({ queryKey: ['all-projects'] });
    setViewingDoc(null);
  };

  const handlePrintAll = async () => {
    setPrintLoading(true);
    await buildMailingPackage(mailingDocs, projects);
    setPrintLoading(false);
  };

  const getProjectDeadline = (projectId) => {
    const upcoming = deadlines
      .filter(d => d.project_id === projectId && d.status !== 'completed' && d.due_date)
      .sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
    return upcoming[0] || null;
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            {isReadOnly ? 'Mailing Queue (View Only)' : 'Mailing Queue'}
          </h1>
          <p className="text-xs text-gray-400">Document processing, mailing, and recording workflow</p>
        </div>
        <div className="flex items-center gap-3">
          {isReadOnly && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-gray-50 text-gray-600 border-gray-200">
              <Eye className="w-3 h-3 mr-1.5" /> View Only
            </span>
          )}
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-blue-50 text-blue-700 border-blue-200">
            <Mail className="w-3 h-3 mr-1.5" /> {mailingDocs.length} Ready to Mail
          </span>
        </div>
      </div>

      <div className="p-8 max-w-[1400px]">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="mailing">
              <Mail className="w-3.5 h-3.5 mr-1.5" /> Mailing ({mailingDocs.length})
            </TabsTrigger>
            <TabsTrigger value="tracking">
              <Truck className="w-3.5 h-3.5 mr-1.5" /> Tracking ({trackers.length})
            </TabsTrigger>
            <TabsTrigger value="history">
              History ({mailedHistory.length + canceledHistory.length})
            </TabsTrigger>
          </TabsList>

          {/* ── MAILING TAB ── */}
          <TabsContent value="mailing">
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 bg-blue-50 border-b border-blue-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-blue-900">Queued for Mailing</h3>
                  <p className="text-xs text-blue-600 mt-0.5">
                    Approved documents with no remaining prep steps — ready to send
                  </p>
                </div>
                {mailingDocs.length > 0 && !isReadOnly && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={handlePrintAll}
                      disabled={printLoading}
                      className="bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5"
                    >
                      <Package className="w-3.5 h-3.5" />
                      {printLoading ? 'Generating...' : 'Download Mailing Package'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handlePrintAll}
                      disabled={printLoading}
                      className="border-blue-300 text-blue-700 hover:bg-blue-50 flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print All
                    </Button>
                  </div>
                )}
              </div>

              {mailingDocs.length === 0 ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-gray-500">No documents queued for mailing</p>
                  <p className="text-xs text-gray-400 mt-1">Approved standard notices will appear here</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {mailingDocs.map((doc, idx) => {
                    const project = projects.find(p => p.id === doc.project_id);
                    const deadline = getProjectDeadline(doc.project_id);
                    const daysLeft = deadline
                      ? Math.ceil((new Date(deadline.due_date) - new Date()) / (1000 * 60 * 60 * 24))
                      : null;
                    return (
                      <div
                        key={doc.id}
                        className="px-5 py-4 hover:bg-gray-50 transition-colors cursor-pointer"
                        onClick={() => setViewingDoc(doc)}
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0 text-xs font-bold text-blue-600">
                            {idx + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h3 className="text-sm font-bold text-gray-900">{doc.title || doc.type?.replace(/_/g, ' ')}</h3>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold border border-blue-200">
                                {doc.type?.replace(/_/g, ' ')}
                              </span>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[10px] font-semibold border border-green-200">
                                Ready to Mail
                              </span>
                            </div>
                            {project && (
                              <p className="text-xs text-gray-500 mb-1.5">{project.name} · {project.state}</p>
                            )}
                            <div className="flex items-center gap-3 text-[10px] text-gray-400 flex-wrap">
                              {doc.generated_at && (
                                <span>Approved: {format(new Date(doc.generated_at), 'MMM d, yyyy')}</span>
                              )}
                              {daysLeft !== null && (
                                <span className={`font-semibold ${daysLeft <= 3 ? 'text-red-600' : daysLeft <= 7 ? 'text-amber-600' : 'text-gray-500'}`}>
                                  Deadline: {daysLeft}d — {format(new Date(deadline.due_date), 'MMM d')}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                            <Button size="sm" variant="outline" onClick={() => setViewingDoc(doc)}>
                              <FileText className="w-3.5 h-3.5 mr-1" /> View Doc
                            </Button>
                            {doc.file_url && (
                              <Button size="sm" variant="outline" onClick={() => { const w = window.open(doc.file_url, '_blank'); w?.focus(); }}>
                                <Printer className="w-3.5 h-3.5 mr-1" /> Print
                              </Button>
                            )}
                            {canCancel && (
                              <Button size="sm" variant="outline" onClick={() => setCancelingDoc(doc)}
                                className="border-red-200 text-red-600 hover:bg-red-50">
                                <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── TRACKING TAB ── */}
          <TabsContent value="tracking">
            <TrackingDashboardTab projects={projects} documents={documents} />
          </TabsContent>

          {/* ── HISTORY TAB ── */}
          <TabsContent value="history">
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 bg-gray-50 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-800">Mailing History</h3>
                <p className="text-xs text-gray-500 mt-0.5">All previously queued documents — mailed or canceled</p>
              </div>
              {mailedHistory.length === 0 && canceledHistory.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-semibold text-gray-500">No history yet</p>
                  <p className="text-xs text-gray-400 mt-1">Mailed and canceled documents will appear here</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {mailedHistory.map(doc => {
                    const project = projects.find(p => p.id === doc.project_id);
                    const docTracker = trackers.find(t => t.document_id === doc.id);
                    return (
                      <div key={doc.id} className="px-5 py-4 flex items-center gap-4">
                        <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900">{doc.title || doc.type?.replace(/_/g, ' ')}</p>
                          {project && <p className="text-xs text-gray-500">{project.name} · {project.state}</p>}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          {docTracker ? (
                            <TrackingStatusBadge status={docTracker.status} size="md" />
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
                              <CheckCircle2 className="w-3 h-3" /> Mailed
                            </span>
                          )}
                          {doc.served_at && <span className="text-xs text-gray-400">{format(new Date(doc.served_at), 'MMM d, yyyy')}</span>}
                          {!docTracker && !isReadOnly && (
                            <Button size="sm" variant="outline" onClick={() => setAddTrackingDoc(doc)} className="h-7 text-xs gap-1">
                              <Truck className="w-3 h-3" /> Add Tracking
                            </Button>
                          )}
                          {doc.file_url && (
                            <Button size="sm" variant="outline" onClick={() => window.open(doc.file_url, '_blank')} className="h-7 text-xs">
                              <FileText className="w-3 h-3 mr-1" /> View PDF
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {canceledHistory.map(event => {
                    const project = projects.find(p => p.id === event.entity_id);
                    const docTitle = event.details?.match(/document: "([^"]+)"/)?.[1] || 'Unknown Document';
                    return (
                      <div key={event.id} className="px-5 py-4 flex items-center gap-4">
                        <div className="w-2 h-2 rounded-full bg-red-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900">{docTitle}</p>
                          {project && <p className="text-xs text-gray-500">{project.name} · {project.state}</p>}
                          {event.details?.match(/Reason: (.+)/)?.[1] && (
                            <p className="text-xs text-gray-400 mt-0.5">Reason: {event.details.match(/Reason: (.+)/)[1]}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                            <XCircle className="w-3 h-3" /> Canceled
                          </span>
                          {event.created_date && <span className="text-xs text-gray-400">{format(new Date(event.created_date), 'MMM d, yyyy')}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

        </Tabs>
      </div>

      {/* Cancel mailing doc modal */}
      {cancelingDoc && (
        <CancelMailingDocModal
          doc={cancelingDoc}
          project={projects.find(p => p.id === cancelingDoc.project_id)}
          currentUser={user}
          onClose={() => setCancelingDoc(null)}
          onDone={() => { setCancelingDoc(null); queryClient.invalidateQueries({ queryKey: ['documents'] }); }}
        />
      )}

      {addTrackingDoc && (
        <AddTrackingModal
          doc={addTrackingDoc}
          project={projects.find(p => p.id === addTrackingDoc.project_id)}
          currentUser={user}
          onClose={() => setAddTrackingDoc(null)}
          onSaved={() => { setAddTrackingDoc(null); queryClient.invalidateQueries({ queryKey: ['mailing-trackers'] }); }}
        />
      )}

      {/* Document viewer modal */}
      {viewingDoc && (
        <MailingDocViewer
          doc={viewingDoc}
          project={projects.find(p => p.id === viewingDoc.project_id)}
          onClose={() => setViewingDoc(null)}
          onMarkMailed={handleMarkMailed}
          onCancel={canCancel ? () => { setCancelingDoc(viewingDoc); setViewingDoc(null); } : undefined}
        />
      )}
    </div>
  );
}