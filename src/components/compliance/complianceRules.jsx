/**
 * Florida Compliance Rules Engine
 * Drives applicable document tiles based on: state, project type (public/private), sold-to role
 *
 * Sources:
 *   - FLORIDAINTERNALGC.pdf process guide
 *   - FL1 Claim of Lien template
 *   - FL3 Preliminary Notice template
 *   - FL6 Bond Prelim template
 *   - FL7 Notice of Nonpayment template
 */

// Document type categories
export const DOC_TYPES = {
  PRELIM_NOTICE: 'preliminary_notice',          // FL3 / AL-3SN Supplier Notice
  NOTICE_TO_OWNER_PRIOR: 'notice_to_owner_prior', // AL-3 Notice to Owner Prior to Performance
  NOTICE_UNPAID_BALANCE: 'notice_unpaid_balance', // AL-2 Notice to Owner – Unpaid Balance
  CLAIM_OF_LIEN: 'claim_of_lien',               // FL1 / AL-1 Verified Statement of Lien
  LIEN_RELEASE: 'lien_release',                 // REL
  BOND_PRELIM: 'bond_prelim',                   // FL6 / AL-6SN
  BOND_CLAIM: 'bond_claim',                     // AL-7
  NOTICE_NONPAYMENT: 'notice_nonpayment',       // FL7
  SUPPLIER_NOTICE: 'supplier_notice',           // #6SN Generic Supplier Notice
};

// Workflow type: client creates for service vs. CCT team records
export const WORKFLOW = {
  SERVICE: 'service',   // client creates, e-sign, mail
  RECORDED: 'recorded', // submitted to CCT for internal prep
};

/**
 * Required fields per document type — driven by statutory templates.
 * Keys map to project/party fields that must be present.
 */
