/**
 * Master catalog of all compliance document types across states.
 * Each entry defines the template code, name, state, and known placeholders.
 * This is the single source of truth for what templates can exist.
 */

const PLACEHOLDER_SETS = {
  claimant_basic: [
    { key: 'claimant_name', label: 'Claimant Company Name' },
    { key: 'claimant_address', label: 'Claimant Mailing Address' },
    { key: 'claimant_phone', label: 'Claimant Phone' },
    { key: 'claimant_signature', label: 'Claimant E-Signature' },
  ],
  owner: [
    { key: 'owner_name', label: 'Owner Name' },
    { key: 'owner_address', label: 'Owner Address' },
  ],
  gc: [
    { key: 'contractor_name', label: 'General Contractor Name' },
    { key: 'contractor_address', label: 'GC Address' },
  ],
  surety: [
    { key: 'surety_name', label: 'Surety Name' },
    { key: 'surety_address', label: 'Surety Address' },
  ],
  debtor: [
    { key: 'debtor_name', label: 'Debtor / Contractor Name' },
    { key: 'debtor_address', label: 'Debtor / Contractor Address' },
  ],
  jobsite_basic: [
    { key: 'address', label: 'Jobsite Address' },
    { key: 'city', label: 'Jobsite City' },
    { key: 'state', label: 'State' },
  ],
  property_full: [
    { key: 'address', label: 'Jobsite Address' },
    { key: 'county', label: 'County' },
    { key: 'parcel_numbers', label: 'Parcel Number(s)' },
    { key: 'legal_description', label: 'Legal Description' },
  ],
  financial: [
    { key: 'total_contract_value', label: 'Contract Amount' },
    { key: 'balance_due', label: 'Balance Due' },
  ],
  dates_first: [
    { key: 'start_date', label: 'First Furnishing Date' },
  ],
  dates_last: [
    { key: 'last_furnishing_date', label: 'Last Furnishing Date' },
  ],
  labor: [
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided' },
  ],
  bond: [
    { key: 'bond_number', label: 'Bond Number' },
  ],
};

function merge(...sets) {
  const seen = new Set();
  const result = [];
  for (const set of sets) {
    const items = PLACEHOLDER_SETS[set] || [];
    for (const item of items) {
      if (!seen.has(item.key)) {
        seen.add(item.key);
        result.push(item);
      }
    }
  }
  return result;
}

/**
 * Master template catalog.
 * Keyed by `${stateCode}-${templateCode}` for uniqueness.
 */
/**
 * Maps catalog templateCode → TEMPLATE_MAP dispatch key used in DocumentTemplateRenderer.
 * Only entries with a built-in code renderer are listed here.
 * Format: 'STATE:dispatch_id'
 */
const BUILTIN_RENDERER_MAP = {
  // Florida
  'FL3':    'FL:preliminary_notice',
  'FL6':    'FL:bond_prelim',
  'FL7':    'FL:notice_nonpayment',
  // Alabama
  'AL-3':   'AL:notice_to_owner_prior',
  'AL-3SN': 'AL:preliminary_notice',
  'AL-2':   'AL:notice_unpaid_balance',
  'AL-1':   'AL:claim_of_lien',
  'AL-7':   'AL:bond_claim',
  // Generic 6SN uses per-state dispatch: XX:supplier_notice
  '6SN':    'ALL:supplier_notice',
};

/**
 * Returns true if a catalog entry has a built-in code renderer.
 */
export function hasBuiltInTemplate(catalogEntry) {
  if (!catalogEntry) return false;
  // Direct match in our map
  if (BUILTIN_RENDERER_MAP[catalogEntry.templateCode]) return true;
  // 6SN has per-state renderers for many states
  if (catalogEntry.templateCode === '6SN') return true;
  return false;
}

