import React from 'react';
import { createPortal } from 'react-dom';
import { Lock, X, ArrowRight } from 'lucide-react';

export default function PrerequisiteBlockedModal({ blockedDoc, prereq, onClose, onGoToPrereq }) {
  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md mx-4 overflow-hidden">

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center flex-shrink-0">
              <Lock className="w-4 h-4 text-gray-500" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Step Not Yet Available</p>
              <p className="text-xs text-gray-500 mt-0.5">{blockedDoc.title}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-gray-700 leading-relaxed">
            {prereq.message}
          </p>

          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
            <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-1">
              Required Prior Step
            </p>
            <p className="text-sm font-medium text-amber-800">{prereq.prereqTitle}</p>
            <p className="text-xs text-amber-600 mt-0.5">
              Must be: {prereq.requiredStatuses.map(s => s.replace(/_/g, ' ')).join(' or ')}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-white transition-colors"
          >
            Dismiss
          </button>
          {onGoToPrereq && (
            <button
              onClick={() => { onGoToPrereq(prereq.prereqId); onClose(); }}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded-lg transition-colors"
            >
              Go to {prereq.prereqTitle}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}