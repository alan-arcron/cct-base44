import React from 'react';
import { Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

function TrustBadge({ score, label }) {
  const color = label === 'Good' ? '#10B981' : label === 'Fair' ? '#F59E0B' : label === 'Poor' ? '#EF4444' : '#94A3B8';
  const bg = label === 'Good' ? '#ECFDF5' : label === 'Fair' ? '#FFFBEB' : label === 'Poor' ? '#FEF2F2' : '#F1F5F9';
  return (
    <div className="mt-3 pt-3 border-t border-gray-100">
      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">CCT Trust Score</p>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold" style={{ color }}>{label || 'N/A'}</span>
        <span className="text-lg font-black" style={{ color }}>{score ?? '—'}</span>
      </div>
      <div className="w-full h-1.5 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${score || 0}%`, background: color }} />
      </div>
    </div>
  );
}

export default function PartyCard({ party, trustScore, projectCount, openBalance, isCustomer }) {
  const navigate = useNavigate();

  return (
    <div
      className="bg-white border border-gray-200 rounded-xl p-4 cursor-pointer hover:shadow-md transition-all hover:border-gray-300"
      onClick={() => navigate(createPageUrl('PartyProfile') + `?id=${party.id}`)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
            <Building2 className="w-4 h-4 text-gray-500" />
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-sm leading-tight">{party.company_name}</p>
            {party.role_on_project && (
              <span className="text-[10px] text-gray-500">{party.role_on_project.replace('_', ' ')}</span>
            )}
          </div>
        </div>
        {isCustomer && (
          <span className="text-[10px] font-medium px-2 py-0.5 bg-purple-50 text-purple-700 rounded-full border border-purple-100">Customer</span>
        )}
      </div>

      <TrustBadge score={trustScore?.score_number} label={trustScore?.rating_label} />

      <div className="flex gap-3 mt-3 text-xs text-gray-500">
        {projectCount !== undefined && <span>{projectCount} project{projectCount !== 1 ? 's' : ''}</span>}
        {openBalance > 0 && <span className="text-red-600 font-medium">${openBalance.toLocaleString()} outstanding</span>}
      </div>
    </div>
  );
}