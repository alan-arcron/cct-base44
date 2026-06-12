import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const CARRIERS = [
  { value: 'USPS', label: 'USPS' },
  { value: 'FedEx', label: 'FedEx' },
  { value: 'UPS', label: 'UPS' },
  { value: 'DHL', label: 'DHL' },
  { value: 'other', label: 'Other' },
];

export default function AddTrackingModal({ doc, project, currentUser, onClose, onSaved }) {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [carrier, setCarrier] = useState('USPS');
  const [recipientName, setRecipientName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!trackingNumber.trim()) { toast.error('Enter a tracking number'); return; }
    setSaving(true);

    // 1. Register tracker with EasyPost
    const epRes = await base44.functions.invoke('trackShipment', {
      action: 'create',
      tracking_number: trackingNumber.trim(),
      carrier,
    });

    const epData = epRes.data;
    if (epData.error) {
      toast.error(epData.error);
      setSaving(false);
      return;
    }

    // 2. Create MailingTracker record
    await base44.entities.MailingTracker.create({
      document_id: doc.id,
      project_id: doc.project_id,
      organization_id: project?.organization_id || '',
      tracking_number: trackingNumber.trim(),
      carrier,
      easypost_tracker_id: epData.easypost_tracker_id || '',
      status: epData.status || 'unknown',
      status_detail: epData.status_detail || '',
      est_delivery_date: epData.est_delivery_date || '',
      delivered_at: epData.delivered_at || '',
      last_event_at: epData.last_event_at || '',
      last_event_location: epData.last_event_location || '',
      events_json: epData.events_json || '[]',
      recipient_name: recipientName,
      mailed_by: currentUser?.email || '',
      mailed_at: new Date().toISOString(),
    });

    toast.success('Tracking added successfully');
    setSaving(false);
    onSaved?.();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Tracking Number</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div>
            <p className="text-xs text-gray-500 mb-1">Document</p>
            <p className="text-sm font-semibold text-gray-900">{doc.title || doc.type?.replace(/_/g, ' ')}</p>
            {project && <p className="text-xs text-gray-400">{project.name} · {project.state}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Carrier *</label>
            <Select value={carrier} onValueChange={setCarrier}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CARRIERS.map(c => <SelectItem key={c.value} value={c.value} className="text-xs">{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Tracking Number *</label>
            <Input
              value={trackingNumber}
              onChange={e => setTrackingNumber(e.target.value)}
              placeholder="e.g. 9400111899223033…"
              className="text-sm font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">Recipient Name</label>
            <Input
              value={recipientName}
              onChange={e => setRecipientName(e.target.value)}
              placeholder="e.g. John Smith (Owner)"
              className="text-sm"
            />
          </div>
        </div>
        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-blue-700 hover:bg-blue-800 text-white">
            {saving ? <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Registering…</> : 'Add Tracking'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}