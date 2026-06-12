/**
 * Extraction Validation Layer
 * Runs after AI extraction, before form population.
 * Enforces strict field mapping rules to prevent hallucination and cross-party contamination.
 */

// Keywords that indicate a value is a labor/materials description, NOT a project name
const LABOR_DESCRIPTION_KEYWORDS = [
  'labor', 'material', 'materials', 'furnish', 'furnishing', 'installation',
  'install', 'supply', 'supplied', 'plumbing', 'electrical', 'framing',
  'drywall', 'concrete', 'rebar', 'roofing', 'hvac', 'carpentry', 'painting',
  'flooring', 'excavation', 'grading', 'masonry', 'steel', 'lumber',
  'tenant buildout', 'buildout', 'scope of work', 'work for', 'services for',
];

// If project name exceeds this word count, it's likely a description not a title
const MAX_PROJECT_NAME_WORDS = 10;

/**
 * Validates and cleans the project name.
 * Returns null if name looks like a labor/scope description.
 */
function validateProjectName(name) {
  if (!name || typeof name !== 'string') return null;
  const cleaned = name.trim();
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();

  // Too long = likely a description
  const wordCount = cleaned.split(/\s+/).length;
  if (wordCount > MAX_PROJECT_NAME_WORDS) {
    // Check if it contains labor keywords — if so, reject it as a name
    if (LABOR_DESCRIPTION_KEYWORDS.some(kw => lower.includes(kw))) {
      return null;
    }
  }

  // Contains labor keywords at all → likely description, not a title
  if (LABOR_DESCRIPTION_KEYWORDS.some(kw => lower.includes(kw))) {
    return null;
  }

  return cleaned;
}

/**
 * Validates a phone number string.
 * Returns null if it doesn't look like a real phone number.
 */
function validatePhone(phone) {
  if (!phone || typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return phone.trim();
}

/**
 * Validates an email string.
 * Returns null if it doesn't look like a real email.
 */
function validateEmail(email) {
  if (!email || typeof email !== 'string') return null;
  const trimmed = email.trim();
  if (!trimmed.includes('@') || !trimmed.includes('.')) return null;
  return trimmed;
}

/**
 * Validates a numeric financial value.
 * Strips formatting, returns number or null.
 */
function validateFinancial(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && !isNaN(value) && value >= 0) return value;
  if (typeof value === 'string') {
    const stripped = parseFloat(value.replace(/[$,]/g, ''));
    if (!isNaN(stripped) && stripped >= 0) return stripped;
  }
  return null;
}

/**
 * Validates a date string in YYYY-MM-DD format.
 */
function validateDate(date) {
  if (!date || typeof date !== 'string') return null;
  const trimmed = date.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return null;
  // Sanity check: must be within reasonable range
  const year = d.getFullYear();
  if (year < 1990 || year > 2050) return null;
  return trimmed;
}

/**
 * Validates a US state abbreviation.
 */
const US_STATES = new Set([
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY','DC',
]);

function validateState(state) {
  if (!state || typeof state !== 'string') return null;
  const upper = state.trim().toUpperCase();
  if (US_STATES.has(upper)) return upper;
  return null;
}

/**
 * Main validation function.
 * Takes raw extracted data from AI, returns cleaned + validated data.
 * Fields that fail validation are set to null.
 */
export function validateExtractedData(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const validated = {};

  // ── Project Name ──────────────────────────────────────────────────────
  // Strict: must be short and title-like, not a description
  validated.name = validateProjectName(raw.name);

  // ── Jobsite Address ───────────────────────────────────────────────────
  validated.street = raw.street?.trim() || null;
  validated.city   = raw.city?.trim()   || null;
  validated.state  = validateState(raw.state);
  validated.zip    = raw.zip?.trim()    || null;

  // ── Project Type ──────────────────────────────────────────────────────
  const VALID_TYPES = ['Commercial', 'Residential', 'Public', 'DOT', 'Federal'];
  validated.project_type = VALID_TYPES.includes(raw.project_type) ? raw.project_type : null;

  // ── Dates ─────────────────────────────────────────────────────────────
  validated.contract_date = validateDate(raw.contract_date);
  validated.first_day     = validateDate(raw.first_day);
  validated.last_day      = validateDate(raw.last_day);

  // ── Labor & Materials ─────────────────────────────────────────────────
  // Accept as-is from labeled field; trim whitespace
  validated.labor_and_materials = raw.labor_and_materials?.trim() || null;

  // ── Primary Customer (GC / Sold-To) ───────────────────────────────────
  validated.primary_customer_name    = raw.primary_customer_name?.trim()    || null;
  validated.primary_customer_role    = raw.primary_customer_role             || null;
  validated.primary_customer_address = raw.primary_customer_address?.trim() || null;
  validated.primary_customer_city    = raw.primary_customer_city?.trim()    || null;
  validated.primary_customer_state   = validateState(raw.primary_customer_state);
  validated.primary_customer_zip     = raw.primary_customer_zip?.trim()     || null;

  // STRICT: phone/email only if explicitly extracted for this party
  // The AI prompt already enforces this; we validate format here
  validated.primary_customer_phone = validatePhone(raw.primary_customer_phone);
  validated.primary_customer_email = validateEmail(raw.primary_customer_email);

  // ── Owner ─────────────────────────────────────────────────────────────
  // STRICT: Only populate if name was explicitly found
  const ownerName = raw.owner_name?.trim() || null;
  if (ownerName) {
    validated.owner_name    = ownerName;
    validated.owner_address = raw.owner_address?.trim() || null;
  } else {
    // No explicit owner — clear everything
    validated.owner_name    = null;
    validated.owner_address = null;
  }

  // ── Financials ────────────────────────────────────────────────────────
  validated.contract_amount  = validateFinancial(raw.contract_amount);
  validated.payments_received = validateFinancial(raw.payments_received);
  validated.balance_due      = validateFinancial(raw.balance_due);
  validated.payment_terms    = raw.payment_terms?.trim() || null;

  return validated;
}