import React, { useState } from 'react';
import { FileText, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';

export default function ActivePrepDocument({ activePrepDoc, referenceDocs, project }) {
  const [showReference, setShowReference] = useState(false);

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
        <FileText className="w-4 h-4 text-gray-500" />
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Step 1 — Active Prep Document</p>
      </div>

      <div className="p-4">
        {activePrepDoc ? (
          <div className="border border-indigo-200 bg-indigo-50/30 rounded-lg px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-800">{activePrepDoc.title || activePrepDoc.type}</p>
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                  <span>Type: {activePrepDoc.type?.replace(/_/g, ' ')}</span>
                  <span>Status: <span className="font-medium text-indigo-700">{activePrepDoc.status}</span></span>
                  {activePrepDoc.created_date && <span>Created: {format(new Date(activePrepDoc.created_date), 'MMM d, yyyy')}</span>}
                </div>
              </div>
              {activePrepDoc.file_url && (
                <a href={activePrepDoc.file_url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 border border-indigo-200 rounded-lg px-3 py-1.5 hover:bg-indigo-50">
                  <ExternalLink className="w-3 h-3" /> View Document
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-400">No active prep document found.</p>
            <p className="text-xs text-gray-300 mt-0.5">A document must be submitted for CCT Prep before the recording workflow can proceed.</p>
          </div>
        )}

        {/* Reference documents */}
        {referenceDocs.length > 0 && (
          <div className="mt-3">
            <button onClick={() => setShowReference(!showReference)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 font-medium">
              {showReference ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {referenceDocs.length} reference document{referenceDocs.length !== 1 ? 's' : ''}
            </button>
            {showReference && (
              <div className="mt-2 space-y-1.5">
                {referenceDocs.map(d => (
                  <div key={d.id} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                    <div>
                      <p className="text-xs font-medium text-gray-700">{d.title || d.type?.replace(/_/g, ' ')}</p>
                      <p className="text-[10px] text-gray-400">{d.status} · {d.created_date ? format(new Date(d.created_date), 'MMM d, yyyy') : ''}</p>
                    </div>
                    {d.file_url && (
                      <a href={d.file_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" /> View
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}