import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { format } from 'date-fns';

export default function RecentActivity({ events }) {
  const recent = [...events].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 8);

  return (
    <Card className="border-[var(--cct-border)]">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {recent.length === 0 ? (
          <p className="text-sm text-[var(--cct-text-muted)] py-4 text-center">No recent activity</p>
        ) : (
          <div className="space-y-0">
            {recent.map((e, i) => (
              <div key={e.id} className={`flex items-start gap-3 py-3 ${i < recent.length - 1 ? 'border-b border-[var(--cct-border)]' : ''}`}>
                <div className="w-2 h-2 mt-1.5 rounded-full bg-[var(--cct-teal)] flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-[var(--cct-text)]">
                    <span className="font-medium">{e.user_email?.split('@')[0] || 'System'}</span>
                    {' '}{e.action?.replace(/_/g, ' ')}
                    {e.entity_type && <span className="text-[var(--cct-text-secondary)]"> · {e.entity_type}</span>}
                  </p>
                  {e.details && (
                    <p className="text-xs text-[var(--cct-text-muted)] mt-0.5 truncate">{e.details}</p>
                  )}
                  <p className="text-xs text-[var(--cct-text-muted)] mt-0.5">
                    {e.created_date ? format(new Date(e.created_date), 'MMM d, h:mm a') : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}