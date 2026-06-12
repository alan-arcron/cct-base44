import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, ChevronRight, ChevronLeft, Sparkles, Plus } from 'lucide-react';
import { FOIAConfirmationModal, DeferredBondWarningModal } from './BondConfirmationModal';
import FileDropzone from './FileDropzone';
import PartyAutocomplete from './PartyAutocomplete';
import ContactFieldsBlock, { AddressBlock } from './ContactFieldsBlock';
import PartyEntryBlock from './PartyEntryBlock';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { validateExtractedData } from '@/lib/extractionValidator';
import { createAddress } from '@/lib/addressHelpers';

const STEPS = [
  'Contract Upload & Extraction',
  'Project Information',
  'Customer & Party Information',
  'Financial Information',
  'Notes & Documentation',
];

import { PARTY_ROLES as ROLE_OPTIONS } from '@/components/shared/partyRoles';

const PROJECT_TYPES = ['Commercial', 'Residential', 'Public', 'DOT', 'Federal'];

function emptyContactBlock() {
  return { emails: [{ value: '', label: '' }], phones: [{ value: '', label: '' }], businessAddr: {}, mailingAddr: {}, sameAddress: false };
}

function emptyParty() {
  return { name: '', partyId: null, role: 'owner', ...emptyContactBlock() };
}

function normalizePartyName(name) {
  return (name || '').toLowerCase().trim().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
}

/**
 * Creates or updates a party and persists all contact/address data.
 * - If knownPartyId is provided (auto-suggested), uses that party and fills in any missing fields.
 * - If no knownPartyId, looks up by name — creates new if not found.
 * - organizationId is set on all newly created parties so they appear in "My Customers".
 */
async function upsertParty(parties, name, contacts, knownPartyId = null, organizationId = null) {
  let partyId;
  let isNew = false;

  if (knownPartyId) {
    // Existing party selected via auto-suggest — just persist missing contact data
    partyId = knownPartyId;
  } else {
    const normName = normalizePartyName(name);
    const existing = parties.find(p => normalizePartyName(p.company_name) === normName);
    if (existing) {
      partyId = existing.id;
      // Backfill organization_id if it was missing
      if (organizationId && !existing.organization_id) {
        await base44.entities.Party.update(partyId, { organization_id: organizationId });
      }
    } else {
      const newParty = await base44.entities.Party.create({
        company_name: name.trim(),
        trust_score: 50,
        ...(organizationId ? { organization_id: organizationId } : {}),
      });
      partyId = newParty.id;
      isNew = true;
      await base44.entities.TrustScore.create({ party_id: partyId, score_number: 50, rating_label: 'Fair', payment_reliability: 50, legal_compliance: 50, project_completion: 50 });
      await base44.entities.AuditEvent.create({ action: 'PARTY_CREATED', entity_type: 'Party', entity_id: partyId, details: `Created party: ${name}` });
    }
  }

  // Always check existing contacts/addresses so we don't duplicate
  const [existingContacts, existingAddresses] = isNew
    ? [[], []]
    : await Promise.all([
        base44.entities.PartyContact.filter({ party_id: partyId }),
        base44.entities.Address.filter({ owner_id: partyId, owner_type: 'party' }),
      ]);

  const existingEmails = existingContacts.filter(c => c.type === 'email').map(c => c.value.toLowerCase());
  const existingPhones = existingContacts.filter(c => c.type === 'phone').map(c => c.value);
  const existingAddressTypes = existingAddresses.map(a => a.type);

  // Save emails — skip duplicates
  const emailsSave = (contacts.emails || []).filter(e => e.value.trim());
  for (const e of emailsSave) {
    if (!existingEmails.includes(e.value.toLowerCase())) {
      await base44.entities.PartyContact.create({
        party_id: partyId, type: 'email', value: e.value, label: e.label,
        is_primary: existingEmails.length === 0 && emailsSave.indexOf(e) === 0
      });
    }
  }

  // Save phones — skip duplicates
  const phonesSave = (contacts.phones || []).filter(p => p.value.trim());
  for (const ph of phonesSave) {
    if (!existingPhones.includes(ph.value)) {
      await base44.entities.PartyContact.create({
        party_id: partyId, type: 'phone', value: ph.value, label: ph.label,
        is_primary: existingPhones.length === 0 && phonesSave.indexOf(ph) === 0
      });
    }
  }

  // Resolve addresses — sameAddress means business mirrors mailing
  const mailingAddr = contacts.mailingAddr || {};
  const businessAddr = contacts.sameAddress ? mailingAddr : (contacts.businessAddr || {});

  // Save mailing address only if this party doesn't have one yet
  if (mailingAddr.line1 && !existingAddressTypes.includes('mailing')) {
    await createAddress({ ownerId: partyId, ownerType: 'party', type: 'mailing', street: mailingAddr.line1, street2: mailingAddr.line2, city: mailingAddr.city, state: mailingAddr.state, zip: mailingAddr.zip, is_primary: true });
  }

  // Save business address only if this party doesn't have one yet
  if (businessAddr.line1 && !existingAddressTypes.includes('business')) {
    await createAddress({ ownerId: partyId, ownerType: 'party', type: 'business', street: businessAddr.line1, street2: businessAddr.line2, city: businessAddr.city, state: businessAddr.state, zip: businessAddr.zip, is_primary: true });
  }

  return partyId;
}

