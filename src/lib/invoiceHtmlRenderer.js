/**
 * Single source of truth for invoice rendering.
 * Produces a complete inline-styled HTML string usable for:
 *   - Preview (dangerouslySetInnerHTML)
 *   - Print (window.open)
 *   - Email body
 *   - PDF generation (html2canvas target)
 *
 * No Tailwind classes — all styles are inline so it works in any context.
 */

import { format } from 'date-fns';

export function renderInvoiceHTML({ invoice, template, organization, clientSettings, lineItems }) {
  const tpl = template || {};
  const inv = invoice || {};
  const org = organization || {};
  const contact = clientSettings?.billing_contact_name || '';
  const billingEmail = clientSettings?.billing_contact_email || '';

  const invoiceDate = inv.created_date ? format(new Date(inv.created_date), 'MMMM d, yyyy') : '—';
  const dueDate = inv.due_date ? format(new Date(inv.due_date), 'MMMM d, yyyy') : inv.payment_terms || '—';
  const periodStart = inv.period_start ? format(new Date(inv.period_start), 'MM/dd/yyyy') : '';
  const periodEnd = inv.period_end ? format(new Date(inv.period_end), 'MM/dd/yyyy') : '';
  const items = lineItems || [];

  const logoHtml = tpl.logo_url
    ? `<img src="${tpl.logo_url}" alt="Logo" style="height:40px;margin-bottom:8px" />`
    : `<div style="font-size:18px;font-weight:800;letter-spacing:-0.5px">${esc(tpl.company_name || 'INVOICE')}</div>`;

  const companyAddressHtml = tpl.company_address
    ? `<div style="font-size:11px;color:#cbd5e1;margin-top:6px;white-space:pre-line">${esc(tpl.company_address)}</div>`
    : '';

  const companyContactHtml = (tpl.company_phone || tpl.company_email)
    ? `<div style="font-size:11px;color:#cbd5e1;margin-top:4px">${[tpl.company_phone, tpl.company_email].filter(Boolean).map(esc).join(' &nbsp;·&nbsp; ')}</div>`
    : '';

  const clientAddressParts = [org.address, org.address_line2].filter(Boolean);
  const clientCityLine = [org.city, org.state, org.zip].filter(Boolean).join(', ');

  const lineItemsHtml = items.length > 0
    ? items.map((item, idx) => `
      <tr style="border-bottom:1px solid #f1f5f9">
        <td style="padding:10px 12px;color:#94a3b8;font-size:11px">${idx + 1}</td>
        <td style="padding:10px 12px">
          <span style="font-family:monospace;font-size:10px;color:#7c3aed;margin-right:6px">${esc(item.product_code || '')}</span>
          <span style="color:#1e293b">${esc(item.product_name || '')}</span>
        </td>
        <td style="padding:10px 12px;text-align:center;color:#64748b">${item.quantity || 1}</td>
        <td style="padding:10px 12px;text-align:right;color:#64748b">$${(item.unit_price || 0).toFixed(2)}</td>
        <td style="padding:10px 12px;text-align:right;font-weight:600;color:#1e293b">$${(item.final_amount || 0).toFixed(2)}</td>
      </tr>`).join('')
    : `<tr><td colspan="5" style="padding:24px;text-align:center;color:#94a3b8;font-style:italic">No line items</td></tr>`;

  const discountRow = (inv.discount_total || 0) > 0
    ? `<tr><td style="padding:4px 0;color:#64748b">Discount</td><td style="padding:4px 0;text-align:right;font-weight:600;color:#dc2626">-$${(inv.discount_total || 0).toFixed(2)}</td></tr>`
    : '';

  const taxRow = (inv.tax_total || 0) > 0
    ? `<tr><td style="padding:4px 0;color:#64748b">Tax</td><td style="padding:4px 0;text-align:right;font-weight:600">$${(inv.tax_total || 0).toFixed(2)}</td></tr>`
    : '';

  const paidRow = (inv.amount_paid || 0) > 0
    ? `<tr><td style="padding:4px 0;color:#64748b">Paid</td><td style="padding:4px 0;text-align:right;font-weight:600;color:#16a34a">-$${(inv.amount_paid || 0).toFixed(2)}</td></tr>`
    : '';

  // Payment / Remittance section
  const hasPaymentSection = tpl.payment_instructions || tpl.remittance_info || tpl.payment_terms_text || inv.payment_terms;
  const paymentSectionHtml = hasPaymentSection ? `
    <div style="padding:20px 32px;border-top:1px solid #f1f5f9;background:#f8fafc">
      <table style="width:100%;border-collapse:collapse"><tr>
        ${(tpl.payment_terms_text || inv.payment_terms) ? `<td style="vertical-align:top;padding-right:24px;width:50%">
          <div style="font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Payment Terms</div>
          <div style="font-size:11px;color:#64748b;white-space:pre-line">${esc(tpl.payment_terms_text || inv.payment_terms)}</div>
        </td>` : ''}
        ${tpl.payment_instructions ? `<td style="vertical-align:top;width:50%">
          <div style="font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Payment Instructions</div>
          <div style="font-size:11px;color:#64748b;white-space:pre-line">${esc(tpl.payment_instructions)}</div>
        </td>` : ''}
      </tr></table>
      ${tpl.remittance_info ? `
        <div style="margin-top:12px">
          <div style="font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Remittance</div>
          <div style="font-size:11px;color:#64748b;white-space:pre-line">${esc(tpl.remittance_info)}</div>
        </div>` : ''}
    </div>` : '';

  const notesHtml = inv.notes ? `
    <div style="padding:12px 32px;border-top:1px solid #f1f5f9">
      <div style="font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Notes</div>
      <div style="font-size:11px;color:#64748b;white-space:pre-line">${esc(inv.notes)}</div>
    </div>` : '';

  return `
<div style="font-family:'Inter','Helvetica Neue',Arial,sans-serif;font-size:12px;color:#1e293b;max-width:800px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
  <!-- Header -->
  <div style="background:linear-gradient(135deg,#1e293b 0%,#334155 100%);color:#fff;padding:28px 32px;display:flex;justify-content:space-between">
    <table style="width:100%;border-collapse:collapse"><tr>
      <td style="vertical-align:top">
        ${logoHtml}
        ${companyAddressHtml}
        ${companyContactHtml}
      </td>
      <td style="vertical-align:top;text-align:right">
        <div style="font-size:24px;font-weight:800;letter-spacing:-0.5px">INVOICE</div>
        <div style="font-family:monospace;font-size:14px;margin-top:6px;color:#6ee7b7">${esc(inv.invoice_number || '—')}</div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:10px">Date: ${esc(invoiceDate)}</div>
        ${dueDate !== '—' ? `<div style="font-size:11px;color:#cbd5e1">Due: ${esc(dueDate)}</div>` : ''}
      </td>
    </tr></table>
  </div>

  <!-- Bill To / Details -->
  <div style="padding:24px 32px;border-bottom:1px solid #f1f5f9">
    <table style="width:100%;border-collapse:collapse"><tr>
      <td style="vertical-align:top;width:50%">
        <div style="font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px">Bill To</div>
        <div style="font-size:14px;font-weight:700;color:#1e293b">${esc(org.name || '—')}</div>
        ${contact ? `<div style="font-size:11px;color:#64748b;margin-top:2px">Attn: ${esc(contact)}</div>` : ''}
        ${clientAddressParts.map(a => `<div style="font-size:11px;color:#64748b">${esc(a)}</div>`).join('')}
        ${clientCityLine ? `<div style="font-size:11px;color:#64748b">${esc(clientCityLine)}</div>` : ''}
        ${billingEmail ? `<div style="font-size:11px;color:#64748b;margin-top:4px">${esc(billingEmail)}</div>` : ''}
      </td>
      <td style="vertical-align:top;text-align:right;width:50%">
        <div style="font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px">Invoice Details</div>
        <div style="font-size:11px;color:#64748b">Invoice #: <span style="font-weight:600;color:#1e293b">${esc(inv.invoice_number || '')}</span></div>
        <div style="font-size:11px;color:#64748b">Status: <span style="font-weight:600;text-transform:capitalize">${esc(inv.status || '')}</span></div>
        ${periodStart && periodEnd ? `<div style="font-size:11px;color:#64748b">Period: ${esc(periodStart)} — ${esc(periodEnd)}</div>` : ''}
        ${inv.payment_terms ? `<div style="font-size:11px;color:#64748b">Terms: ${esc(inv.payment_terms)}</div>` : ''}
      </td>
    </tr></table>
  </div>

  <!-- Line Items -->
  <div style="padding:16px 32px">
    <table style="width:100%;border-collapse:collapse;font-size:12px">
      <thead>
        <tr style="border-bottom:2px solid #e2e8f0">
          <th style="text-align:left;padding:8px 12px;font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px">#</th>
          <th style="text-align:left;padding:8px 12px;font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px">Service / Product</th>
          <th style="text-align:center;padding:8px 12px;font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px">Qty</th>
          <th style="text-align:right;padding:8px 12px;font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px">Rate</th>
          <th style="text-align:right;padding:8px 12px;font-size:9px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:1px">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${lineItemsHtml}
      </tbody>
    </table>
  </div>

  <!-- Totals -->
  <div style="padding:8px 32px 20px;display:flex;justify-content:flex-end">
    <table style="width:260px;border-collapse:collapse;margin-left:auto;font-size:12px">
      <tr><td style="padding:4px 0;color:#64748b">Subtotal</td><td style="padding:4px 0;text-align:right;font-weight:600">$${(inv.subtotal || 0).toFixed(2)}</td></tr>
      ${discountRow}
      ${taxRow}
      <tr style="border-top:2px solid #cbd5e1">
        <td style="padding:8px 0 4px;font-size:14px;font-weight:800">Total</td>
        <td style="padding:8px 0 4px;text-align:right;font-size:14px;font-weight:800">$${(inv.total || 0).toFixed(2)}</td>
      </tr>
      ${paidRow}
      <tr>
        <td colspan="2" style="padding:8px 0 0">
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px 14px;display:flex;justify-content:space-between;font-size:14px;font-weight:800">
            <span>Balance Due</span>
            <span style="color:#059669">$${(inv.balance_due || 0).toFixed(2)}</span>
          </div>
        </td>
      </tr>
    </table>
  </div>

  ${paymentSectionHtml}
  ${notesHtml}

  <!-- Footer -->
  <div style="background:#1e293b;color:#94a3b8;padding:14px 32px;text-align:center;font-size:10px">
    ${esc(tpl.company_name || 'Construct Collect Technologies')} · Thank you for your business
  </div>
</div>`;
}

function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}