import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { ClipboardList, Send, Search as SearchIcon, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

export default function AdminProcessingQueue() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [routingNotes, setRoutingNotes] = useState('');

  const { data: requests = [] } = useQuery({
    queryKey: ['processing_requests_admin'],
    queryFn: () => base44.entities.ProcessingRequest.filter({ status: 'processing_requested' }),
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 500),
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 500),
  });

  const routeMutation = useMutation({
    mutationFn: async ({ requestId, destination, notes }) => {
      const newStatus = destination === 'research' ? 'in_research' : 'in_compliance_prep';
      await base44.entities.ProcessingRequest.update(requestId, { status: newStatus });
      
      const request = requests.find(r => r.id === requestId);
      await base44.entities.AuditEvent.create({
        entity_type: 'ProcessingRequest',
        entity_id: requestId,
        action: 'ADMIN_ROUTED',
        details: `Admin routed to ${destination}. Notes: ${notes || 'none'}`,
        user_email: (await base44.auth.me()).email,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processing_requests_admin'] });
      setSelectedRequest(null);
      setRoutingNotes('');
    },
  });

  const enrichedRequests = requests.map(r => {
    const project = projects.find(p => p.id === r.project_id);
    const document = documents.find(d => d.id === r.document_id);
    return { ...r, project, document };
  });

  const filtered = enrichedRequests.filter(r => {
    if (!searchTerm) return true;
    const query = searchTerm.toLowerCase();
    return (
      r.project?.name?.toLowerCase().includes(query) ||
      r.document?.title?.toLowerCase().includes(query) ||
      r.project?.job_number?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Admin Processing Queue</h1>
          <p className="text-xs text-gray-400">Triage and route incoming processing requests</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-orange-50 text-orange-700 border-orange-200">
          {filtered.length} Pending
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search by project name, job number, or document..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <ClipboardList className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400">No processing requests pending triage</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Job #</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Project</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Document</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Requested</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Requested By</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(req => (
                  <tr key={req.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <span className="text-xs font-bold font-mono text-gray-900">
                        {req.project?.job_number || '—'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => navigate(createPageUrl(`ProjectProfile?id=${req.project_id}`))}
                        className="text-sm font-semibold text-gray-900 hover:text-teal-700 hover:underline"
                      >
                        {req.project?.name || 'Unknown'}
                      </button>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-sm text-gray-700">{req.document?.title || '—'}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-xs text-gray-500">
                        {req.requested_date ? format(new Date(req.requested_date), 'MMM d, h:mm a') : '—'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-xs text-gray-600">{req.requested_by || '—'}</span>
                    </td>
                    <td className="px-5 py-4">
                      <Button
                        size="sm"
                        onClick={() => setSelectedRequest(req)}
                        className="bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        Route <ChevronRight className="w-3 h-3 ml-1" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Routing Dialog */}
      {selectedRequest && (
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Route Processing Request</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm font-semibold text-gray-900 mb-1">
                  {selectedRequest.project?.name}
                </p>
                <p className="text-xs text-gray-500">
                  Document: {selectedRequest.document?.title}
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Optional Routing Notes
                </label>
                <Textarea
                  value={routingNotes}
                  onChange={(e) => setRoutingNotes(e.target.value)}
                  placeholder="Add any notes for the team..."
                  className="h-20"
                />
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => routeMutation.mutate({ 
                    requestId: selectedRequest.id, 
                    destination: 'research',
                    notes: routingNotes 
                  })}
                  disabled={routeMutation.isPending}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send to Research
                </Button>
                <Button
                  onClick={() => routeMutation.mutate({ 
                    requestId: selectedRequest.id, 
                    destination: 'compliance',
                    notes: routingNotes 
                  })}
                  disabled={routeMutation.isPending}
                  className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send to Compliance
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}