import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Clock } from 'lucide-react';
import { format } from 'date-fns';

export default function WaitingClientQueue({ requests }) {
  const navigate = useNavigate();

  const { data: projects = [] } = useQuery({
    queryKey: ['all-projects'],
    queryFn: () => base44.entities.Project.list('-created_date', 500),
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date', 500),
  });

  const enrichedRequests = requests.map(r => {
    const project = projects.find(p => p.id === r.project_id);
    const document = documents.find(d => d.id === r.document_id);
    return { ...r, project, document };
  });

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      {enrichedRequests.length === 0 ? (
        <div className="py-12 text-center">
          <Clock className="w-8 h-8 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-400">No files waiting on client approval</p>
        </div>
      ) : (
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Job #</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Project</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Document</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Recording Method</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Sent to Client</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Days Waiting</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {enrichedRequests.map(req => {
              const daysWaiting = req.updated_date 
                ? Math.floor((new Date() - new Date(req.updated_date)) / (1000 * 60 * 60 * 24))
                : 0;

              return (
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
                    <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded capitalize">
                      {req.recording_method?.replace(/_/g, ' ') || '—'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs text-gray-500">
                      {req.updated_date ? format(new Date(req.updated_date), 'MMM d, h:mm a') : '—'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`text-xs font-semibold ${
                      daysWaiting > 3 ? 'text-red-600' : daysWaiting > 1 ? 'text-amber-600' : 'text-gray-600'
                    }`}>
                      {daysWaiting} day{daysWaiting !== 1 ? 's' : ''}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}