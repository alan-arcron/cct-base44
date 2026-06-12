import React from 'react';
import { Layers, Plus } from 'lucide-react';

export default function ProjectPhasesTab({ project }) {
  return (
    <div className="space-y-5">
      {/* Placeholder structure */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-700">Project Phases & Milestones</p>
        <button className="flex items-center gap-1.5 text-xs text-[#7C3AED] border border-[#7C3AED]/30 px-3 py-1.5 rounded-lg hover:bg-purple-50">
          <Plus className="w-3.5 h-3.5" /> Add Phase
        </button>
      </div>

      <div className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center">
        <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mx-auto mb-3">
          <Layers className="w-6 h-6 text-gray-400" />
        </div>
        <p className="text-sm font-medium text-gray-500 mb-1">No phases defined yet</p>
        <p className="text-xs text-gray-400 max-w-xs mx-auto">
          Add project phases and milestones to track progress across key stages of this project.
        </p>
        <button className="mt-4 text-xs bg-[#7C3AED] text-white px-4 py-1.5 rounded-lg hover:bg-[#6D28D9]">
          Create First Phase
        </button>
      </div>

      {/* Skeleton structure for future */}
      <div className="space-y-2 opacity-40 pointer-events-none select-none">
        {['Mobilization', 'Foundation', 'Framing', 'MEP Rough-In', 'Closeout'].map((phase, i) => (
          <div key={phase} className="border border-gray-200 rounded-xl px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-semibold text-gray-500">{i + 1}</div>
              <p className="text-sm font-medium text-gray-600">{phase}</p>
            </div>
            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Not started</span>
          </div>
        ))}
      </div>
    </div>
  );
}