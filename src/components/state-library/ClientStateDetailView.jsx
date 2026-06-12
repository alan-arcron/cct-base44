import React from 'react';
import { X, FileText } from 'lucide-react';

export default function ClientStateDetailView({ state, onClose }) {
  if (!state) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-teal-50 to-blue-50 border-b border-gray-200 px-6 py-4 flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{state.state_name}</h2>
            <p className="text-sm text-gray-600 mt-0.5">Available documents and deadlines</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6 space-y-4">
          {state.quick_summary && (
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200 mb-6">
              <p className="text-sm text-blue-900">{state.quick_summary}</p>
            </div>
          )}

          {/* Documents List */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Available Documents</h3>
            <div className="space-y-3">
              {state.documents?.map((doc, idx) => (
                <div key={idx} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex gap-3">
                    <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900">{doc.name}</h4>
                      <p className="text-xs text-gray-500 mt-0.5 uppercase tracking-wide">{doc.type}</p>
                      {doc.due_timing && (
                        <p className="text-sm text-gray-700 mt-2">
                          <span className="font-medium">Due:</span> {doc.due_timing}
                        </p>
                      )}
                      {!doc.required && (
                        <p className="text-xs text-gray-500 mt-1 italic">Optional when applicable</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer message */}
          <div className="border-t pt-4 mt-6">
            <p className="text-xs text-gray-600">
              Document availability and deadlines vary based on your project type and role. 
              Contact your compliance team for guidance specific to your project.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}