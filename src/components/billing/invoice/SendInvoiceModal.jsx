import React, { useState, useEffect, useRef } from 'react';
import { X, Send, AlertCircle, Mail, Loader2, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { renderInvoiceHTML } from '@/lib/invoiceHtmlRenderer';
import InvoicePreviewRenderer from './InvoicePreviewRenderer';

export default function SendInvoiceModal({
  invoice, template, organization, clientSettings, lineItems,
  onClose, onSent, isResend = false, previousDelivery = null,
}) {
  const companyName = template?.company_name || 'Construct Collect Technologies';
  const defaultTo = previousDelivery?.recipient_email || clientSettings?.billing_contact_email || '';
  const defaultCc = previousDelivery?.cc_emails || '';
  const defaultBcc = previousDelivery?.bcc_emails || '';
  const defaultSubject = previousDelivery?.subject || `Invoice ${invoice.invoice_number} from ${companyName}`;
  const defaultBody = previousDelivery?.body ||
    `Dear ${clientSettings?.billing_contact_name || organization?.name || 'Client'},\n\nPlease find attached your invoice ${invoice.invoice_number} for $${(invoice.total || 0).toFixed(2)}.\n\nPayment is due ${invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : 'upon receipt'}.\n\nPlease contact us with any questions.\n\nThank you,\n${companyName}`;

  const [to, setTo] = useState(defaultTo);
  const [cc, setCc] = useState(defaultCc);
  const [bcc, setBcc] = useState(defaultBcc);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const noEmail = !to.trim();

  const handleSend = async () => {
    if (noEmail) { toast.error('No billing email on file — cannot send'); return; }
    setSending(true);

    const user = await base44.auth.me().catch(() => null);

    // Build HTML email body: personal message + full formatted invoice
    const invoiceHtml = renderInvoiceHTML({ invoice, template, organization, clientSettings, lineItems });
    const htmlBody = `
      <div style="font-family:'Inter',Arial,sans-serif;max-width:800px;margin:0 auto">
        <p style="white-space:pre-line;font-size:14px;color:#333;margin-bottom:24px">${body.replace(/\n/g, '<br>')}</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
        ${invoiceHtml}
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
        <p style="font-size:11px;color:#999;text-align:center">This invoice was sent from ${companyName}.</p>
      </div>
    `;

    // Send to primary recipient
    await base44.integrations.Core.SendEmail({
      to: to.trim(),
      subject,
      body: htmlBody,
      from_name: companyName,
    });

    // Send CC copies
    const ccList = cc.split(',').map(e => e.trim()).filter(Boolean);
    for (const ccEmail of ccList) {
      await base44.integrations.Core.SendEmail({ to: ccEmail, subject: `[CC] ${subject}`, body: htmlBody, from_name: companyName }).catch(() => {});
    }

    // Send BCC copies
    const bccList = bcc.split(',').map(e => e.trim()).filter(Boolean);
    for (const bccEmail of bccList) {
      await base44.integrations.Core.SendEmail({ to: bccEmail, subject, body: htmlBody, from_name: companyName }).catch(() => {});
    }

    // Log delivery
    await base44.entities.InvoiceDeliveryLog.create({
      invoice_id: invoice.id,
      organization_id: invoice.organization_id,
      recipient_email: to.trim(),
      cc_emails: cc.trim(),
      bcc_emails: bcc.trim(),
      subject,
      body,
      template_id: template?.id || '',
      template_version: template?.version || 0,
      sent_by_email: user?.email || 'unknown',
      sent_by_name: user?.full_name || '',
      delivery_status: 'sent',
      is_resend: isResend,
    });

    // Update invoice status + metadata
    const updates = {
      status: 'sent',
      sent_date: new Date().toISOString(),
    };
    await base44.entities.BillingInvoice.update(invoice.id, updates);

    // Audit log
    await base44.entities.BillingAuditLog.create({
      action: 'invoice_sent',
      invoice_id: invoice.id,
      organization_id: invoice.organization_id,
      user_email: user?.email || 'unknown',
      new_value: 'sent',
      old_value: invoice.status,
      details: `${isResend ? 'Resent' : 'Sent'} invoice ${invoice.invoice_number} to ${to.trim()}${ccList.length ? ` (CC: ${ccList.join(', ')})` : ''} by ${user?.full_name || user?.email}`,
    });

    setSending(false);
    setSent(true);
    toast.success(`Invoice ${isResend ? 'resent' : 'sent'} to ${to.trim()}`);
    onSent?.();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center">
              {isResend ? <RotateCcw className="w-5 h-5 text-teal-600" /> : <Mail className="w-5 h-5 text-teal-600" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                {sent ? 'Invoice Sent!' : isResend ? 'Resend Invoice' : 'Send Invoice'}
              </h3>
              <p className="text-xs text-gray-400">{invoice.invoice_number} · ${(invoice.total || 0).toFixed(2)}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {sent ? (
            <div className="text-center py-8">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
              <p className="text-lg font-bold text-gray-900">Invoice sent successfully</p>
              <p className="text-sm text-gray-500 mt-1">Sent to {to}</p>
            </div>
          ) : (
            <>
              {noEmail && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-xs text-red-700 font-medium">No billing email on file. Update the client's billing settings before sending.</p>
                </div>
              )}

              {/* To */}
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">To *</label>
                <Input value={to} onChange={e => setTo(e.target.value)} placeholder="billing@client.com" className="text-sm" />
              </div>

              {/* CC / BCC */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 block mb-1">CC</label>
                  <Input value={cc} onChange={e => setCc(e.target.value)} placeholder="cc@example.com" className="text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 block mb-1">BCC</label>
                  <Input value={bcc} onChange={e => setBcc(e.target.value)} placeholder="bcc@example.com" className="text-sm" />
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Subject</label>
                <Input value={subject} onChange={e => setSubject(e.target.value)} className="text-sm" />
              </div>

              {/* Body */}
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">Message</label>
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-200 resize-none"
                />
              </div>

              {/* Attached invoice preview toggle */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-blue-800">📎 Invoice {invoice.invoice_number} attached (summary included in email)</p>
                  <button onClick={() => setShowPreview(!showPreview)} className="text-xs text-blue-600 hover:underline font-medium">
                    {showPreview ? 'Hide Preview' : 'Show Preview'}
                  </button>
                </div>
                {showPreview && (
                  <div className="mt-3 border border-blue-100 rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
                    <InvoicePreviewRenderer
                      invoice={invoice}
                      template={template}
                      organization={organization}
                      clientSettings={clientSettings}
                      lineItems={lineItems}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 flex-shrink-0">
          {sent ? (
            <Button onClick={onClose}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button
                onClick={handleSend}
                disabled={noEmail || sending}
                className="bg-teal-600 hover:bg-teal-700 gap-1.5"
              >
                {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                {sending ? 'Sending...' : isResend ? 'Resend Invoice' : 'Send Invoice'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}