import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Search, Plus, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import PartyCard from '../components/parties/PartyCard';
import AddCustomerModal from '../components/parties/AddCustomerModal';

export default function PartyDirectory() {
  const [tab, setTab] = useState('my');
  const [search, setSearch] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const navigate = useNavigate();

  const { data: currentUser } = useQuery({
    queryKey: ['current_user'],
    queryFn: () => base44.auth.me(),
  });

  const orgId = currentUser?.organization_id;

  const { data: parties = [], refetch: refetchParties } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
  });

  // All projects - filter client's own by org_id OR created_by as fallback
  const { data: allProjects = [] } = useQuery({
    queryKey: ['projects_all'],
    queryFn: () => base44.entities.Project.list('-created_date', 500),
  });

  const { data: projectParties = [] } = useQuery({
    queryKey: ['project_parties'],
    queryFn: () => base44.entities.ProjectParty.list('-created_date', 500),
  });

  const { data: trustScores = [] } = useQuery({
    queryKey: ['trust_scores'],
    queryFn: () => base44.entities.TrustScore.list('-created_date', 200),
  });

  const { data: myOrgInvoices = [] } = useQuery({
    queryKey: ['invoices_org', orgId],
    queryFn: () => orgId
      ? base44.entities.Invoice.filter({ organization_id: orgId })
      : base44.entities.Invoice.list('-created_date', 200),
    enabled: !!currentUser,
  });

  // My projects = org match, or created_by match as fallback
  const myOrgProjects = allProjects.filter(p =>
    (orgId && p.organization_id === orgId) ||
    (currentUser?.email && p.created_by === currentUser.email)
  );
  const myOrgProjectIds = new Set(myOrgProjects.map(p => p.id));

  // Parties that are primary_customer on at least one of my projects
  const myCustomerPartyIds = new Set(
    projectParties
      .filter(pp => myOrgProjectIds.has(pp.project_id) && pp.is_primary_customer)
      .map(pp => pp.party_id)
  );

  // ALL parties linked to any of my projects (Owner, GC, Surety, Sub, etc.)
  const myProjectPartyIds = new Set(
    projectParties
      .filter(pp => myOrgProjectIds.has(pp.project_id))
      .map(pp => pp.party_id)
  );

  // Also include parties directly created under this org (standalone customers)
  const orgPartyIds = new Set(
    parties.filter(p => orgId && p.organization_id === orgId).map(p => p.id)
  );

  // "My Customers" = only parties directly linked to this org
  const myPartyIds = orgPartyIds;

  const filtered = parties.filter(p => {
    const inSearch = !search || p.company_name?.toLowerCase().includes(search.toLowerCase());
    const inTab = tab === 'all' || myPartyIds.has(p.id);
    return inSearch && inTab;
  });

  const getTrustScore = (partyId) => trustScores.find(t => t.party_id === partyId);
  const getProjectCount = (partyId) => projectParties.filter(pp => myOrgProjectIds.has(pp.project_id) && pp.party_id === partyId).length;
  const getOpenBalance = (partyId) => {
    return myOrgInvoices
      .filter(i => i.party_id === partyId && i.status !== 'paid')
      .reduce((s, i) => s + ((i.amount || 0) - (i.amount_paid || 0)), 0);
  };

  const myCount = parties.filter(p => myPartyIds.has(p.id)).length;
  const allCount = parties.length;

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-11 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-500">Clients</span>
        <button
          onClick={() => setShowAddCustomer(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#7C3AED] text-white rounded-lg hover:bg-[#6D28D9]"
        >
          <Plus className="w-3.5 h-3.5" /> Add Customer
        </button>
      </div>

      <div className="px-8 py-6 max-w-[960px]">
        {/* Search */}
        <div className="relative mb-5">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
            placeholder="Search parties..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Tabs */}
        <div className="flex mb-6 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <button
            onClick={() => setTab('my')}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${tab === 'my' ? 'bg-[#7C3AED] text-white' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            My Customers ({myCount})
          </button>
          <button
            onClick={() => setTab('all')}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${tab === 'all' ? 'bg-[#7C3AED] text-white' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            All Parties ({allCount})
          </button>
        </div>

        {/* Party grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <Building2 className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">No parties found</p>
            <button onClick={() => setShowAddCustomer(true)} className="mt-4 text-sm text-[#7C3AED] hover:underline">
              Add a customer to get started
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filtered.map(p => (
              <PartyCard
                key={p.id}
                party={p}
                trustScore={getTrustScore(p.id)}
                projectCount={getProjectCount(p.id)}
                openBalance={getOpenBalance(p.id)}
                isCustomer={myCustomerPartyIds.has(p.id)}
              />
            ))}
          </div>
        )}
      </div>

      <AddCustomerModal open={showAddCustomer} onClose={() => setShowAddCustomer(false)} onSuccess={() => refetchParties()} />
    </div>
  );
}