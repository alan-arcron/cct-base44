import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, FileText, AlertCircle, CheckCircle2, Search, Filter } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import StateReferenceCard from '../components/state-library/StateReferenceCard';
import StateDetailModal from '../components/state-library/StateDetailModal';
import DocumentTemplatesTab from '../components/compliance-library/DocumentTemplatesTab';

const PROCESS_GUIDES = [
  {
    title: 'Identifying Project Type',
    icon: FileText,
    sections: [
      {
        heading: 'Public vs Private',
        content: `PUBLIC: Any project funded by government entity (federal, state, county, city, school district, etc.). Look for terms like "Department of Transportation," "County School Board," "Municipal Authority."\n\nPRIVATE: All other projects, including residential and commercial developments owned by private entities.`,
      },
      {
        heading: 'Common Indicators',
        content: `PUBLIC: Bid bonds, performance bonds, payment bonds required. Government entity listed as owner. Project on public land.\n\nPRIVATE: Owner is individual, LLC, corporation, or developer. No bond requirements (unless voluntary).`,
      },
    ],
  },
  {
    title: 'Determining Claimant Role',
    icon: CheckCircle2,
    sections: [
      {
        heading: 'General Contractor',
        content: 'Has direct contract with owner. Highest tier in construction pyramid. Usually manages entire project and hires all subcontractors.',
      },
      {
        heading: 'Subcontractor',
        content: 'Contracted by GC or another subcontractor. Does not have direct relationship with owner. Examples: plumbing, electrical, framing, HVAC.',
      },
      {
        heading: 'Supplier',
        content: 'Provides materials only (no labor). May deliver to GC, sub, or directly to jobsite. Must determine if delivery was "on credit" or "upon delivery."',
      },
      {
        heading: 'Remote Claimant',
        content: 'Anyone without direct contract with owner (all subs and suppliers on private jobs). This distinction triggers preliminary notice requirements in most states.',
      },
    ],
  },
  {
    title: 'Document Selection Logic',
    icon: AlertCircle,
    sections: [
      {
        heading: 'Preliminary Notice',
        content: 'USE WHEN: Subcontractor or supplier on private project who does not have direct contract with owner. Typically required within 45 days of first furnishing in FL.',
      },
      {
        heading: 'Notice to Owner (Public)',
        content: 'USE WHEN: Subcontractor or supplier on bonded public project. Different form and recipients than private preliminary notice.',
      },
      {
        heading: "Mechanics' Lien",
        content: 'USE WHEN: Private project, payment not received, preliminary notice already sent (if required). Must be filed within statutory deadline (usually 90 days from last furnishing).',
      },
      {
        heading: 'Bond Claim',
        content: 'USE WHEN: Public project (no lien rights exist). Must identify payment bond. Serve on contractor and surety within deadline.',
      },
    ],
  },
  {
    title: 'Mailing Service Methods',
    icon: FileText,
    sections: [
      {
        heading: 'Certified Mail (CERT)',
        content: 'Most common method. Provides USPS tracking and delivery confirmation. Required for most preliminary notices and bond claims. Service is met when mailed (in most states).',
      },
      {
        heading: 'Registered Mail (RRR / Restricted Return Receipt)',
        content: 'Higher security than certified mail. RRR = Restricted Return Receipt — only the named recipient can sign. Required by some states for liens and owner notices. More expensive and slower than certified.',
      },
      {
        heading: 'Overnight / Expedited Mail',
        content: 'Used when deadlines are extremely tight (e.g., 2-day mailing window after recording in Georgia). Must use a recognized carrier (USPS, FedEx, UPS).',
      },
      {
        heading: 'Regular Mail',
        content: 'First-class USPS mail. Used for releases, follow-up notices, and optional courtesy copies. Not acceptable for primary notice service unless specified by state statute.',
      },
    ],
  },
  {
    title: 'Recipients by Document Type',
    icon: CheckCircle2,
    sections: [
      {
        heading: 'Preliminary Notice / Notice to Owner',
        content: 'Owner (or Reputed Owner), General Contractor, Lender (if known). In Florida, the notice MUST BE RECEIVED by the deadline — not just mailed.',
      },
      {
        heading: 'Bond Claim / Notice of Nonpayment',
        content: 'General Contractor AND Surety (bonding company). Both must receive notice. Certified mail required to both parties.',
      },
      {
        heading: 'Mechanics Lien',
        content: 'Filed/recorded with the county recorder or probate court. Owner must receive a mailed copy within statutory window (e.g., 15 days in Florida). Typically: Certified mail to Owner.',
      },
      {
        heading: 'Lien Release',
        content: 'Regular mail to all parties: Owner, GC, Lender. Keep proof of mailing.',
      },
    ],
  },
];

