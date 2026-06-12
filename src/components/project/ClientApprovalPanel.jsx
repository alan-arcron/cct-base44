import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, XCircle, Edit3, Clock } from 'lucide-react';
import { format } from 'date-fns';

export default function ClientApprovalPanel({ projectId }) {
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [revisionNotes, setRevisionNotes] = useState('');

  const { data: requests = [] } = useQuery({
    queryKey: ['processing_requests_client', projectId],
    queryFn: () => base44.entities.ProcessingRequest.filter({ 
      project_id: projectId,
      status: 'waiting_client_approval'
    }),
    enabled: !!projectId,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 500),
  });

  const actionMutation = useMutation({
    mutationFn: async ({ requestId, action, notes }) => {
      const statusMap = {
        approve: 'approved_for_execution',
        revise: 'revision_requested',
        cancel: 'cancelled',
      };

      const updateData = { status: statusMap[action] };
      
      if (action === 'approve') {
        updateData.approved_date = new Date().toISOString();
      } else if (action === 'revise') {
        updateData.client_approval_notes = notes;
      }

      await base44.entities.ProcessingRequest.update(requestId, updateData);

      await base44.entities.AuditEvent.create({
        entity_type: 'ProcessingRequest',
        entity_id: requestId,
        action: `CLIENT_${action.toUpperCase()}`,
        details: `Client ${action}d document. ${notes ? `Notes: ${notes}` : ''}`,
        user_email: (await base44.auth.me()).email,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processing_requests_client', projectId] });
      queryClient.invalidateQueries({ queryKey: ['waiting_client_queue'] });
      queryClient.invalidateQueries({ queryKey: ['compliance_prep_queue'] });
      queryClient.invalidateQueries({ queryKey: ['ready_execution_queue'] });
      setSelectedRequest(null);
      setRevisionNotes('');
    },
  });

  const enrichedRequests = requests.map(r => {
    const document = documents.find(d => d.id === r.document_id);
    return { ...r, document };
  });

  if (enrichedRequests.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
      <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
        <Clock className="w-5 h-5 text-amber-600" />
        Pending Your Approval
      </h3>

      <div className="space-y-4">
        {enrichedRequests.map(req => (
          <div key={req.id} className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-sm font-semibold text-gray-900 mb-1">
                  {req.document?.title || 'Document'}
                </p>
                <p className="text-xs text-gray-500">
                  Prepared: {req.updated_date ? format(new Date(req.updated_date), 'MMM d, h:mm a') : '—'}
                </p>
              </div>
            </div>

            <div className="bg-gray-50 rounded p-3 mb-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-600">Recording Method:</span>
                <span className="font-medium text-gray-900 capitalize">
                  {req.recording_method?.replace(/_/g, ' ') || '—'}
                </span>
              </div>
              {req.service_method && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Service Method:</span>
                  <span className="font-medium text-gray-900 capitalize">
                    {req.service_method?.replace(/_/g, ' ')}
                  </span>
                </div>
              )}
              {req.recording_fees && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Recording Fees:</span>
                  <span className="font-medium text-gray-900">{req.recording_fees}</span>
                </div>
              )}
            </div>

            {req.compliance_notes && (
              <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-3">
                <p className="text-xs font-semibold text-blue-900 mb-1">Compliance Notes:</p>
                <p className="text-xs text-blue-700">{req.compliance_notes}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => actionMutation.mutate({ requestId: req.id, action: 'approve' })}
                disabled={actionMutation.isPending}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSelectedRequest(req)}
                disabled={actionMutation.isPending}
                className="flex-1"
              >
                <Edit3 className="w-4 h-4 mr-2" />
                Request Revision
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (confirm('Are you sure you want to cancel this processing request?')) {
                    actionMutation.mutate({ requestId: req.id, action: 'cancel' });
                  }
                }}
                disabled={actionMutation.isPending}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <XCircle className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Revision Dialog */}
      {selectedRequest && (
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request Revision</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-semibold text-gray-900">
                  {selectedRequest.document?.title}
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Revision Notes *
                </label>
                <Textarea
                  value={revisionNotes}
                  onChange={(e) => setRevisionNotes(e.target.value)}
                  placeholder="Please describe what needs to be changed or corrected..."
                  className="h-32"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedRequest(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => actionMutation.mutate({ 
                    requestId: selectedRequest.id, 
                    action: 'revise',
                    notes: revisionNotes
                  })}
                  disabled={!revisionNotes.trim() || actionMutation.isPending}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  Submit Revision Request
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}