export const REQUIRED_FIELDS = {
  [DOC_TYPES.NOTICE_TO_OWNER_PRIOR]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_signature', label: 'Your E-Signature (set up in Company Profile → Settings)', source: 'claimant' },
    { key: 'owner_name', label: 'Owner Name', source: 'owner_party' },
    { key: 'owner_address', label: 'Owner Address', source: 'owner_party' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'parcel_numbers', label: 'Parcel Number(s)', source: 'project' },
    { key: 'legal_description', label: 'Legal Description of Property', source: 'project' },
    { key: 'county', label: 'County', source: 'project' },
    { key: 'start_date', label: 'First Furnishing Date', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  [DOC_TYPES.NOTICE_UNPAID_BALANCE]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_signature', label: 'Your E-Signature (set up in Company Profile → Settings)', source: 'claimant' },
    { key: 'owner_name', label: 'Owner Name', source: 'owner_party' },
    { key: 'owner_address', label: 'Owner Address', source: 'owner_party' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'parcel_numbers', label: 'Parcel Number(s)', source: 'project' },
    { key: 'legal_description', label: 'Legal Description of Property', source: 'project' },
    { key: 'county', label: 'County', source: 'project' },
    { key: 'balance_due', label: 'Balance Due', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  [DOC_TYPES.PRELIM_NOTICE]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_phone', label: 'Your Company Phone (Claimant)', source: 'claimant' },
    { key: 'claimant_signature', label: 'Your E-Signature (set up in Company Profile → Settings)', source: 'claimant' },
    { key: 'owner_name', label: 'Owner Name', source: 'owner_party' },
    { key: 'owner_address', label: 'Owner Address', source: 'owner_party' },
    { key: 'contractor_name', label: 'Contractor / GC Name', source: 'gc_party' },
    { key: 'contractor_address', label: 'Contractor Address', source: 'gc_party' },
    { key: 'start_date', label: 'First Furnishing Date', source: 'project' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'city', label: 'Jobsite City', source: 'project' },
    { key: 'state', label: 'State', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  [DOC_TYPES.CLAIM_OF_LIEN]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_phone', label: 'Your Company Phone (Claimant)', source: 'claimant' },
    { key: 'county', label: 'County', source: 'project' },
    { key: 'owner_name', label: 'Owner Name', source: 'owner_party' },
    { key: 'owner_address', label: 'Owner Address', source: 'owner_party' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'parcel_numbers', label: 'Parcel Number(s)', source: 'project' },
    { key: 'last_furnishing_date', label: 'Last Furnishing Date', source: 'project' },
    { key: 'total_contract_value', label: 'Contract Amount', source: 'project' },
    { key: 'balance_due', label: 'Balance Due', source: 'project' },
    { key: 'legal_description', label: 'Legal Description of Property', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  [DOC_TYPES.LIEN_RELEASE]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'owner_name', label: 'Owner Name', source: 'owner_party' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
  ],
  [DOC_TYPES.BOND_PRELIM]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_phone', label: 'Your Company Phone (Claimant)', source: 'claimant' },
    { key: 'claimant_signature', label: 'Your E-Signature (set up in Company Profile → Settings)', source: 'claimant' },
    { key: 'contractor_name', label: 'Contractor Name', source: 'gc_party' },
    { key: 'contractor_address', label: 'Contractor Address', source: 'gc_party' },
    { key: 'surety_name', label: 'Surety Name', source: 'surety_party' },
    { key: 'surety_address', label: 'Surety Address', source: 'surety_party' },
    { key: 'bond_number', label: 'Bond Number', source: 'project_meta' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'start_date', label: 'First Furnishing Date', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  [DOC_TYPES.NOTICE_NONPAYMENT]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_phone', label: 'Your Company Phone (Claimant)', source: 'claimant' },
    { key: 'claimant_signature', label: 'Your E-Signature (set up in Company Profile → Settings)', source: 'claimant' },
    { key: 'contractor_name', label: 'Contractor Name', source: 'gc_party' },
    { key: 'contractor_address', label: 'Contractor Address', source: 'gc_party' },
    { key: 'surety_name', label: 'Surety Name', source: 'surety_party' },
    { key: 'bond_number', label: 'Bond Number', source: 'project_meta' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'balance_due', label: 'Balance Due', source: 'project' },
    { key: 'last_furnishing_date', label: 'Last Furnishing Date', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  [DOC_TYPES.SUPPLIER_NOTICE]: [
    { key: 'claimant_name', label: 'Your Company Name (Claimant)', source: 'claimant' },
    { key: 'claimant_address', label: 'Your Company Mailing Address (Claimant)', source: 'claimant' },
    { key: 'claimant_signature', label: 'Your E-Signature (set up in Company Profile → Settings)', source: 'claimant' },
    { key: 'owner_name', label: 'Owner Name', source: 'owner_party' },
    { key: 'owner_address', label: 'Owner Address', source: 'owner_party' },
    { key: 'debtor_name', label: 'Debtor / Contractor Name', source: 'debtor_party' },
    { key: 'debtor_address', label: 'Debtor / Contractor Address', source: 'debtor_party' },
    { key: 'address', label: 'Jobsite Address', source: 'project' },
    { key: 'labor_and_materials', label: 'Labor and/or Materials Provided', source: 'project' },
  ],
  };

/**
 * Full document catalog with metadata.
 */
export const DOCUMENT_CATALOG = {
  [DOC_TYPES.PRELIM_NOTICE]: {
    id: DOC_TYPES.PRELIM_NOTICE,
    code: 'FL3',
    title: 'Notice to Owner / Notice to Contractor',
    subtitle: 'FL3 – Preliminary Notice of Furnishing',
    description: 'Must be RECEIVED by the deadline — not just mailed.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'CERT O/GC',
    isRecorded: false,
  },
  [DOC_TYPES.CLAIM_OF_LIEN]: {
    id: DOC_TYPES.CLAIM_OF_LIEN,
    code: 'FL1',
    title: 'Claim of Lien',
    subtitle: 'FL1 – Claim of Lien',
    description: 'Must be reviewed by attorney before filing. Mail within 15 days of recording.',
    workflow: WORKFLOW.RECORDED,
    mailingNote: 'CERT O',
    isRecorded: true,
  },
  [DOC_TYPES.LIEN_RELEASE]: {
    id: DOC_TYPES.LIEN_RELEASE,
    code: 'FL-REL',
    title: 'Release of Claim of Lien',
    subtitle: 'REL – Release of Claim of Lien',
    description: 'Release once claim is satisfied.',
    workflow: WORKFLOW.RECORDED,
    mailingNote: 'REGULAR TO ALL PARTIES',
    isRecorded: true,
  },
  [DOC_TYPES.BOND_PRELIM]: {
    id: DOC_TYPES.BOND_PRELIM,
    code: 'FL6',
    title: 'Notice to Contractor (Bond)',
    subtitle: 'FL6 – Preliminary Notice of Furnishing (Public Bond)',
    description: 'Required when working on public projects. Must be served on GC and Surety.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'CERT GC/SURETY',
    isRecorded: false,
  },
  [DOC_TYPES.NOTICE_NONPAYMENT]: {
    id: DOC_TYPES.NOTICE_NONPAYMENT,
    code: 'FL7',
    title: 'Notice of Nonpayment',
    subtitle: 'FL7 – Notice of Nonpayment and Claim Under Bond',
    description: 'Bond claim notice served on GC and Surety. Required before enforcing bond.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'CERT GC/SURETY',
    isRecorded: false,
  },
  [DOC_TYPES.BOND_CLAIM]: {
    id: DOC_TYPES.BOND_CLAIM,
    code: 'AL7',
    title: 'Notice of Claim Under Bond',
    subtitle: 'AL7 – Bond Claim',
    description: 'Required bond claim notice on public projects.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'CERT ENTITY/SURETY',
    isRecorded: false,
  },
  [DOC_TYPES.SUPPLIER_NOTICE]: {
    id: DOC_TYPES.SUPPLIER_NOTICE,
    code: '6SN',
    title: 'Supplier Notice – Public Preliminary Notice',
    subtitle: '#6SN – Generic Supplier Notice',
    description: 'Generic notice informing parties that labor and/or materials are being furnished.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'REGULAR TO ALL PARTIES',
    isRecorded: false,
  },
  [DOC_TYPES.NOTICE_TO_OWNER_PRIOR]: {
    id: DOC_TYPES.NOTICE_TO_OWNER_PRIOR,
    code: 'AL3',
    title: 'Notice to Owner Prior to Performance',
    subtitle: 'AL3 – Notice to Owner Prior to Performance',
    description: 'Optional for material suppliers. Enables full price lien if filed before first furnishing.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'RRR Owner / Owner Agent / Lender',
    isRecorded: false,
  },
  [DOC_TYPES.NOTICE_UNPAID_BALANCE]: {
    id: DOC_TYPES.NOTICE_UNPAID_BALANCE,
    code: 'AL2',
    title: 'Notice to Owner – Unpaid Balance',
    subtitle: 'AL2 – Notice to Owner – Unpaid Balance',
    description: 'Optional. If #3 was sent → full price lien. If only #2 → lien limited to unpaid balance at time notice served.',
    workflow: WORKFLOW.SERVICE,
    mailingNote: 'RRR Owner / Owner Agent / Lender; Regular mail to GC',
    isRecorded: false,
  },
};

/**
 * Deadline calculation helpers (returns days from trigger date)
 */
function addDays(dateStr, days) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ── Alabama helpers ──────────────────────────────────────────────────────────

const AL_LIEN_RELEASE = () => ({
  ...DOCUMENT_CATALOG[DOC_TYPES.LIEN_RELEASE],
  id: DOC_TYPES.LIEN_RELEASE,
  code: 'AL-REL',
  title: 'Release of Verified Statement of Lien',
  subtitle: 'AL-REL – Release of Verified Statement of Lien',
  description: 'Must release within 30 days after payment or expiration.',
  required: true,
  requirementNote: 'Within 30 days after payment or expiration',
  deadline: null,
  followUp: null,
  mailingNote: 'Regular mail to all parties',
  workflow: WORKFLOW.RECORDED,
  isRecorded: true,
});

const AL_VERIFIED_LIEN = (lastLM, deadlineDays) => ({
  ...DOCUMENT_CATALOG[DOC_TYPES.CLAIM_OF_LIEN],
  id: DOC_TYPES.CLAIM_OF_LIEN,
  code: 'AL-1',
  title: 'Verified Statement of Lien',
  subtitle: 'AL1 – Verified Statement of Lien',
  description: `File within ${deadlineDays === 183 ? '6 months' : '4 months'} of last furnishing. Full price lien allowed if #3 notice was sent; otherwise limited to unpaid balance.`,
  required: true,
  requirementNote: `${deadlineDays === 183 ? '6 months' : '4 months'} after last furnishing`,
  deadline: addDays(lastLM, deadlineDays - 7),
  deadlineLabel: '7-day filing buffer (file by this date)',
  statutoryDeadline: addDays(lastLM, deadlineDays),
  statutoryDeadlineLabel: `${deadlineDays === 183 ? '6 months (183 days)' : '4 months (122 days)'} after last furnishing`,
  followUp: addDays(lastLM, deadlineDays + 60),
  followUpLabel: '60 days after recording',
  enforcementDeadline: addDays(lastLM, 183),
  enforcementLabel: '6 months after last furnishing or when debt becomes due',
  mailingNote: 'CERT O',
  workflow: WORKFLOW.RECORDED,
  isRecorded: true,
});

/**
 * Alabama-specific document rules — three private pathways + public.
 *
 * PATHWAY 1 – Sold to Owner (private)
 *   3SN (optional) → #2 NOI (optional) → #1 Lien (6mo) → REL
 *
 * PATHWAY 2 – Sold to GC (private)
 *   #3 Prior Notice (optional) → #2 NOI (optional) → #1 Lien (4mo) → REL
 *
 * PATHWAY 3 – Sold to Sub/Supplier (private)
 *   #3 Prior Notice (optional) → #2 NOI (optional) → #1 Lien (4mo) → REL
 *
 * PUBLIC (all sold-to roles)
 *   STEP 1: #6SN (optional) – Preliminary Notice of Furnishing
 *   STEP 2: #7 (required) – Notice of Claim Under Bond
 *   STEP 3: Enforcement – 1 year after last furnishing
 */
function getAlabamaDocuments({ isPublic, isOwner, isGC, isSubOrSupplier, firstLM, lastLM }) {
  // ── PUBLIC ─────────────────────────────────────────────────────────────────
  if (isPublic) {
    return [
      {
        ...DOCUMENT_CATALOG[DOC_TYPES.SUPPLIER_NOTICE],
        id: DOC_TYPES.SUPPLIER_NOTICE,
        code: '6SN',
        title: 'Preliminary Notice of Furnishing',
        subtitle: '#6SN – Preliminary Notice of Furnishing',
        description: 'Generic notice informing project parties that the claimant is furnishing labor or materials. Not required by Alabama statute but sent as best practice.',
        required: false,
        requirementNote: 'Optional – Recommended early in the project.',
        deadline: null,
        deadlineLabel: null,
        followUp: null,
        followUpLabel: null,
        mailingNote: 'Regular mail to all parties',
        workflow: WORKFLOW.SERVICE,
        isRecorded: false,
      },
      {
        ...DOCUMENT_CATALOG[DOC_TYPES.BOND_CLAIM],
        id: DOC_TYPES.BOND_CLAIM,
        code: 'AL7',
        title: 'Notice of Claim Under Bond',
        subtitle: '#7 – Notice of Claim Under Bond',
        description: 'Notice asserting the claimant\'s right to recover unpaid amounts under the project payment bond. Must be sent 45 days before 1 year after last furnishing.',
        required: true,
        requirementNote: 'Must be sent 45 days before 1 year after last furnishing',
        // 365 - 45 = 320 days after last furnishing
        deadline: addDays(lastLM, 320),
        deadlineLabel: 'Must send 45 days before 1-year mark',
        statutoryDeadline: addDays(lastLM, 365),
        statutoryDeadlineLabel: '1 year after last furnishing (statutory enforcement limit)',
        followUp: addDays(lastLM, 320 + 60),
        followUpLabel: '60 days after placement',
        enforcementDeadline: addDays(lastLM, 365),
        enforcementLabel: '1 year after last furnishing',
        mailingNote: 'Certified Mail to public entity and surety',
        workflow: WORKFLOW.SERVICE,
        isRecorded: false,
      },
    ];
  }

  // AL2 deadline helper: lien deadline (lastLM + lienDays) minus 7 days so notice is RECEIVED by actual deadline
  const al2Deadline4mo = addDays(lastLM, 122 - 7);
  const al2Statutory4mo = addDays(lastLM, 122);
  const al2Deadline6mo = addDays(lastLM, 183 - 7);
  const al2Statutory6mo = addDays(lastLM, 183);
  const al2DeadlineLabel = '7-day mailing buffer (file by this date)';
  const al2StatutoryLabel4mo = '4 months (122 days) after last furnishing (statutory)';
  const al2StatutoryLabel6mo = '6 months (183 days) after last furnishing (statutory)';

  // ── PATHWAY 1 – SOLD TO OWNER (private) ───────────────────────────────────
  if (isOwner) {
    return [
      {
        ...DOCUMENT_CATALOG[DOC_TYPES.PRELIM_NOTICE],
        id: DOC_TYPES.PRELIM_NOTICE,
        code: '3SN',
        title: 'Preliminary Notice of Furnishing',
        subtitle: 'AL3SN – Supplier Notice',
        description: 'Optional preliminary notice for supplier contracts.',
        required: false,
        requirementNote: 'Optional — no statutory deadline',
        deadline: null,
        deadlineLabel: null,
        followUp: null,
        followUpLabel: null,
        mailingNote: 'Regular mail to all parties',
        workflow: WORKFLOW.SERVICE,
        isRecorded: false,
      },
      {
        ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_UNPAID_BALANCE],
        id: DOC_TYPES.NOTICE_UNPAID_BALANCE,
        code: 'AL-2',
        title: 'Notice to Owner – Unpaid Balance',
        subtitle: 'AL2 – Notice to Owner – Unpaid Balance',
        description: 'Lien claim fixed at amount due when notice is served.',
        required: true,
        requirementNote: 'This notice secures an Unpaid Balance Lien, limiting the claim to the funds the owner still owes the contractor at the time the notice is delivered. Sending this notice as early as possible helps preserve the largest possible lien claim amount before additional payments are made to the contractor.',
        deadline: al2Deadline6mo,
        deadlineLabel: al2DeadlineLabel,
        statutoryDeadline: al2Statutory6mo,
        statutoryDeadlineLabel: al2StatutoryLabel6mo,
        followUp: addDays(lastLM, 152),
        followUpLabel: '5 months after last furnishing',
        mailingNote: 'RRR Owner / Owner Agent / Lender; Regular mail to GC',
        workflow: WORKFLOW.SERVICE,
        isRecorded: false,
      },
      AL_VERIFIED_LIEN(lastLM, 183),
      AL_LIEN_RELEASE(),
    ];
  }

  // ── PATHWAY 2 – SOLD TO GENERAL CONTRACTOR (private) ─────────────────────
  if (isGC) {
    return [
      {
        ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_TO_OWNER_PRIOR],
        id: DOC_TYPES.NOTICE_TO_OWNER_PRIOR,
        code: 'AL3',
        title: 'Notice to Owner Prior to Performance',
        subtitle: 'AL3 – Notice to Owner Prior to Performance',
        description: 'Optional for material suppliers. Must be sent before first furnishing. Enables full price lien.',
        required: false,
        requirementNote: 'Optional — sending this notice before furnishing labor or materials secures Full Price Lien rights, allowing the claimant to lien for the full contract amount regardless of payments made to the contractor.',
        deadline: firstLM ? addDays(firstLM, -7) : null,
        deadlineLabel: 'Must be RECEIVED by first furnishing (7-day mailing buffer applied)',
        followUp: addDays(lastLM, 152),
        followUpLabel: '5 months after last furnishing',
        mailingNote: 'RRR Owner / Owner Agent / Lender',
        workflow: WORKFLOW.SERVICE,
        isRecorded: false,
      },
      {
        ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_UNPAID_BALANCE],
        id: DOC_TYPES.NOTICE_UNPAID_BALANCE,
        code: 'AL2',
        title: 'Notice to Owner – Unpaid Balance',
        subtitle: 'AL2 – Notice to Owner – Unpaid Balance',
        description: 'If #3 sent → full price lien. If only #2 → lien limited to unpaid balance at time notice served.',
        required: true,
        requirementNote: 'This notice secures an Unpaid Balance Lien, limiting the claim to the funds the owner still owes the contractor at the time the notice is delivered. Sending this notice as early as possible helps preserve the largest possible lien claim amount before additional payments are made to the contractor.',
        deadline: al2Deadline4mo,
        deadlineLabel: al2DeadlineLabel,
        statutoryDeadline: al2Statutory4mo,
        statutoryDeadlineLabel: al2StatutoryLabel4mo,
        followUp: addDays(lastLM, 152),
        followUpLabel: '5 months after last furnishing',
        mailingNote: 'RRR Owner / Owner Agent / Lender; Regular mail to GC',
        workflow: WORKFLOW.SERVICE,
        isRecorded: false,
      },
      AL_VERIFIED_LIEN(lastLM, 122),
      AL_LIEN_RELEASE(),
    ];
  }

  // ── PATHWAY 3 – SOLD TO SUBCONTRACTOR / SUPPLIER (private) ───────────────
  // (also handles 'other' as a safe default)
  return [
    {
      ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_TO_OWNER_PRIOR],
      id: DOC_TYPES.NOTICE_TO_OWNER_PRIOR,
      code: 'AL3',
      title: 'Notice to Owner Prior to Performance',
      subtitle: 'AL3 – Notice to Owner Prior to Performance',
      description: 'Optional for material suppliers. Must be sent before first furnishing. Enables full price lien.',
      required: false,
      requirementNote: 'Optional — before first furnishing of labor or materials',
      deadline: firstLM || null,
      deadlineLabel: 'Before first furnishing',
      followUp: addDays(lastLM, 152),
      followUpLabel: '5 months after last furnishing',
      mailingNote: 'RRR Owner / Owner Agent / Lender',
      workflow: WORKFLOW.SERVICE,
      isRecorded: false,
    },
    {
      ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_UNPAID_BALANCE],
      id: DOC_TYPES.NOTICE_UNPAID_BALANCE,
      code: 'AL2',
      title: 'Notice to Owner – Unpaid Balance',
      subtitle: 'AL2 – Notice to Owner – Unpaid Balance',
      description: 'If #3 sent → full price lien. If only #2 → lien limited to unpaid balance at time notice served. Supplier-to-supplier contracts have no lien rights.',
      required: true,
      requirementNote: 'Must be received before filing lien.',
      deadline: al2Deadline4mo,
      deadlineLabel: al2DeadlineLabel,
      statutoryDeadline: al2Statutory4mo,
      statutoryDeadlineLabel: al2StatutoryLabel4mo,
      followUp: addDays(lastLM, 152),
      followUpLabel: '5 months after last furnishing',
      mailingNote: 'RRR Owner / Owner Agent / Lender',
      workflow: WORKFLOW.SERVICE,
      isRecorded: false,
    },
    AL_VERIFIED_LIEN(lastLM, 122),
    AL_LIEN_RELEASE(),
  ];
}