export const COMPLIANCE_TEMPLATE_CATALOG = [
  // ── FLORIDA ──
  { stateCode: 'FL', templateCode: 'FL3',  name: 'Notice to Owner / Notice to Contractor', category: 'Preliminary Notice',
    placeholders: merge('claimant_basic', 'owner', 'gc', 'jobsite_basic', 'dates_first', 'labor') },
  { stateCode: 'FL', templateCode: 'FL1',  name: 'Claim of Lien', category: 'Mechanics Lien',
    placeholders: merge('claimant_basic', 'owner', 'property_full', 'dates_last', 'financial', 'labor') },
  { stateCode: 'FL', templateCode: 'FL-REL', name: 'Release of Claim of Lien', category: 'Release',
    placeholders: merge('claimant_basic', 'owner', 'jobsite_basic') },
  { stateCode: 'FL', templateCode: 'FL6',  name: 'Notice to Contractor (Bond)', category: 'Bond Preliminary',
    placeholders: merge('claimant_basic', 'gc', 'surety', 'jobsite_basic', 'dates_first', 'labor', 'bond') },
  { stateCode: 'FL', templateCode: 'FL7',  name: 'Notice of Nonpayment', category: 'Bond Claim',
    placeholders: merge('claimant_basic', 'gc', 'surety', 'jobsite_basic', 'dates_last', 'financial', 'labor', 'bond') },

  // ── ALABAMA ──
  { stateCode: 'AL', templateCode: 'AL-3',  name: 'Notice to Owner Prior to Performance', category: 'Preliminary Notice',
    placeholders: merge('claimant_basic', 'owner', 'property_full', 'dates_first', 'labor') },
  { stateCode: 'AL', templateCode: 'AL-3SN', name: 'Supplier Notice', category: 'Preliminary Notice',
    placeholders: merge('claimant_basic', 'owner', 'debtor', 'jobsite_basic', 'labor') },
  { stateCode: 'AL', templateCode: 'AL-2',  name: 'Notice to Owner – Unpaid Balance', category: 'Notice of Intent',
    placeholders: merge('claimant_basic', 'owner', 'property_full', 'financial', 'labor') },
  { stateCode: 'AL', templateCode: 'AL-1',  name: 'Verified Statement of Lien', category: 'Mechanics Lien',
    placeholders: merge('claimant_basic', 'owner', 'property_full', 'dates_last', 'financial', 'labor') },
  { stateCode: 'AL', templateCode: 'AL-REL', name: 'Release of Verified Statement of Lien', category: 'Release',
    placeholders: merge('claimant_basic', 'owner', 'jobsite_basic') },
  { stateCode: 'AL', templateCode: 'AL-7',  name: 'Notice of Claim Under Bond', category: 'Bond Claim',
    placeholders: merge('claimant_basic', 'gc', 'surety', 'jobsite_basic', 'dates_last', 'financial', 'labor', 'bond') },

  // ── GENERIC (multi-state) ──
  { stateCode: 'ALL', templateCode: '6SN', name: 'Preliminary Notice of Furnishing (Generic)', category: 'Preliminary Notice',
    placeholders: merge('claimant_basic', 'owner', 'debtor', 'jobsite_basic', 'labor') },
  { stateCode: 'ALL', templateCode: '5',   name: 'Miller Act Bond Claim (Federal)', category: 'Bond Claim',
    placeholders: merge('claimant_basic', 'gc', 'surety', 'jobsite_basic', 'dates_last', 'financial', 'labor', 'bond') },

  // ── GEORGIA ──
  { stateCode: 'GA', templateCode: 'GA-3',  name: 'Notice to Contractor', category: 'Preliminary Notice',
    placeholders: merge('claimant_basic', 'owner', 'gc', 'jobsite_basic', 'dates_first', 'labor') },
  { stateCode: 'GA', templateCode: 'GA-4',  name: 'Preliminary Notice of Lien Rights', category: 'Recorded Notice',
    placeholders: merge('claimant_basic', 'owner', 'gc', 'jobsite_basic', 'dates_first', 'labor') },
  { stateCode: 'GA', templateCode: 'GA-1',  name: 'Claim of Lien', category: 'Mechanics Lien',
    placeholders: merge('claimant_basic', 'owner', 'property_full', 'dates_last', 'financial', 'labor') },
  { stateCode: 'GA', templateCode: 'GA-REL', name: 'Release of Claim of Lien', category: 'Release',
    placeholders: merge('claimant_basic', 'owner', 'jobsite_basic') },
];

/**
 * Get catalog entries for a given state (includes ALL/generic entries).
 */
export function getCatalogForState(stateCode) {
  const code = stateCode?.toUpperCase();
  return COMPLIANCE_TEMPLATE_CATALOG.filter(
    t => t.stateCode === code || t.stateCode === 'ALL'
  );
}

/**
 * Get a single catalog entry by state + template code.
 */
export function getCatalogEntry(stateCode, templateCode) {
  return COMPLIANCE_TEMPLATE_CATALOG.find(
    t => t.stateCode === stateCode?.toUpperCase() && t.templateCode === templateCode
  ) || COMPLIANCE_TEMPLATE_CATALOG.find(
    t => t.stateCode === 'ALL' && t.templateCode === templateCode
  );
}

/**
 * Get all unique state codes in the catalog.
 */
export function getCatalogStates() {
  const codes = new Set(COMPLIANCE_TEMPLATE_CATALOG.map(t => t.stateCode).filter(c => c !== 'ALL'));
  return [...codes].sort();
}