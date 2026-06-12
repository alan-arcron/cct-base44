import React from 'react';
import { X, Star, FileText, Download, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';

const CATEGORY_LABELS = {
  standard: 'Standard',
  detailed: 'Detailed Itemized',
  simplified: 'Simplified',
  collections: 'Collections',
  client_specific: 'Client-Specific',
  custom: 'Custom',
};

const FIELD_MAP = [
  '{Invoice Number}', '{Invoice Date}', '{File Number}', '{Client Name}',
  '{Attn To}', '{Client Address}', '{Debtor Name}', '{Project Name & Job No.}',
  '{Jobsite Address}', '{Service/Product}', '{Qty}', '{Price}', '{Qty*Price}',
  '{Subtotal}', '{Payment}', '{Balance}', '{Bank Name}', '{Account Number}',
];

export default function TemplatePreviewModal({ template, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              {template.name}
              {template.is_default && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                  <Star className="w-2.5 h-2.5" /> Default
                </span>
              )}
            </h3>
            <div className="flex items-center gap-3 text-[10px] text-gray-400 mt-0.5">
              <span>{CATEGORY_LABELS[template.category] || template.category}</span>
              <span>v{template.version || 1}</span>
              {template.created_date && <span>Uploaded {format(new Date(template.created_date), 'MMM d, yyyy')}</span>}
              {template.uploaded_by && <span>by {template.uploaded_by}</span>}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X className="w-5 h-5" /></button>
        </div>

        {/* Template preview */}
        <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
          {template.file_url ? (
            <div className="bg-white rounded-lg shadow-lg overflow-hidden">
              {template.file_url.endsWith('.pdf') ? (
                <iframe src={template.file_url} className="w-full border-0" style={{ minHeight: '600px' }} title={template.name} />
              ) : (
                <img src={template.file_url} alt={template.name} className="w-full h-auto" />
              )}
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-lg p-8 text-center">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-gray-500">No preview file available</p>
              <p className="text-xs text-gray-400 mt-1">Upload a PDF or image to see a visual preview</p>
            </div>
          )}

          {/* Template details */}
          <div className="mt-6 grid grid-cols-2 gap-4">
            {template.company_name && (
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Company</p>
                <p className="text-sm font-medium text-gray-900">{template.company_name}</p>
                {template.company_address && <p className="text-xs text-gray-500 mt-0.5">{template.company_address}</p>}
                {template.company_phone && <p className="text-xs text-gray-500">{template.company_phone}</p>}
                {template.company_email && <p className="text-xs text-gray-500">{template.company_email}</p>}
              </div>
            )}
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Mapped Fields</p>
              <div className="flex flex-wrap gap-1">
                {FIELD_MAP.map(f => (
                  <span key={f} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[9px] font-mono">{f}</span>
                ))}
              </div>
            </div>
          </div>

          {template.payment_instructions && (
            <div className="mt-4 bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Payment Instructions</p>
              <p className="text-xs text-gray-600 whitespace-pre-wrap">{template.payment_instructions}</p>
            </div>
          )}
          {template.payment_terms_text && (
            <div className="mt-4 bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1">Payment Terms</p>
              <p className="text-xs text-gray-600 whitespace-pre-wrap">{template.payment_terms_text}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          {template.file_url && (
            <Button variant="outline" size="sm" asChild>
              <a href={template.file_url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" /> Open Full Size
              </a>
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
}