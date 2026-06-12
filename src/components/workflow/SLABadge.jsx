import React from 'react';
import { Clock, AlertTriangle, Zap, CheckCircle2, TrendingUp } from 'lucide-react';
import { computeSLA, formatSLATime } from '@/lib/slaEngine';

const ICONS = {
  critical: AlertTriangle,
  overdue:  AlertTriangle,
  due_soon: Clock,
  rush:     Zap,
  on_track: TrendingUp,
  tracking: Clock,
};

export default function SLABadge({ project, showTime = true, size = 'sm' }) {
  const sla = computeSLA(project);
  const timeStr = showTime ? formatSLATime(sla) : null;
  const Icon = ICONS[sla.severity] || Clock;
  const pulse = sla.severity === 'critical' || sla.severity === 'overdue';
  const textSz = size === 'lg' ? 'text-xs px-2.5 py-1' : 'text-[10px] px-2 py-0.5';
  const iconSz = size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold border ${sla.color} ${textSz}`}>
      <Icon className={`${iconSz} flex-shrink-0 ${pulse ? 'animate-pulse' : ''}`} />
      {sla.label}
      {timeStr && <span className="opacity-80 ml-0.5">&middot; {timeStr}</span>}
    </span>
  );
}