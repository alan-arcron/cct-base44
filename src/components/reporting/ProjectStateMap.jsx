import React, { useState, useMemo, useEffect, useRef } from 'react';
import { MapContainer, GeoJSON, Tooltip as LeafletTooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, X, ChevronRight, FolderKanban, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

// State abbreviation → full name
const STATE_NAMES = {
  AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',
  DE:'Delaware',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',
  KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',
  MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',
  NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',
  OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',
  TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',
  WI:'Wisconsin',WY:'Wyoming',DC:'District of Columbia'
};
const NAME_TO_ABBR = Object.fromEntries(Object.entries(STATE_NAMES).map(([k,v]) => [v, k]));

const WORKFLOW_LABELS = {
  in_research: 'In Research', in_research_queue: 'In Queue', pending_crm_review: 'Pending CRM',
  client_document_creation: 'Doc Creation', ready_to_mail: 'Ready to Mail', in_compliance: 'In Compliance',
  pending_client_review: 'Client Review', compliance_post_signature: 'Post-Signature',
  submitted_for_recording: 'Recording', recording_complete: 'Recorded', completed: 'Completed',
};

function getColorForCount(count, maxCount) {
  if (count === 0) return '#F1F5F9';
  const ratio = Math.min(count / Math.max(maxCount, 1), 1);
  if (ratio < 0.2) return '#C4B5FD';
  if (ratio < 0.4) return '#A78BFA';
  if (ratio < 0.6) return '#8B5CF6';
  if (ratio < 0.8) return '#7C3AED';
  return '#6D28D9';
}

export default function ProjectStateMap({ projects, organizations }) {
  const navigate = useNavigate();
  const [geoData, setGeoData] = useState(null);
  const [selectedState, setSelectedState] = useState(null);
  const [loading, setLoading] = useState(true);
  const geoRef = useRef(null);

  // Fetch GeoJSON
  useEffect(() => {
    fetch('https://raw.githubusercontent.com/PublicaMundi/MappingAPI/master/data/geojson/us-states.json')
      .then(r => r.json())
      .then(data => { setGeoData(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // State project counts (non-cancelled)
  const stateCounts = useMemo(() => {
    const counts = {};
    projects.filter(p => p.state && p.status !== 'cancelled').forEach(p => {
      counts[p.state] = (counts[p.state] || 0) + 1;
    });
    return counts;
  }, [projects]);

  const maxCount = useMemo(() => Math.max(...Object.values(stateCounts), 1), [stateCounts]);

  // Projects for selected state
  const stateProjects = useMemo(() => {
    if (!selectedState) return [];
    return projects.filter(p => p.state === selectedState && p.status !== 'cancelled');
  }, [projects, selectedState]);

  // Legend stops
  const legendStops = useMemo(() => {
    if (maxCount <= 1) return [{ label: '0', color: '#F1F5F9' }, { label: '1', color: '#7C3AED' }];
    return [
      { label: '0', color: '#F1F5F9' },
      { label: String(Math.ceil(maxCount * 0.25)), color: '#C4B5FD' },
      { label: String(Math.ceil(maxCount * 0.5)), color: '#A78BFA' },
      { label: String(Math.ceil(maxCount * 0.75)), color: '#8B5CF6' },
      { label: String(maxCount), color: '#6D28D9' },
    ];
  }, [maxCount]);

  // Style each state feature
  const styleFeature = (feature) => {
    const stateName = feature.properties?.name;
    const abbr = NAME_TO_ABBR[stateName] || '';
    const count = stateCounts[abbr] || 0;
    const isSelected = selectedState === abbr;
    return {
      fillColor: getColorForCount(count, maxCount),
      weight: isSelected ? 3 : 1,
      color: isSelected ? '#4C1D95' : '#CBD5E1',
      fillOpacity: isSelected ? 0.9 : 0.75,
    };
  };

  const onEachFeature = (feature, layer) => {
    const stateName = feature.properties?.name;
    const abbr = NAME_TO_ABBR[stateName] || '';
    const count = stateCounts[abbr] || 0;

    layer.bindTooltip(`<strong>${stateName}</strong><br/>${count} project${count !== 1 ? 's' : ''}`, {
      sticky: true,
      className: 'leaflet-tooltip-custom',
    });

    layer.on({
      click: () => setSelectedState(abbr || null),
      mouseover: (e) => {
        if (selectedState !== abbr) {
          e.target.setStyle({ weight: 2, color: '#7C3AED', fillOpacity: 0.85 });
        }
      },
      mouseout: (e) => {
        if (geoRef.current) geoRef.current.resetStyle(e.target);
      },
    });
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <h4 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-purple-500" />
          Project Distribution by State
        </h4>
        {selectedState && (
          <Button size="sm" variant="ghost" onClick={() => setSelectedState(null)} className="h-7 text-xs gap-1 text-gray-500">
            <X className="w-3 h-3" /> Clear selection
          </Button>
        )}
      </div>

      <div className="flex">
        {/* Map */}
        <div className={`relative transition-all ${selectedState ? 'w-3/5' : 'w-full'}`} style={{ minHeight: 380 }}>
          {loading ? (
            <div className="flex items-center justify-center h-[380px] text-gray-400 text-sm">Loading map…</div>
          ) : geoData ? (
            <>
              <MapContainer
                center={[39.8, -98.5]}
                zoom={4}
                style={{ height: 380, width: '100%', background: '#F8FAFC' }}
                zoomControl={true}
                scrollWheelZoom={false}
                doubleClickZoom={false}
                dragging={true}
                attributionControl={false}
              >
                <GeoJSON
                  ref={geoRef}
                  data={geoData}
                  style={styleFeature}
                  onEachFeature={onEachFeature}
                  key={selectedState || 'default'}
                />
              </MapContainer>

              {/* Legend */}
              <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-lg px-3 py-2 z-[1000]">
                <p className="text-[9px] font-semibold text-gray-500 uppercase mb-1">Projects</p>
                <div className="flex items-center gap-0.5">
                  {legendStops.map((s, i) => (
                    <div key={i} className="flex flex-col items-center">
                      <div className="w-6 h-3 rounded-sm" style={{ background: s.color }} />
                      <span className="text-[8px] text-gray-500 mt-0.5">{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick stats */}
              <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-lg px-3 py-2 z-[1000]">
                <p className="text-[9px] font-semibold text-gray-400 uppercase">Coverage</p>
                <p className="text-sm font-bold text-gray-900">
                  {Object.keys(stateCounts).length} <span className="text-xs font-normal text-gray-500">states</span>
                </p>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-[380px] text-gray-400 text-sm">Failed to load map data</div>
          )}
        </div>

        {/* Drilldown Panel */}
        {selectedState && (
          <div className="w-2/5 border-l border-gray-100 flex flex-col max-h-[380px]">
            <div className="px-4 py-3 border-b border-gray-100 bg-purple-50/50 flex-shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-sm font-bold text-gray-900">{STATE_NAMES[selectedState] || selectedState}</h5>
                  <p className="text-[10px] text-gray-500 mt-0.5">{stateProjects.length} active project{stateProjects.length !== 1 ? 's' : ''}</p>
                </div>
                <span className="text-lg font-bold text-purple-700">{stateProjects.length}</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {stateProjects.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-xs text-gray-400">
                  No projects in {STATE_NAMES[selectedState] || selectedState}
                </div>
              ) : (
                stateProjects.map(p => {
                  const org = organizations.find(o => o.id === p.organization_id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => navigate(createPageUrl(`ProjectProfile?id=${p.id}`))}
                      className="w-full text-left px-4 py-2.5 hover:bg-purple-50/40 transition-colors group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {p.job_number && (
                              <span className="text-[10px] font-mono text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">{p.job_number}</span>
                            )}
                            <span className="text-xs font-semibold text-gray-900 truncate">{p.name}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {org && <span className="text-[10px] text-gray-400 truncate">{org.name}</span>}
                            {p.workflow_status && (
                              <span className="text-[9px] font-semibold text-purple-600 capitalize">
                                {WORKFLOW_LABELS[p.workflow_status] || p.workflow_status.replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-purple-500 flex-shrink-0" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Custom tooltip styles */}
      <style>{`
        .leaflet-tooltip-custom {
          background: white !important;
          border: 1px solid #E2E8F0 !important;
          border-radius: 8px !important;
          padding: 6px 10px !important;
          font-size: 11px !important;
          font-family: 'Inter', sans-serif !important;
          box-shadow: 0 4px 12px rgba(0,0,0,0.08) !important;
          color: #1E293B !important;
        }
        .leaflet-tooltip-custom::before { display: none !important; }
        .leaflet-container { font-family: 'Inter', sans-serif !important; }
      `}</style>
    </div>
  );
}