import React from 'react';
import { Card } from "@/components/ui/card";

export default function StatCard({ title, value, subtitle, icon: Icon, trend, trendUp, color = 'teal' }) {
  const colorMap = {
    teal: { bg: 'bg-[var(--cct-teal)]/10', text: 'text-[var(--cct-teal-dark)]', icon: 'text-[var(--cct-teal)]' },
    purple: { bg: 'bg-[var(--cct-purple)]/10', text: 'text-[var(--cct-purple)]', icon: 'text-[var(--cct-purple)]' },
    danger: { bg: 'bg-[var(--cct-danger)]/10', text: 'text-[var(--cct-danger)]', icon: 'text-[var(--cct-danger)]' },
    warning: { bg: 'bg-[var(--cct-warning)]/10', text: 'text-[var(--cct-warning)]', icon: 'text-[var(--cct-warning)]' },
    success: { bg: 'bg-[var(--cct-success)]/10', text: 'text-[var(--cct-success)]', icon: 'text-[var(--cct-success)]' },
    info: { bg: 'bg-[var(--cct-info)]/10', text: 'text-[var(--cct-info)]', icon: 'text-[var(--cct-info)]' },
  };
  const c = colorMap[color] || colorMap.teal;

  return (
    <Card className="cct-card p-5 border-[var(--cct-border)]">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--cct-text-muted)]">{title}</p>
          <p className="text-2xl font-bold stat-number text-[var(--cct-text)]">{value}</p>
          {subtitle && <p className="text-xs text-[var(--cct-text-secondary)]">{subtitle}</p>}
          {trend && (
            <p className={`text-xs font-medium ${trendUp ? 'text-[var(--cct-success)]' : 'text-[var(--cct-danger)]'}`}>
              {trendUp ? '↑' : '↓'} {trend}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl ${c.bg}`}>
            <Icon className={`w-5 h-5 ${c.icon}`} />
          </div>
        )}
      </div>
    </Card>
  );
}