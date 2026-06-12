import React, { useState, useMemo } from 'react';
import { Search, ExternalLink, BookOpen, MapPin, FileText, Building2, Bookmark, Filter, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

// ── RESEARCH RESOURCES DATA MODEL ────────────────────────────────────────────

const NATIONWIDE_TOOLS = [
  {
    id: 'county-library',
    name: 'County Library',
    description: 'Comprehensive county recorder reference database with recording info, documents, and research resources',
    category: 'Recording / Filing',
    state: 'Nationwide',
    county: null,
    url: '/CountyLibrary',
    tags: ['county', 'recorder', 'filing', 'recording', 'library', 'nationwide'],
    tab: 'property_tools',
    isFavorite: true,
    internal: true,
  },
  {
    id: 'parcelquest',
    name: 'ParcelQuest',
    description: 'Parcel and assessor research platform commonly used for ownership and property detail verification.',
    category: 'Property Research',
    state: 'Nationwide',
    county: null,
    url: 'https://www.parcelquest.com/',
    tags: ['property', 'ownership', 'parcel', 'assessor', 'nationwide'],
    tab: 'property_tools',
    isFavorite: true,
  },
  {
    id: 'regrid',
    name: 'Regrid',
    description: 'Parcel map and nationwide property data search tool for parcel boundaries, ownership clues, and GIS context.',
    category: 'Property Research / GIS',
    state: 'Nationwide',
    county: null,
    url: 'https://regrid.com/',
    tags: ['gis', 'mapping', 'parcel', 'boundaries', 'ownership', 'nationwide'],
    tab: 'property_tools',
    isFavorite: true,
  },
];

const COUNTY_PROPERTY_TOOLS = [
  // Florida
  { id: 'md-pa', name: 'Miami-Dade Property Appraiser', description: 'Official property records and ownership data', category: 'Property Research', state: 'FL', county: 'Miami-Dade', url: 'https://www.miamidade.gov/pa/', tags: ['property', 'appraiser', 'ownership'], tab: 'property_tools' },
  { id: 'md-gis', name: 'Miami-Dade GIS Map Search', description: 'Interactive parcel mapping and boundary visualization', category: 'GIS / Mapping', state: 'FL', county: 'Miami-Dade', url: 'https://gis-mdc.opendata.arcgis.com/', tags: ['gis', 'mapping', 'parcel'], tab: 'property_tools' },
  { id: 'md-tax', name: 'Miami-Dade Tax Collector', description: 'Tax records and payment status', category: 'Tax / Assessor', state: 'FL', county: 'Miami-Dade', url: 'https://www.miamidade.gov/taxes/', tags: ['tax', 'collector'], tab: 'property_tools' },
  { id: 'bw-pa', name: 'Broward Property Appraiser', description: 'Property records and ownership verification', category: 'Property Research', state: 'FL', county: 'Broward', url: 'https://bcpa.net/', tags: ['property', 'appraiser', 'ownership'], tab: 'property_tools' },
  { id: 'bw-rc', name: 'Broward Records Search', description: 'Property record card lookup', category: 'Property Research', state: 'FL', county: 'Broward', url: 'https://bcpa.net/RecCard.asp', tags: ['property', 'records'], tab: 'property_tools' },
  { id: 'pb-pa', name: 'Palm Beach Property Appraiser', description: 'Official property data and assessments', category: 'Property Research', state: 'FL', county: 'Palm Beach', url: 'https://www.pbcgov.org/papa/', tags: ['property', 'appraiser', 'ownership'], tab: 'property_tools' },
  { id: 'pb-gis', name: 'Palm Beach GIS Map', description: 'Parcel mapping and property search', category: 'GIS / Mapping', state: 'FL', county: 'Palm Beach', url: 'https://www.pbcgov.org/papa/Asps/PropertySearchByID.aspx', tags: ['gis', 'mapping', 'parcel'], tab: 'property_tools' },
  // Alabama
  { id: 'jf-rc', name: 'Jefferson Revenue Commissioner', description: 'Property tax and assessment data', category: 'Property Research', state: 'AL', county: 'Jefferson', url: 'https://www.jccal.org/revenue/', tags: ['property', 'tax', 'assessor'], tab: 'property_tools' },
  { id: 'jf-ta', name: 'Jefferson Tax Assessor', description: 'Property valuation and tax information', category: 'Tax / Assessor', state: 'AL', county: 'Jefferson', url: 'https://www.jccal.org/revenue/tax-assessor/', tags: ['tax', 'assessor'], tab: 'property_tools' },
];

const DOCUMENT_SEARCH_TOOLS = [
  { id: 'md-or', name: 'Miami-Dade Official Records', description: 'Recorded deeds, liens, and instruments', category: 'Official Records', state: 'FL', county: 'Miami-Dade', url: 'https://www.miami-dadeclerk.com/official-records.asp', tags: ['official records', 'deed', 'lien'], tab: 'document_search', recordType: 'Official Records' },
  { id: 'md-cc', name: 'Miami-Dade Clerk of Courts', description: 'Court records and case search', category: 'Clerk of Court', state: 'FL', county: 'Miami-Dade', url: 'https://www.miami-dadeclerk.com/', tags: ['clerk', 'court', 'case'], tab: 'document_search', recordType: 'Clerk of Court' },
  { id: 'bw-or', name: 'Broward Official Records Search', description: 'Document recording and search', category: 'Official Records', state: 'FL', county: 'Broward', url: 'https://officialrecords.broward.org/', tags: ['official records', 'recording'], tab: 'document_search', recordType: 'Official Records' },
  { id: 'jf-pr', name: 'Jefferson Probate Court Records', description: 'Probate and estate filings', category: 'Probate', state: 'AL', county: 'Jefferson', url: 'https://www.jccal.org/probate/', tags: ['probate', 'estate'], tab: 'document_search', recordType: 'Probate' },
];

const INTERNAL_GUIDES = [
  {
    id: 'ownership-verification',
    title: 'Ownership Verification Process',
    topic: 'Ownership',
    category: 'Internal Guide',
    keywords: ['ownership', 'verification', 'property appraiser', 'deed', 'transfer'],
    tab: 'guides',
    steps: [
      '1. Search property appraiser by address or parcel ID',
      '2. Verify current owner name matches client-provided information',
      '3. Check for recent transfers or deeds (look for quit claim, warranty deed, etc.)',
      '4. If ownership is unclear, search official records for recorded deeds',
      '5. Flag discrepancies for CRM review',
    ],
  },
  {
    id: 'correct-parties',
    title: 'Identifying Correct Parties',
    topic: 'Party Identification',
    category: 'Internal Guide',
    keywords: ['parties', 'contractor', 'subcontractor', 'supplier', 'hierarchy'],
    tab: 'guides',
    steps: [
      '1. Start with general contractor — verify license and business entity',
      '2. Trace subcontractor hierarchy (who hired who)',
      '3. For suppliers, confirm delivery location and recipient',
      '4. Verify business entity type (LLC, Corp, DBA) via Sunbiz or Secretary of State',
      '5. Document all party relationships in project notes',
    ],
  },
  {
    id: 'legal-description',
    title: 'Reading Legal Descriptions',
    topic: 'Legal Description',
    category: 'Internal Guide',
    keywords: ['legal description', 'lot', 'block', 'metes', 'bounds', 'parcel'],
    tab: 'guides',
    steps: [
      '1. Look for lot/block/subdivision format (most common)',
      '2. Metes and bounds descriptions require careful review — flag for CRM if uncertain',
      '3. Match legal description to property appraiser records',
      '4. Verify property is within county jurisdiction',
      '5. Copy exact legal description into project record (do not paraphrase)',
    ],
  },
  {
    id: 'tenant-vs-owner',
    title: 'Tenant vs Owner Identification',
    topic: 'Ownership',
    category: 'Internal Guide',
    keywords: ['tenant', 'owner', 'lease', 'reputed owner'],
    tab: 'guides',
    steps: [
      '1. Check property appraiser for titled owner',
      '2. Review contract for lessee vs. lessor language',
      '3. If tenant project, identify landlord as potential reputed owner',
      '4. Document tenant improvements vs. core property work',
      '5. Escalate tenant scenarios to CRM if ambiguous',
    ],
  },
  {
    id: 'reputed-owner',
    title: 'Reputed Owner Analysis',
    topic: 'Ownership',
    category: 'Internal Guide',
    keywords: ['reputed owner', 'owner', 'apparent', 'authority'],
    tab: 'guides',
    steps: [
      '1. Reputed owner = person exercising apparent ownership authority',
      '2. Common scenarios: tenants, property managers, developers',
      '3. Document evidence of control (signed contracts, payment, directing work)',
      '4. Include both titled owner and reputed owner in notice if applicable',
      '5. Flag complex ownership structures for CRM review',
    ],
  },
];

const SAVED_LINKS = [
  { id: 'fl-sunbiz', name: 'Florida Division of Corporations (Sunbiz)', description: 'Business entity search and corporate filings', category: 'Business Entity Search', state: 'FL', url: 'https://dos.myflorida.com/sunbiz/', tags: ['business', 'entity', 'corporate', 'florida'], tab: 'saved_links' },
  { id: 'al-sos', name: 'Alabama Secretary of State', description: 'Business registration and entity verification', category: 'Business Entity Search', state: 'AL', url: 'https://www.sos.alabama.gov/', tags: ['business', 'entity', 'alabama'], tab: 'saved_links' },
  { id: 'fl-dbpr', name: 'DBPR License Search (FL)', description: 'Contractor and professional licensing lookup', category: 'Contractor Licensing', state: 'FL', url: 'https://www.myfloridalicense.com/wl11.asp', tags: ['contractor', 'license', 'florida'], tab: 'saved_links' },
  { id: 'nefar-guide', name: 'NEFAR Lien Law Guide', description: 'Construction lien law reference material', category: 'Reference Materials', state: 'FL', url: '#', tags: ['lien law', 'reference'], tab: 'saved_links' },
  { id: 'fl-statutes', name: 'Florida Statutes (Chapter 713)', description: 'Construction liens statute text', category: 'State Statutes', state: 'FL', url: 'http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&Title=->2023->Chapter%20713', tags: ['statute', 'lien', 'florida'], tab: 'saved_links' },
  { id: 'al-statutes', name: 'Alabama Code (Title 35)', description: 'Alabama mechanics lien statutes', category: 'State Statutes', state: 'AL', url: 'https://codes.findlaw.com/al/title-35-property/', tags: ['statute', 'lien', 'alabama'], tab: 'saved_links' },
];

// Combine all resources into single searchable dataset
const ALL_RESOURCES = [
  ...NATIONWIDE_TOOLS,
  ...COUNTY_PROPERTY_TOOLS,
  ...DOCUMENT_SEARCH_TOOLS,
  ...INTERNAL_GUIDES.map(g => ({ ...g, name: g.title, description: g.steps.join(' ') })),
  ...SAVED_LINKS,
];

// ── COMPONENT ────────────────────────────────────────────────────────────────

export default function ResearchToolkit() {
  const [globalSearch, setGlobalSearch] = useState('');
  const [activeTab, setActiveTab] = useState('property_tools');
  const [stateFilter, setStateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [countyFilter, setCountyFilter] = useState('all');
  const [recordTypeFilter, setRecordTypeFilter] = useState('all');

  // Extract unique filter values
  const states = ['all', ...new Set(ALL_RESOURCES.map(r => r.state).filter(Boolean))];
  const categories = ['all', ...new Set(ALL_RESOURCES.map(r => r.category).filter(Boolean))];
  const counties = ['all', ...new Set(ALL_RESOURCES.filter(r => r.county).map(r => r.county))];
  const recordTypes = ['all', ...new Set(DOCUMENT_SEARCH_TOOLS.map(r => r.recordType).filter(Boolean))];

  // Global search and filter logic
  const filteredResources = useMemo(() => {
    return ALL_RESOURCES.filter(resource => {
      // Tab filter
      if (resource.tab !== activeTab) return false;

      // Global search
      if (globalSearch.trim()) {
        const query = globalSearch.toLowerCase();
        const matchName = resource.name?.toLowerCase().includes(query);
        const matchDescription = resource.description?.toLowerCase().includes(query);
        const matchCategory = resource.category?.toLowerCase().includes(query);
        const matchState = resource.state?.toLowerCase().includes(query);
        const matchCounty = resource.county?.toLowerCase().includes(query);
        const matchTags = resource.tags?.some(t => t.toLowerCase().includes(query));
        const matchKeywords = resource.keywords?.some(k => k.toLowerCase().includes(query));
        if (!matchName && !matchDescription && !matchCategory && !matchState && !matchCounty && !matchTags && !matchKeywords) {
          return false;
        }
      }

      // State filter
      if (stateFilter !== 'all' && resource.state !== stateFilter && resource.state !== 'Nationwide') {
        return false;
      }

      // Category filter
      if (categoryFilter !== 'all' && resource.category !== categoryFilter) {
        return false;
      }

      // County filter (only for property/doc tools)
      if (countyFilter !== 'all' && resource.county && resource.county !== countyFilter) {
        return false;
      }

      // Record type filter (only for document search)
      if (recordTypeFilter !== 'all' && resource.recordType && resource.recordType !== recordTypeFilter) {
        return false;
      }

      return true;
    });
  }, [activeTab, globalSearch, stateFilter, categoryFilter, countyFilter, recordTypeFilter]);

  // Group results by county for property/doc tabs
  const groupedByCounty = useMemo(() => {
    const grouped = {};
    filteredResources.forEach(r => {
      if (r.county) {
        const key = `${r.county}, ${r.state}`;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(r);
      } else {
        // Nationwide tools get their own group
        const key = r.state === 'Nationwide' ? 'Nationwide' : 'Other';
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(r);
      }
    });
    return grouped;
  }, [filteredResources]);

  const clearFilters = () => {
    setGlobalSearch('');
    setStateFilter('all');
    setCategoryFilter('all');
    setCountyFilter('all');
    setRecordTypeFilter('all');
  };

  const activeFilterCount = [stateFilter, categoryFilter, countyFilter, recordTypeFilter].filter(f => f !== 'all').length;

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Research Toolkit</h1>
          <p className="text-xs text-gray-400">Property research, document search & internal guides</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-teal-50 text-teal-700 border-teal-200">
          <Search className="w-3 h-3 mr-1.5" /> {filteredResources.length} Resources
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {/* Global Search & Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name, county, state, category, or keyword..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            {(globalSearch || activeFilterCount > 0) && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-600 px-3 py-2 border border-gray-200 rounded-lg hover:border-red-200 transition-colors"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>

          {/* Filter Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <Filter className="w-3 h-3" />
              <span>Filters:</span>
            </div>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                {states.map(s => (
                  <SelectItem key={s} value={s} className="text-xs">
                    {s === 'all' ? 'All States' : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-48 h-8 text-xs">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(c => (
                  <SelectItem key={c} value={c} className="text-xs">
                    {c === 'all' ? 'All Categories' : c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(activeTab === 'property_tools' || activeTab === 'document_search') && (
              <Select value={countyFilter} onValueChange={setCountyFilter}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue placeholder="All Counties" />
                </SelectTrigger>
                <SelectContent>
                  {counties.map(c => (
                    <SelectItem key={c} value={c} className="text-xs">
                      {c === 'all' ? 'All Counties' : c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {activeTab === 'document_search' && (
              <Select value={recordTypeFilter} onValueChange={setRecordTypeFilter}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  {recordTypes.map(t => (
                    <SelectItem key={t} value={t} className="text-xs">
                      {t === 'all' ? 'All Types' : t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {activeFilterCount} active
              </Badge>
            )}
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="property_tools">Property Research</TabsTrigger>
            <TabsTrigger value="document_search">Document Search</TabsTrigger>
            <TabsTrigger value="guides">Internal Guides</TabsTrigger>
            <TabsTrigger value="saved_links">Saved Links</TabsTrigger>
          </TabsList>

          {/* PROPERTY TOOLS TAB */}
          <TabsContent value="property_tools">
            {filteredResources.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
                <Search className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No property research tools found</p>
              </div>
            ) : (
              <div className="space-y-6">
                {Object.entries(groupedByCounty).map(([location, tools]) => (
                  <div key={location}>
                    <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-teal-600" />
                      {location}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {tools.map(tool => (
                        <a
                          key={tool.id}
                          href={tool.url}
                          target={tool.internal ? '_self' : '_blank'}
                          rel={tool.internal ? '' : 'noopener noreferrer'}
                          className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md hover:border-teal-300 transition-all group"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="text-sm font-bold text-gray-900 group-hover:text-teal-700 flex-1">{tool.name}</h4>
                            {tool.isFavorite && (
                              <Bookmark className="w-3.5 h-3.5 text-teal-600 fill-teal-600" />
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mb-3 line-clamp-2">{tool.description}</p>
                          <div className="flex items-center justify-between">
                            <Badge variant="secondary" className="text-[10px]">{tool.category}</Badge>
                            <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-teal-600" />
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* DOCUMENT SEARCH TAB */}
          <TabsContent value="document_search">
            {filteredResources.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
                <FileText className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No document search tools found</p>
              </div>
            ) : (
              <div className="space-y-6">
                {Object.entries(groupedByCounty).map(([location, tools]) => (
                  <div key={location}>
                    <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-purple-600" />
                      {location}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {tools.map(tool => (
                        <a
                          key={tool.id}
                          href={tool.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md hover:border-purple-300 transition-all group"
                        >
                          <h4 className="text-sm font-bold text-gray-900 group-hover:text-purple-700 mb-2">{tool.name}</h4>
                          <p className="text-xs text-gray-500 mb-3 line-clamp-2">{tool.description}</p>
                          <div className="flex items-center justify-between">
                            <Badge variant="secondary" className="text-[10px]">{tool.recordType || tool.category}</Badge>
                            <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-purple-600" />
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* INTERNAL GUIDES TAB */}
          <TabsContent value="guides">
            {filteredResources.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
                <BookOpen className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No internal guides found</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {filteredResources.map(guide => (
                  <div key={guide.id} className="bg-white border border-gray-200 rounded-xl p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-base font-bold text-gray-900">{guide.title}</h3>
                        <Badge variant="outline" className="text-[10px] mt-1">{guide.topic}</Badge>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {INTERNAL_GUIDES.find(g => g.id === guide.id)?.steps.map((step, idx) => (
                        <p key={idx} className="text-sm text-gray-600">{step}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* SAVED LINKS TAB */}
          <TabsContent value="saved_links">
            {filteredResources.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
                <Bookmark className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No saved links found</p>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                  <h3 className="text-sm font-semibold text-gray-700">Frequently Used Resources</h3>
                </div>
                <div className="divide-y divide-gray-50">
                  {filteredResources.map(link => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors group"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Bookmark className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-gray-900 group-hover:text-teal-700 truncate">{link.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-xs text-gray-400">{link.category}</p>
                            {link.state && link.state !== 'Nationwide' && (
                              <>
                                <span className="text-xs text-gray-300">•</span>
                                <Badge variant="outline" className="text-[10px]">{link.state}</Badge>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-300 group-hover:text-teal-600 flex-shrink-0 ml-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}