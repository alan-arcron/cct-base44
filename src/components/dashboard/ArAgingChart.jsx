import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function ArAgingChart({ invoices }) {
  const buckets = {
    current: { label: 'Current', amount: 0, color: '#10B981' },
    '1_30': { label: '1-30', amount: 0, color: '#3B82F6' },
    '31_60': { label: '31-60', amount: 0, color: '#F59E0B' },
    '61_90': { label: '61-90', amount: 0, color: '#EF4444' },
    '90_plus': { label: '90+', amount: 0, color: '#DC2626' },
  };

  invoices.forEach(inv => {
    const bucket = inv.aging_bucket || 'current';
    if (buckets[bucket]) {
      buckets[bucket].amount += (inv.amount || 0) - (inv.amount_paid || 0);
    }
  });

  const data = Object.values(buckets).map(b => ({
    name: b.label,
    amount: Math.round(b.amount),
    color: b.color,
  }));

  const formatCurrency = (val) => `$${(val / 1000).toFixed(0)}k`;

  return (
    <Card className="border-[var(--cct-border)]">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">AR Aging</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} barSize={32}>
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} tickFormatter={formatCurrency} />
            <Tooltip
              formatter={(val) => [`$${val.toLocaleString()}`, 'Outstanding']}
              contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
            />
            <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
              {data.map((entry, index) => (
                <Cell key={index} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}