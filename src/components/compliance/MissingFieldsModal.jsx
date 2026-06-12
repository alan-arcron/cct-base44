import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Defines which blank fields can be filled inline and how they map to extraValues keys.
 */
const FILLABLE_FIELDS = [
  {
    key: 'labor_and_materials',
    label: 'Labor and/or Materials Description',
    hint: 'e.g. concrete, framing, electrical materials',
    placeholder: 'Describe the labor and/or materials furnished...',
    multiline: true,
  },
  {
    key: 'bond_number',
    label: 'Bond Number',
    hint: null,
    placeholder: 'e.g. 123456-789',
    multiline: false,
  },
  {
    key: 'owner_name',
    label: 'Owner Name',
    hint: 'You can also add an Owner under People & Parties on the project',
    placeholder: 'Property owner name...',
    multiline: false,
  },
  {
    key: 'contractor_name',
    label: 'General Contractor Name',
    hint: 'You can also add a GC under People & Parties on the project',
    placeholder: 'General contractor name...',
    multiline: false,
  },
  {
    key: 'parcel_numbers',
    label: 'Parcel Number(s)',
    hint: 'Found on the county property appraiser website',
    placeholder: 'e.g. 12-34-56-789-000-0010',
    multiline: false,
  },
  {
    key: 'legal_description',
    label: 'Legal Description of Property',
    hint: 'Found on the deed or county records',
    placeholder: 'e.g. Lot 5, Block 3, Sunrise Subdivision...',
    multiline: true,
  },
  {
    key: 'county',
    label: 'County',
    hint: 'The county where the project property is located',
    placeholder: 'e.g. Calhoun',
    multiline: false,
  },
];

/**
 * Maps a blank field description string back to a fillable key (if possible).
 */
function findFillableKey(fieldDescription) {
  if (typeof fieldDescription !== 'string') return null;
  const lower = fieldDescription.toLowerCase();
  if (lower.includes('labor') || lower.includes('material')) return 'labor_and_materials';
  if (lower.includes('bond number')) return 'bond_number';
  if (lower.includes('parcel')) return 'parcel_numbers';
  if (lower.includes('legal description')) return 'legal_description';
  if (lower.includes('owner')) return 'owner_name';
  if (lower.includes('general contractor') || lower.includes('gc')) return 'contractor_name';
  if (lower.includes('county')) return 'county';
  return null; // non-fillable (e.g. "add a party", "company address")
}

export default function MissingFieldsModal({ docTitle, blankFields, currentExtraValues = {}, onCancel, onSaveAndContinue }) {
  const [values, setValues] = useState({});

  // Split fields into fillable (show inputs) and non-fillable (show as instructions)
  const fillable = [];
  const nonFillable = [];

  for (const field of blankFields) {
    const key = findFillableKey(field);
    if (key) {
      const def = FILLABLE_FIELDS.find(f => f.key === key);
      if (def && !fillable.find(f => f.key === key)) {
        fillable.push({ ...def, description: field });
      }
    } else {
      nonFillable.push(field);
    }
  }

  const handleContinue = () => {
    // Merge newly entered values with existing extraValues
    const merged = { ...currentExtraValues, ...values };
    onSaveAndContinue(merged);
  };

  // Allow continue if all fillable fields have a value entered
  const allFillableDone = fillable.every(f => (values[f.key] || '').trim().length > 0);
  const canContinue = fillable.length === 0 || allFillableDone;

  return (
    <div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Additional Information Needed</h3>
              <p className="text-xs text-gray-500">{docTitle}</p>
            </div>
          </div>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600 p-1 -mt-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pb-6">
          <p className="text-sm text-gray-600 mb-4">
            Please provide the following missing details to continue.
          </p>

          {/* Fillable fields */}
          {fillable.length > 0 && (
            <div className="space-y-4 mb-4">
              {fillable.map(field => (
                <div key={field.key}>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    {field.label}
                    {field.hint && (
                      <span className="text-gray-400 font-normal ml-1">({field.hint})</span>
                    )}
                  </label>
                  {field.multiline ? (
                    <textarea
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200 resize-none"
                      placeholder={field.placeholder}
                      value={values[field.key] || ''}
                      onChange={e => setValues(v => ({ ...v, [field.key]: e.target.value }))}
                    />
                  ) : (
                    <input
                      type="text"
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-200"
                      placeholder={field.placeholder}
                      value={values[field.key] || ''}
                      onChange={e => setValues(v => ({ ...v, [field.key]: e.target.value }))}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Non-fillable instructions */}
          {nonFillable.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
              <p className="text-xs font-semibold text-amber-800 mb-1.5">Also required (must be fixed on the project):</p>
              <ul className="space-y-1">
                {nonFillable.map((f, i) => (
                  <li key={i} className="text-xs text-amber-700 flex items-start gap-1.5">
                    <span className="mt-0.5">•</span> {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={onCancel}>Cancel</Button>
            <Button
              onClick={handleContinue}
              disabled={!canContinue || nonFillable.length > 0}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              Save &amp; Continue
            </Button>
          </div>
          {nonFillable.length > 0 && (
            <p className="text-[10px] text-gray-400 text-right mt-2">
              Fix the required project fields above before queueing for mailing.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}