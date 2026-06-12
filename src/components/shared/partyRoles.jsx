/**
 * Shared party role constants — single source of truth for all role options,
 * labels, colors, and hierarchy ordering across the platform.
 */

export const PARTY_ROLES = [
  { value: 'owner',              label: 'Owner' },
  { value: 'reputed_owner',      label: 'Reputed Owner' },
  { value: 'general_contractor', label: 'General Contractor' },
  { value: 'subcontractor',      label: 'Subcontractor' },
  { value: 'supplier',           label: 'Supplier' },
  { value: 'lender',             label: 'Lender' },
  { value: 'surety',             label: 'Surety' },
  { value: 'other',              label: 'Other' },
];

export const ROLE_LABELS = Object.fromEntries(PARTY_ROLES.map(r => [r.value, r.label]));

export const ROLE_COLORS = {
  owner:              'bg-blue-50 text-blue-700 border-blue-200',
  reputed_owner:      'bg-sky-50 text-sky-700 border-sky-200',
  general_contractor: 'bg-purple-50 text-purple-700 border-purple-200',
  subcontractor:      'bg-teal-50 text-teal-700 border-teal-200',
  supplier:           'bg-orange-50 text-orange-700 border-orange-200',
  lender:             'bg-gray-100 text-gray-600 border-gray-200',
  surety:             'bg-indigo-50 text-indigo-700 border-indigo-200',
  other:              'bg-gray-100 text-gray-500 border-gray-200',
};

/**
 * Hierarchy rank for sorting/grouping.
 * Lower number = lower on the job chain (shown first in ascending order).
 */
export const HIERARCHY_RANK = {
  supplier:           1,
  subcontractor:      2,
  general_contractor: 3,
  reputed_owner:      4,
  owner:              5,
  lender:             6,
  surety:             7,
  other:              8,
};