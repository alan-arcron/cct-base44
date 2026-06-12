import React from 'react';
import { BarChart3, FileText, Wrench, BookmarkCheck, Clock, History, Activity } from 'lucide-react';

const TABS = [
  { key: 'overview', label: 'Overview', icon: BarChart3 },
  { key: 'standard', label: 'Standard Reports', icon: FileText },
  { key: 'builder', label: 'Report Builder', icon: Wrench },
  { key: 'saved', label: 'Saved Reports', icon: BookmarkCheck },
  { key: 'exports', label: 'Export History', icon: History },
  { key: 'audit', label: 'Audit & Activity', icon: Activity },
];

export default function ReportingNavTabs({ activeTab, onTabChange }) {
  return (
    <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1 overflow-x-auto">
      {TABS.map(tab => {
        const Icon = tab.icon;
        const active = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              active
                ? 'bg-[#7C3AED] text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
            }`}
          >
            <Icon className="w-4 h-4" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}