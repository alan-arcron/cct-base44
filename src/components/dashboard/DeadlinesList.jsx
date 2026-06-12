import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Clock, AlertTriangle, ChevronRight } from 'lucide-react';
import StatusBadge from '../shared/StatusBadge';
import { format, differenceInDays } from 'date-fns';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function DeadlinesList({ deadlines }) {
  const sorted = [...deadlines]
    .filter(d => d.status !== 'completed')
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
    .slice(0, 6);

  return (
    <Card className="border-[var(--cct-border)]">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold">Upcoming Deadlines</CardTitle>
          <Link
            to={createPageUrl('Compliance')}
            className="text-xs text-[var(--cct-teal-dark)] hover:underline flex items-center gap-1"
          >
            View all <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {sorted.length === 0 ? (
          <p className="text-sm text-[var(--cct-text-muted)] py-4 text-center">No upcoming deadlines</p>
        ) : (
          <div className="space-y-3">
            {sorted.map(d => {
              const daysLeft = differenceInDays(new Date(d.due_date), new Date());
              const urgent = daysLeft <= 7;
              return (
                <div key={d.id} className="flex items-center gap-3 p-3 rounded-lg bg-[var(--cct-bg)] border border-[var(--cct-border)]">
                  <div className={`p-2 rounded-lg ${urgent ? 'bg-[var(--cct-danger)]/10' : 'bg-[var(--cct-info)]/10'}`}>
                    {urgent ? (
                      <AlertTriangle className="w-4 h-4 text-[var(--cct-danger)]" />
                    ) : (
                      <Clock className="w-4 h-4 text-[var(--cct-info)]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--cct-text)] truncate">
                      {d.type?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </p>
                    <p className="text-xs text-[var(--cct-text-muted)]">
                      Due {format(new Date(d.due_date), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}