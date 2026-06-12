/**
 * Known data fields that placeholders can map to.
 * Grouped by source for display. Shared across placeholder-related components.
 */

export const KNOWN_FIELDS = [
  { group: 'Claimant / Company', fields: [
    { key: 'claimant_name', label: 'Claimant Company Name', type: 'text' },
    { key: 'claimant_address', label: 'Claimant Mailing Address', type: 'text' },
    { key: 'claimant_phone', label: 'Claimant Phone', type: 'text' },
    { key: 'claimant_signature', label: 'Claimant E-Signature', type: 'signature' },
  ]},
  { group: 'Owner Party', fields: [
    { key: 'owner_name', label: 'Owner Name', type: 'text' },
    { key: 'owner_address', label: 'Owner Address', type: 'text' },
  ]},
  { group: 'GC / Contractor', fields: [
    { key: 'contractor_name', label: 'General Contractor Name', type: 'text' },
    { key: 'contractor_address', label: 'GC Address', type: 'text' },
  ]},
  { group: 'Surety', fields: [
    { key: 'surety_name', label: 'Surety Name', type: 'text' },
    { key: 'surety_address', label: 'Surety Address', type: 'text' },
  ]},
  { group: 'Debtor', fields: [
    { key: 'debtor_name', label: 'Debtor / Contractor Name', type: 'text' },
    { key: 'debtor_address', label: 'Debtor / Contractor Address', type: 'text' },
  ]},
  { group: 'Party', fields: [
    { key: 'party_role', label: 'Party Role on Project', type: 'text' },
  ]},
  { group: 'Project / Jobsite', fields: [
    { key: 'project_name', label: 'Project / Jobsite Name', type: 'text' },
    { key: 'job_number', label: 'File / Job Number', type: 'text' },
    { key: 'client_job_number', label: 'Client Job / Reference Number', type: 'text' },
    { key: 'address', label: 'Jobsite Address', type: 'text' },
    { key: 'city', label: 'Jobsite City', type: 'text' },
    { key: 'state', label: 'State', type: 'text' },
    { key: 'zip', label: 'Jobsite Zip Code', type: 'text' },
    { key: 'county', label: 'County', type: 'text' },
    { key: 'parcel_numbers', label: 'Parcel Number(s)', type: 'text' },
    { key: 'legal_description', label: 'Legal Description', type: 'text' },
  ]},
  { group: 'Financial', fields: [
    { key: 'total_contract_value', label: 'Contract Amount', type: 'currency' },
    { key: 'balance_due', label: 'Balance Due', type: 'currency' },
  ]},
  { group: 'Dates', fields: [
    { key: 'start_date', label: 'First Furnishing Date', type: 'date' },
    { key: 'last_furnishing_date', label: 'Last Furnishing Date', type: 'date' },
    { key: 'contract_date', label: 'Contract Date', type: 'date' },
  ]},
  { group: 'Other', fields: [
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', type: 'text' },
    { key: 'bond_number', label: 'Bond Number', type: 'text' },
    { key: 'credit_terms', label: 'Credit Terms', type: 'text' },
  ]},
];

export const ALL_FIELDS = KNOWN_FIELDS.flatMap(g => g.fields);

/**
 * Placeholder type options for user selection.
 */
export const PLACEHOLDER_TYPES = [
  { value: 'text', label: 'Text', color: 'text-gray-600 bg-gray-100 border-gray-200' },
  { value: 'date', label: 'Date', color: 'text-blue-600 bg-blue-50 border-blue-200' },
  { value: 'currency', label: 'Currency', color: 'text-green-600 bg-green-50 border-green-200' },
  { value: 'number', label: 'Number', color: 'text-purple-600 bg-purple-50 border-purple-200' },
  { value: 'signature', label: 'Signature', color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
];

/**
 * Attempts to auto-detect a placeholder type from its name.
 */
export function detectPlaceholderType(normalized) {
  const n = normalized.toLowerCase();
  // Date detection
  if (/date|dated|day|month|year|_at$|_on$|furnish/.test(n)) return 'date';
  // Currency detection
  if (/amount|balance|price|cost|value|total|fee|payment|due|paid|owed|contract_value/.test(n)) return 'currency';
  // Number detection
  if (/number|count|quantity|num|no$|_no$|parcel/.test(n)) return 'number';
  // Signature detection
  if (/signature|sign|autograph/.test(n)) return 'signature';
  return 'text';
}

/**
 * Attempts to auto-match a detected placeholder to a known field.
 */
export function autoMatch(normalized) {
  const exact = ALL_FIELDS.find(f => f.key === normalized);
  if (exact) return exact.key;

  const keywords = {
    owner: 'owner_name',
    owner_name: 'owner_name',
    property_owner: 'owner_name',
    owner_address: 'owner_address',
    contractor: 'contractor_name',
    general_contractor: 'contractor_name',
    gc_name: 'contractor_name',
    contractor_name: 'contractor_name',
    contractor_address: 'contractor_address',
    gc_address: 'contractor_address',
    surety: 'surety_name',
    surety_name: 'surety_name',
    surety_address: 'surety_address',
    bonding_company: 'surety_name',
    claimant: 'claimant_name',
    claimant_name: 'claimant_name',
    company_name: 'claimant_name',
    your_company: 'claimant_name',
    company_address: 'claimant_address',
    claimant_address: 'claimant_address',
    phone: 'claimant_phone',
    claimant_phone: 'claimant_phone',
    project_name: 'project_name',
    jobsite_name: 'project_name',
    job_name: 'project_name',
    project: 'project_name',
    file_number: 'job_number',
    job_number: 'job_number',
    file_no: 'job_number',
    job_no: 'job_number',
    client_job_number: 'client_job_number',
    client_ref: 'client_job_number',
    client_reference: 'client_job_number',
    reference_number: 'client_job_number',
    jobsite: 'address',
    jobsite_address: 'address',
    property_address: 'address',
    project_address: 'address',
    address: 'address',
    city: 'city',
    zip: 'zip',
    zip_code: 'zip',
    jobsite_zip: 'zip',
    jobsite_zip_code: 'zip',
    county: 'county',
    parcel: 'parcel_numbers',
    parcel_number: 'parcel_numbers',
    parcel_numbers: 'parcel_numbers',
    legal_description: 'legal_description',
    legal: 'legal_description',
    contract_amount: 'total_contract_value',
    contract_value: 'total_contract_value',
    total_amount: 'total_contract_value',
    balance: 'balance_due',
    balance_due: 'balance_due',
    amount_due: 'balance_due',
    amount_owed: 'balance_due',
    unpaid_balance: 'balance_due',
    first_furnishing: 'start_date',
    start_date: 'start_date',
    last_furnishing: 'last_furnishing_date',
    last_furnishing_date: 'last_furnishing_date',
    labor: 'labor_and_materials',
    materials: 'labor_and_materials',
    labor_and_materials: 'labor_and_materials',
    description_of_work: 'labor_and_materials',
    bond: 'bond_number',
    bond_number: 'bond_number',
    bond_no: 'bond_number',
    credit_terms: 'credit_terms',
    contract_date: 'contract_date',
    signature: 'claimant_signature',
    debtor: 'debtor_name',
    debtor_name: 'debtor_name',
    debtor_address: 'debtor_address',
    party_role: 'party_role',
    role: 'party_role',
    project_role: 'party_role',
    role_on_project: 'party_role',
  };

  return keywords[normalized] || null;
}