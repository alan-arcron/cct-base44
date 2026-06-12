import React, { useMemo } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { DollarSign, Clock, FileText, AlertTriangle, CheckCircle2, TrendingUp, CreditCard, Ban } from 'lucide-react';
import { CHARGE_STATUS_LABELS, INVOICE_STATUS_LABELS, BILLING_CATEGORIES, getChargeStatusColor, getInvoiceStatusColor } from '@/lib/billingEngine';
import { format, subMonths, startOfMonth } from 'date-fns';

const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#7C3AED', '#EF4444', '#6366F1', '#EC4899', '#14B8A6'];

function KpiCard({ icon: Icon, label, value, sub, color = 'text-gray-900', iconBg = 'bg-gray-100', iconColor = 'text-gray-500' }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-1">
        <div className={`w-7 h-7 rounded-lg ${iconBg} flex items-center justify-center`}>
          <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
        </div>
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
      </div>
      <p className={`text-2xl font-bold ${color} stat-number`}>{value}</p>
      {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function AccountingDashboard({ charges, invoices, products, organizations, clientSettings }) {
  // KPIs
  const uninvoicedCharges = charges.filter(c => ['pending', 'queued'].includes(c.status));
  const uninvoicedTotal = uninvoicedCharges.reduce((s, c) => s + (c.final_amount || 0), 0);
  const draftInvoices = invoices.filter(i => i.status === 'draft');
  const sentInvoices = invoices.filter(i => i.status === 'sent');
  const paidInvoices = invoices.filter(i => i.status === 'paid');
  const overdueInvoices = invoices.filter(i => i.status === 'overdue');
  const totalBilled = invoices.filter(i => !['draft', 'void'].includes(i.status)).reduce((s, i) => s + (i.total || 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.amount_paid || 0), 0);
  const totalCredited = charges.filter(c => c.status === 'credited').reduce((s, c) => s + (c.original_amount || 0), 0);
  const partialReview = charges.filter(c => c.status === 'partially_billed').length;

  // Revenue by category
  const revByCategory = useMemo(() => {
    const map = {};
    charges.filter(c => c.status === 'invoiced').forEach(c => {
      const prod = products.find(p => p.id === c.billing_product_id);
      const cat = BILLING_CATEGORIES[prod?.category] || 'Other';
      map[cat] = (map[cat] || 0) + (c.final_amount || 0);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [charges, products]);

  // Revenue by client (top 8)
  const revByClient = useMemo(() => {
    const map = {};
    charges.filter(c => c.status === 'invoiced').forEach(c => {
      const org = organizations.find(o => o.id === c.organization_id);
      const name = org?.name || 'Unknown';
      map[name] = (map[name] || 0) + (c.final_amount || 0);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [charges, organizations]);

  // Invoices by status
  const invByStatus = useMemo(() => {
    const map = {};
    invoices.forEach(i => {
      const label = INVOICE_STATUS_LABELS[i.status] || i.status;
      map[label] = (map[label] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [invoices]);

  // Monthly billing trend (6 months)
  const monthlyTrend = useMemo(() => {
    const months = {};
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(new Date(), i);
      const key = format(d, 'MMM yyyy');
      months[key] = { name: format(d, 'MMM'), charges: 0, invoiced: 0 };
    }
    charges.forEach(c => {
      const k = format(new Date(c.created_date), 'MMM yyyy');
      if (months[k]) {
        months[k].charges += c.final_amount || 0;
        if (c.status === 'invoiced') months[k].invoiced += c.final_amount || 0;
      }
    });
    return Object.values(months);
  }, [charges]);

  return (
    <div className="space-y-6">
      {/* KPI Row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KpiCard icon={Clock} label="Uninvoiced Charges" value={uninvoicedCharges.length} sub={`$${uninvoicedTotal.toLocaleString()}`} iconBg="bg-amber-100" iconColor="text-amber-600" color="text-amber-700" />
        <KpiCard icon={FileText} label="Draft Invoices" value={draftInvoices.length} iconBg="bg-gray-100" iconColor="text-gray-500" />
        <KpiCard icon={FileText} label="Sent / Awaiting" value={sentInvoices.length} iconBg="bg-teal-100" iconColor="text-teal-600" color="text-teal-700" />
        <KpiCard icon={CheckCircle2} label="Paid Invoices" value={paidInvoices.length} iconBg="bg-green-100" iconColor="text-green-600" color="text-green-700" />
        <KpiCard icon={AlertTriangle} label="Overdue" value={overdueInvoices.length} iconBg="bg-red-100" iconColor="text-red-500" color={overdueInvoices.length > 0 ? 'text-red-600' : 'text-gray-900'} />
        <KpiCard icon={Ban} label="Partial Review" value={partialReview} iconBg="bg-orange-100" iconColor="text-orange-500" color={partialReview > 0 ? 'text-orange-600' : 'text-gray-900'} />
      </div>

      {/* KPI Row 2 */}
      <div className="grid grid-cols-3 gap-3">
        <KpiCard icon={DollarSign} label="Total Billed" value={`$${totalBilled.toLocaleString()}`} iconBg="bg-emerald-100" iconColor="text-emerald-600" color="text-emerald-700" />
        <KpiCard icon={CreditCard} label="Total Paid" value={`$${totalPaid.toLocaleString()}`} iconBg="bg-blue-100" iconColor="text-blue-600" color="text-blue-700" />
        <KpiCard icon={TrendingUp} label="Total Credited" value={`$${totalCredited.toLocaleString()}`} iconBg="bg-purple-100" iconColor="text-purple-600" color="text-purple-700" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-gray-400" /> Monthly Billing Trend
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={monthlyTrend}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="charges" name="Charges" fill="#F59E0B" fillOpacity={0.15} stroke="#F59E0B" strokeWidth={2} />
              <Area type="monotone" dataKey="invoiced" name="Invoiced" fill="#10B981" fillOpacity={0.2} stroke="#10B981" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4 text-gray-400" /> Invoices by Status
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={invByStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={2}>
                {invByStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4">Revenue by Category</h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={revByCategory} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `$${v}`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={120} />
              <Tooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />
              <Bar dataKey="value" name="Revenue" fill="#10B981" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-700 mb-4">Revenue by Client (Top 8)</h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={revByClient} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `$${v}`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={120} />
              <Tooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />
              <Bar dataKey="value" name="Revenue" fill="#3B82F6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}