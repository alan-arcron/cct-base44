import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Search, MapPin, Building2, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCurrentUser } from '@/lib/useCurrentUser';

const US_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

export default function CountyLibrary() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const [searchTerm, setSearchTerm] = useState('');
  const [stateFilter, setStateFilter] = useState('all');

  const { data: recorders = [], isLoading } = useQuery({
    queryKey: ['county_recorders'],
    queryFn: () => base44.entities.CountyRecorder.list('-state_abbr', 5000),
  });

  const filteredRecorders = useMemo(() => {
    let filtered = recorders;

    if (stateFilter !== 'all') {
      filtered = filtered.filter(r => r.state_abbr === stateFilter);
    }

    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase();
      filtered = filtered.filter(r =>
        r.county_name?.toLowerCase().includes(query) ||
        r.state_name?.toLowerCase().includes(query) ||
        r.state_abbr?.toLowerCase().includes(query) ||
        r.address?.toLowerCase().includes(query) ||
        r.cities_served?.some(c => c.toLowerCase().includes(query))
      );
    }

    return filtered.sort((a, b) => {
      const stateCompare = (a.state_abbr || '').localeCompare(b.state_abbr || '');
      if (stateCompare !== 0) return stateCompare;
      return (a.county_name || '').localeCompare(b.county_name || '');
    });
  }, [recorders, stateFilter, searchTerm]);

  const formatPhone = (phone) => {
    if (!phone) return '—';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }
    return phone;
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="bg-white border-b border-gray-200 px-8 h-14 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">County Library</h1>
          <p className="text-xs text-gray-400">Nationwide county recorder reference database</p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-teal-50 text-teal-700 border-teal-200">
          <Building2 className="w-3 h-3 mr-1.5" /> {filteredRecorders.length} Counties
        </span>
      </div>

      <div className="p-8 max-w-[1400px]">
        {/* Search & Filters */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by county, state, city, or address..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All States</SelectItem>
                {US_STATES.map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Results Count */}
        <div className="mb-4">
          <p className="text-sm text-gray-500">
            {isLoading ? 'Loading...' : `${filteredRecorders.length} county recorder office${filteredRecorders.length !== 1 ? 's' : ''} found`}
          </p>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {filteredRecorders.length === 0 ? (
            <div className="py-12 text-center">
              <MapPin className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400">No counties found</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">State</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">County</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Address</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Phone</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredRecorders.map(recorder => (
                  <tr key={recorder.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <span className="text-sm font-semibold text-gray-900">{recorder.state_abbr}</span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-gray-900">{recorder.county_name || '—'}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm text-gray-700 truncate max-w-xs">{recorder.address || '—'}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm text-gray-700">{formatPhone(recorder.phone)}</p>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => navigate(createPageUrl(`CountyProfile?id=${recorder.id}`))}
                        className="flex items-center gap-1 text-sm text-teal-600 hover:text-teal-700 font-medium"
                      >
                        View Details <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}