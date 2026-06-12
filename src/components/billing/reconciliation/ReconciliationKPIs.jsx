import React from 'react';
import {
  AlertTriangle, CheckCircle2, Clock, DollarSign, Scale, ShieldAlert, Ban, FileText
} from 'lucide-react';

function KpiCard({ icon: Icon, label, value, sub, color = 'text-gray-900', iconBg = 'bg-gray-100', iconColor = 'text-gray-500', alert = false }) {
  return (
    <div className={`bg-white border rounded-xl p-4 ${alert ? 'border-red-200 ring-1 ring-red-100' : 'border-gray-200'}`}>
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

export default function ReconciliationKPIs({ analysis }) {
  const {
    totalChargesAmount, totalInvoicedAmount, totalPaidAmount, overdueAmount,
    totalDiscrepancies, orphanedCharges, overdueInvoices, chargesOnVoidInvoices,
  } = analysis;

  const collectionRate = totalInvoicedAmount > 0
    ? Math.round((totalPaidAmount / totalInvoicedAmount) * 100)
    : 0;

  const gap = Math.round((totalChargesAmount - totalInvoicedAmount) * 100) / 100;

  return (
    <div className="space-y-3">
      {/* Health banner */}
      {totalDiscrepancies > 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-amber-800">
              {totalDiscrepancies} discrepanc{totalDiscrepancies === 1 ? 'y' : 'ies'} detected
            </p>
            <p className="text-xs text-amber-600">
              {orphanedCharges.length > 0 && `${orphanedCharges.length} stale charges · `}
              {chargesOnVoidInvoices.length > 0 && `${chargesOnVoidInvoices.length} on voided invoices · `}
              {overdueInvoices.length > 0 && `${overdueInvoices.length} overdue invoices`}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-green-800">All clear — no discrepancies found</p>
            <p className="text-xs text-green-600">Charges, invoices, and payments are reconciled</p>
          </div>
        </div>
      )}

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KpiCard
          icon={DollarSign} label="Total Charges"
          value={`$${totalChargesAmount.toLocaleString()}`}
          sub="Active charges (excl. canceled/waived)"
          iconBg="bg-emerald-100" iconColor="text-emerald-600" color="text-emerald-700"
        />
        <KpiCard
          icon={FileText} label="Total Invoiced"
          value={`$${totalInvoicedAmount.toLocaleString()}`}
          sub="Non-void, non-draft invoices"
          iconBg="bg-blue-100" iconColor="text-blue-600" color="text-blue-700"
        />
        <KpiCard
          icon={Scale} label="Charge–Invoice Gap"
          value={`$${Math.abs(gap).toLocaleString()}`}
          sub={gap > 0 ? 'Charges exceed invoices' : gap < 0 ? 'Invoices exceed charges' : 'Balanced'}
          iconBg={gap !== 0 ? 'bg-amber-100' : 'bg-green-100'}
          iconColor={gap !== 0 ? 'text-amber-600' : 'text-green-600'}
          color={Math.abs(gap) > 0 ? 'text-amber-700' : 'text-green-700'}
          alert={Math.abs(gap) > 100}
        />
        <KpiCard
          icon={CheckCircle2} label="Collection Rate"
          value={`${collectionRate}%`}
          sub={`$${totalPaidAmount.toLocaleString()} collected`}
          iconBg="bg-teal-100" iconColor="text-teal-600"
          color={collectionRate >= 80 ? 'text-green-700' : collectionRate >= 50 ? 'text-amber-700' : 'text-red-600'}
        />
        <KpiCard
          icon={Clock} label="Stale Charges"
          value={orphanedCharges.length}
          sub="Pending 14+ days"
          iconBg="bg-orange-100" iconColor="text-orange-500"
          color={orphanedCharges.length > 0 ? 'text-orange-600' : 'text-gray-900'}
          alert={orphanedCharges.length > 0}
        />
        <KpiCard
          icon={ShieldAlert} label="Overdue Amount"
          value={`$${overdueAmount.toLocaleString()}`}
          sub={`${overdueInvoices.length} overdue invoice${overdueInvoices.length !== 1 ? 's' : ''}`}
          iconBg="bg-red-100" iconColor="text-red-500"
          color={overdueAmount > 0 ? 'text-red-600' : 'text-gray-900'}
          alert={overdueAmount > 0}
        />
      </div>
    </div>
  );
}