/**
 * Core rules engine.
 * Returns array of applicable document tiles for this project.
 *
 * @param {object} project - Project record
 * @param {array} projectParties - ProjectParty records with party resolved
 * @param {boolean} isPublic - Whether this is a public project
 */
export function getApplicableDocuments(project, projectParties, isPublic = false) {
  const state = project?.state?.toUpperCase();

  // Determine sold-to role from primary customer (needed by all state rules)
  const primaryPP = projectParties?.find(pp => pp.is_primary_customer);
  const soldToRole = primaryPP?.role_on_project || 'other';
  const isOwner = ['owner', 'reputed_owner'].includes(soldToRole);
  const isGC = soldToRole === 'general_contractor';
  const isSubOrSupplier = ['subcontractor', 'supplier'].includes(soldToRole);

  const firstLM = project.start_date;
  const lastLM = project.last_furnishing_date;

  // ── UNIVERSAL RULE: Owner + Public/Federal/DOT → 6SN only ──
  if (isPublic && isOwner) {
    return [{
      ...DOCUMENT_CATALOG[DOC_TYPES.SUPPLIER_NOTICE],
      required: false,
      requirementNote: 'Optional — No statutory deadline.',
      deadline: null,
      followUp: null,
      mailingNote: 'Regular mail to all parties',
      workflow: WORKFLOW.SERVICE,
      isRecorded: false,
    }];
  }

  // ── ALABAMA ──
  if (state === 'AL' || state === 'ALABAMA') {
    return getAlabamaDocuments({ isPublic, isOwner, isGC, isSubOrSupplier, firstLM, lastLM });
  }

  // ── FLORIDA ──
  if (state !== 'FL' && state !== 'FLORIDA') {
    return [{
      ...DOCUMENT_CATALOG[DOC_TYPES.PRELIM_NOTICE],
      applicabilityNote: `Compliance rules for ${project?.state || 'this state'} are coming soon. Showing general preliminary notice.`,
      deadline: null,
      followUp: null,
      required: false,
    }];
  }

  const docs = [];

  if (!isPublic) {
    // ── PRIVATE PROJECT (FLORIDA) ──

    if (isOwner) {
      // Sold to Owner → Private
      // No prelim required (generic notice only)
      docs.push({
        ...DOCUMENT_CATALOG[DOC_TYPES.PRELIM_NOTICE],
        required: false,
        requirementNote: 'Generic Notice — Not required for owner contracts',
        deadline: null,
        followUp: addDays(lastLM, 150),
        followUpLabel: '150 days after last L/M',
      });
    } else {
      // Sold to GC or Sub/Supplier → Private
      // Notice to Owner REQUIRED
      docs.push({
        ...DOCUMENT_CATALOG[DOC_TYPES.PRELIM_NOTICE],
        required: true,
        requirementNote: 'Must be RECEIVED by deadline — not just mailed',
        deadline: addDays(firstLM, 45 - 7),
        deadlineLabel: '7-day mailing buffer (file by this date)',
        statutoryDeadline: addDays(firstLM, 45),
        statutoryDeadlineLabel: '45 days after first L/M (statutory limit)',
        followUp: addDays(lastLM, 60),
        followUpLabel: '60 days after last L/M',
      });
    }

    // Claim of Lien — always applicable on private
    docs.push({
      ...DOCUMENT_CATALOG[DOC_TYPES.CLAIM_OF_LIEN],
      required: true,
      deadline: addDays(lastLM, 90 - 7),
      deadlineLabel: '7-day filing buffer (file by this date)',
      statutoryDeadline: addDays(lastLM, 90),
      statutoryDeadlineLabel: '90 days after last L/M (statutory limit)',
      followUp: addDays(lastLM, 90 + 60), // 60 after recording ~= 60 after deadline
      followUpLabel: '60 days after recording',
      enforcementDeadline: addDays(lastLM, 90 + 365),
      enforcementLabel: '1 year after recording',
    });

    // Lien Release — always applicable
    docs.push({
      ...DOCUMENT_CATALOG[DOC_TYPES.LIEN_RELEASE],
      required: false,
      deadline: null,
      followUp: null,
    });

  } else {
    // ── PUBLIC PROJECT ──

    if (isOwner || isGC) {
      // Sold to Owner or GC → Public
      // Generic supplier notice (6SN)
      docs.push({
        ...DOCUMENT_CATALOG[DOC_TYPES.SUPPLIER_NOTICE],
        id: DOC_TYPES.SUPPLIER_NOTICE,
        title: 'Supplier Notice – Public Preliminary Notice',
        required: false,
        requirementNote: 'Optional — No statutory deadline. Recommended early in the project.',
        deadline: null,
        followUp: isOwner ? addDays(lastLM, 150) : addDays(lastLM, 60),
        followUpLabel: isOwner ? '150 days after last day of work' : '60 days after last day of work',
        mailingNote: 'REGULAR TO ALL PARTIES',
      });

      if (isGC) {
        // Bond claim notice — not required for GC
        docs.push({
          ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_NONPAYMENT],
          required: false,
          requirementNote: 'Not required',
          deadline: null,
          followUp: addDays(lastLM, 60),
          followUpLabel: '60 days after mailing',
          enforcementDeadline: addDays(lastLM, 365),
          enforcementLabel: '1 year after last day of work',
        });
      }
    } else {
      // Sold to Sub/Supplier → Public
      // Notice of Contractor (6) — REQUIRED if not contracted by GC
      docs.push({
        ...DOCUMENT_CATALOG[DOC_TYPES.BOND_PRELIM],
        title: 'Notice of Contractor (Public)',
        subtitle: 'FL6 – Notice of Contractor',
        required: true,
        requirementNote: 'Only required if not contracted by GC',
        deadline: addDays(firstLM, 45 - 7),
        deadlineLabel: '7-day filing buffer',
        statutoryDeadline: addDays(firstLM, 45),
        statutoryDeadlineLabel: '45 days after first L/M (statutory)',
        followUp: addDays(lastLM, 60),
        followUpLabel: '60 days after last L/M',
        mailingNote: 'CERT GC/SURETY',
      });

      // Bond Claim notice — REQUIRED if not contracted by GC
      docs.push({
        ...DOCUMENT_CATALOG[DOC_TYPES.NOTICE_NONPAYMENT],
        required: true,
        requirementNote: 'Only required if not contracted by GC',
        deadline: addDays(lastLM, 90 - 7),
        deadlineLabel: '7-day filing buffer',
        statutoryDeadline: addDays(lastLM, 90),
        statutoryDeadlineLabel: '90 days after last L/M (statutory)',
        followUp: addDays(lastLM, 90 + 60),
        followUpLabel: '60 days after mailing',
        enforcementDeadline: addDays(lastLM, 365),
        enforcementLabel: '1 year after last day of work',
      });
    }
  }

  return docs;
}

