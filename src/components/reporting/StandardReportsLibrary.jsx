import React, { useState, useMemo } from 'react';
import { Search, Star, Play, Calendar, Download, ChevronRight,
  TrendingUp, TrendingDown, FolderKanban, ShieldCheck, Users, Building2,
  DollarSign, Activity, AlertTriangle, Clock, FileText, GitBranch,
  MapPin, Send, FileCheck, CheckCircle2, AlertCircle, Scale,
  UserPlus, Wrench, History, CreditCard } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { STANDARD_REPORTS, REPORT_CATEGORIES } from '@/lib/reportingConfig';

const ICON_MAP = {
  TrendingUp, TrendingDown, FolderKanban, ShieldCheck, Users, Building2,
  DollarSign, Activity, AlertTriangle, Clock, FileText, GitBranch,
  MapPin, Send, FileCheck, CheckCircle2, AlertCircle, Scale,
  UserPlus, Wrench, History, CreditCard, Search, Star, Play,
  Calendar, Download, BarChart3: TrendingUp, Timer: Clock, Briefcase: Building2, UserCheck: Users,
};

export default function StandardReportsLibrary({ onRunReport, savedReports = [] }) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [favorites, setFavorites] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cct_fav_reports') || '[]'); } catch { return []; }
  });

  const toggleFavorite = (id) => {
    setFavorites(prev => {
      const next = prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id];
      localStorage.setItem('cct_fav_reports', JSON.stringify(next));
      return next;
    });
  };

  const filteredReports = useMemo(() => {
    let reports = STANDARD_REPORTS;
    if (selectedCategory !== 'all') {
      reports = reports.filter(r => r.category === selectedCategory);
    }
    if (search) {
      const q = search.toLowerCase();
      reports = reports.filter(r =>
        r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
      );
    }
    // Sort favorites to top
    return [...reports].sort((a, b) => {
      const af = favorites.includes(a.id) ? 0 : 1;
      const bf = favorites.includes(b.id) ? 0 : 1;
      return af - bf;
    });
  }, [search, selectedCategory, favorites]);

  const favCount = filteredReports.filter(r => favorites.includes(r.id)).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search reports..."
            className="pl-10"
          />
        </div>
        <span className="text-xs text-gray-400">{filteredReports.length} reports</span>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            selectedCategory === 'all' ? 'bg-[#7C3AED] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          All Reports ({STANDARD_REPORTS.length})
        </button>
        {favCount > 0 && (
          <button
            onClick={() => setSelectedCategory('favorites')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1 ${
              selectedCategory === 'favorites' ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
            }`}
          >
            <Star className="w-3 h-3" /> Favorites ({favCount})
          </button>
        )}
        {REPORT_CATEGORIES.map(cat => {
          const count = STANDARD_REPORTS.filter(r => r.category === cat.key).length;
          return (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                selectedCategory === cat.key ? 'bg-[#7C3AED] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Report Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredReports.map(report => {
          const Icon = ICON_MAP[report.icon] || FileText;
          const catCfg = REPORT_CATEGORIES.find(c => c.key === report.category);
          const isFav = favorites.includes(report.id);
          const savedVersion = savedReports.find(s => s.name === report.name);

          return (
            <div
              key={report.id}
              className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md hover:border-purple-200 transition-all group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${catCfg?.color || 'bg-gray-100 text-gray-600'}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <button
                  onClick={() => toggleFavorite(report.id)}
                  className={`p-1 rounded transition-colors ${isFav ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}
                >
                  <Star className={`w-4 h-4 ${isFav ? 'fill-amber-500' : ''}`} />
                </button>
              </div>

              <h4 className="text-sm font-semibold text-gray-900 mb-1">{report.name}</h4>
              <p className="text-xs text-gray-500 mb-3 line-clamp-2">{report.description}</p>

              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${catCfg?.color || 'bg-gray-100 text-gray-600'}`}>
                  {catCfg?.label || report.category}
                </span>
                <Button
                  size="sm"
                  onClick={() => onRunReport(report)}
                  className="h-7 text-xs gap-1 bg-[#7C3AED] hover:bg-[#6D28D9] text-white"
                >
                  <Play className="w-3 h-3" /> Run
                </Button>
              </div>

              {savedVersion && (
                <p className="text-[10px] text-gray-400 mt-2">
                  Last run: {new Date(savedVersion.last_run_at || savedVersion.updated_date).toLocaleDateString()}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {filteredReports.length === 0 && (
        <div className="text-center py-16">
          <Search className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-gray-500">No reports found</p>
          <p className="text-xs text-gray-400 mt-1">Try adjusting your search or category filter</p>
        </div>
      )}
    </div>
  );
}