export default function NewProjectIntake({ open, onClose, onSuccess, organizationId: propOrgId = null }) {
  const [step, setStep] = useState(0);
  const [contractFile, setContractFile] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [useExtracted, setUseExtracted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const qc = useQueryClient();

  const { data: allParties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: () => base44.entities.Party.list('-created_date', 200),
  });

  const CREDIT_TERMS_OPTIONS = ['Net 30', 'Net 45', 'Net 60', 'Due Upon Receipt', 'Progress Billing', 'COD', 'Other'];

  // Step 2: Project Info
  const [projectInfo, setProjectInfo] = useState({
    name: '', client_job_number: '', street: '', apt: '', city: '', state: '', zip: '',
    project_type: '', contract_date: '', first_day: '', last_day: '',
    labor_and_materials: '', credit_terms_selection: '', credit_terms_custom: '',
  });

  // Fetch org default labor/materials for pre-fill
  const { data: orgs = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => base44.entities.Organization.list(),
  });
  const activeOrg = propOrgId ? orgs.find(o => o.id === propOrgId) : orgs[0];
  const orgDefault = activeOrg?.default_labor_and_materials || '';

  // Submitting entity state
  const [subsidiaryId, setSubsidiaryId] = useState(''); // '' = parent company
  const [showAddSubModal, setShowAddSubModal] = useState(false);
  const [newSubForm, setNewSubForm] = useState({ name: '', city: '', state: '', phone: '' });
  const [addingSubsidiary, setAddingSubsidiary] = useState(false);

  // Fetch current user for permission check
  const { data: currentUser } = useQuery({ queryKey: ['me'], queryFn: () => base44.auth.me() });
  const canAddSubsidiary = currentUser?.role === 'admin' || currentUser?.role === 'owner';

  // Fetch subsidiaries for the org
  const { data: subsidiaries = [], refetch: refetchSubsidiaries } = useQuery({
    queryKey: ['subsidiaries-intake', activeOrg?.id],
    queryFn: () => base44.entities.Subsidiary.filter({ organization_id: activeOrg.id }),
    enabled: !!activeOrg?.id,
    select: d => d.filter(s => s.is_active !== false),
  });

  // Step 3: Customer & Parties
  const [primaryCustomer, setPrimaryCustomer] = useState({
    name: '', partyId: null, role: 'general_contractor',
    ...emptyContactBlock(),
  });
  const [additionalParties, setAdditionalParties] = useState([emptyParty()]);

  // Step 4: Financials
  const [financials, setFinancials] = useState({ contract_amount: '', balance_due: '', payments: '', retainage: '', change_orders: '' });

  // Surety / Bond info (public projects only)
  const [suretyInfo, setSuretyInfo] = useState({
    surety_name: '', surety_address: '', bond_number: '', surety_email: '', surety_phone: '',
  });
  // Bond decision: 'foia' | 'enter_now' | 'deferred'
  const [bondDecision, setBondDecision] = useState('');
  const [showBondConfirmModal, setShowBondConfirmModal] = useState(false);

  const isPublicProjectType = ['Public', 'DOT', 'Federal'].includes(projectInfo.project_type);

  // Step 5: Notes
  const [notes, setNotes] = useState('');

  const [extractionStatus, setExtractionStatus] = useState(null); // null | 'success' | 'partial' | 'portfolio_error' | 'extraction_empty' | 'extraction_failed'
  const [extractionMessage, setExtractionMessage] = useState(null);

  const handleExtract = async () => {
    if (!contractFile) return;
    setExtracting(true);
    setExtractionStatus(null);
    setExtractionMessage(null);
    setExtractedData(null);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: contractFile });

      const response = await base44.functions.invoke('extractProjectData', { file_url });
      const res = response.data;

      setExtractionStatus(res.status);
      setExtractionMessage(res.message);

      if (res.status === 'success' || res.status === 'partial') {
        // Run validation layer before storing or applying
        const validated = validateExtractedData(res.data);
        setExtractedData(validated);
        if (validated) {
          applyExtracted(validated);
        }
      }
    } catch (err) {
      setExtractionStatus('extraction_failed');
      setExtractionMessage('AI extraction failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setExtracting(false);
    }
  };

  const applyExtracted = (data) => {
    const d = data || extractedData;
    if (!d) return;
    setProjectInfo(prev => ({
      ...prev,
      name: d.name || prev.name,
      street: d.street || prev.street,
      city: d.city || prev.city,
      state: d.state || prev.state,
      zip: d.zip || prev.zip,
      project_type: PROJECT_TYPES.includes(d.project_type) ? d.project_type : prev.project_type,
      contract_date: d.contract_date || prev.contract_date,
      first_day: d.first_day || prev.first_day,
      last_day: d.last_day || prev.last_day,
      labor_and_materials: d.labor_and_materials || prev.labor_and_materials,
    }));
    // Apply primary customer (GC/owner)
    if (d.primary_customer_name) {
      const mailingAddr = d.primary_customer_address ? {
        line1: d.primary_customer_address,
        city: d.primary_customer_city || '',
        state: d.primary_customer_state || '',
        zip: d.primary_customer_zip || '',
      } : undefined;
      setPrimaryCustomer(prev => ({
        ...prev,
        name: d.primary_customer_name,
        role: d.primary_customer_role || prev.role,
        ...(d.primary_customer_phone ? { phones: [{ value: d.primary_customer_phone, label: '' }] } : {}),
        ...(d.primary_customer_email ? { emails: [{ value: d.primary_customer_email, label: '' }] } : {}),
        ...(mailingAddr ? { mailingAddr } : {}),
      }));
    }
    // Apply owner as additional party if separate from GC
    if (d.owner_name && d.owner_name !== d.primary_customer_name) {
      setAdditionalParties(prev => {
        const ownerEntry = {
          ...emptyParty(),
          name: d.owner_name,
          role: 'owner',
          ...(d.owner_address ? { mailingAddr: { line1: d.owner_address, city: '', state: '', zip: '' } } : {}),
        };
        const hasEmpty = prev.length === 1 && !prev[0].name;
        return hasEmpty ? [ownerEntry] : [...prev, ownerEntry];
      });
    }
    setFinancials(prev => ({
      ...prev,
      ...(d.contract_amount ? { contract_amount: String(d.contract_amount) } : {}),
      ...(d.payments_received ? { payments: String(d.payments_received) } : {}),
      ...(d.balance_due ? { balance_due: String(d.balance_due) } : {}),
    }));
    if (d.payment_terms) {
      setProjectInfo(prev => ({ ...prev, credit_terms_selection: d.payment_terms }));
    }
    setUseExtracted(true);
  };

  const updatePrimaryCustomer = (field, val) => setPrimaryCustomer(prev => ({ ...prev, [field]: val }));
  const updateParty = (idx, field, val) => setAdditionalParties(prev => prev.map((p, i) => i === idx ? { ...p, [field]: val } : p));
  const addParty = () => setAdditionalParties(prev => [...prev, emptyParty()]);
  const removeParty = (idx) => setAdditionalParties(prev => prev.filter((_, i) => i !== idx));

  const PROJECT_TYPE_MAP = {
    'Commercial': 'private',
    'Residential': 'residential',
    'Public': 'public',
    'DOT': 'dot',
    'Federal': 'federal',
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const organizationId = activeOrg?.id || null;

      const primaryId = await upsertParty(allParties, primaryCustomer.name, primaryCustomer, primaryCustomer.partyId, organizationId);

      let generatedJobNumber = null;
      let generatedClientPrefix = null;
      if (primaryCustomer.name.trim()) {
        const jnRes = await base44.functions.invoke('generateJobNumber', {
          client_name: primaryCustomer.name.trim(),
          party_id: primaryId || primaryCustomer.partyId || null,
          organization_id: organizationId || null,
        });
        generatedJobNumber = jnRes?.data?.job_number || null;
        generatedClientPrefix = jnRes?.data?.client_prefix || null;
      }

      let suretyPartyId = null;
      if (isPublicProjectType && bondDecision === 'enter_now' && suretyInfo.surety_name.trim()) {
        const normName = (suretyInfo.surety_name || '').toLowerCase().trim();
        const existingSurety = allParties.find(p => (p.company_name || '').toLowerCase().trim() === normName);
        if (existingSurety) {
          suretyPartyId = existingSurety.id;
        } else {
          const newSurety = await base44.entities.Party.create({
            company_name: suretyInfo.surety_name.trim(),
            role_on_project: 'surety',
            email: suretyInfo.surety_email || null,
            phone: suretyInfo.surety_phone || null,
            address: suretyInfo.surety_address || null,
            organization_id: organizationId,
          });
          suretyPartyId = newSurety.id;
          await base44.entities.AuditEvent.create({ action: 'PARTY_CREATED', entity_type: 'Party', entity_id: suretyPartyId, details: `Created surety party: ${suretyInfo.surety_name}` });
        }
      }

      const project = await base44.entities.Project.create({
        organization_id: organizationId,
        subsidiary_id: subsidiaryId || undefined,
        name: projectInfo.name.trim(),
        client_job_number: projectInfo.client_job_number.trim() || null,
        address: [projectInfo.street, projectInfo.apt].filter(Boolean).join(' ') || null,
        city: projectInfo.city || null,
        state: projectInfo.state || null,
        zip: projectInfo.zip || null,
        contract_date: projectInfo.contract_date || null,
        start_date: projectInfo.first_day || null,
        last_furnishing_date: projectInfo.last_day || null,
        total_contract_value: financials.contract_amount ? parseFloat(financials.contract_amount) : null,
        balance_due: financials.balance_due ? parseFloat(financials.balance_due) : null,
        payments_received: financials.payments ? parseFloat(financials.payments) : null,
        retainage: financials.retainage ? parseFloat(financials.retainage) : null,
        change_orders: financials.change_orders ? parseFloat(financials.change_orders) : null,
        project_type: PROJECT_TYPE_MAP[projectInfo.project_type] || 'private',
        description: notes || null,
        status: 'active',
        workflow_status: 'in_research',
        labor_and_materials: projectInfo.labor_and_materials.trim() || orgDefault || null,
        job_number: generatedJobNumber,
        client_prefix: generatedClientPrefix,
        credit_terms: projectInfo.credit_terms_selection === 'Other'
          ? projectInfo.credit_terms_custom.trim() || null
          : projectInfo.credit_terms_selection || null,
        bond_info_status: isPublicProjectType
          ? (bondDecision === 'foia' ? 'foia_requested' : bondDecision === 'deferred' ? 'deferred' : bondDecision === 'enter_now' ? 'provided' : 'deferred')
          : 'not_required',
        bond_info_source: isPublicProjectType && bondDecision === 'foia' ? 'foia_requested'
          : isPublicProjectType && bondDecision === 'enter_now' ? 'client_provided' : null,
        bond_verification_status: isPublicProjectType && bondDecision === 'enter_now' ? 'pending_research' : 'not_required',
        ...(isPublicProjectType && bondDecision === 'enter_now' && suretyInfo.surety_name ? {
          surety_name: suretyInfo.surety_name || null,
          surety_address: suretyInfo.surety_address || null,
          surety_email: suretyInfo.surety_email || null,
          surety_phone: suretyInfo.surety_phone || null,
          bond_number: suretyInfo.bond_number || null,
        } : {}),
      });

      await base44.entities.AuditEvent.create({ action: 'PROJECT_CREATED', entity_type: 'Project', entity_id: project.id, details: `Project: ${projectInfo.name}` });

      // Create Address record for the project jobsite
      if (projectInfo.street || projectInfo.city) {
        await createAddress({
          ownerId: project.id,
          ownerType: 'project',
          type: 'site',
          street: [projectInfo.street, projectInfo.apt].filter(Boolean).join(' '),
          city: projectInfo.city,
          state: projectInfo.state,
          zip: projectInfo.zip,
          is_primary: true,
        });
      }

      // Auto-assign first available researcher under this client's CRM
      if (organizationId) {
        try {
          await base44.functions.invoke('autoAssignResearcher', {
            project_id: project.id,
            organization_id: organizationId,
          });
        } catch (assignErr) {
          console.warn('Auto-assign researcher failed (non-blocking):', assignErr?.message);
        }
      }

      await base44.entities.ProjectParty.create({
        project_id: project.id,
        party_id: primaryId,
        role_on_project: primaryCustomer.role || 'owner',
        is_primary_customer: true,
        organization_id: organizationId,
      });

      // Link project to party profile
      const primaryPartyRecord = allParties.find(p => p.id === primaryId);
      const primaryExistingIds = primaryPartyRecord?.project_ids || [];
      if (!primaryExistingIds.includes(project.id)) {
        await base44.entities.Party.update(primaryId, { project_ids: [...primaryExistingIds, project.id] });
      }

      if (suretyPartyId) {
        await base44.entities.ProjectParty.create({
          project_id: project.id,
          party_id: suretyPartyId,
          role_on_project: 'surety',
          is_primary_customer: false,
          organization_id: organizationId,
        });
        const suretyRecord = allParties.find(p => p.id === suretyPartyId);
        const suretyExistingIds = suretyRecord?.project_ids || [];
        if (!suretyExistingIds.includes(project.id)) {
          await base44.entities.Party.update(suretyPartyId, { project_ids: [...suretyExistingIds, project.id] });
        }
      }

      for (const ap of additionalParties) {
        if (!ap.name.trim()) continue;
        const apId = await upsertParty(allParties, ap.name, ap, ap.partyId, organizationId);
        await base44.entities.ProjectParty.create({
          project_id: project.id,
          party_id: apId,
          role_on_project: ap.role,
          is_primary_customer: false,
          organization_id: organizationId,
        });
        const apRecord = allParties.find(p => p.id === apId);
        const apExistingIds = apRecord?.project_ids || [];
        if (!apExistingIds.includes(project.id)) {
          await base44.entities.Party.update(apId, { project_ids: [...apExistingIds, project.id] });
        }
      }

      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['all-projects'] });
      qc.invalidateQueries({ queryKey: ['parties'] });
      qc.invalidateQueries({ queryKey: ['all_project_parties'] });
      onSuccess && onSuccess(project);
      onClose();
    } catch (err) {
      console.error('Project creation failed:', err);
      alert('Error creating project: ' + (err?.message || 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const pf = (f, v) => setProjectInfo(prev => ({ ...prev, [f]: v }));
  const ff = (f, v) => setFinancials(prev => ({ ...prev, [f]: v }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">New Project Intake</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        {/* Step indicator */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 mb-1">
            {STEPS.map((s, i) => (
              <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? 'bg-[#7C3AED]' : 'bg-gray-200'}`} />
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-1">Step {step + 1} of {STEPS.length}</p>
        </div>

        <div className="px-6 py-5">
          <h3 className="font-semibold text-gray-800 mb-4">Step {step + 1}: {STEPS[step]}</h3>

          {/* ── STEP 1: Contract Upload ── */}
          {step === 0 && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">Upload your contract for AI-powered data extraction</p>
              <FileDropzone onFile={setContractFile} />
              {contractFile && !extractedData && extractionStatus !== 'portfolio_error' && (
                <button onClick={handleExtract} disabled={extracting} className="w-full flex items-center justify-center gap-2 py-2 text-sm font-medium text-[#7C3AED] border border-[#7C3AED]/30 rounded-lg hover:bg-purple-50 disabled:opacity-60">
                  <Sparkles className="w-4 h-4" /> {extracting ? 'Extracting…' : 'Run AI Extraction'}
                </button>
              )}
              {/* Portfolio error */}
              {extractionStatus === 'portfolio_error' && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-3">
                  <p className="text-xs font-semibold text-amber-800 mb-1">⚠ PDF Portfolio Detected</p>
                  <p className="text-xs text-amber-700">{extractionMessage}</p>
                </div>
              )}

              {/* Extraction failed / empty */}
              {(extractionStatus === 'extraction_failed' || extractionStatus === 'extraction_empty') && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-red-700 mb-1">Could Not Extract Data</p>
                  <p className="text-xs text-red-600">{extractionMessage || 'Could not extract data from this document. Please fill in the form manually.'}</p>
                </div>
              )}

              {/* Success or partial */}
              {extractedData && typeof extractedData === 'object' && (extractionStatus === 'success' || extractionStatus === 'partial') && (
                <div className={`border rounded-lg p-3 ${extractionStatus === 'partial' ? 'bg-amber-50 border-amber-200' : 'bg-purple-50 border-purple-200'}`}>
                  <p className={`text-xs font-semibold mb-2 ${extractionStatus === 'partial' ? 'text-amber-800' : 'text-purple-800'}`}>
                    {extractionStatus === 'partial' ? '⚠ Partial Extraction — Review fields below' : '✓ Extracted Data Preview'}
                  </p>
                  {extractionStatus === 'partial' && extractionMessage && (
                    <p className="text-xs text-amber-700 mb-2">{extractionMessage}</p>
                  )}
                  <div className={`text-xs space-y-0.5 ${extractionStatus === 'partial' ? 'text-amber-700' : 'text-purple-700'}`}>
                    {extractedData.name && <p><span className="font-medium">Project:</span> {extractedData.name}</p>}
                    {(extractedData.street || extractedData.city) && <p><span className="font-medium">Jobsite:</span> {[extractedData.street, extractedData.city, extractedData.state, extractedData.zip].filter(Boolean).join(', ')}</p>}
                    {extractedData.project_type && <p><span className="font-medium">Type:</span> {extractedData.project_type}</p>}
                    {extractedData.contract_date && <p><span className="font-medium">Contract Date:</span> {extractedData.contract_date}</p>}
                    {extractedData.first_day && <p><span className="font-medium">First Furnishing:</span> {extractedData.first_day}</p>}
                    {extractedData.primary_customer_name && <p><span className="font-medium">GC/Owner:</span> {extractedData.primary_customer_name}</p>}
                    {extractedData.labor_and_materials && <p><span className="font-medium">Work:</span> {extractedData.labor_and_materials}</p>}
                    {extractedData.contract_amount && <p><span className="font-medium">Amount:</span> ${Number(extractedData.contract_amount).toLocaleString()}</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 2: Project Info ── */}
          {step === 1 && (
            <div className="space-y-3">
              {/* Submitting Entity */}
              <div>
                <label className="text-xs font-medium text-gray-700">Submitting Entity *</label>
                <div className="flex gap-2 mt-1">
                  <Select
                    value={subsidiaryId || '__parent__'}
                    onValueChange={v => {
                      if (v === '__add_new__') { setShowAddSubModal(true); }
                      else { setSubsidiaryId(v === '__parent__' ? '' : v); }
                    }}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__parent__">{activeOrg?.name || 'Parent Company'}</SelectItem>
                      {subsidiaries.map(s => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                      {canAddSubsidiary && (
                        <SelectItem value="__add_new__" className="text-teal-600 font-medium">+ Add New Subsidiary</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-gray-400 mt-1">The legal entity submitting this project. Defaults to your parent company.</p>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700">Project Name *</label>
                <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="e.g. Downtown Office Complex" value={projectInfo.name} onChange={e => pf('name', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Your Job / Reference Number</label>
                <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="e.g. JOB-2024-001 (optional)" value={projectInfo.client_job_number} onChange={e => pf('client_job_number', e.target.value)} />
                <p className="text-xs text-gray-400 mt-1">Your internal job or reference number for this project.</p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Jobsite Address (Mailing Format) *</label>
                <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="Street Address" value={projectInfo.street} onChange={e => pf('street', e.target.value)} />
                <input className="mt-1.5 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="Apt, Suite, etc." value={projectInfo.apt} onChange={e => pf('apt', e.target.value)} />
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  <input className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="City" value={projectInfo.city} onChange={e => pf('city', e.target.value)} />
                  <input className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="State" value={projectInfo.state} onChange={e => pf('state', e.target.value)} />
                  <input className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="ZIP" value={projectInfo.zip} onChange={e => pf('zip', e.target.value)} />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Project Type *</label>
                <Select value={projectInfo.project_type} onValueChange={v => pf('project_type', v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select project type" /></SelectTrigger>
                  <SelectContent>{PROJECT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>



              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Contract Date *</label>
                  <input type="date" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" value={projectInfo.contract_date} onChange={e => pf('contract_date', e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">First Day of Work/Shipments *</label>
                  <input type="date" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" value={projectInfo.first_day} onChange={e => pf('first_day', e.target.value)} />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Expected Last Day of Work/Shipments</label>
                <input type="date" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" value={projectInfo.last_day} onChange={e => pf('last_day', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Labor and/or Materials Provided</label>
                <textarea
                  className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 resize-none"
                  rows={2}
                  placeholder={orgDefault ? `Default: "${orgDefault}"` : 'e.g. framing labor, plumbing materials, labor and materials'}
                  value={projectInfo.labor_and_materials}
                  onChange={e => pf('labor_and_materials', e.target.value)}
                />
                {orgDefault && !projectInfo.labor_and_materials && (
                  <p className="text-xs text-gray-400 mt-1">
                    Leave blank to use company default: <span className="italic">"{orgDefault}"</span>
                  </p>
                )}
                <p className="text-xs text-gray-400 mt-1">Describe the labor, materials, or both furnished on this project.</p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Credit Terms</label>
                <Select value={projectInfo.credit_terms_selection} onValueChange={v => { pf('credit_terms_selection', v); if (v !== 'Other') pf('credit_terms_custom', ''); }}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select credit terms (optional)" /></SelectTrigger>
                  <SelectContent>{CREDIT_TERMS_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                </Select>
                {projectInfo.credit_terms_selection === 'Other' && (
                  <input
                    className="mt-1.5 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                    placeholder="e.g. Net 15, 2% 10 Net 30, Milestone Payments"
                    value={projectInfo.credit_terms_custom}
                    onChange={e => pf('credit_terms_custom', e.target.value)}
                  />
                )}
                <p className="text-xs text-gray-400 mt-1">Used in compliance document templates (e.g. Notice to Owner).</p>
              </div>
            </div>
          )}

          {/* ── STEP 3: Customer & Parties ── */}
          {step === 2 && (
            <div className="space-y-5">
              {/* Primary Customer */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-3 border border-gray-100">
                <p className="text-sm font-semibold text-gray-800">Primary Customer <span className="text-xs font-normal text-gray-400">(the party you sold to / your direct customer)</span></p>
                <div>
                  <label className="text-xs font-medium text-gray-600">Customer Name *</label>
                  <div className="mt-1">
                    <PartyAutocomplete
                     parties={allParties}
                     value={primaryCustomer.name}
                     onChange={v => updatePrimaryCustomer('name', v)}
                     onSelect={async p => {
                       updatePrimaryCustomer('name', p.company_name);
                       updatePrimaryCustomer('partyId', p.id);
                       // Pre-populate existing contact data from party profile
                       const [contacts, addresses] = await Promise.all([
                         base44.entities.PartyContact.filter({ party_id: p.id }),
                         base44.entities.Address.filter({ owner_id: p.id, owner_type: 'party' }),
                       ]);
                       const emails = contacts.filter(c => c.type === 'email').map(c => ({ value: c.value, label: c.label || '' }));
                       const phones = contacts.filter(c => c.type === 'phone').map(c => ({ value: c.value, label: c.label || '' }));
                       const mailing = addresses.find(a => a.type === 'mailing');
                       const business = addresses.find(a => a.type === 'business');
                       if (emails.length) updatePrimaryCustomer('emails', emails);
                       if (phones.length) updatePrimaryCustomer('phones', phones);
                       if (mailing) updatePrimaryCustomer('mailingAddr', { line1: mailing.street || '', line2: mailing.street2 || '', city: mailing.city || '', state: mailing.state || '', zip: mailing.zip || '' });
                       if (business) updatePrimaryCustomer('businessAddr', { line1: business.street || '', line2: business.street2 || '', city: business.city || '', state: business.state || '', zip: business.zip || '' });
                     }}
                     placeholder="Customer company name"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Project Role *</label>
                  <Select value={primaryCustomer.role} onValueChange={v => updatePrimaryCustomer('role', v)}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select role" /></SelectTrigger>
                    <SelectContent>{ROLE_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Mailing Address</label>
                  <div className="mt-1">
                    <AddressBlock address={primaryCustomer.mailingAddr} onChange={v => updatePrimaryCustomer('mailingAddr', v)} />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-gray-600">Business Address</label>
                    <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={primaryCustomer.sameAddress}
                        onChange={e => {
                          updatePrimaryCustomer('sameAddress', e.target.checked);
                          if (e.target.checked) updatePrimaryCustomer('businessAddr', primaryCustomer.mailingAddr);
                        }}
                        className="rounded"
                      />
                      Same as mailing
                    </label>
                  </div>
                  {primaryCustomer.sameAddress ? (
                    <div className="px-3 py-2 text-xs text-gray-400 bg-white border border-gray-100 rounded-lg">
                      Using mailing address as business address
                    </div>
                  ) : (
                    <AddressBlock address={primaryCustomer.businessAddr} onChange={v => updatePrimaryCustomer('businessAddr', v)} />
                  )}
                </div>
                <ContactFieldsBlock
                  emails={primaryCustomer.emails}
                  phones={primaryCustomer.phones}
                  onEmailsChange={v => updatePrimaryCustomer('emails', v)}
                  onPhonesChange={v => updatePrimaryCustomer('phones', v)}
                />
              </div>


                            {/* Additional Parties */}
              <div>
                <p className="text-sm font-semibold text-gray-800 mb-3">Additional Persons/Parties</p>
                <div className="space-y-3">
                  {additionalParties.map((ap, idx) => (
                    <PartyEntryBlock
                      key={idx}
                      party={ap}
                      index={idx}
                      allParties={allParties}
                      showRemove={additionalParties.length > 1}
                      onRemove={() => removeParty(idx)}
                      onChange={(field, val) => updateParty(idx, field, val)}
                      onSelect={async p => {
                        updateParty(idx, 'name', p.company_name);
                        updateParty(idx, 'partyId', p.id);
                        // Pre-populate existing contact data from party profile
                        const [contacts, addresses] = await Promise.all([
                          base44.entities.PartyContact.filter({ party_id: p.id }),
                          base44.entities.Address.filter({ owner_id: p.id, owner_type: 'party' }),
                        ]);
                        const emails = contacts.filter(c => c.type === 'email').map(c => ({ value: c.value, label: c.label || '' }));
                        const phones = contacts.filter(c => c.type === 'phone').map(c => ({ value: c.value, label: c.label || '' }));
                        const mailing = addresses.find(a => a.type === 'mailing');
                        const business = addresses.find(a => a.type === 'business');
                        if (emails.length) updateParty(idx, 'emails', emails);
                        if (phones.length) updateParty(idx, 'phones', phones);
                        if (mailing) updateParty(idx, 'mailingAddr', { line1: mailing.street || '', line2: mailing.street2 || '', city: mailing.city || '', state: mailing.state || '', zip: mailing.zip || '' });
                        if (business) updateParty(idx, 'businessAddr', { line1: business.street || '', line2: business.street2 || '', city: business.city || '', state: business.state || '', zip: business.zip || '' });
                      }}
                    />
                  ))}
                  <button onClick={addParty} className="w-full py-2 text-sm text-[#7C3AED] border-2 border-dashed border-[#7C3AED]/30 rounded-lg hover:bg-purple-50 flex items-center justify-center gap-1">
                    + Add Party
                  </button>
                </div>
              </div>

              {/* Bond / Surety Decision — shown on Step 3 for public/DOT/Federal */}
              {isPublicProjectType && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-700">Bond / Surety Information *</label>
                  <p className="text-xs text-orange-600 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
                    This project type requires bond/surety information for document generation. Please select how you would like to proceed:
                  </p>
                  {[
                    { value: 'foia', title: 'Request Bond Info via FOIA', border: bondDecision === 'foia' ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white hover:border-orange-300 hover:bg-orange-50' },
                    { value: 'enter_now', title: 'I Have Bond Info — Enter Now', border: bondDecision === 'enter_now' ? 'border-teal-500 bg-teal-50' : 'border-gray-200 bg-white hover:border-teal-300 hover:bg-teal-50' },
                    { value: 'deferred', title: 'Provide Later / Continue Without Bond Info', border: bondDecision === 'deferred' ? 'border-gray-400 bg-gray-100' : 'border-gray-200 bg-white hover:border-gray-400' },
                  ].map(opt => (
                    <button key={opt.value} type="button" onClick={() => setBondDecision(opt.value)}
                      className={`w-full text-left p-3 rounded-xl border-2 transition-all ${opt.border}`}>
                      <p className="text-sm font-semibold text-gray-800">{opt.title}</p>
                    </button>
                  ))}
                  {bondDecision === 'enter_now' && (
                    <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 space-y-2.5">
                      <p className="text-xs font-semibold text-teal-800">Bond / Surety Details</p>
                      <input className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="Surety Name *" value={suretyInfo.surety_name} onChange={e => setSuretyInfo(p => ({ ...p, surety_name: e.target.value }))} />
                      <input className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="Surety Address" value={suretyInfo.surety_address} onChange={e => setSuretyInfo(p => ({ ...p, surety_address: e.target.value }))} />
                      <input className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="Bond Number *" value={suretyInfo.bond_number} onChange={e => setSuretyInfo(p => ({ ...p, bond_number: e.target.value }))} />
                      <div className="grid grid-cols-2 gap-2">
                        <input type="email" className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="Surety Email" value={suretyInfo.surety_email} onChange={e => setSuretyInfo(p => ({ ...p, surety_email: e.target.value }))} />
                        <input type="tel" className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="Surety Phone" value={suretyInfo.surety_phone} onChange={e => setSuretyInfo(p => ({ ...p, surety_phone: e.target.value }))} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── STEP 4: Financials ── */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Contract Amount *</label>
                  <input type="number" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="0.00" value={financials.contract_amount} onChange={e => ff('contract_amount', e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Balance Due *</label>
                  <input type="number" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="0.00" value={financials.balance_due} onChange={e => ff('balance_due', e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Payments</label>
                  <input type="number" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="0.00" value={financials.payments} onChange={e => ff('payments', e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Retainage</label>
                  <input type="number" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="0.00" value={financials.retainage} onChange={e => ff('retainage', e.target.value)} />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Change Orders</label>
                <input type="number" className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="0.00" value={financials.change_orders} onChange={e => ff('change_orders', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 mb-1 block">Upload Invoices, POs, etc.</label>
                <div className="border-2 border-dashed border-gray-200 rounded-lg p-4 text-center text-sm text-gray-400">Coming soon: Document upload functionality</div>
              </div>
            </div>
          )}

          {/* ── STEP 5: Notes ── */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-700">Notes</label>
                <textarea className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 h-32 resize-none" placeholder="Add any additional notes about this project..." value={notes} onChange={e => setNotes(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 mb-1 block">Upload Additional Documentation</label>
                <div className="border-2 border-dashed border-gray-200 rounded-lg p-6 text-center">
                  <p className="text-sm text-gray-400">Coming soon: Document upload functionality</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-between items-center">
          <button
            onClick={() => step > 0 ? setStep(s => s - 1) : onClose()}
            className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-800 font-medium"
          >
            <ChevronLeft className="w-4 h-4" />
            {step === 0 ? 'Cancel' : 'Back'}
          </button>
          {step < STEPS.length - 1 ? (
            <button
              onClick={() => {
                if (step === 2 && isPublicProjectType && !bondDecision) {
                  alert('Please select how you would like to handle bond/surety information before proceeding.');
                  return;
                }
                setStep(s => s + 1);
              }}
              className="flex items-center gap-1.5 px-5 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-medium rounded-lg"
            >
              {step === 0 ? 'Continue to Project Info' :
               step === 1 ? 'Continue to Customer Info' :
               step === 2 ? 'Continue to Financials' : 'Continue to Notes'}
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => {
                if (isPublicProjectType && (bondDecision === 'foia' || bondDecision === 'deferred')) {
                  setShowBondConfirmModal(true);
                } else {
                  handleSubmit();
                }
              }}
              disabled={submitting || !projectInfo.name}
              className="px-5 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-medium rounded-lg"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          )}
        </div>
      </div>

      {/* Bond FOIA Confirmation Modal */}
      {showBondConfirmModal && bondDecision === 'foia' && (
        <FOIAConfirmationModal
          onConfirm={() => { setShowBondConfirmModal(false); handleSubmit(); }}
          onCancel={() => setShowBondConfirmModal(false)}
        />
      )}

      {/* Deferred Bond Warning Modal */}
      {showBondConfirmModal && bondDecision === 'deferred' && (
        <DeferredBondWarningModal
          onConfirm={() => { setShowBondConfirmModal(false); handleSubmit(); }}
          onCancel={() => setShowBondConfirmModal(false)}
        />
      )}

      {/* Quick-Add Subsidiary Modal */}
      {showAddSubModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Add New Subsidiary</h3>
              <button onClick={() => setShowAddSubModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-gray-400 mb-4">Create a new subsidiary under {activeOrg?.name}. It will be selected automatically once saved.</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-700">Entity Name *</label>
                <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30" placeholder="e.g. ABC Construction - East Division" value={newSubForm.name} onChange={e => setNewSubForm(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">City</label>
                  <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" value={newSubForm.city} onChange={e => setNewSubForm(p => ({ ...p, city: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">State</label>
                  <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="FL" value={newSubForm.state} onChange={e => setNewSubForm(p => ({ ...p, state: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Phone</label>
                <input className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none" placeholder="(555) 000-0000" value={newSubForm.phone} onChange={e => setNewSubForm(p => ({ ...p, phone: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowAddSubModal(false)} className="px-4 py-2 text-sm border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50">Cancel</button>
              <button
                disabled={!newSubForm.name || addingSubsidiary}
                onClick={async () => {
                  setAddingSubsidiary(true);
                  const created = await base44.entities.Subsidiary.create({
                    ...newSubForm,
                    organization_id: activeOrg?.id,
                    is_active: true,
                  });
                  await refetchSubsidiaries();
                  setSubsidiaryId(created.id);
                  setNewSubForm({ name: '', city: '', state: '', phone: '' });
                  setShowAddSubModal(false);
                  setAddingSubsidiary(false);
                }}
                className="px-4 py-2 text-sm bg-[#7C3AED] hover:bg-[#6D28D9] text-white rounded-lg disabled:opacity-50"
              >
                {addingSubsidiary ? 'Saving...' : 'Save & Select'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}