import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { X, Eye, CheckCircle2, Send, Ban, RotateCcw, DollarSign, History, ArrowLeft, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { INVOICE_STATUS_LABELS, getInvoiceStatusColor } from '@/lib/billingEngine';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { renderInvoiceHTML } from '@/lib/invoiceHtmlRenderer';
import InvoicePreviewRenderer from './InvoicePreviewRenderer';
import SendInvoiceModal from './SendInvoiceModal';

// Views: 'detail' | 'preview' | 'send'
export default function InvoiceDetailModal({ invoice, charges, organizations, onRefresh, onClose }) {
  const [view, setView] = useState('detail');
  const [isResend, setIsResend] = useState(false);

  const org = organizations.find(o => o.id === invoice.organization_id);
  const getOrgName = (id) => organizations.find(o => o.id === id)?.name || '—';
  const lineItems = useMemo(() => charges.filter(c => c.invoice_id === invoice.id), [charges, invoice.id]);

  const { data: templates = [] } = useQuery({
    queryKey: ['invoice-templates'],
    queryFn: () => base44.entities.InvoiceTemplate.list('-created_date', 100),
    staleTime: 60_000,
  });
  const { data: clientSettings = [] } = useQuery({
    queryKey: ['client-billing-settings', invoice.organization_id],
    queryFn: () => base44.entities.ClientBillingSettings.filter({ organization_id: invoice.organization_id }),
    enabled: !!invoice.organization_id,
    staleTime: 60_000,
  });
  const { data: deliveryLogs = [], refetch: refetchLogs } = useQuery({
    queryKey: ['delivery-logs', invoice.id],
    queryFn: () => base44.entities.InvoiceDeliveryLog.filter({ invoice_id: invoice.id }),
    enabled: !!invoice.id,
  });

  const cs = clientSettings[0] || null;

  const template = useMemo(() => {
    if (invoice.template_id) {
      const t = templates.find(t => t.id === invoice.template_id);
      if (t) return t;
    }
    if (cs?.default_template_id) {
      const t = templates.find(t => t.id === cs.default_template_id && t.is_active);
      if (t) return t;
    }
    return templates.find(t => t.is_default && t.is_active) || null;
  }, [templates, invoice.template_id, cs]);

  const updateStatus = async (newStatus) => {
    const user = await base44.auth.me().catch(() => null);
    const updates = { status: newStatus };
    if (newStatus === 'finalized') {
      updates.finalized_at = new Date().toISOString();
      updates.finalized_by = user?.email || 'unknown';
      if (template) {
        updates.template_id = template.id;
        updates.template_version = template.version || 1;
      }
    } else if (newStatus === 'paid') {
      updates.paid_date = new Date().toISOString();
      updates.amount_paid = invoice.total;
      updates.balance_due = 0;
    }
    await base44.entities.BillingInvoice.update(invoice.id, updates);
    await base44.entities.BillingAuditLog.create({
      action: newStatus === 'finalized' ? 'invoice_finalized' : newStatus === 'paid' ? 'invoice_paid' : 'invoice_edited',
      invoice_id: invoice.id, organization_id: invoice.organization_id, user_email: user?.email || 'unknown',
      old_value: invoice.status, new_value: newStatus,
      details: `Invoice ${invoice.invoice_number} ${newStatus} by ${user?.full_name || user?.email}`,
    });
    toast.success(`Invoice ${newStatus}`);
    onRefresh();
    onClose();
  };

  const voidInvoice = async () => {
    const user = await base44.auth.me().catch(() => null);
    const invCharges = charges.filter(c => c.invoice_id === invoice.id);
    for (const c of invCharges) {
      await base44.entities.BillingCharge.update(c.id, { status: 'pending', invoice_id: '' });
    }
    await base44.entities.BillingInvoice.update(invoice.id, { status: 'void' });
    await base44.entities.BillingAuditLog.create({
      action: 'invoice_voided', invoice_id: invoice.id, organization_id: invoice.organization_id,
      user_email: user?.email || 'unknown',
      details: `Voided invoice ${invoice.invoice_number}, ${invCharges.length} charges restored to pending`,
    });
    toast.success('Invoice voided');
    onRefresh();
    onClose();
  };

  const lastDelivery = deliveryLogs.sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0] || null;

  const openSend = (resend = false) => {
    setIsResend(resend);
    setView('send');
  };

  // Print uses the same unified HTML renderer
  const handlePrint = () => {
    const html = renderInvoiceHTML({ invoice, template, organization: org, clientSettings: cs, lineItems });
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(
      `<!DOCTYPE html><html><head><title>Invoice ${invoice.invoice_number}</title>` +
      `<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">` +
      `<style>body{margin:0;padding:24px;font-family:'Inter',sans-serif;background:#fff}@media print{@page{margin:0.4in}body{padding:0}}</style>` +
      `</head><body>${html}</body></html>`
    );
    win.document.close();
    setTimeout(() => win.print(), 500);
  };

  // Send view uses its own full-screen modal
  if (view === 'send') {
    return (
      <SendInvoiceModal
        invoice={invoice}
        template={template}
        organization={org}
        clientSettings={cs}
        lineItems={lineItems}
        isResend={isResend}
        previousDelivery={isResend ? lastDelivery : null}
        onClose={() => setView('detail')}
        onSent={() => { setView('detail'); onRefresh(); refetchLogs(); }}
      />
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className={`bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
          view === 'preview' ? 'w-full max-w-4xl max-h-[92vh]' : 'w-full max-w-2xl max-h-[88vh]'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* ═══ PREVIEW VIEW ═══ */}
        {view === 'preview' && (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
              <div className="flex items-center gap-3">
                <button onClick={() => setView('detail')} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h3 className="text-base font-bold text-gray-900">Invoice Preview — {invoice.invoice_number}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Template: {template?.name || 'System Default'} · v{template?.version || 1}
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto bg-gray-100 p-6">
              <InvoicePreviewRenderer
                invoice={invoice}
                template={template}
                organization={org}
                clientSettings={cs}
                lineItems={lineItems}
              />
            </div>
            <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100 flex-shrink-0">
              <Button variant="outline" size="sm" onClick={() => setView('detail')} className="gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Details
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
                  <Printer className="w-3.5 h-3.5" /> Print
                </Button>
                {invoice.status === 'finalized' && (
                  <Button size="sm" onClick={() => openSend(false)} className="gap-1.5 bg-teal-600 hover:bg-teal-700">
                    <Send className="w-3.5 h-3.5" /> Send Invoice
                  </Button>
                )}
                {['sent', 'overdue', 'partially_paid'].includes(invoice.status) && (
                  <Button size="sm" variant="outline" onClick={() => openSend(true)} className="gap-1.5 border-teal-200 text-teal-700 hover:bg-teal-50">
                    <RotateCcw className="w-3.5 h-3.5" /> Resend
                  </Button>
                )}
              </div>
            </div>
          </>
        )}

        {/* ═══ DETAIL VIEW ═══ */}
        {view === 'detail' && (
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                Invoice {invoice.invoice_number}
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getInvoiceStatusColor(invoice.status)}`}>
                  {INVOICE_STATUS_LABELS[invoice.status]}
                </span>
              </h3>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {/* Summary */}
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="text-gray-400 font-semibold uppercase">Client</p>
                  <p className="font-medium text-gray-900">{getOrgName(invoice.organization_id)}</p>
                </div>
                <div>
                  <p className="text-gray-400 font-semibold uppercase">Total</p>
                  <p className="font-bold text-xl text-gray-900">${(invoice.total || 0).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-gray-400 font-semibold uppercase">Balance Due</p>
                  <p className="font-bold text-xl text-emerald-700">${(invoice.balance_due || 0).toFixed(2)}</p>
                </div>
              </div>

              {/* Template info */}
              <div className="bg-gray-50 rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-gray-500">
                  Template: <span className="font-semibold text-gray-700">{template?.name || 'None'}</span>
                  {template && <span className="text-gray-400 ml-1">v{template.version || 1}</span>}
                </span>
                {cs?.billing_contact_email && (
                  <span className="text-gray-500">
                    Billing email: <span className="font-semibold text-gray-700">{cs.billing_contact_email}</span>
                  </span>
                )}
              </div>

              {/* Line items */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead><tr className="bg-gray-50 border-b">
                    <th className="px-3 py-2 text-left font-semibold text-gray-500">Product</th>
                    <th className="px-3 py-2 text-left font-semibold text-gray-500">Qty</th>
                    <th className="px-3 py-2 text-left font-semibold text-gray-500">Rate</th>
                    <th className="px-3 py-2 text-left font-semibold text-gray-500">Amount</th>
                  </tr></thead>
                  <tbody>
                    {lineItems.map(c => (
                      <tr key={c.id} className="border-b border-gray-50">
                        <td className="px-3 py-2"><span className="font-mono text-purple-600 text-[10px]">{c.product_code}</span> {c.product_name}</td>
                        <td className="px-3 py-2">{c.quantity}</td>
                        <td className="px-3 py-2">${c.unit_price?.toFixed(2)}</td>
                        <td className="px-3 py-2 font-semibold">${c.final_amount?.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Delivery history */}
              {deliveryLogs.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 flex items-center gap-1 mb-2">
                    <History className="w-3.5 h-3.5" /> Delivery History
                  </p>
                  <div className="space-y-1.5">
                    {deliveryLogs.sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).map(log => (
                      <div key={log.id} className="bg-gray-50 rounded-lg px-3 py-2 flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className={`w-1.5 h-1.5 rounded-full ${log.delivery_status === 'sent' ? 'bg-green-500' : 'bg-red-500'}`} />
                          <span className="text-gray-700">
                            {log.is_resend ? 'Resent' : 'Sent'} to <span className="font-semibold">{log.recipient_email}</span>
                          </span>
                          {log.cc_emails && <span className="text-gray-400">CC: {log.cc_emails}</span>}
                        </div>
                        <div className="flex items-center gap-3 text-gray-400">
                          <span>by {log.sent_by_name || log.sent_by_email}</span>
                          <span>{format(new Date(log.created_date), 'MMM d, yyyy h:mm a')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Actions footer */}
            <div className="flex justify-end gap-2 px-6 py-3 border-t border-gray-100 flex-shrink-0">
              {invoice.status === 'draft' && (
                <>
                  <Button size="sm" variant="outline" onClick={voidInvoice} className="text-red-600 border-red-200 hover:bg-red-50 gap-1">
                    <Ban className="w-3.5 h-3.5" /> Void
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setView('preview')} className="gap-1">
                    <Eye className="w-3.5 h-3.5" /> Preview Draft
                  </Button>
                  <Button size="sm" onClick={() => updateStatus('finalized')} className="gap-1 bg-indigo-600 hover:bg-indigo-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Finalize
                  </Button>
                </>
              )}
              {invoice.status === 'finalized' && (
                <>
                  <Button size="sm" variant="outline" onClick={voidInvoice} className="text-red-600 border-red-200 hover:bg-red-50 gap-1">
                    <Ban className="w-3.5 h-3.5" /> Void
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setView('preview')} className="gap-1">
                    <Eye className="w-3.5 h-3.5" /> Preview Invoice
                  </Button>
                  <Button size="sm" onClick={() => openSend(false)} className="gap-1 bg-teal-600 hover:bg-teal-700">
                    <Send className="w-3.5 h-3.5" /> Send Invoice
                  </Button>
                </>
              )}
              {invoice.status === 'sent' && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setView('preview')} className="gap-1">
                    <Eye className="w-3.5 h-3.5" /> Preview Invoice
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openSend(true)} className="gap-1 border-teal-200 text-teal-700 hover:bg-teal-50">
                    <RotateCcw className="w-3.5 h-3.5" /> Resend Invoice
                  </Button>
                  <Button size="sm" onClick={() => updateStatus('paid')} className="gap-1 bg-green-600 hover:bg-green-700">
                    <DollarSign className="w-3.5 h-3.5" /> Mark Paid
                  </Button>
                </>
              )}
              {['overdue', 'partially_paid'].includes(invoice.status) && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setView('preview')} className="gap-1">
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openSend(true)} className="gap-1 border-teal-200 text-teal-700 hover:bg-teal-50">
                    <RotateCcw className="w-3.5 h-3.5" /> Resend
                  </Button>
                  <Button size="sm" onClick={() => updateStatus('paid')} className="gap-1 bg-green-600 hover:bg-green-700">
                    <DollarSign className="w-3.5 h-3.5" /> Mark Paid
                  </Button>
                </>
              )}
              {['paid', 'void', 'credited'].includes(invoice.status) && (
                <Button size="sm" variant="outline" onClick={() => setView('preview')} className="gap-1">
                  <Eye className="w-3.5 h-3.5" /> View Invoice
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}