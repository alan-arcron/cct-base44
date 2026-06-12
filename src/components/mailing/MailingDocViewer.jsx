import React, { useState } from 'react';
import { X, Printer, Download, ChevronRight, FileText, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format } from 'date-fns';

export default function MailingDocViewer({ doc, project, onClose, onMarkMailed, onCancel }) {
  const navigate = useNavigate();
  const [markingMailed, setMarkingMailed] = useState(false);
  const [marked, setMarked] = useState(false);

  const handlePrint = () => {
    if (doc.file_url) {
      const win = window.open(doc.file_url, '_blank');
      if (win) win.focus();
    } else {
      window.print();
    }
  };

  const handleMarkMailed = async () => {
    setMarkingMailed(true);
    await onMarkMailed?.(doc);
    setMarked(true);
    setMarkingMailed(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h2 className="text-base font-bold text-gray-900 truncate">{doc.title || doc.type?.replace(/_/g, ' ')}</h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wide whitespace-nowrap">
                {doc.type?.replace(/_/g, ' ')}
              </span>
              {marked ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-50 text-green-700 border border-green-200">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Marked Mailed
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-50 text-green-700 border border-green-200">
                  Ready to Mail
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-400">
              {project && <span>{project.name} · {project.state}</span>}
              {doc.generated_at && <span>Approved {format(new Date(doc.generated_at), 'MMM d, yyyy')}</span>}
              {project && (
                <button
                  onClick={() => { onClose(); navigate(createPageUrl(`ProjectProfile?id=${project.id}`)); }}
                  className="text-teal-600 hover:underline flex items-center gap-0.5"
                >
                  View Project <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
          <button onClick={onClose} className="ml-4 p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 flex-shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document viewer */}
        <div className="flex-1 overflow-hidden bg-gray-50 relative">
          {doc.file_url ? (
            <iframe
              src={doc.file_url}
              className="w-full h-full border-0"
              style={{ minHeight: '480px' }}
              title={doc.title}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full py-16 text-center">
              <FileText className="w-12 h-12 text-gray-300 mb-3" />
              <p className="text-sm font-semibold text-gray-500">No PDF attached yet</p>
              <p className="text-xs text-gray-400 mt-1">The document file will appear here once generated</p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-white rounded-b-2xl">
          <Button variant="outline" onClick={onClose} className="text-gray-600">
            ← Back to Queue
          </Button>
          <div className="flex items-center gap-2">
            {onCancel && !marked && (
              <Button
                variant="outline"
                onClick={onCancel}
                className="border-red-200 text-red-600 hover:bg-red-50"
              >
                <XCircle className="w-3.5 h-3.5 mr-1.5" /> Cancel from Queue
              </Button>
            )}
            {!marked && onMarkMailed && (
              <Button
                variant="outline"
                onClick={handleMarkMailed}
                disabled={markingMailed}
                className="border-green-300 text-green-700 hover:bg-green-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                {markingMailed ? 'Saving...' : 'Mark as Mailed'}
              </Button>
            )}
            {doc.file_url && (
              <Button variant="outline" asChild>
                <a href={doc.file_url} download target="_blank" rel="noreferrer" className="flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </a>
              </Button>
            )}
            <Button onClick={handlePrint} className="bg-blue-700 hover:bg-blue-800 text-white">
              <Printer className="w-3.5 h-3.5 mr-1.5" /> Print
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}