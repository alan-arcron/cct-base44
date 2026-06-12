import React, { useMemo, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, CheckCircle2, AlertTriangle, Users } from 'lucide-react';
import PartyContactCard from './PartyContactCard';
import { HIERARCHY_RANK } from '@/components/shared/partyRoles';

export default function ProjectContactsTab({ project, projectParties, allParties }) {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const partyIds = useMemo(() => projectParties.map(pp => pp.party_id).filter(Boolean), [projectParties]);

  // Fetch addresses for all parties
  const { data: allAddresses = [], refetch: refetchAddresses } = useQuery({
    queryKey: ['party_addresses_contacts_tab', partyIds.join(',')],
    queryFn: async () => {
      if (partyIds.length === 0) return [];
      const results = await Promise.all(partyIds.map(id => base44.entities.PartyAddress.filter({ party_id: id })));
      return results.flat();
    },
    enabled: partyIds.length > 0,
  });

  // Fetch audit events for address tracking
  const { data: auditEvents = [], refetch: refetchAudit } = useQuery({
    queryKey: ['audit_events_for_project', project.id],
    queryFn: () => base44.entities.AuditEvent.filter({ entity_id: project.id }),
    enabled: !!project.id,
  });

  // Build enriched party list
  const enrichedParties = useMemo(() => {
    return projectParties
      .map(pp => {
        const party = allParties.find(p => p.id === pp.party_id);
        if (!party) return null;
        const addresses = allAddresses.filter(a => a.party_id === party.id);
        return { pp, party, addresses };
      })
      .filter(Boolean)
      .sort((a, b) => {
        // Primary customer first, then by hierarchy
        if (a.pp.is_primary_customer && !b.pp.is_primary_customer) return -1;
        if (!a.pp.is_primary_customer && b.pp.is_primary_customer) return 1;
        return (HIERARCHY_RANK[a.pp.role_on_project] || 99) - (HIERARCHY_RANK[b.pp.role_on_project] || 99);
      });
  }, [projectParties, allParties, allAddresses]);

  // Summary stats
  const totalParties = enrichedParties.length;
  const withAddress = enrichedParties.filter(e => e.addresses.length > 0).length;
  const withoutAddress = totalParties - withAddress;

  // Verified count — parties with at least one ADDRESS_VERIFIED event
  const verifiedPartyIds = useMemo(() => {
    const ids = new Set();
    auditEvents.forEach(e => {
      if (e.action === 'ADDRESS_VERIFIED') {
        const match = e.details?.match(/party_id:([^\s|]+)/);
        if (match) ids.add(match[1]);
      }
    });
    return ids;
  }, [auditEvents]);
  const verifiedCount = enrichedParties.filter(e => verifiedPartyIds.has(e.party.id)).length;

  const handleUpdated = () => {
    refetchAddresses();
    refetchAudit();
  };

  return (
    <div className="space-y-4">
      {/* Summary header */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
          <Users className="w-4 h-4 text-gray-500" />
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Party Contact & Address Summary</p>
        </div>
        <div className="px-4 py-3 flex items-center gap-4 flex-wrap">
          <SummaryBadge icon={MapPin} label="Total Parties" value={totalParties} color="bg-gray-100 text-gray-700" />
          <SummaryBadge icon={CheckCircle2} label="With Address" value={withAddress} color="bg-green-100 text-green-700" />
          {withoutAddress > 0 && (
            <SummaryBadge icon={AlertTriangle} label="Missing Address" value={withoutAddress} color="bg-red-100 text-red-700" />
          )}
          <SummaryBadge icon={CheckCircle2} label="Verified" value={verifiedCount} color="bg-teal-100 text-teal-700" />
        </div>
      </div>

      {/* Missing address warning */}
      {withoutAddress > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800">{withoutAddress} {withoutAddress === 1 ? 'party has' : 'parties have'} no mailing address</p>
            <p className="text-xs text-amber-600 mt-0.5">Compliance documents require valid mailing addresses. Add addresses from each party's profile.</p>
          </div>
        </div>
      )}

      {/* Party cards */}
      {enrichedParties.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-sm">
          No parties linked to this project yet.
        </div>
      ) : (
        <div className="space-y-3">
          {enrichedParties.map(({ pp, party, addresses }) => (
            <PartyContactCard
              key={pp.id}
              pp={pp}
              party={party}
              addresses={addresses}
              projectId={project.id}
              organizationId={project.organization_id}
              auditEvents={auditEvents}
              currentUser={currentUser}
              onUpdated={handleUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryBadge({ icon: Icon, label, value, color }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${color}`}>
      <Icon className="w-3 h-3" />
      {value} {label}
    </span>
  );
}