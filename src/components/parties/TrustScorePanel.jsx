import React from 'react';
import { ShieldCheck } from 'lucide-react';

function ScoreBar({ value = 0, color }) {
  return (
    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}

function starRating(score) {
  const stars = Math.round((score / 100) * 5);
  return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

export default function TrustScorePanel({ trustScore }) {
  if (!trustScore) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="w-4 h-4 text-gray-400" />
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">CCT Trust Score</span>
        </div>
        <p className="text-sm text-gray-400">No score yet</p>
      </div>
    );
  }

  const score = trustScore.score_number ?? 50;
  const label = trustScore.rating_label || 'N/A';
  const labelColor = label === 'Good' ? '#10B981' : label === 'Fair' ? '#F59E0B' : label === 'Poor' ? '#EF4444' : '#94A3B8';

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck className="w-4 h-4" style={{ color: labelColor }} />
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">CCT Trust Score</span>
      </div>
      <div className="flex items-center justify-between mb-2">
        <div>
          <span className="font-bold text-lg" style={{ color: labelColor }}>{label}</span>
          <div className="text-yellow-400 text-sm mt-0.5">{starRating(score)} <span className="text-gray-400 text-xs">/ 5</span></div>
        </div>
        <span className="text-3xl font-black text-gray-900">{score}</span>
      </div>

      <div className="space-y-1.5 mt-3">
        {[
          { label: 'Payment Reliability', value: trustScore.payment_reliability ?? 50, color: '#10B981' },
          { label: 'Legal / Compliance', value: trustScore.legal_compliance ?? 50, color: '#10B981' },
          { label: 'Project Completion', value: trustScore.project_completion ?? 50, color: '#F59E0B' },
        ].map(d => (
          <div key={d.label} className="flex items-center gap-3">
            <span className="text-xs text-gray-500 w-36 flex-shrink-0">{d.label}</span>
            <ScoreBar value={d.value} color={d.color} />
          </div>
        ))}
      </div>

      <p className="text-[10px] text-gray-400 mt-3">
        Based on project data — no confidential data is shared.
      </p>
    </div>
  );
}