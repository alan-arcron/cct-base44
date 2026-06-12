import React, { useState, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Search, Filter } from 'lucide-react';
import { Input } from '@/components/ui/input';
import StateReferenceCard from '../components/state-library/StateReferenceCard';
import StateDetailModal from '../components/state-library/StateDetailModal';

export default function StateRightsLibrary() {
  const [searchTerm, setSearchTerm] = useState('');
  const [prelimFilter, setprelimFilter] = useState('all');
  const [selectedState, setSelectedState] = useState(null);
  const [isInternalUser, setIsInternalUser] = useState(false);

  useEffect(() => {
    base44.auth.me().then(user => {
      setIsInternalUser(user?.role?.startsWith('internal') ?? false);
    }).catch(() => {});
  }, []);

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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="text-center py-12">
          <p className="text-gray-600">Loading state references...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-1">State Compliance Library</h1>
          <p className="text-gray-600">Quick reference guide for lien and bond claim rights by state</p>
        </div>
      </div>

      {/* Content */}
      <div className="px-8 py-8">
        <div className="max-w-7xl mx-auto">
          {/* Search & Filters */}
          <div className="mb-6 space-y-4">
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                className="pl-10 h-10 bg-white"
                placeholder="Search by state name or code..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Filters */}
            <div className="flex gap-4 flex-wrap">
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
          </div>

          {/* Results Count */}
          <div className="mb-4">
            <p className="text-sm text-gray-600">
              Showing <span className="font-semibold text-gray-900">{filteredStates.length}</span> state{filteredStates.length !== 1 ? 's' : ''}
            </p>
          </div>

          {/* State Grid */}
          {filteredStates.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
              <p className="text-gray-600 text-sm">No states found matching your filters.</p>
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

          {/* Empty State Guidance */}
          {states.length === 0 && (
            <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
              <p className="text-gray-600 mb-2">No state references added yet.</p>
              <p className="text-sm text-gray-500">State data will appear here as it's added to the library.</p>
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      <StateDetailModal
        state={selectedState}
        onClose={() => setSelectedState(null)}
        isClientView={!isInternalUser}
      />
    </div>
  );
}