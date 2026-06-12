import React, { useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BILLING_CATEGORIES, TRIGGER_LABELS } from '@/lib/billingEngine';
import { DOC_TYPES, DOCUMENT_CATALOG } from '@/components/compliance/complianceRules';
import ProductFormInline from '@/components/billing/ProductFormInline';
import { toast } from 'sonner';

export default function UnmappedItemsQueue({ products, onRefresh }) {
  const [editingProduct, setEditingProduct] = useState(null);

  // Find document types not mapped to any billing product
  const unmappedDocs = useMemo(() => {
    const mappedDocTypes = new Set(products.map(p => p.linked_doc_type).filter(Boolean));
    const allDocTypes = Object.values(DOC_TYPES);
    return allDocTypes.filter(dt => !mappedDocTypes.has(dt)).map(dt => {
      const catalog = DOCUMENT_CATALOG[dt];
      return {
        doc_type: dt,
        name: catalog?.title || dt.replace(/_/g, ' '),
        code: catalog?.code || dt.toUpperCase().slice(0, 6),
        workflow: catalog?.workflow || 'service',
      };
    });
  }, [products]);

  // Known service types that should be billable
  const knownServices = useMemo(() => {
    const mapped = new Set(products.map(p => p.code));
    const services = [
      { code: 'FOIA-REQ', name: 'FOIA Request', category: 'foia_research', trigger: 'request_submitted' },
      { code: 'RUSH-FEE', name: 'Rush Processing Fee', category: 'rush_expedite', trigger: 'manual_only' },
      { code: 'RECORDING', name: 'Document Recording Fee', category: 'recording_documents', trigger: 'recording_submitted' },
      { code: 'DOC-PREP', name: 'Document Preparation Service', category: 'cct_prep_documents', trigger: 'sent_to_prep' },
    ];
    return services.filter(s => !mapped.has(s.code));
  }, [products]);

  const openProductForm = (item) => {
    const isMailing = item.workflow === 'service';
    setEditingProduct({
      name: item.name,
      code: item.code || `AUTO-${item.doc_type?.toUpperCase().slice(0, 8) || 'SVC'}`,
      category: isMailing ? 'mailing_documents' : 'cct_prep_documents',
      linked_doc_type: item.doc_type || '',
      linked_workflow_type: item.workflow || 'service',
      billing_trigger: isMailing ? 'queued_for_mailing' : 'sent_to_prep',
      default_price: 0,
      unit_type: 'per_document',
      invoice_description: item.name,
      cancellation_rule: isMailing ? 'full_refund' : 'partial_refund',
      partial_cancel_percent: isMailing ? 0 : 50,
      partial_cancel_flat: 0,
      is_active: true,
      is_taxable: false,
      sort_order: 0,
      notes: '',
    });
  };

  const openServiceForm = (svc) => {
    setEditingProduct({
      name: svc.name,
      code: svc.code,
      category: svc.category,
      linked_doc_type: '',
      linked_workflow_type: 'service',
      billing_trigger: svc.trigger,
      default_price: 0,
      unit_type: 'per_request',
      invoice_description: svc.name,
      cancellation_rule: 'admin_review',
      partial_cancel_percent: 0,
      partial_cancel_flat: 0,
      is_active: true,
      is_taxable: false,
      sort_order: 0,
      notes: '',
    });
  };

  const handleSaveProduct = async (form) => {
    const created = await base44.entities.BillingProduct.create(form);
    await base44.entities.BillingAuditLog.create({
      action: 'product_created',
      details: `Created billing product: ${form.name} ($${form.default_price}) — ${form.is_active ? 'Active' : 'Inactive'}`,
      product_id: created.id,
    });
    toast.success(`Product "${form.name}" created${form.is_active ? ' and activated' : ''}`);
    setEditingProduct(null);
    onRefresh();
  };

  const totalUnmapped = unmappedDocs.length + knownServices.length;

  return (
    <div className="space-y-6">
      {totalUnmapped === 0 ? (
        <div className="text-center py-16">
          <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-700">All Items Mapped</h3>
          <p className="text-sm text-gray-400 max-w-sm mx-auto mt-1">
            Every document type and known service has a corresponding billing product.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <p className="text-sm font-semibold text-amber-800">{totalUnmapped} Unmapped Billable Items</p>
            </div>
            <p className="text-xs text-amber-700">
              The following document types and services do not have a billing product configured.
              Create a draft product for each to ensure nothing goes unbilled.
            </p>
          </div>

          {/* Unmapped Document Types */}
          {unmappedDocs.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Unmapped Document Types ({unmappedDocs.length})</h4>
              <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-50">
                {unmappedDocs.map(item => (
                  <div key={item.doc_type} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-gray-900">{item.name}</p>
                      <p className="text-[10px] text-gray-400">Type: {item.doc_type} · Workflow: {item.workflow}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => openProductForm(item)} className="text-xs gap-1">
                      <Plus className="w-3 h-3" /> Configure & Add
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Unmapped Services */}
          {knownServices.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Unmapped Services ({knownServices.length})</h4>
              <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-50">
                {knownServices.map(svc => (
                  <div key={svc.code} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-xs font-medium text-gray-900">{svc.name}</p>
                      <p className="text-[10px] text-gray-400">Code: {svc.code} · Category: {BILLING_CATEGORIES[svc.category]} · Trigger: {TRIGGER_LABELS[svc.trigger]}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => openServiceForm(svc)} className="text-xs gap-1">
                      <Plus className="w-3 h-3" /> Configure & Add
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Product Form Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => { if (!open) setEditingProduct(null); }}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure Billing Product</DialogTitle>
          </DialogHeader>
          {editingProduct && (
            <ProductFormInline
              product={editingProduct}
              onSave={handleSaveProduct}
              onClose={() => setEditingProduct(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}