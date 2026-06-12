import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import JSZip from 'npm:jszip@3.10.1';

// Built-in fields present on every entity record
const BUILT_IN_FIELDS = ['id', 'created_date', 'updated_date', 'created_by'];

// All 37 entities with their schema-defined fields (used for CSV headers when empty)
const ENTITY_CONFIG = {
  Project: ['name','job_number','client_job_number','client_prefix','organization_id','subsidiary_id','project_type','address','city','state','zip','parcel_numbers','county','county_recorder_id','legal_description','noc_recording_date','noc_recording_info','research_noc_status','research_verifications','contract_date','start_date','last_furnishing_date','status','workflow_status','crm_review_tag','crm_review_reason','pre_review_status','pre_review_assignee','assigned_researcher','assigned_researcher_name','assigned_at','assigned_crm_email','assigned_crm_name','assigned_compliance_email','assigned_compliance_name','recording_method','recording_document_number','recording_date','recording_fees_final','total_contract_value','balance_due','payments_received','retainage','change_orders','description','labor_and_materials','credit_terms','surety_name','surety_address','surety_email','surety_phone','bond_number','bond_copy_url','foia_submitted_date','bond_info_waived','bond_info_status','bond_info_source','bond_verification_status'],
  Organization: ['name','type','agency_id','slug','enabled_modules','address','address_line2','city','state','zip','phone','website','default_labor_and_materials','signature_data_url'],
  Party: ['company_name','contact_name','organization_id','role_on_project','address','city','state','zip','email','phone','website','project_ids','trust_score','customer_type','billing_contact_name','billing_email','billing_phone','payment_terms','credit_limit','tax_id','internal_credit_rating','collections_status','internal_notes'],
  ProjectParty: ['project_id','party_id','role_on_project','is_primary_customer','organization_id'],
  PartyAddress: ['party_id','type','line1','line2','city','state','zip','country','is_primary'],
  PartyContact: ['party_id','type','value','label','is_primary'],
  Address: ['owner_id','owner_type','type','street','street2','city','state','zip','county','is_verified','is_primary'],
  Document: ['project_id','organization_id','type','status','title','file_url','generated_at','served_at','recorded_at','party_id','notes','content_snapshot'],
  Deadline: ['project_id','organization_id','type','due_date','status','rule_source','notes','document_id'],
  CollectionCase: ['project_id','organization_id','party_id','amount','amount_recovered','invoice_refs','status','demand_history','settlement_amount','notes'],
  LegalMatter: ['project_id','organization_id','party_id','collection_case_id','attorney_name','attorney_firm','attorney_email','case_status','amount_at_stake','milestones','file_urls','notes'],
  Invoice: ['invoice_number','project_id','organization_id','party_id','amount','amount_paid','due_date','issue_date','status','aging_bucket','description'],
  AuditEvent: ['user_email','action','entity_type','entity_id','details','organization_id'],
  TrustScore: ['party_id','score_number','rating_label','payment_reliability','legal_compliance','project_completion','drivers_json','last_updated'],
  OrganizationUser: ['organization_id','user_id','role','is_active','invite_token','invite_expires_at'],
  AuthAccount: ['username','email','password_hash','full_name','organization_id','role','is_active'],
  FinancialDocument: ['project_id','organization_id','file_name','file_url','file_type','category','uploaded_by','notes'],
  PartyDocument: ['party_id','organization_id','file_name','file_url','file_type','category','notes'],
  ComplianceDocTemplate: ['template_code','doc_name','state_code','version','is_active','file_url','file_name','placeholders_json','uploaded_by','notes','applicable_project_types','sold_to_roles','is_required','compliance_stage','display_order','times_used','last_used_at','last_used_project'],
  StateRightsReference: ['state_name','state_code','complexity_level','prelim_notice_required','prelim_notice_deadline','noi_required','noi_deadline','mechanics_lien_deadline','bond_claim_deadline','statutory_waiver_available','lien_on_funds_available','required_recipients','service_requirements','enforcement_deadline','quick_summary','key_notes','internal_cautions','linked_templates','guidebook_references','completion_status','last_updated','internal_notes'],
  CountyRecorder: ['state_abbr','state_name','county_name','recorder_office_name','address','phone','email','website','cities_served','filing_tips','document_type','source_url','notes'],
  CountyLibraryEnrichment: ['county_recorder_id','recording_fees','cover_sheets','county_documents','past_rejects','internal_notes','additional_links'],
  ProcessingRequest: ['document_id','project_id','organization_id','status','county_recorder_id','recording_method','service_method','recording_fees','client_approval_notes','rejection_reason','rejection_document_url','proof_of_mailing_url','proof_of_recording_url','proof_of_service_url','compliance_notes','research_notes','assigned_to','requested_by','requested_date','approved_date','completed_date'],
  JobsiteResearchImage: ['project_id','organization_id','file_url','file_name','caption','source_group','uploaded_by_name','uploaded_by_email'],
  WorkflowEvent: ['project_id','organization_id','from_status','to_status','triggered_by_email','triggered_by_name','review_tag','reason','recording_type','previous_assignee_email','new_assignee_email','document_number','recording_date','recording_fees'],
  Subsidiary: ['organization_id','name','address','city','state','zip','phone','is_active','notes'],
  ResearchFinding: ['project_id','organization_id','document_type','document_number','recording_date','attachment_url','attachment_name','notes','added_by_email','added_by_name'],
  SavedReport: ['name','description','category','report_type','config_json','is_shared','is_favorite','schedule_json','last_run_at','run_count','organization_id'],
  ReportExportLog: ['report_name','report_type','format','filters_json','row_count','status','file_url','organization_id'],
  BillingProduct: ['name','code','category','linked_doc_type','linked_workflow_type','billing_trigger','default_price','unit_type','invoice_description','cancellation_rule','partial_cancel_percent','partial_cancel_flat','auto_trigger_enabled','auto_trigger_type','auto_trigger_threshold_days','auto_trigger_actions','require_user_acknowledgment','acknowledgment_message','is_active','is_taxable','sort_order','notes'],
  BillingCharge: ['organization_id','project_id','document_id','billing_product_id','product_name','product_code','unit_price','quantity','subtotal','discount_percent','discount_amount','final_amount','status','billing_trigger','trigger_timestamp','triggered_by','invoice_id','cancellation_reason','original_amount','notes'],
  BillingInvoice: ['invoice_number','organization_id','status','template_id','template_version','period_start','period_end','subtotal','discount_total','tax_total','total','amount_paid','balance_due','line_item_count','due_date','sent_date','paid_date','payment_terms','notes','internal_notes','finalized_by','finalized_at'],
  ClientBillingSettings: ['organization_id','billing_cadence','custom_cadence_days','discount_percent','discount_flat','payment_terms','custom_payment_terms','billing_contact_name','billing_contact_email','billing_notes','internal_notes','tax_exempt','exempt_product_ids','price_overrides_json','default_template_id','billing_start_date','last_invoice_date','is_active'],
  BillingAuditLog: ['action','user_email','organization_id','project_id','charge_id','invoice_id','product_id','old_value','new_value','details','notes'],
  InvoiceTemplate: ['name','description','category','version','is_active','is_default','file_url','logo_url','layout_config_json','payment_instructions','payment_terms_text','remittance_info','company_name','company_address','company_phone','company_email','uploaded_by','notes'],
  InvoiceDeliveryLog: ['invoice_id','organization_id','recipient_email','cc_emails','bcc_emails','subject','body','template_id','template_version','invoice_pdf_url','sent_by_email','sent_by_name','delivery_status','is_resend','error_details'],
  MailingTracker: ['document_id','project_id','organization_id','tracking_number','carrier','easypost_tracker_id','status','status_detail','est_delivery_date','delivered_at','last_event_at','last_event_location','return_notified','events_json','recipient_name','recipient_address','mailed_by','mailed_at','notes'],
};