/**
 * Prerequisite chains — defines which earlier doc must be in a satisfying status
 * before the downstream doc can be previewed or actioned.
 *
 * Structure:
 *   docId → array of { prereqId, requiredStatuses[], message }
 *
 * requiredStatuses: one of the docStatus keys used in ProjectComplianceTab:
 *   'created_for_service' | 'submitted_for_prep' | 'draft_previewed' | 'missing_info'
 */
export const PREREQUISITE_CHAINS = {
  // AL: Notice Unpaid Balance (AL-2) requires Notice to Owner Prior (AL-3) to be mailed/recorded (GC/Sub pathways)
  [DOC_TYPES.NOTICE_UNPAID_BALANCE]: [
    {
      prereqId: DOC_TYPES.NOTICE_TO_OWNER_PRIOR,
      requiredStatuses: ['mailed', 'recorded'],
      prereqTitle: 'Notice to Owner Prior to Performance (AL-3)',
      message:
        'The Notice to Owner – Unpaid Balance cannot proceed until the Notice to Owner Prior to Performance ' +
        'has been mailed or recorded. Complete that step first.',
    },
  ],
  // Claim of Lien requires the preceding required notice to be mailed/recorded
  [DOC_TYPES.CLAIM_OF_LIEN]: [
    {
      prereqId: DOC_TYPES.NOTICE_UNPAID_BALANCE,
      requiredStatuses: ['mailed', 'recorded'],
      prereqTitle: 'Notice to Owner – Unpaid Balance (AL-2)',
      message:
        'The Claim of Lien cannot proceed until the Notice to Owner – Unpaid Balance ' +
        'has been mailed or recorded. Complete that step first to preserve your lien rights.',
    },
    {
      prereqId: DOC_TYPES.PRELIM_NOTICE,
      requiredStatuses: ['mailed', 'recorded'],
      prereqTitle: 'Notice to Owner / Notice to Contractor',
      message:
        'The Claim of Lien cannot proceed until the required Notice to Owner / ' +
        'Notice to Contractor has been mailed or recorded. ' +
        'Complete that step first to preserve your lien rights.',
    },
  ],
  // Lien Release requires the Claim of Lien to be mailed/recorded
  [DOC_TYPES.LIEN_RELEASE]: [
    {
      prereqId: DOC_TYPES.CLAIM_OF_LIEN,
      requiredStatuses: ['mailed', 'recorded'],
      prereqTitle: 'Claim of Lien',
      message:
        'The Release of Claim of Lien cannot proceed until the Claim of Lien ' +
        'has been mailed or recorded. Complete that step first before issuing a release.',
    },
  ],
  // Public: Notice of Nonpayment requires the Bond Prelim to be mailed/recorded
  [DOC_TYPES.NOTICE_NONPAYMENT]: [
    {
      prereqId: DOC_TYPES.BOND_PRELIM,
      requiredStatuses: ['mailed', 'recorded'],
      prereqTitle: 'Notice to Contractor (Bond)',
      message:
        'The Notice of Nonpayment cannot proceed until the required Notice to ' +
        'Contractor (Bond) has been mailed or recorded. ' +
        'Complete that step first before filing a bond claim.',
    },
  ],
  // Bond Claim requires the Supplier Notice to be mailed/recorded (AL public)
  [DOC_TYPES.BOND_CLAIM]: [
    {
      prereqId: DOC_TYPES.SUPPLIER_NOTICE,
      requiredStatuses: ['mailed', 'recorded'],
      prereqTitle: 'Supplier Notice (6SN)',
      message:
        'The Bond Claim cannot proceed until the Supplier Notice ' +
        'has been mailed or recorded. Complete that step first.',
    },
  ],
};

