import React, { useState } from 'react';
import { X, Calendar, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';

export default function EditDateModal({ field, label, currentValue, impactedDeadlines, onSave, onClose, saving }) {
  const [dateValue, setDateValue] = useState(
    currentValue ? currentValue.slice(0, 10) : ''
  );

  const hasChanged = dateValue !== (currentValue ? currentValue.slice(0, 10) : '');
  const formattedOld = currentValue ? format(parseISO(currentValue.slice(0, 10)), 'MMM d, yyyy') : '—';
  const formattedNew = dateValue ? format(parseISO(dateValue), 'MMM d, yyyy') : '—';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <h3 className="font-semibold text-gray-900 text-sm">Edit {label}</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Current value */}
          <div>
            <p className="text-xs text-gray-400 mb-1">Current value</p>
            <p className="text-sm font-medium text-gray-500">{formattedOld}</p>
          </div>

          {/* Date input */}
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1.5 block">New Date</label>
            <input
              type="date"
              value={dateValue}
              onChange={e => setDateValue(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED] transition-all"
            />
          </div>

          {/* Impact preview */}
          {hasChanged && impactedDeadlines.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <p className="text-xs font-semibold text-amber-800">
                  {impactedDeadlines.length} compliance deadline{impactedDeadlines.length !== 1 ? 's' : ''} will be recalculated
                </p>
              </div>
              <div className="space-y-1">
                {impactedDeadlines.slice(0, 4).map(d => (
                  <p key={d.id} className="text-xs text-amber-700 flex items-center gap-1">
                    <span className="w-1 h-1 rounded-full bg-amber-400 inline-block flex-shrink-0" />
                    {d.type?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} · due {d.due_date ? format(parseISO(d.due_date), 'MMM d, yyyy') : '—'}
                  </p>
                ))}
                {impactedDeadlines.length > 4 && (
                  <p className="text-xs text-amber-600">+{impactedDeadlines.length - 4} more…</p>
                )}
              </div>
            </div>
          )}

          {hasChanged && impactedDeadlines.length === 0 && (
            <div className="bg-green-50 border border-green-100 rounded-xl p-3 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
              <p className="text-xs text-green-700">No compliance deadlines will be affected.</p>
            </div>
          )}

          {/* Change preview */}
          {hasChanged && (
            <p className="text-xs text-gray-400 italic">
              {formattedOld} → <span className="font-semibold text-gray-600">{formattedNew}</span>
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(dateValue)}
            disabled={!hasChanged || saving || !dateValue}
            className="px-4 py-2 text-sm font-semibold bg-[#7C3AED] text-white rounded-lg hover:bg-[#6D28D9] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-2"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Date
          </button>
        </div>
      </div>
    </div>
  );
}