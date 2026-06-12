import React, { useMemo } from 'react';
import { renderInvoiceHTML } from '@/lib/invoiceHtmlRenderer';

/**
 * React wrapper around the single-source invoice HTML renderer.
 * Used for preview, print target, and PDF generation.
 */
export default function InvoicePreviewRenderer({ invoice, template, organization, clientSettings, lineItems }) {
  const html = useMemo(
    () => renderInvoiceHTML({ invoice, template, organization, clientSettings, lineItems }),
    [invoice, template, organization, clientSettings, lineItems]
  );

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}