/**
 * Given a doc and current docStatuses map, returns the first unmet prerequisite or null.
 * @param {string} docId
 * @param {object} docStatuses  - map of docId → status string
 * @returns {{ prereqId, prereqTitle, message } | null}
 */
export function getUnmetPrerequisite(docId, docStatuses) {
  const prereqs = PREREQUISITE_CHAINS[docId];
  if (!prereqs) return null;

  for (const prereq of prereqs) {
    const currentStatus = docStatuses[prereq.prereqId];
    const satisfied = currentStatus && prereq.requiredStatuses.includes(currentStatus);
    if (!satisfied) return prereq;
  }

  return null;
}

/**
 * Resolve a display-friendly address from a party object.
 * Tries: party.addresses[] first, then party.address field, then null.
 */
export function resolvePartyAddress(party) {
  if (!party) return null;
  // addresses is an array loaded from Address entity (uses street/street2) or legacy PartyAddress (uses line1/line2)
  if (party.addresses && party.addresses.length > 0) {
    const mailing = party.addresses.find(a => a.type === 'mailing' && (a.street || a.line1)) || party.addresses.find(a => a.street || a.line1);
    if (mailing) {
      return [mailing.street || mailing.line1, mailing.street2 || mailing.line2, mailing.city, mailing.state, mailing.zip].filter(Boolean).join(', ');
    }
  }
  // Fallback: flat address fields on the Party record itself
  if (party.address || party.city || party.state) {
    return [party.address, party.city, party.state, party.zip].filter(Boolean).join(', ');
  }
  return null;
}

