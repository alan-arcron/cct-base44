import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import TrackingStatusBadge from './TrackingStatusBadge';

export default function TrackingEventsModal({ tracker, onClose }) {
  let events = [];
  try { events = JSON.parse(tracker.events_json || '[]'); } catch {}
  // EasyPost events are in chronological order — reverse to show newest first
  const sorted = [...events].reverse();

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Tracking: {tracker.tracking_number}
            <TrackingStatusBadge status={tracker.status} size="md" />
          </DialogTitle>
        </DialogHeader>

        <div className="mt-2 space-y-1">
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span>Carrier: <strong className="text-gray-700">{tracker.carrier}</strong></span>
            {tracker.recipient_name && <span>To: <strong className="text-gray-700">{tracker.recipient_name}</strong></span>}
          </div>
          {tracker.est_delivery_date && (
            <p className="text-xs text-gray-500">
              Est. Delivery: <strong className="text-gray-700">{format(new Date(tracker.est_delivery_date), 'MMM d, yyyy')}</strong>
            </p>
          )}
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Tracking Events</p>
          {sorted.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">No tracking events yet</p>
          ) : (
            <div className="relative">
              <div className="absolute left-3 top-2 bottom-2 w-px bg-gray-200" />
              <div className="space-y-3">
                {sorted.map((evt, i) => {
                  const loc = evt.tracking_location;
                  const location = loc
                    ? [loc.city, loc.state, loc.zip].filter(Boolean).join(', ')
                    : '';
                  return (
                    <div key={i} className="flex gap-3 relative">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${
                        i === 0 ? 'bg-blue-100 border-2 border-blue-400' : 'bg-gray-100 border border-gray-300'
                      }`}>
                        <div className={`w-2 h-2 rounded-full ${i === 0 ? 'bg-blue-500' : 'bg-gray-400'}`} />
                      </div>
                      <div className="pb-2">
                        <p className={`text-sm ${i === 0 ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                          {evt.message || evt.description || 'Status update'}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-gray-400">
                          {evt.datetime && <span>{format(new Date(evt.datetime), 'MMM d, yyyy h:mm a')}</span>}
                          {location && <span>· {location}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}