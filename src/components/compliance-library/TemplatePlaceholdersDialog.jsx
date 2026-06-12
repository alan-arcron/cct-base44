import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { List, Tag } from 'lucide-react';

const SOURCE_LABELS = {
  claimant: 'Claimant / Company',
  project: 'Project / Jobsite',
  owner_party: 'Owner Party',
  gc_party: 'GC Party',
  surety_party: 'Surety Party',
  debtor_party: 'Debtor Party',
};

function getSource(key) {
  if (key.startsWith('claimant')) return 'claimant';
  if (['owner_name', 'owner_address'].includes(key)) return 'owner_party';
  if (['contractor_name', 'contractor_address'].includes(key)) return 'gc_party';
  if (['surety_name', 'surety_address'].includes(key)) return 'surety_party';
  if (['debtor_name', 'debtor_address'].includes(key)) return 'debtor_party';
  return 'project';
}

const SOURCE_COLORS = {
  claimant: 'bg-blue-50 text-blue-700 border-blue-200',
  project: 'bg-teal-50 text-teal-700 border-teal-200',
  owner_party: 'bg-purple-50 text-purple-700 border-purple-200',
  gc_party: 'bg-amber-50 text-amber-700 border-amber-200',
  surety_party: 'bg-red-50 text-red-700 border-red-200',
  debtor_party: 'bg-orange-50 text-orange-700 border-orange-200',
};

export default function TemplatePlaceholdersDialog({ catalogEntry, onClose }) {
  const placeholders = catalogEntry.placeholders || [];

  // Group by source
  const groups = {};
  placeholders.forEach(p => {
    const src = getSource(p.key);
    if (!groups[src]) groups[src] = [];
    groups[src].push(p);
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <List className="w-5 h-5 text-purple-600" />
            Placeholders — {catalogEntry.name}
          </DialogTitle>
        </DialogHeader>
        <div className="mt-2 space-y-4 max-h-[60vh] overflow-y-auto">
          <div className="bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-500">
            <span className="font-semibold">{placeholders.length}</span> placeholder fields are mapped for this template.
            These are automatically populated from project, party, and company data during document generation.
          </div>

          {Object.entries(groups).map(([src, items]) => (
            <div key={src}>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-2">
                {SOURCE_LABELS[src] || src}
              </p>
              <div className="space-y-1">
                {items.map(p => (
                  <div key={p.key} className="flex items-center gap-2 py-1.5 px-3 rounded-lg bg-white border border-gray-100">
                    <Tag className="w-3 h-3 text-gray-400 flex-shrink-0" />
                    <span className="text-sm text-gray-900 flex-1">{p.label}</span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${SOURCE_COLORS[src] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                      {`{{${p.key}}}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {placeholders.length === 0 && (
            <div className="text-center py-6 text-sm text-gray-400">
              No placeholders defined for this document type.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}