import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { DollarSign, Package, Users, FileText, Clock, Activity, AlertTriangle, Settings, Scale, LayoutTemplate } from 'lucide-react';

import AccountingDashboard from '@/components/billing/AccountingDashboard';
import BillingProductCatalog from '@/components/billing/BillingProductCatalog';
import ChargeQueue from '@/components/billing/ChargeQueue';
import InvoiceList from '@/components/billing/InvoiceList';
import BillingAuditLog from '@/components/billing/BillingAuditLog';
import ClientBillingOverview from '@/components/billing/ClientBillingOverview';
import UnmappedItemsQueue from '@/components/billing/UnmappedItemsQueue';
import ReconciliationDashboard from '@/components/billing/ReconciliationDashboard';
import InvoiceTemplateLibrary from '@/components/billing/InvoiceTemplateLibrary';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: DollarSign },
  { key: 'products', label: 'Products & Pricing', icon: Package },
  { key: 'charges', label: 'Charge Queue', icon: Clock },
  { key: 'invoices', label: 'Invoices', icon: FileText },
  { key: 'clients', label: 'Client Billing', icon: Users },
  { key: 'templates', label: 'Templates', icon: LayoutTemplate },
  { key: 'reconciliation', label: 'Reconciliation', icon: Scale },
  { key: 'unmapped', label: 'Unmapped Items', icon: AlertTriangle },
  { key: 'audit', label: 'Billing Log', icon: Activity },
];

export default function AgencyAccounting() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const { data: products = [], refetch: refetchProducts } = useQuery({
    queryKey: ['billing-products'],
    queryFn: () => base44.entities.BillingProduct.list('-created_date', 500),
  });
  const { data: charges = [], refetch: refetchCharges } = useQuery({
    queryKey: ['billing-charges'],
    queryFn: () => base44.entities.BillingCharge.list('-created_date', 1000),
  });
  const { data: invoices = [], refetch: refetchInvoices } = useQuery({
    queryKey: ['billing-invoices'],
    queryFn: () => base44.entities.BillingInvoice.list('-created_date', 500),
  });
  const { data: clientSettings = [], refetch: refetchSettings } = useQuery({
    queryKey: ['client-billing-settings'],
    queryFn: () => base44.entities.ClientBillingSettings.list('-created_date', 200),
  });
  const { data: organizations = [] } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: () => base44.entities.Organization.list('-created_date', 200),
  });
  const { data: auditLogs = [], refetch: refetchAudit } = useQuery({
    queryKey: ['billing-audit-logs'],
    queryFn: () => base44.entities.BillingAuditLog.list('-created_date', 500),
  });

  const refetchAll = () => {
    refetchProducts();
    refetchCharges();
    refetchInvoices();
    refetchSettings();
    refetchAudit();
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <DollarSign className="w-6 h-6 text-emerald-600" />
              Agency Accounting
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Billing engine, invoicing, pricing, and charge management</p>
          </div>
        </div>
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl p-1 overflow-x-auto">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                  active ? 'bg-emerald-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="px-8 py-5 max-w-[1800px]">
        {activeTab === 'dashboard' && (
          <AccountingDashboard
            charges={charges}
            invoices={invoices}
            products={products}
            organizations={organizations}
            clientSettings={clientSettings}
          />
        )}
        {activeTab === 'products' && (
          <BillingProductCatalog products={products} onRefresh={refetchProducts} />
        )}
        {activeTab === 'charges' && (
          <ChargeQueue
            charges={charges}
            products={products}
            organizations={organizations}
            invoices={invoices}
            onRefresh={refetchAll}
          />
        )}
        {activeTab === 'invoices' && (
          <InvoiceList
            invoices={invoices}
            charges={charges}
            organizations={organizations}
            onRefresh={refetchAll}
          />
        )}
        {activeTab === 'clients' && (
          <ClientBillingOverview
            clientSettings={clientSettings}
            organizations={organizations}
            products={products}
            charges={charges}
            onRefresh={refetchSettings}
          />
        )}
        {activeTab === 'templates' && (
          <InvoiceTemplateLibrary />
        )}
        {activeTab === 'reconciliation' && (
          <ReconciliationDashboard
            charges={charges}
            invoices={invoices}
            organizations={organizations}
            products={products}
          />
        )}
        {activeTab === 'unmapped' && (
          <UnmappedItemsQueue products={products} onRefresh={refetchProducts} />
        )}
        {activeTab === 'audit' && (
          <BillingAuditLog logs={auditLogs} organizations={organizations} />
        )}
      </div>
    </div>
  );
}