/**
 * Resolve a party's display name from a party object.
 */
export function resolvePartyName(party) {
  if (!party) return null;
  return party.company_name || party.contact_name || null;
}

/**
 * Build a resolved data map for a document's required fields.
 * Returns { fieldKey: resolvedValue } for every field that can be satisfied from existing data.
 * Fields not in this map are truly missing.
 *
 * @param {string} docType
 * @param {object} project - already has labor_and_materials merged from org default by caller
 * @param {array} resolvedParties
 * @param {object|null} organization - Organization record for claimant resolution
 */
export function resolveDocumentFields(docType, project, resolvedParties, organization = null) {
  const fields = REQUIRED_FIELDS[docType] || [];
  const ownerPP = resolvedParties?.find(pp => ['owner', 'reputed_owner'].includes(pp.role_on_project));
  const gcPP = resolvedParties?.find(pp => pp.role_on_project === 'general_contractor');
  const suretyPP = resolvedParties?.find(pp => pp.role_on_project === 'surety');
  const debtorPP = resolvedParties?.find(pp => pp.is_primary_customer);

  const ownerParty = ownerPP?.party || {};
  const gcParty = gcPP?.party || {};
  const suretyParty = suretyPP?.party || {};
  const debtorParty = debtorPP?.party || {};

  // Build resolved values for each field
  const resolved = {};

  fields.forEach(f => {
    let val = null;

    if (f.source === 'project') {
      val = project[f.key] || null;
      // For labor_and_materials, fall back to org default if project has none
      if (f.key === 'labor_and_materials' && !val && organization?.default_labor_and_materials) {
        val = organization.default_labor_and_materials;
      }
    } else if (f.source === 'owner_party') {
      if (f.key === 'owner_name') val = resolvePartyName(ownerParty);
      else if (f.key === 'owner_address') val = resolvePartyAddress(ownerParty);
      else val = ownerParty[f.key] || null;
    } else if (f.source === 'gc_party') {
      if (f.key === 'contractor_name') val = resolvePartyName(gcParty);
      else if (f.key === 'contractor_address') val = resolvePartyAddress(gcParty);
      else val = gcParty[f.key] || null;
    } else if (f.source === 'surety_party') {
      if (f.key === 'surety_name') val = resolvePartyName(suretyParty);
      else if (f.key === 'surety_address') val = resolvePartyAddress(suretyParty);
      else val = suretyParty[f.key] || null;
    } else if (f.source === 'debtor_party') {
      if (f.key === 'debtor_name') val = resolvePartyName(debtorParty);
      else if (f.key === 'debtor_address') val = resolvePartyAddress(debtorParty);
      else val = debtorParty[f.key] || null;
    }
    // Claimant fields resolve from organization profile
    else if (f.source === 'claimant') {
      if (f.key === 'claimant_name') {
        val = organization?.name || null;
      } else if (f.key === 'claimant_address') {
        // Consider address satisfied if we have at least a street line + city/state OR the legacy single address field
        const hasStructured = organization?.address && (organization?.city || organization?.state);
        val = hasStructured
          ? [organization.address, organization.city, organization.state, organization.zip].filter(Boolean).join(', ')
          : organization?.address || null;
      } else if (f.key === 'claimant_phone') {
        val = organization?.phone || null;
      } else if (f.key === 'claimant_signature') {
        val = organization?.signature_data_url || null;
      }
    }
    // party_role resolves from the primary customer's role on the project
    else if (f.key === 'party_role') {
      const primaryPP2 = resolvedParties?.find(pp => pp.is_primary_customer);
      val = primaryPP2?.role_on_project?.replace(/_/g, ' ')?.replace(/\b\w/g, c => c.toUpperCase()) || null;
    }
    // project_meta fields (bond_number, legal_description) are always user-provided

    if (val && val !== '') {
      resolved[f.key] = val;
    }
  });

  return resolved;
}

/**
 * Check which required fields are missing for a given document type.
 * Returns array of missing field descriptors — only truly missing items.
 *
 * @param {string} docType
 * @param {object} project - already has labor_and_materials merged from org default by caller
 * @param {array} resolvedParties
 * @param {object|null} organization - Organization record for claimant resolution
 */
export function getMissingFields(docType, project, resolvedParties, organization = null) {
  const fields = REQUIRED_FIELDS[docType] || [];
  const resolved = resolveDocumentFields(docType, project, resolvedParties, organization);

  return fields.filter(f => {
    // project_meta fields (e.g. bond_number) — check project directly
    if (f.source === 'project_meta') return !project[f.key];
    return !resolved[f.key];
  });
}