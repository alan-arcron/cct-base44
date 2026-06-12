import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Edit2, X, Save, MapPin, Phone, Mail, ShieldCheck, Clock } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { ROLE_LABELS, ROLE_COLORS } from '@/components/shared/partyRoles';

export default function PartyContactCard({ pp, party, addresses, projectId, organizationId, auditEvents, currentUser, onUpdated }) {
  const [editingAddrId, setEditingAddrId] = useState(null);
  const [editFields, setEditFields] = useState({});
  const [saving, setSaving] = useState(false);

  const role = pp.role_on_project || 'other';

  // Find address-related audit events for this party
  const addrAuditEvents = (auditEvents || [])
    .filter(e => e.details?.includes(`party_id:${party.id}`) && (e.action === 'ADDRESS_UPDATED' || e.action === 'ADDRESS_VERIFIED'))
    .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const lastVerification = addrAuditEvents.find(e => e.action === 'ADDRESS_VERIFIED');

  const startEdit = (addr) => {
    setEditingAddrId(addr.id);
    setEditFields({
      street: addr.street || addr.line1 || '',
      street2: addr.street2 || addr.line2 || '',
      city: addr.city || '',
      state: addr.state || '',
      zip: addr.zip || '',
    });
  };

  const cancelEdit = () => {
    setEditingAddrId(null);
    setEditFields({});
  };

  const handleSave = async (addr) => {
    setSaving(true);
    try {
      await base44.entities.PartyAddress.update(addr.id, {
        street: editFields.street,
        street2: editFields.street2,
        city: editFields.city,
        state: editFields.state,
        zip: editFields.zip,
      });
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: projectId,
        action: 'ADDRESS_UPDATED',
        user_email: currentUser?.email || 'unknown',
        details: `party_id:${party.id} | Address updated for ${party.company_name || party.contact_name}: ${editFields.street}, ${editFields.city}, ${editFields.state} ${editFields.zip}. By: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: organizationId,
      });
      toast.success('Address updated.');
      cancelEdit();
      onUpdated?.();
    } catch (e) {
      toast.error('Failed to save: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (addr) => {
    setSaving(true);
    try {
      await base44.entities.PartyAddress.update(addr.id, { is_primary: addr.is_primary });
      await base44.entities.AuditEvent.create({
        entity_type: 'Project',
        entity_id: projectId,
        action: 'ADDRESS_VERIFIED',
        user_email: currentUser?.email || 'unknown',
        details: `party_id:${party.id} | Address verified for ${party.company_name || party.contact_name}: ${addr.street || addr.line1 || ''}, ${addr.city || ''}, ${addr.state || ''} ${addr.zip || ''}. By: ${currentUser?.full_name || currentUser?.email}`,
        organization_id: organizationId,
      });
      toast.success('Address verified.');
      onUpdated?.();
    } catch (e) {
      toast.error('Verification failed: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  const addrList = addresses || [];
  const displayAddr = (addr) => [addr.street || addr.line1, addr.street2 || addr.line2, addr.city, addr.state, addr.zip].filter(Boolean).join(', ');

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
            <MapPin className="w-4 h-4 text-gray-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate">{party.company_name || party.contact_name || '—'}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`text-[10px] border px-1.5 py-0.5 rounded-full font-medium ${ROLE_COLORS[role] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                {ROLE_LABELS[role] || role}
              </span>
              {pp.is_primary_customer && (
                <span className="text-[10px] bg-teal-50 text-teal-700 border border-teal-200 px-1.5 py-0.5 rounded-full font-medium">Primary</span>
              )}
            </div>
          </div>
        </div>
        {/* Quick contact info */}
        <div className="flex items-center gap-3 text-xs text-gray-500 flex-shrink-0">
          {party.phone && (
            <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{party.phone}</span>
          )}
          {party.email && (
            <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{party.email}</span>
          )}
        </div>
      </div>

      {/* Addresses */}
      <div className="divide-y divide-gray-50">
        {addrList.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <MapPin className="w-5 h-5 text-gray-300 mx-auto mb-1" />
            <p className="text-xs text-gray-400">No mailing address on file</p>
            <p className="text-[10px] text-gray-300 mt-0.5">Add an address from the Party Profile page</p>
          </div>
        ) : addrList.map(addr => (
          <div key={addr.id} className="px-4 py-3">
            {editingAddrId === addr.id ? (
              /* Edit mode */
              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-2">
                  <input
                    value={editFields.street}
                    onChange={e => setEditFields(f => ({ ...f, street: e.target.value }))}
                    placeholder="Street Address"
                    className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-200"
                  />
                  <input
                    value={editFields.street2}
                    onChange={e => setEditFields(f => ({ ...f, street2: e.target.value }))}
                    placeholder="Street Address 2"
                    className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-200"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={editFields.city}
                      onChange={e => setEditFields(f => ({ ...f, city: e.target.value }))}
                      placeholder="City"
                      className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                    <input
                      value={editFields.state}
                      onChange={e => setEditFields(f => ({ ...f, state: e.target.value }))}
                      placeholder="State"
                      className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                    <input
                      value={editFields.zip}
                      onChange={e => setEditFields(f => ({ ...f, zip: e.target.value }))}
                      placeholder="Zip"
                      className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={cancelEdit} disabled={saving} className="h-7 text-xs">
                    <X className="w-3 h-3 mr-1" /> Cancel
                  </Button>
                  <Button size="sm" onClick={() => handleSave(addr)} disabled={saving} className="h-7 text-xs bg-teal-600 hover:bg-teal-700 text-white">
                    <Save className="w-3 h-3 mr-1" /> {saving ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </div>
            ) : (
              /* View mode */
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                      {addr.type === 'mailing' ? 'Mailing' : addr.type === 'business' ? 'Business' : addr.type || 'Address'}
                    </span>
                    {addr.is_primary && (
                      <span className="text-[10px] text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded-full font-medium">Primary</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-800">{displayAddr(addr) || '—'}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <Button size="sm" variant="ghost" onClick={() => startEdit(addr)} className="h-7 text-xs text-gray-500 px-2">
                    <Edit2 className="w-3 h-3" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleVerify(addr)} disabled={saving}
                    className="h-7 text-xs border-green-200 text-green-700 hover:bg-green-50 px-2">
                    <ShieldCheck className="w-3 h-3 mr-1" /> Verify
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Last verified footer */}
      {lastVerification && (
        <div className="px-4 py-2 bg-green-50/60 border-t border-green-100 flex items-center gap-1.5 text-[10px] text-green-700">
          <CheckCircle2 className="w-3 h-3" />
          Last verified {formatDistanceToNow(new Date(lastVerification.created_date), { addSuffix: true })} by {lastVerification.user_email}
        </div>
      )}

      {/* Audit log for this party */}
      {addrAuditEvents.length > 0 && (
        <div className="px-4 py-2 border-t border-gray-100">
          <details className="group">
            <summary className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide cursor-pointer flex items-center gap-1">
              <Clock className="w-3 h-3" /> Address History ({addrAuditEvents.length})
            </summary>
            <div className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
              {addrAuditEvents.slice(0, 10).map(evt => (
                <div key={evt.id} className="flex items-start gap-2 text-[11px]">
                  <span className="text-gray-400 w-28 flex-shrink-0">{format(new Date(evt.created_date), 'MMM d, h:mm a')}</span>
                  <span className={evt.action === 'ADDRESS_VERIFIED' ? 'text-green-700' : 'text-blue-700'}>
                    {evt.action === 'ADDRESS_VERIFIED' ? '✅ Verified' : '✏️ Updated'}
                  </span>
                  <span className="text-gray-400 truncate">by {evt.user_email}</span>
                </div>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}