export default function InternalComplianceLibrary() {
  const [searchTerm, setSearchTerm] = useState('');
  const [prelimFilter, setprelimFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('state_rules');
  const [selectedState, setSelectedState] = useState(null);
  const [guideSearch, setGuideSearch] = useState('');

  const { data: states = [], isLoading } = useQuery({
    queryKey: ['stateRightsReferences'],
    queryFn: () => base44.entities.StateRightsReference.list('-state_name', 100),
  });

  const filteredStates = useMemo(() => {
    return states.filter(state => {
      const matchesSearch =
        state.state_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        state.state_code?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPrelim =
        prelimFilter === 'all' ||
        (prelimFilter === 'required' && state.prelim_notice_required === true) ||
        (prelimFilter === 'not_required' && state.prelim_notice_required !== true);
      return matchesSearch && matchesPrelim;
    });
  }, [states, searchTerm, prelimFilter]);

  const filteredGuides = PROCESS_GUIDES.filter(g =>
    !guideSearch || g.title.toLowerCase().includes(guideSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Compliance Library</h1>
          <p className="text-xs text-gray-400">State rules, process guides, mailing methods & internal reference</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-purple-50 text-purple-700 border-purple-200">
          <BookOpen className="w-3 h-3 mr-1.5" /> Internal View
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="state_rules">State-by-State Rules</TabsTrigger>
            <TabsTrigger value="doc_templates">Document Templates</TabsTrigger>
            <TabsTrigger value="process_guides">Process Guides</TabsTrigger>
            <TabsTrigger value="definitions">Definitions & Classifications</TabsTrigger>
          </TabsList>

          {/* STATE RULES TAB */}
          <TabsContent value="state_rules">
            {/* Search & Filters */}
            <div className="mb-6 flex gap-4 flex-wrap items-end">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  className="pl-10 h-10 bg-white"
                  placeholder="Search by state name or code..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase">Preliminary Notice</label>
                <select
                  value={prelimFilter}
                  onChange={e => setprelimFilter(e.target.value)}
                  className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white hover:bg-gray-50"
                >
                  <option value="all">All States</option>
                  <option value="required">Required</option>
                  <option value="not_required">Not Required</option>
                </select>
              </div>
            </div>

            <div className="mb-4">
              <p className="text-sm text-gray-500">
                Showing <span className="font-semibold text-gray-800">{filteredStates.length}</span> state{filteredStates.length !== 1 ? 's' : ''}
              </p>
            </div>

            {isLoading ? (
              <div className="text-center py-16 text-gray-400">Loading states...</div>
            ) : filteredStates.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                <p className="text-gray-500 text-sm">No states found matching your filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredStates.map(state => (
                  <StateReferenceCard
                    key={state.id}
                    state={state}
                    onClick={() => setSelectedState(state)}
                  />
                ))}
              </div>
            )}

            {states.length === 0 && !isLoading && (
              <div className="text-center py-12 bg-white rounded-xl border-2 border-dashed border-gray-200 mt-4">
                <p className="text-gray-500 mb-2">No state references added yet.</p>
                <p className="text-sm text-gray-400">State data will appear here as it's added to the database.</p>
              </div>
            )}
          </TabsContent>

          {/* DOCUMENT TEMPLATES TAB */}
          <TabsContent value="doc_templates">
            <DocumentTemplatesTab />
          </TabsContent>

          {/* PROCESS GUIDES TAB */}
          <TabsContent value="process_guides">
            <div className="mb-4">
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search guides..."
                  value={guideSearch}
                  onChange={e => setGuideSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredGuides.map((guide, idx) => (
                <div key={idx} className="bg-white border border-gray-200 rounded-xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                      <guide.icon className="w-5 h-5 text-purple-600" />
                    </div>
                    <h3 className="text-base font-bold text-gray-900">{guide.title}</h3>
                  </div>
                  {guide.sections.map((section, sIdx) => (
                    <div key={sIdx} className="mb-4 last:mb-0">
                      <p className="text-sm font-bold text-gray-800 mb-2">{section.heading}</p>
                      <p className="text-sm text-gray-600 whitespace-pre-line">{section.content}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </TabsContent>

          {/* DEFINITIONS TAB */}
          <TabsContent value="definitions">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-base font-bold text-gray-900 mb-4">Project Classifications</h3>
                <div className="space-y-4">
                  {[
                    { term: 'Residential', def: 'Single-family homes, townhomes, condos intended for dwelling. Includes new construction and renovations.' },
                    { term: 'Commercial / Private', def: 'Office buildings, retail, warehouses, industrial facilities. Not intended for residential occupancy.' },
                    { term: 'Public / Government', def: 'Funded by government entity. Schools, roads, bridges, government buildings. Payment bond required on federal projects over $150k.' },
                    { term: 'DOT', def: 'Department of Transportation projects. Highway, bridge, and transportation infrastructure. Always treated as public for lien/bond purposes.' },
                    { term: 'Federal', def: 'Projects on federal land or funded by federal appropriations. Miller Act governs payment bond claims (no lien rights on federal property).' },
                  ].map(({ term, def }) => (
                    <div key={term}>
                      <p className="text-sm font-bold text-gray-800">{term}</p>
                      <p className="text-sm text-gray-600 mt-1">{def}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-base font-bold text-gray-900 mb-4">Party Roles</h3>
                <div className="space-y-4">
                  {[
                    { term: 'Owner', def: 'Holds legal title to property. May be individual, LLC, corporation, or government entity.' },
                    { term: 'Reputed Owner', def: 'Party appearing to be owner (e.g., developer acting on behalf of actual owner). Used when true owner is unclear.' },
                    { term: 'General Contractor', def: 'Direct contract with owner. Manages project and hires subs. Highest tier in construction pyramid.' },
                    { term: 'Subcontractor', def: 'Performs specific trade work. Contracted by GC or another sub.' },
                    { term: 'Supplier', def: 'Provides materials only. May or may not deliver to site.' },
                    { term: 'Surety', def: 'Bonding company that issues the payment/performance bond. Party to bond claims on public projects.' },
                  ].map(({ term, def }) => (
                    <div key={term}>
                      <p className="text-sm font-bold text-gray-800">{term}</p>
                      <p className="text-sm text-gray-600 mt-1">{def}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-base font-bold text-gray-900 mb-4">Common Edge Cases</h3>
                <div className="space-y-4">
                  {[
                    { term: 'Design-Build Projects', def: 'Contractor also provides design services. Treated as GC for lien purposes.' },
                    { term: 'Owner-Occupied Construction', def: 'Owner acts as their own GC. Subcontractors have direct contract with owner (no prelim notice needed in most states).' },
                    { term: 'Leasehold Improvements', def: "Tenant hires contractor to improve rented space. Lien attaches to tenant's leasehold interest, not underlying property (in most states)." },
                    { term: 'Supplier-to-Supplier', def: 'In some states (e.g., Minnesota), a supplier selling to another supplier has no lien rights. Always check sold-to role.' },
                    { term: 'No NOC Filed (Georgia)', def: 'If no Notice of Commencement was filed in Georgia, use Supplier Notice (#3SN) instead of Notice to Contractor (#3) for sub/supplier pathway.' },
                  ].map(({ term, def }) => (
                    <div key={term}>
                      <p className="text-sm font-bold text-gray-800">{term}</p>
                      <p className="text-sm text-gray-600 mt-1">{def}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <h3 className="text-base font-bold text-gray-900 mb-4">Document Code Reference</h3>
                <div className="space-y-2">
                  {[
                    ['#1 / FL1 / AL-1', 'Mechanics Lien / Verified Statement of Lien'],
                    ['#2 / AL-2', 'Notice to Owner – Unpaid Balance / Notice of Intent'],
                    ['#3 / FL3 / AL-3', 'Preliminary Notice / Notice to Owner'],
                    ['#3SN', 'Supplier Notice – generic preliminary notice'],
                    ['#3RES', 'Residential Notice to Owner'],
                    ['#4', 'Preliminary Notice of Lien Rights (GA) / Notice of Contract (MA)'],
                    ['#5', 'Miller Act Bond Claim (Federal)'],
                    ['#6 / FL6 / AL-6SN', 'Notice to Contractor – public bond preliminary'],
                    ['#6SN', 'Generic Preliminary Notice of Furnishing'],
                    ['#7 / FL7 / AL-7', 'Notice of Claim Under Bond / Notice of Nonpayment'],
                    ['#8', 'Lien on Public Funds'],
                    ['REL', 'Release of Lien'],
                    ['CCT_REVIEW', 'Internal flag — route to CCT attorney coordination'],
                  ].map(([code, desc]) => (
                    <div key={code} className="flex gap-3 py-1.5 border-b border-gray-50 last:border-0">
                      <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded w-36 flex-shrink-0">{code}</span>
                      <span className="text-xs text-gray-600">{desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* State Detail Modal — internal view with all notes */}
      {selectedState && (
        <StateDetailModal
          state={selectedState}
          onClose={() => setSelectedState(null)}
          isClientView={false}
        />
      )}
    </div>
  );
}