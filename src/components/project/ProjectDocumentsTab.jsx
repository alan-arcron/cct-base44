import React, { useState } from 'react';
import { FileText, Upload, Lock } from 'lucide-react';
import { format } from 'date-fns';
import FinalizedDocumentViewer from '../compliance/FinalizedDocumentViewer';

const DOC_TYPE_LABELS = {
  preliminary_notice: 'Preliminary Notice',
  notice_of_intent: 'Notice of Intent',
  mechanics_lien: "Mechanic's Lien",
  bond_claim: 'Bond Claim',
  lien_release: 'Lien Release',
  demand_letter: 'Demand Letter',
  other: 'Other',
};

export default function ProjectDocumentsTab({ project, documents }) {
  const [viewingFinalDoc, setViewingFinalDoc] = useState(null);

  // Only show docs that have been marked as mailed (status = 'sent')
  const displayDocs = documents.filter(d => d.status === 'sent');

  return (
    <div className="space-y-5">
      {/* Upload area */}
      <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center">
        <Upload className="w-6 h-6 text-gray-300 mx-auto mb-2" />
        <p className="text-sm font-medium text-gray-500">Upload Documents</p>
        <p className="text-xs text-gray-400 mt-1">Contracts, notices, invoices, POs, and supporting files</p>
        <button className="mt-3 text-xs text-[#7C3AED] border border-[#7C3AED]/30 px-4 py-1.5 rounded-lg hover:bg-purple-50">
          Choose Files
        </button>
      </div>

      {displayDocs.length === 0 ? (
        <div className="text-center py-6 text-gray-400 text-sm">
          No mailed documents yet.
        </div>
      ) : (
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-5 py-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Mailed Documents ({displayDocs.length})</p>
          </div>
          <div>
            {displayDocs.map(doc => (
              <div
                key={doc.id}
                className="flex items-center justify-between px-5 py-3.5 border-b border-gray-50 last:border-0 hover:bg-gray-50/60 cursor-pointer"
                onClick={() => setViewingFinalDoc(doc)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-blue-50">
                    <FileText className="w-4 h-4 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{doc.title}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {DOC_TYPE_LABELS[doc.type] || doc.type}
                      <span className="ml-2 text-blue-600 font-medium">· Mailed</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs px-2 py-0.5 rounded-full border font-semibold bg-blue-50 text-blue-700 border-blue-200">
                    Mailed
                  </span>
                  {doc.generated_at && (
                    <p className="text-xs text-gray-400">{format(new Date(doc.generated_at), 'MMM d, yyyy')}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewingFinalDoc && (
        <FinalizedDocumentViewer
          document={viewingFinalDoc}
          onClose={() => setViewingFinalDoc(null)}
        />
      )}
    </div>
  );
}