import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, Mail, Phone, MapPin, Edit2, FolderKanban, DollarSign, Briefcase, Scale } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import TrustScorePanel from '../components/parties/TrustScorePanel';
import EditContactModal from '../components/parties/EditContactModal';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

export default function PartyProfile() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const partyId = params.get('id');

  const { data: party } = useQuery({
    queryKey: ['party', partyId],
    queryFn: () => base44.entities.Party.filter({ id: partyId }),
    enabled: !!partyId,
    select: (res) => Array.isArray(res) ? res[0] : res,
  });

  const { data: contacts = [] } = useQuery({
    queryKey: ['party_contacts', partyId],
    queryFn: () => base44.entities.PartyContact.filter({ party_id: partyId }),
    enabled: !!partyId,
  });

  const { data: addresses = [] } = useQuery({
    queryKey: ['party_addresses', partyId],
    queryFn: () => base44.entities.Address.filter({ owner_id: partyId, owner_type: 'party' }),
    enabled: !!partyId,
  });

  const { data: trustScores = [] } = useQuery({
    queryKey: ['trust_score', partyId],
    queryFn: () => base44.entities.TrustScore.filter({ party_id: partyId }),
    enabled: !!partyId,
  });

  const { data: currentUser } = useQuery({
    queryKey: ['current_user'],
    queryFn: () => base44.auth.me(),
  });

  const { data: projectParties = [] } = useQuery({
    queryKey: ['project_parties_for_party', partyId],
    queryFn: () => base44.entities.ProjectParty.filter({ party_id: partyId }),
    enabled: !!partyId,
  });

  const orgId = currentUser?.organization_id;

  // Fetch projects linked to this party via ProjectParty junction records
  const linkedProjectIds = projectParties.map(pp => pp.project_id);

  const { data: allProjects = [] } = useQuery({
    queryKey: ['projects_for_party', partyId, linkedProjectIds.join(',')],
    queryFn: async () => {
      if (linkedProjectIds.length === 0) return [];
      // Fetch all projects and filter — reliable for both internal and client users
      const all = await base44.entities.Project.list('-created_date', 500);
      return all.filter(p => linkedProjectIds.includes(p.id) && p.status !== 'cancelled');
    },
    enabled: projectParties.length > 0,
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices', orgId],
    queryFn: () => orgId
      ? base44.entities.Invoice.filter({ organization_id: orgId })
      : base44.entities.Invoice.list('-created_date', 100),
    enabled: !!currentUser,
  });

  const [showEditContact, setShowEditContact] = useState(false);

  const trustScore = trustScores[0];
  const emails = contacts.filter(c => c.type === 'email');
  const phones = contacts.filter(c => c.type === 'phone');
  const businessAddr = addresses.find(a => a.type === 'business');
  const mailingAddr = addresses.find(a => a.type === 'mailing');

  // linkedProjects
  const linkedProjects = allProjects;
  const linkedProjectIdsSet = new Set(linkedProjectIds);

  // Primary customer project IDs (this party is the debtor/customer on these projects)
  const primaryCustomerProjectIds = new Set(
    projectParties.filter(pp => pp.is_primary_customer).map(pp => pp.project_id)
  );

  // Open balance: sum project.balance_due for projects where this party is the primary customer
  const openBalance = linkedProjects
    .filter(p => primaryCustomerProjectIds.has(p.id) && (p.balance_due || 0) > 0)
    .reduce((s, p) => s + (p.balance_due || 0), 0);

  const activeCollections = 0; // placeholder
  const openLitigation = 0; // placeholder

  if (!party) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }

  const roleLabel = party.role_on_project
    ? party.role_on_project.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
    : null;

  function AddrLine({ addr }) {
    if (!addr) return <p className="text-sm text-gray-400">—</p>;
    return (
      <div className="text-sm text-gray-700 space-y-0.5">
        {(addr.street || addr.line1) && <p>{addr.street || addr.line1}</p>}
        {(addr.street2 || addr.line2) && <p>{addr.street2 || addr.line2}</p>}
        {(addr.city || addr.state || addr.zip) && <p>{[addr.city, addr.state, addr.zip].filter(Boolean).join(', ')}</p>}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      {/* Top bar */}
      <div className="bg-white border-b border-gray-200 px-8 h-11 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-semibold text-gray-500">Debtor: {party.company_name}</span>
      </div>

      <div className="px-8 py-6 max-w-[960px] space-y-5">
        {/* Header card */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-6 h-6 text-gray-500" />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-gray-900">{party.company_name}</h1>
              {roleLabel && (
                <span className="inline-block mt-1 text-xs font-medium px-2.5 py-0.5 bg-purple-100 text-purple-700 rounded-full">{roleLabel}</span>
              )}
            </div>
          </div>

          {/* Trust Score */}
          <div className="mt-4">
            <TrustScorePanel trustScore={trustScore} />
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-gray-100">
            {[
              { icon: FolderKanban, label: 'Total Projects', value: linkedProjects.length },
              { icon: DollarSign, label: 'Open Balance (AR)', value: openBalance > 0 ? `$${openBalance.toLocaleString()}` : '$0', red: openBalance > 0 },
              { icon: Briefcase, label: 'Active Collections', value: activeCollections },
              { icon: Scale, label: 'Open Litigation', value: openLitigation },
            ].map(s => (
              <div key={s.label} className="text-center">
                <p className="text-xs text-gray-400 mb-1">{s.label}</p>
                <p className={`text-lg font-bold ${s.red ? 'text-red-600' : 'text-gray-900'}`}>{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Contact Information */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Contact Information</h2>
            <button onClick={() => setShowEditContact(true)} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800">
              <Edit2 className="w-3.5 h-3.5" /> Edit
            </button>
          </div>

          {emails.length === 0 && phones.length === 0 && !businessAddr ? (
            <p className="text-sm text-gray-400 text-center py-4">No contact information added yet.</p>
          ) : (
            <div className="space-y-4">
              {emails.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Emails</p>
                  {emails.map(e => (
                    <div key={e.id} className="flex items-center gap-2 mb-1">
                      <Mail className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-sm text-gray-700">{e.value}</span>
                      {e.label && <span className="text-xs text-gray-400">({e.label})</span>}
                    </div>
                  ))}
                </div>
              )}
              {phones.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Phones</p>
                  {phones.map(ph => (
                    <div key={ph.id} className="flex items-center gap-2 mb-1">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-sm text-gray-700">{ph.value}</span>
                      {ph.label && <span className="text-xs text-gray-400">({ph.label})</span>}
                    </div>
                  ))}
                </div>
              )}
              {businessAddr && (
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Business Address</p>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5" />
                    <AddrLine addr={businessAddr} />
                  </div>
                </div>
              )}
              {mailingAddr && (
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Mailing Address</p>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5" />
                    <AddrLine addr={mailingAddr} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <Tabs defaultValue="projects">
            <div className="border-b border-gray-100 px-5">
              <TabsList className="h-11 bg-transparent p-0 gap-0">
                {[
                  { value: 'projects', label: 'Projects' },
                  { value: 'ar', label: 'AR & Invoices' },
                  { value: 'collections', label: 'Collections' },
                  { value: 'litigation', label: 'Litigation' },
                  { value: 'credit', label: 'Credit' },
                ].map(t => (
                  <TabsTrigger key={t.value} value={t.value}
                    className="h-full px-4 text-sm rounded-none bg-transparent shadow-none border-b-2 border-transparent text-gray-500 data-[state=active]:border-[#7C3AED] data-[state=active]:text-[#7C3AED] data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                  >{t.label}</TabsTrigger>
                ))}
              </TabsList>
            </div>

            <TabsContent value="projects" className="p-5">
              {linkedProjects.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">No projects linked yet.</p>
              ) : (
                <div className="space-y-2">
                  {linkedProjects.map(p => (
                    <div key={p.id} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-[#0D9488] hover:underline cursor-pointer" onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}>{p.name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{[p.city, p.state].filter(Boolean).join(', ')}</p>
                      </div>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                        p.status === 'active' ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-gray-100 text-gray-500 border-gray-200'
                      }`}>{p.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="ar" className="p-5">
              <p className="text-sm text-gray-400 text-center py-6">AR & invoice data will appear here.</p>
            </TabsContent>
            <TabsContent value="collections" className="p-5">
              <p className="text-sm text-gray-400 text-center py-6">Collections data will appear here.</p>
            </TabsContent>
            <TabsContent value="litigation" className="p-5">
              <p className="text-sm text-gray-400 text-center py-6">Litigation data will appear here.</p>
            </TabsContent>
            <TabsContent value="credit" className="p-5">
              <p className="text-sm text-gray-400 text-center py-6">Credit data will appear here.</p>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {showEditContact && (
        <EditContactModal
          partyId={partyId}
          emails={emails}
          phones={phones}
          businessAddr={businessAddr}
          mailingAddr={mailingAddr}
          onClose={() => setShowEditContact(false)}
        />
      )}
    </div>
  );
}