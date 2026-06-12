import React, { useRef } from 'react';
import { X, Printer, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import InvoicePreviewRenderer from './InvoicePreviewRenderer';

export default function InvoicePreviewModal({ invoice, template, organization, clientSettings, lineItems, onClose }) {
  const printRef = useRef(null);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Invoice ${invoice.invoice_number}</title>
      <style>body{margin:0;padding:24px;font-family:Inter,sans-serif;font-size:12px;color:#1a1a1a}
      @media print{@page{margin:0.5in}}</style></head><body>${content.innerHTML}</body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 400);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
          <div>
            <h3 className="text-base font-bold text-gray-900">Invoice Preview — {invoice.invoice_number}</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Template: {template?.name || 'System Default'} · v{template?.version || 1}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invoice render */}
        <div className="flex-1 overflow-y-auto bg-gray-100 p-6">
          <div ref={printRef}>
            <InvoicePreviewRenderer
              invoice={invoice}
              template={template}
              organization={organization}
              clientSettings={clientSettings}
              lineItems={lineItems}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 flex-shrink-0">
          <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Print
          </Button>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
}