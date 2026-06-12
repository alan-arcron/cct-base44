import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MapPin, Send, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

export default function CompliancePrepQueue({ requests }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [recordingMethod, setRecordingMethod] = useState('');
  const [serviceMethod, setServiceMethod] = useState('');
  const [complianceNotes, setComplianceNotes] = useState('');
  const [recordingFees, setRecordingFees] = useState('');

  const { data: projects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 500),
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 500),
  });

  const { data: countyEnrichments = [] } = useQuery({
    queryKey: ['county_enrichments'],
    queryFn: () => base44.entities.CountyLibraryEnrichment.list('-created_date', 500),
  });

  const sendToClientMutation = useMutation({
    mutationFn: async (requestId) => {
      await base44.entities.ProcessingRequest.update(requestId, {
        status: 'waiting_client_approval',
        recording_method: recordingMethod,
        service_method: serviceMethod,
        compliance_notes: complianceNotes,
        recording_fees: recordingFees,
      });

      await base44.entities.AuditEvent.create({
        entity_type: 'ProcessingRequest',
        entity_id: requestId,
        action: 'SENT_TO_CLIENT',
        details: `Compliance prep complete. Sent to client for approval.`,
        user_email: (await base44.auth.me()).email,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compliance_prep_queue'] });
      queryClient.invalidateQueries({ queryKey: ['waiting_client_queue'] });
      setSelectedRequest(null);
      resetForm();
    },
  });

  const resetForm = () => {
    setRecordingMethod('');
    setServiceMethod('');
    setComplianceNotes('');
    setRecordingFees('');
  };

  const enrichedRequests = requests.map(r => {
    const project = projects.find(p => p.id === r.project_id);
    const document = documents.find(d => d.id === r.document_id);
    const countyEnrichment = countyEnrichments.find(e => e.county_recorder_id === r.county_recorder_id);
    return { ...r, project, document, countyEnrichment };
  });

  return (
    <div className="space-y-4">
      {enrichedRequests.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl py-12 text-center">
          <AlertCircle className="w-8 h-8 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-400">No files in compliance prep</p>
        </div>
      ) : (
        enrichedRequests.map(req => (
          <div key={req.id} className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <button
                    onClick={() => navigate(createPageUrl(`ProjectProfile?id=${req.project_id}`))}
                    className="text-base font-bold text-gray-900 hover:text-teal-700 hover:underline"
                  >
                    {req.project?.name || 'Unknown Project'}
                  </button>
                  {req.status === 'revision_requested' && (
                    <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-xs font-semibold rounded border border-amber-200">
                      Revision Requested
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 mb-1">
                  Document: {req.document?.title || '—'}
                </p>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <span>Job #: {req.project?.job_number || '—'}</span>
                  <span>•</span>
                  <span>{req.project?.state}</span>
                  {req.county_recorder_id && (
                    <>
                      <span>•</span>
                      <button
                        onClick={() => navigate(createPageUrl(`CountyProfile?id=${req.county_recorder_id}`))}
                        className="flex items-center gap-1 text-blue-600 hover:underline"
                      >
                        <MapPin className="w-3 h-3" />
                        County Profile
                      </button>
                    </>
                  )}
                </div>
                {req.client_approval_notes && (
                  <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded">
                    <p className="text-xs font-semibold text-amber-900 mb-1">Client Revision Notes:</p>
                    <p className="text-xs text-amber-700">{req.client_approval_notes}</p>
                  </div>
                )}
              </div>
              <Button
                onClick={() => {
                  setSelectedRequest(req);
                  setRecordingMethod(req.recording_method || '');
                  setServiceMethod(req.service_method || '');
                  setComplianceNotes(req.compliance_notes || '');
                  setRecordingFees(req.recording_fees || req.countyEnrichment?.recording_fees || '');
                }}
                className="bg-teal-600 hover:bg-teal-700 text-white"
              >
                Prepare & Send
              </Button>
            </div>
          </div>
        ))
      )}

      {/* Prep Dialog */}
      {selectedRequest && (
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Compliance Preparation</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 mt-4 max-h-[70vh] overflow-y-auto pr-2">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-semibold text-gray-900">{selectedRequest.project?.name}</p>
                <p className="text-xs text-gray-500">Document: {selectedRequest.document?.title}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Recording Method *</label>
                <Select value={recordingMethod} onValueChange={setRecordingMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select recording method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mail_to_county">Mail to County</SelectItem>
                    <SelectItem value="efile">E-File</SelectItem>
                    <SelectItem value="simplifile">Simplifile</SelectItem>
                    <SelectItem value="in_person">In Person</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Service Method</label>
                <Select value={serviceMethod} onValueChange={setServiceMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select service method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="certified_mail">Certified Mail</SelectItem>
                    <SelectItem value="registered_mail">Registered Mail</SelectItem>
                    <SelectItem value="rrr">RRR</SelectItem>
                    <SelectItem value="sheriff">Sheriff</SelectItem>
                    <SelectItem value="process_server">Process Server</SelectItem>
                    <SelectItem value="state_marshal">State Marshal</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Recording Fees</label>
                <Textarea
                  value={recordingFees}
                  onChange={(e) => setRecordingFees(e.target.value)}
                  placeholder="Enter expected recording fees..."
                  className="h-20"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Compliance Notes</label>
                <Textarea
                  value={complianceNotes}
                  onChange={(e) => setComplianceNotes(e.target.value)}
                  placeholder="Add any internal notes about this preparation..."
                  className="h-24"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedRequest(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => sendToClientMutation.mutate(selectedRequest.id)}
                  disabled={!recordingMethod || sendToClientMutation.isPending}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send to Client
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}