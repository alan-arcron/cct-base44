import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Clock, DollarSign, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

/**
 * Reusable surcharge / rush fee confirmation modal.
 *
 * Shows one or more surcharges that will be applied, requires explicit user acknowledgment.
 *
 * Props:
 *  - surcharges: Array of { product, daysRemaining, deadline, feeAmount, message }
 *  - docTitle: string — document being processed
 *  - projectName: string
 *  - clientName: string
 *  - onConfirm: () => void — called when user agrees
 *  - onCancel: () => void — called when user declines
 *  - loading: boolean
 */
export default function SurchargeConfirmationModal({
  surcharges = [],
  docTitle = '',
  projectName = '',
  clientName = '',
  onConfirm,
  onCancel,
  loading = false,
}) {
  const [agreed, setAgreed] = useState(false);
  const totalFee = surcharges.reduce((s, sc) => s + (sc.feeAmount || 0), 0);

  return createPortal(
    <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Rush Fee Confirmation</h2>
              <p className="text-xs text-white/80">Additional charges apply</p>
            </div>
          </div>
          <button onClick={onCancel} className="text-white/70 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Warning banner */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">Expedited Processing Detected</p>
              <p className="text-xs text-amber-700 mt-1">
                This document is being processed within the rush window of its compliance deadline.
                Additional fees will be charged per the client's billing agreement.
              </p>
            </div>
          </div>

          {/* Context */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            {docTitle && (
              <div className="bg-gray-50 rounded-lg px-3 py-2">
                <p className="text-gray-400 font-semibold uppercase text-[9px]">Document</p>
                <p className="text-gray-900 font-medium mt-0.5">{docTitle}</p>
              </div>
            )}
            {projectName && (
              <div className="bg-gray-50 rounded-lg px-3 py-2">
                <p className="text-gray-400 font-semibold uppercase text-[9px]">Project</p>
                <p className="text-gray-900 font-medium mt-0.5">{projectName}</p>
              </div>
            )}
            {clientName && (
              <div className="bg-gray-50 rounded-lg px-3 py-2">
                <p className="text-gray-400 font-semibold uppercase text-[9px]">Client</p>
                <p className="text-gray-900 font-medium mt-0.5">{clientName}</p>
              </div>
            )}
          </div>

          {/* Surcharge details */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <div className="bg-gray-50 px-4 py-2 border-b border-gray-100">
              <p className="text-[10px] font-semibold text-gray-500 uppercase">Additional Charges</p>
            </div>
            {surcharges.map((sc, idx) => (
              <div key={idx} className="px-4 py-3 flex items-center justify-between border-b border-gray-50 last:border-0">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-900">{sc.product.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {sc.daysRemaining != null && (
                      <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                        <Clock className="w-3 h-3" />
                        {sc.daysRemaining} day{sc.daysRemaining === 1 ? '' : 's'} until deadline
                      </span>
                    )}
                    {sc.deadline?.due_date && (
                      <span className="text-gray-400 ml-2">
                        (Due: {format(new Date(sc.deadline.due_date), 'MMM d, yyyy')})
                      </span>
                    )}
                  </p>
                  {sc.message && (
                    <p className="text-[11px] text-gray-500 mt-1 leading-snug">{sc.message}</p>
                  )}
                </div>
                <div className="ml-4 text-right flex-shrink-0">
                  <p className="text-lg font-bold text-gray-900">${sc.feeAmount.toFixed(2)}</p>
                </div>
              </div>
            ))}
            {surcharges.length > 1 && (
              <div className="px-4 py-2 bg-gray-50 flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-600">Total Additional Fees</p>
                <p className="text-base font-bold text-gray-900">${totalFee.toFixed(2)}</p>
              </div>
            )}
          </div>

          {/* Acknowledgment checkbox */}
          <label className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 cursor-pointer hover:bg-blue-100/50 transition-colors">
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              className="rounded border-blue-300 text-blue-600 focus:ring-blue-500 mt-0.5"
            />
            <span className="text-xs text-blue-900 leading-relaxed">
              By continuing, I acknowledge that this document is being approved/queued within the rush period
              and that the applicable Rush Processing Fee of <strong>${totalFee.toFixed(2)}</strong> will be billed to the client.
            </span>
          </label>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!agreed || loading}
            className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {loading ? 'Processing…' : 'Agree & Continue'}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}