// User is a built-in entity with known fields
const USER_FIELDS = ['full_name','email','role'];

function escape(val) {
  if (val === null || val === undefined) return '';
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCSV(records, schemaFields) {
  // Always include built-in fields + schema fields as headers
  const headers = [...BUILT_IN_FIELDS, ...schemaFields];

  // If there are records, also include any extra keys not in the schema
  if (records && records.length > 0) {
    const allKeys = new Set();
    records.forEach(r => Object.keys(r).forEach(k => allKeys.add(k)));
    const extras = [...allKeys].filter(k => !headers.includes(k)).sort();
    headers.push(...extras);
  }

  const headerRow = headers.join(',');
  if (!records || records.length === 0) return headerRow;

  const rows = records.map(r =>
    headers.map(h => escape(r[h])).join(',')
  );

  return [headerRow, ...rows].join('\n');
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const zip = new JSZip();
    const results = {};

    // Export all custom entities
    for (const [entityName, schemaFields] of Object.entries(ENTITY_CONFIG)) {
      try {
        const records = await base44.asServiceRole.entities[entityName].list(undefined, 5000);
        const csv = toCSV(records, schemaFields);
        zip.file(`${entityName}.csv`, csv);
        results[entityName] = records.length;
      } catch (err) {
        // Even if listing fails, export headers-only CSV
        const csv = toCSV([], schemaFields);
        zip.file(`${entityName}.csv`, csv);
        results[entityName] = `error (headers only): ${err.message}`;
      }
    }

    // Export built-in User entity
    try {
      const users = await base44.asServiceRole.entities.User.list(undefined, 5000);
      const csv = toCSV(users, USER_FIELDS);
      zip.file('User.csv', csv);
      results['User'] = users.length;
    } catch (err) {
      const csv = toCSV([], USER_FIELDS);
      zip.file('User.csv', csv);
      results['User'] = `error (headers only): ${err.message}`;
    }

    // Add a manifest
    const manifest = JSON.stringify({
      exported_at: new Date().toISOString(),
      entity_count: Object.keys(results).length,
      counts: results,
    }, null, 2);
    zip.file('_manifest.json', manifest);

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });

    return new Response(zipBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="cct_export_${new Date().toISOString().slice(0, 10)}.zip"`,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});