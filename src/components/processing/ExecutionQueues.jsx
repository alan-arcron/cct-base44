import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, CheckCircle, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';

export default function ExecutionQueues({ requests, type }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [executionStatus, setExecutionStatus] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectFile, setRejectFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const { data: projects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 500),
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 500),
  });

  const executeActionMutation = useMutation({
    mutationFn: async ({ requestId, action, data }) => {
      await base44.entities.ProcessingRequest.update(requestId, data);

      await base44.entities.AuditEvent.create({
        entity_type: 'ProcessingRequest',
        entity_id: requestId,
        action: action.toUpperCase(),
        details: `Execution action: ${action}`,
        user_email: (await base44.auth.me()).email,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ready_execution_queue'] });
      queryClient.invalidateQueries({ queryKey: ['in_execution_queue'] });
      queryClient.invalidateQueries({ queryKey: ['rejected_queue'] });
      setSelectedRequest(null);
      resetForm();
    },
  });

  const resetForm = () => {
    setExecutionStatus('');
    setProofFile(null);
    setRejectReason('');
    setRejectFile(null);
  };

  const handleFileUpload = async (file, fieldName) => {
    if (!file) return null;
    
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return file_url;
    } finally {
      setUploading(false);
    }
  };

  const handleExecute = async () => {
    let proofUrl = null;
    if (proofFile) {
      proofUrl = await handleFileUpload(proofFile, 'proof');
    }

    const updateData = { status: executionStatus };
    if (proofUrl) {
      if (executionStatus === 'mailed_to_county') {
        updateData.proof_of_mailing_url = proofUrl;
      } else if (executionStatus === 'recorded_completed') {
        updateData.proof_of_recording_url = proofUrl;
        updateData.completed_date = new Date().toISOString();
      } else if (executionStatus === 'submitted_for_service') {
        updateData.proof_of_service_url = proofUrl;
      }
    }

    await executeActionMutation.mutateAsync({
      requestId: selectedRequest.id,
      action: `execution_${executionStatus}`,
      data: updateData,
    });
  };

  const handleReject = async () => {
    let rejectUrl = null;
    if (rejectFile) {
      rejectUrl = await handleFileUpload(rejectFile, 'reject');
    }

    await executeActionMutation.mutateAsync({
      requestId: selectedRequest.id,
      action: 'execution_rejected',
      data: {
        status: 'rejected',
        rejection_reason: rejectReason,
        rejection_document_url: rejectUrl,
      },
    });
  };

  const enrichedRequests = requests.map(r => {
    const project = projects.find(p => p.id === r.project_id);
    const document = documents.find(d => d.id === r.document_id);
    return { ...r, project, document };
  });

  if (enrichedRequests.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl py-12 text-center">
        <CheckCircle className="w-8 h-8 text-gray-300 mx-auto mb-3" />
        <p className="text-sm text-gray-400">
          {type === 'ready' && 'No files ready for execution'}
          {type === 'in_progress' && 'No files currently in execution'}
          {type === 'rejected' && 'No rejected files'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {enrichedRequests.map(req => (
        <div key={req.id} className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <button
                onClick={() => navigate(createPageUrl(`ProjectProfile?id=${req.project_id}`))}
                className="text-base font-bold text-gray-900 hover:text-teal-700 hover:underline mb-2 block"
              >
                {req.project?.name || 'Unknown Project'}
              </button>
              <p className="text-sm text-gray-600 mb-2">
                Document: {req.document?.title || '—'}
              </p>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span>Job #: {req.project?.job_number || '—'}</span>
                <span>•</span>
                <span className="capitalize">
                  Recording: {req.recording_method?.replace(/_/g, ' ') || '—'}
                </span>
                {req.service_method && (
                  <>
                    <span>•</span>
                    <span className="capitalize">
                      Service: {req.service_method?.replace(/_/g, ' ')}
                    </span>
                  </>
                )}
              </div>
              {req.rejection_reason && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded">
                  <p className="text-xs font-semibold text-red-900 mb-1">Rejection Reason:</p>
                  <p className="text-xs text-red-700">{req.rejection_reason}</p>
                  {req.rejection_document_url && (
                    <a
                      href={req.rejection_document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-red-600 hover:underline mt-1 inline-block"
                    >
                      View Rejection Document →
                    </a>
                  )}
                </div>
              )}
            </div>
            <div className="flex gap-2">
              {type === 'ready' && (
                <Button
                  onClick={() => setSelectedRequest(req)}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  Execute
                </Button>
              )}
              {type === 'in_progress' && (
                <Button
                  onClick={() => setSelectedRequest(req)}
                  variant="outline"
                >
                  Update Status
                </Button>
              )}
              {type === 'rejected' && (
                <Button
                  onClick={() => navigate(createPageUrl(`ProjectProfile?id=${req.project_id}`))}
                  variant="outline"
                >
                  View Project
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}

      {/* Execution Dialog */}
      {selectedRequest && (
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {type === 'ready' ? 'Execute Filing' : 'Update Execution Status'}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-semibold text-gray-900">{selectedRequest.project?.name}</p>
                <p className="text-xs text-gray-500">Document: {selectedRequest.document?.title}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Execution Status *
                </label>
                <Select value={executionStatus} onValueChange={setExecutionStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mailed_to_county">Mailed to County</SelectItem>
                    <SelectItem value="submitted_simplifile">Submitted to Simplifile</SelectItem>
                    <SelectItem value="submitted_efile">Submitted to E-File</SelectItem>
                    <SelectItem value="submitted_for_service">Submitted for Service</SelectItem>
                    <SelectItem value="recorded_completed">Recorded (Completed)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Upload Proof (Optional)
                </label>
                <input
                  type="file"
                  onChange={(e) => setProofFile(e.target.files?.[0])}
                  className="text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-medium file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
                />
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-semibold text-gray-900 mb-3">Mark as Rejected</p>
                <Textarea
                  placeholder="Enter rejection reason (required for reject)..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="h-20 mb-3"
                />
                <input
                  type="file"
                  onChange={(e) => setRejectFile(e.target.files?.[0])}
                  className="text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-medium file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedRequest(null)}>
                  Cancel
                </Button>
                {rejectReason && (
                  <Button
                    onClick={handleReject}
                    disabled={uploading || executeActionMutation.isPending}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    <AlertTriangle className="w-4 h-4 mr-2" />
                    Mark Rejected
                  </Button>
                )}
                <Button
                  onClick={handleExecute}
                  disabled={!executionStatus || uploading || executeActionMutation.isPending}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Update Status
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}