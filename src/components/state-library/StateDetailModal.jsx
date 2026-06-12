import React, { useState } from 'react';
import { X, AlertCircle, FileText } from 'lucide-react';
import { getMassachusettsDocuments, getMichiganDocuments, getMinnesotaDocuments } from './stateConfigs';

const PROJECT_TYPES = [
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public / DOT' },
  { value: 'federal', label: 'Federal' },
];

const SOLD_TO_OPTIONS = [
  { value: 'owner', label: 'Owner' },
  { value: 'gc', label: 'General Contractor' },
  { value: 'sub', label: 'Subcontractor' },
  { value: 'supplier', label: 'Supplier' },
];

// Federal docs apply universally across all states
const FEDERAL_DOCS = [
  {
    doc_number: '6FED',
    name: 'Federal Preliminary Notice',
    type: 'Preliminary Notice',
    due_timing: 'As soon as possible after first furnishing',
    required: false,
    applicable_project_types: ['federal'],
  },
  {
    doc_number: '5',
    name: 'Miller Act Bond Claim',
    type: 'Bond Claim',
    due_timing: '90 days after last furnishing',
    enforcement_timing: '1 year after last furnishing',
    required: true,
    applicable_project_types: ['federal'],
  },
];

function getFilteredDocs(docs = [], projectType, soldTo, stateName = '') {
  // Minnesota-specific logic
  if (stateName === 'Minnesota') {
    return getMinnesotaDocuments(projectType, soldTo);
  }

  // Michigan-specific logic
  if (stateName === 'Michigan') {
    return getMichiganDocuments(projectType, soldTo);
  }

  // Massachusetts-specific logic
  if (stateName === 'Massachusetts') {
    return getMassachusettsDocuments(projectType, soldTo);
  }

  if (projectType === 'federal') {
    // Owner doesn't get Miller Act Bond Claim
    if (soldTo === 'owner') {
      return {
        documents: [FEDERAL_DOCS[0]], // Only Federal Preliminary Notice
        noRights: false,
      };
    }
    return { documents: FEDERAL_DOCS, noRights: false };
  }

  // Arkansas-specific logic
  if (stateName === 'Arkansas') {
    if (projectType === 'public') {
      // Owner gets only preliminary notice
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'None specified',
              required: false,
            },
          ],
          noRights: false,
        };
      }
      // Others get bond claim too
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'None specified',
            required: false,
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: '90 days after last day of work when applicable',
            enforcement_timing: '1 year after GC receives final payment or ceases work',
            required: true,
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'None specified',
            follow_up_timing: '80 days after last day of work',
            required: false,
          },
          {
            doc_number: '3RES',
            name: 'Residential Notice to Owner',
            type: 'Residential Notice',
            due_timing: 'Prior to work (residential projects only)',
            required: false,
          },
          {
            doc_number: '2',
            name: 'Notice of Intent to File Lien',
            type: 'Notice of Intent',
            due_timing: '10 days before filing lien',
            required: false,
          },
          {
            doc_number: '1',
            name: 'Statement of Account and Lien Claim',
            type: 'Mechanics Lien',
            due_timing: '120 days after last day of work',
            enforcement_timing: '15 months after lien filing',
            required: true,
          },
          {
            doc_number: 'REL',
            name: 'Release of Statement of Account and Lien Claim',
            type: 'Release',
            due_timing: 'Within 10 days of receiving payment',
            required: true,
          },
        ],
        noRights: false,
      };
    }

    // Private + GC, Sub, or Supplier
    return {
      documents: [
        {
          doc_number: '3',
          name: 'Preliminary Notice to Owner & Contractor',
          type: 'Preliminary Notice',
          due_timing: '75 days after last day of work',
          required: false,
        },
        {
          doc_number: '2',
          name: 'Notice of Intent to File Lien',
          type: 'Notice of Intent',
          due_timing: '10 days before filing lien',
          required: false,
        },
        {
          doc_number: '1',
          name: 'Statement of Account and Lien Claim',
          type: 'Mechanics Lien',
          due_timing: '120 days after last day of work',
          enforcement_timing: '15 months after lien filing',
          required: true,
        },
        {
          doc_number: 'REL',
          name: 'Release of Statement of Account and Lien Claim',
          type: 'Release',
          due_timing: 'Within 10 days of receiving payment',
          required: true,
        },
      ],
      noRights: false,
    };
  }

  // Connecticut-specific logic
  if (stateName === 'Connecticut') {
    if (projectType === 'public') {
      // Public projects: No mechanic's liens allowed
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No strict statutory deadline',
            required: false,
            internal_notes: 'Optional notice for public projects. No deadline countdown should be shown.',
          },
          {
            doc_number: '7',
            name: 'Bond Claim',
            type: 'Bond Claim',
            due_timing: 'Between 60 and 180 days after last furnishing',
            enforcement_timing: '1 year after last furnishing',
            required: false,
            internal_notes: 'Use when payment bond exists. Must be filed more than 60 days but less than 180 days after last furnishing.',
          },
          {
            doc_number: '8',
            name: 'Lien on Funds',
            type: 'Lien on Funds',
            due_timing: 'Between 60 and 180 days after last furnishing',
            enforcement_timing: '1 year after last furnishing',
            required: false,
            internal_notes: 'Use when bond information is not available. Same 60-180 day window applies.',
          },
        ],
        noRights: false,
      };
    }

    // Private projects: Full lien rights
    return {
      documents: [
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No strict statutory deadline',
          required: false,
          internal_notes: 'May apply depending on claimant\'s role and project structure. No hard deadline countdown should be shown.',
        },
        {
          doc_number: '2',
          name: 'Notice of Intent to Claim Mechanic\'s Lien',
          type: 'Notice of Intent',
          due_timing: 'Must be prepared prior to filing lien',
          required: false,
          internal_notes: 'Typically served together with the recorded lien. When lien is generated, NOI should also be generated as part of lien preparation workflow.',
        },
        {
          doc_number: '1',
          name: 'Certificate of Mechanic\'s Lien',
          type: 'Mechanics Lien',
          due_timing: '90 days after last furnishing',
          enforcement_timing: '1 year after recording',
          required: true,
          internal_notes: 'Mechanic\'s liens must be filed within 90 days of last furnishing. Enforcement required within 1 year after recording.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Lien',
          type: 'Release',
          due_timing: 'After written demand for invalid or satisfied liens',
          required: false,
          internal_notes: 'This card should only appear once a lien exists on the project.',
        },
      ],
      noRights: false,
    };
  }

  // Maryland-specific logic
  if (stateName === 'Maryland') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC
      if (soldTo === 'gc') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after last day of work',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
            {
              doc_number: '7',
              name: 'Notice of Claim Under Bond',
              type: 'Bond Claim',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              enforcement_timing: '1 year after final acceptance of project',
              required: false,
              internal_notes: 'Not required if contracted directly with GC. Certified mail to GC, regular mail to Surety.',
            },
          ],
          noRights: false,
        };
      }

      // Public + Sub/Supplier
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after placement',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '1 year after final acceptance of project',
            required: false,
            internal_notes: 'Required when not contracted directly with GC. Certified mail to GC, regular mail to Surety.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '150 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: 'CCT_REVIEW',
            name: "Request CCT Review for Lien Action",
            type: 'CCT Review Required',
            due_timing: '180 days after last day of work',
            required: false,
            internal_notes: 'CCT does NOT file mechanic\'s liens in Maryland. When lien action is needed, route to internal CCT review queue for attorney coordination. Deadline reference: 180 days after last day of work.',
            cct_review_flag: true,
          },
        ],
        noRights: false,
      };
    }

    // Private + GC or Sub/Supplier (same docs)
    return {
      documents: [
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No statutory deadline',
          follow_up_timing: '150 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '2',
          name: "Notice to Owner or Owner's Agent of Intention to Claim a Lien",
          type: 'Notice of Intent',
          due_timing: '120 days after last day of work',
          follow_up_timing: '150 days after last day of work',
          required: false,
          internal_notes: 'Required for subcontractors and suppliers before pursuing lien rights. RRR to Owner/Owner Agent, regular mail to GC.',
        },
        {
          doc_number: 'CCT_REVIEW',
          name: "Request CCT Review for Lien Action",
          type: 'CCT Review Required',
          due_timing: '180 days after last day of work',
          required: false,
          internal_notes: 'CCT does NOT file mechanic\'s liens in Maryland. When lien action is needed, route to internal CCT review queue for attorney coordination. Deadline reference: 180 days after last day of work.',
          cct_review_flag: true,
        },
      ],
      noRights: false,
    };
  }

  // Maine-specific logic
  if (stateName === 'Maine') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC
      if (soldTo === 'gc') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after last day of work',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
            {
              doc_number: '7',
              name: 'Notice of Claim on Public Works Payment Bond',
              type: 'Bond Claim',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              enforcement_timing: '1 year after last day of work',
              required: false,
              internal_notes: 'Not required if contracted with GC. Certified mail to GC/Surety, regular mail to Owner.',
            },
          ],
          noRights: false,
        };
      }

      // Public + Sub/Supplier
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim on Public Works Payment Bond',
            type: 'Bond Claim',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '1 year after last day of work',
            required: false,
            internal_notes: 'Required when not contracted with GC. Certified mail to GC/Surety, regular mail to Owner.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '90 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '3RES',
            name: 'Notice to Owner',
            type: 'Residential Notice',
            due_timing: 'ASAP',
            follow_up_timing: '90 days after last day of work',
            required: false,
            internal_notes: 'Optional residential notice. Certified mail to Owner.',
          },
          {
            doc_number: '1',
            name: 'Lien Claim Statement',
            type: 'Mechanics Lien',
            due_timing: '120 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '120 days after last day of work',
            required: false,
            internal_notes: 'Lien due at time of enforcement. RRR to Owner/Lender.',
          },
          {
            doc_number: 'REL',
            name: 'Release of Lien Claim Statement',
            type: 'Release',
            due_timing: 'Must release within 60 days of satisfaction',
            required: false,
            internal_notes: 'Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + GC
    if (soldTo === 'gc') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '3RES',
            name: 'Notice to Owner',
            type: 'Residential Notice',
            due_timing: 'ASAP',
            follow_up_timing: '90 days after last day of work',
            required: false,
            internal_notes: 'Optional residential notice. Certified mail to Owner.',
          },
          {
            doc_number: '1',
            name: 'Lien Claim Statement',
            type: 'Mechanics Lien',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '120 days after last day of work',
            required: false,
            internal_notes: 'Confirmation of owner receiving notice of recording is required. RRR to Owner/Lender.',
          },
          {
            doc_number: 'REL',
            name: 'Release of Lien Claim Statement',
            type: 'Release',
            due_timing: 'Must release within 60 days of satisfaction',
            required: false,
            internal_notes: 'Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Sub/Supplier
    return {
      documents: [
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No statutory deadline',
          follow_up_timing: '30 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '3RES',
          name: 'Notice to Owner',
          type: 'Residential Notice',
          due_timing: 'ASAP',
          follow_up_timing: '90 days after last day of work',
          required: false,
          internal_notes: 'Optional residential notice. Certified mail to Owner.',
        },
        {
          doc_number: '1',
          name: 'Lien Claim Statement',
          type: 'Mechanics Lien',
          due_timing: '90 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '120 days after last day of work',
          required: false,
          internal_notes: 'Confirmation of owner receiving notice of recording is required. RRR to Owner/Lender.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Lien Claim Statement',
          type: 'Release',
          due_timing: 'Must release within 60 days of satisfaction',
          required: false,
          internal_notes: 'Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Kentucky-specific logic
  if (stateName === 'Kentucky') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC or Sub/Supplier (same docs)
      return {
        documents: [
          {
            doc_number: '6',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: '30 days after last day of work',
            follow_up_timing: '30 days after last day of work',
            required: false,
            internal_notes: 'Due before filing lien on funds. Certified mail to GC.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after placement',
            required: false,
            internal_notes: 'No statutory guidelines – look to bond for any specifics. Certified mail to GC/Surety.',
          },
          {
            doc_number: '8',
            name: 'Lien Statement – Public Project',
            type: 'Lien on Funds',
            due_timing: '60 days after the last day of the last month worked',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '6 months after filing',
            required: false,
            internal_notes: 'Must be filed with the county that contracted the work OR with the county where the work was done if it is a public highway project. Certified mail to Owner/GC.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '5 months after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '1',
            name: "Statement of Mechanic's Lien",
            type: 'Mechanics Lien',
            due_timing: '6 months after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '12 months after filing',
            required: false,
            internal_notes: 'Must be mailed within 7 days of recording. RRR to Owner/Reputed Owner.',
          },
          {
            doc_number: 'REL',
            name: "Release of Statement of Mechanic's Lien",
            type: 'Release',
            due_timing: 'Must release within 30 days after satisfaction',
            required: false,
            internal_notes: 'Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + GC or Sub/Supplier (same docs)
    return {
      documents: [
        {
          doc_number: '3',
          name: 'Notice to Owner',
          type: 'Preliminary Notice',
          due_timing: 'Deadline dependent on circumstance: Less than $1,000 = 75 days; More than $1,000 = 120 days; Owner-occupied residential = 75 days',
          follow_up_timing: '150 days after last day of work',
          required: false,
          internal_notes: 'Deadline is dependent on circumstance and service is met once mailed. Certified mail to Owner/Reputed Owner.',
        },
        {
          doc_number: '1',
          name: "Statement of Mechanic's Lien",
          type: 'Mechanics Lien',
          due_timing: '6 months after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '12 months after filing',
          required: false,
          internal_notes: 'Must be mailed within 7 days of recording. RRR to Owner/Reputed Owner.',
        },
        {
          doc_number: 'REL',
          name: "Release of Statement of Mechanic's Lien",
          type: 'Release',
          due_timing: 'Must release within 30 days after satisfaction',
          required: false,
          internal_notes: 'Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Iowa-specific logic
  if (stateName === 'Iowa') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC
      if (soldTo === 'gc') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: 'Last day of work',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
            {
              doc_number: '7',
              name: 'Notice of Claim Under Bond',
              type: 'Bond Claim',
              due_timing: '30 days after last furnishing',
              follow_up_timing: '60 days after placement',
              enforcement_timing: '60 days after settlement',
              required: false,
              internal_notes: 'Must be sent within 30 days of final acceptance of the project. Certified mail to GC, regular mail to Surety.',
            },
            {
              doc_number: '8',
              name: 'Notice of Public Claim',
              type: 'Lien on Funds',
              due_timing: '30 days after last furnishing',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Must be filed before settlement with GC. RRR to Owner/GC.',
            },
          ],
          noRights: false,
        };
      }

      // Public + Sub/Supplier
      return {
        documents: [
          {
            doc_number: '6',
            name: 'Notice to Contractor',
            type: 'Preliminary Notice',
            due_timing: '30 days after first day of work',
            follow_up_timing: 'Last day of work',
            required: false,
            internal_notes: 'Only required if not contracted with GC. Certified mail to GC.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: '30 days after last furnishing',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '60 days after settlement',
            required: false,
            internal_notes: 'Must be sent within 30 days of final acceptance of the project. Certified mail to GC, regular mail to Surety.',
          },
          {
            doc_number: '8',
            name: 'Notice of Public Claim',
            type: 'Lien on Funds',
            due_timing: '30 days after last furnishing',
            follow_up_timing: '60 days after placement',
            required: false,
            internal_notes: 'Must be filed before settlement with GC. RRR to Owner/GC.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '1',
            name: "Mechanic's Lien Statement",
            type: 'Mechanics Lien',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '2 years from lien deadline',
            required: false,
            internal_notes: 'Use standard owner-path lien template. Regular mail to Owner.',
          },
          {
            doc_number: 'REL',
            name: "Release of Mechanic's Lien Statement",
            type: 'Release',
            due_timing: 'Must release within 30 days of written request',
            required: false,
            internal_notes: 'Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + GC or Sub/Supplier
    // Note: In real implementation, you'd add a residential/non-residential toggle
    // For now, showing both notice options with conditional display notes
    return {
      documents: [
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No statutory deadline',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '4',
          name: 'Notice to Contractor',
          type: 'Recorded Notice',
          due_timing: '30 days after first day of work',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'For NON-RESIDENTIAL projects. Attach to NOC on MNLR – still post if no NOC. Regular mail to Owner/GC.',
        },
        {
          doc_number: '4RES',
          name: "Subcontractor's Notice to Owner",
          type: 'Residential Notice',
          due_timing: '10 days after first furnishing',
          follow_up_timing: '60 days after last furnishing',
          required: false,
          internal_notes: 'For RESIDENTIAL projects. Attach to NOC on MNLR – still post if no NOC. Regular mail to Owner/GC.',
        },
        {
          doc_number: '1',
          name: "Mechanic's Lien Statement",
          type: 'Mechanics Lien',
          due_timing: '90 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '2 years from lien deadline',
          required: false,
          internal_notes: 'Use subcontractor lien template for GC/Sub/Supplier path. Regular mail to Owner.',
        },
        {
          doc_number: 'REL',
          name: "Release of Mechanic's Lien Statement",
          type: 'Release',
          due_timing: 'Must release within 30 days of written request',
          required: false,
          internal_notes: 'Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Illinois-specific logic
  if (stateName === 'Illinois') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC or Sub/Supplier (same docs)
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '150 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Public Improvement',
            type: 'Bond Claim',
            due_timing: '180 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '1 year after last day of work',
            required: false,
            internal_notes: 'Only applies to public projects valued at $50,000 or more. Certified mail to Owner/GC, regular mail to Surety.',
          },
          {
            doc_number: '8',
            name: 'Notice of Claim Under Public Improvement (Lien on Funds)',
            type: 'Lien on Funds',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '90 days after filing',
            required: false,
            internal_notes: 'Used to claim against public funds. Must send to clerk/secretary of county work was done in OR if state project must be sent to public entity contracting work. RRR to Owner/GC.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '90 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '1',
            name: 'Claim of Lien',
            type: 'Mechanics Lien',
            due_timing: '4 months after completion of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '2 years after completion of work',
            required: false,
            internal_notes: 'Can be filed late – if filed between deadline and 2 years after completion, lien only effective against original owner. On residential properties – recorded lien must be sent within 10 days of recording. Certified mail to Owner.',
          },
          {
            doc_number: 'REL',
            name: 'Release of Claim of Lien',
            type: 'Release',
            due_timing: 'Must release within 10 days after written demand',
            required: false,
            internal_notes: 'Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + GC or Sub/Supplier (same docs)
    return {
      documents: [
        {
          doc_number: '3RES',
          name: '60 Day Residential Notice',
          type: 'Residential Notice',
          due_timing: '60 days after first day of work',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'Service met when mailed – but must still be received to be valid. RRR to Owner/Lender.',
        },
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No statutory deadline',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '2',
          name: '90 Day Subcontractor Notice',
          type: 'Notice of Intent',
          due_timing: '90 days after last day of work',
          follow_up_timing: '90 days after last day of work',
          required: false,
          internal_notes: 'Not required if contracted with owner. Service met when mailed. RRR to Owner/Lender.',
        },
        {
          doc_number: '1',
          name: 'Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '4 months after completion of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '2 years after completion of work',
          required: false,
          internal_notes: 'Can be filed late – if filed between deadline and 2 years after completion, lien only effective against original owner. Certified mail to Owner.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Claim of Lien',
          type: 'Release',
          due_timing: 'Must release within 10 days after written demand',
          required: false,
          internal_notes: 'Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Idaho-specific logic
  if (stateName === 'Idaho') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC
      if (soldTo === 'gc') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after last day of work',
              required: false,
              internal_notes: 'Generic optional notice. Regular mail to all parties.',
            },
            {
              doc_number: '7',
              name: 'Notice of Claim Under Bond',
              type: 'Bond Claim',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              enforcement_timing: '1 year after settlement of project',
              required: false,
              internal_notes: 'Not required if contracted with GC. Regular mail to GC and Surety.',
            },
          ],
          noRights: false,
        };
      }

      // Public + Sub/Supplier
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '1 year after last day of work',
            required: false,
            internal_notes: 'Required if not contracted with GC. Certified mail to GC, regular mail to Surety.',
          },
        ],
        noRights: false,
      };
    }

    // Private projects: All claimant types get same docs
    return {
      documents: [
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No statutory deadline',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '1',
          name: 'Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '90 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '6 months after filing',
          required: false,
          internal_notes: 'Must be sent to any owner or reputed owner within 5 days of filing. RRR to Owner/Owner Agent.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Claim of Lien',
          type: 'Release',
          due_timing: 'After claim is satisfied',
          required: false,
          internal_notes: 'Release once paid. Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Georgia-specific logic
  if (stateName === 'Georgia') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Not required by statute.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC
      if (soldTo === 'gc') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after last day of work',
              required: false,
              internal_notes: 'Generic optional notice. Not required by statute.',
            },
            {
              doc_number: '7',
              name: 'Notice of Claim Under Bond',
              type: 'Bond Claim',
              due_timing: '90 days after last day of work',
              follow_up_timing: '60 days after placement',
              enforcement_timing: '1 year after completion of project',
              required: false,
              internal_notes: 'Only required to send to GC. Certified mail to GC, regular mail to Surety.',
            },
          ],
          noRights: false,
        };
      }

      // Public + Sub/Supplier
      return {
        documents: [
          {
            doc_number: '6',
            name: 'Notice to Contractor',
            type: 'Preliminary Notice',
            due_timing: '30 days after first day of work OR 30 days after NOC filed (whichever is later)',
            required: false,
            internal_notes: 'Only required if not contracted with GC. Certified mail to GC.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '1 year after completion of project',
            required: false,
            internal_notes: 'Only required to send to GC. Certified mail to GC, regular mail to Surety.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Not required by statute.',
          },
          {
            doc_number: '1',
            name: 'Claim of Lien',
            type: 'Mechanics Lien',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '365 days after filing',
            required: false,
            internal_notes: 'Must be sent 2 days after filing. Overnight mail to Owner.',
          },
          {
            doc_number: 'REL',
            name: 'Release of Claim of Lien',
            type: 'Release',
            due_timing: 'After claim is satisfied',
            required: false,
            internal_notes: 'Release once paid. Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + GC
    if (soldTo === 'gc') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Not required by statute.',
          },
          {
            doc_number: '4',
            name: 'Preliminary Notice of Lien Rights',
            type: 'Recorded Notice',
            due_timing: '30 days after first day of work',
            follow_up_timing: '60 days after last day of work',
            required: false,
            internal_notes: 'Optional recorded notice. Must be mailed within 7 days of filing. Can be used on residential and commercial projects. RRR to Owner/GC.',
          },
          {
            doc_number: '1',
            name: 'Claim of Lien',
            type: 'Mechanics Lien',
            due_timing: '90 days after last day of work',
            follow_up_timing: '60 days after placement',
            enforcement_timing: '365 days after filing',
            required: false,
            internal_notes: 'Must be sent 2 days after filing. Overnight mail to Owner.',
          },
          {
            doc_number: 'REL',
            name: 'Release of Claim of Lien',
            type: 'Release',
            due_timing: 'After claim is satisfied',
            required: false,
            internal_notes: 'Release once paid. Regular mail to all parties.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Sub/Supplier
    return {
      documents: [
        {
          doc_number: '3',
          name: 'Notice to Contractor',
          type: 'Preliminary Notice',
          due_timing: '30 days after first day of work',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'Only required if not contracted with GC AND Notice of Commencement was filed. If no NOC filed, send Supplier Notice instead. Certified mail to Owner/GC.',
        },
        {
          doc_number: '4',
          name: 'Preliminary Notice of Lien Rights',
          type: 'Recorded Notice',
          due_timing: '30 days after first day of work',
          follow_up_timing: '60 days after last day of work',
          required: false,
          internal_notes: 'Optional recorded notice. Must be mailed within 7 days of filing. Can be used on residential and commercial projects. RRR to Owner/GC.',
        },
        {
          doc_number: '1',
          name: 'Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '90 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '365 days after filing',
          required: false,
          internal_notes: 'Must be sent 2 days after filing. Overnight mail to Owner.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Claim of Lien',
          type: 'Release',
          due_timing: 'After claim is satisfied',
          required: false,
          internal_notes: 'Release once paid. Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Florida-specific logic
  if (stateName === 'Florida') {
    if (projectType === 'public') {
      // Public + Owner
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Not required by statute.',
            },
          ],
          noRights: false,
        };
      }

      // Public + GC
      if (soldTo === 'gc') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after last day of work',
              required: false,
              internal_notes: 'Generic optional notice. Not required by statute.',
            },
            {
              doc_number: '7',
              name: 'Notice of Nonpayment',
              type: 'Bond Claim',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after mailing',
              enforcement_timing: '1 year after last day of work',
              required: false,
              internal_notes: 'Optional bond claim. Certified mail to GC and Surety.',
            },
          ],
          noRights: false,
        };
      }

      // Public + Sub/Supplier
      return {
        documents: [
          {
            doc_number: '6',
            name: 'Notice of Contractor',
            type: 'Preliminary Notice',
            due_timing: '45 days after first labor/materials (if not contracted by GC)',
            follow_up_timing: '60 days after last labor/materials',
            required: false,
            internal_notes: 'Only required if not contracted by GC. Certified mail to GC and Surety.',
          },
          {
            doc_number: '7',
            name: 'Notice of Nonpayment',
            type: 'Bond Claim',
            due_timing: '90 days after last labor/materials (if not contracted by GC)',
            follow_up_timing: '60 days after mailing',
            enforcement_timing: '1 year after last day of work',
            required: false,
            internal_notes: 'Only required if not contracted by GC. Certified mail to GC and Surety.',
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '150 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Not required by statute.',
          },
          {
            doc_number: '1',
            name: 'Claim of Lien',
            type: 'Mechanics Lien',
            due_timing: '90 days after last labor/materials',
            follow_up_timing: '60 days after recording',
            enforcement_timing: '1 year after recording',
            required: false,
            internal_notes: 'MUST BE REVIEWED BY ATTORNEY BEFORE FILING. Mail within 15 days of recording. Certified mail to Owner.',
            attorney_review_required: true,
          },
          {
            doc_number: 'REL',
            name: 'Release of Claim of Lien',
            type: 'Release',
            due_timing: 'After claim is satisfied',
            required: false,
            internal_notes: 'Only show once lien exists or has been filed.',
          },
        ],
        noRights: false,
      };
    }

    // Private + GC or Sub/Supplier
    return {
      documents: [
        {
          doc_number: '3',
          name: 'Notice to Owner / Notice to Contractor',
          type: 'Preliminary Notice',
          due_timing: '45 days after first labor/materials (must be received by deadline)',
          follow_up_timing: '60 days after last labor/materials',
          required: true,
          internal_notes: 'Required notice. Must be received by deadline. Certified mail to Owner and GC.',
        },
        {
          doc_number: '1',
          name: 'Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '90 days after last labor/materials',
          follow_up_timing: '60 days after recording',
          enforcement_timing: '1 year after recording',
          required: false,
          internal_notes: 'MUST BE REVIEWED BY ATTORNEY BEFORE FILING. Mail within 15 days of recording. Certified mail to Owner.',
          attorney_review_required: true,
        },
        {
          doc_number: 'REL',
          name: 'Release of Claim of Lien',
          type: 'Release',
          due_timing: 'After claim is satisfied',
          required: false,
          internal_notes: 'Only show once lien exists or has been filed.',
        },
      ],
      noRights: false,
    };
  }

  // Delaware-specific logic
  if (stateName === 'Delaware') {
    if (projectType === 'public') {
      // Public projects: preliminary notice + bond claim (GC/Sub/Supplier only)
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'No statutory deadline',
              follow_up_timing: '60 days after placement',
              required: false,
              internal_notes: 'Generic optional notice. Not required by statute.',
            },
          ],
          noRights: false,
        };
      }
      // GC/Sub/Supplier get prelim notice + bond claim
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after placement',
            required: false,
            internal_notes: 'Generic optional notice. Not required by statute.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: 'No statutory deadline – refer to bond terms',
            follow_up_timing: '60 days after mailing',
            enforcement_timing: '1 year after last day of work',
            required: false,
            internal_notes: 'No statutory guidelines. Bond terms control claim requirements. Certified mail to GC and Surety.',
          },
        ],
        noRights: false,
      };
    }

    // Private projects: preliminary notice + CCT REVIEW (no lien generation)
    const followUp = soldTo === 'owner' ? '150 days after last day of work' : '90 days after last day of work';
    const lienDeadline = soldTo === 'owner' ? '180 days after completion of project' : '120 days after last day of work';

    return {
      documents: [
        {
          doc_number: '3SN',
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: 'No statutory deadline',
          follow_up_timing: followUp,
          required: false,
          internal_notes: 'Generic optional notice. Not required by statute. System can generate this normally.',
        },
        {
          doc_number: 'CCT_REVIEW',
          name: 'Request CCT Review for Lien Action',
          type: 'CCT Review Required',
          due_timing: lienDeadline,
          required: false,
          internal_notes: `CCT does NOT file mechanic's liens in Delaware. When lien action is needed, route to internal CCT review queue for attorney coordination. Deadline reference: ${lienDeadline}.`,
          cct_review_flag: true,
        },
      ],
      noRights: false,
    };
  }

  // Alabama-specific logic (existing)
  if (stateName === 'Alabama') {
    if (projectType === 'public') {
      // Owner gets only preliminary notice
      if (soldTo === 'owner') {
        return {
          documents: [
            {
              doc_number: '6SN',
              name: 'Preliminary Notice of Furnishing',
              type: 'Preliminary Notice',
              due_timing: 'None specified',
              required: false,
            },
          ],
          noRights: false,
        };
      }
      // Others get bond claim too
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'None specified',
            required: false,
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: '90 days after last day of work when applicable',
            enforcement_timing: '1 year after GC receives final payment or ceases work',
            required: true,
          },
        ],
        noRights: false,
      };
    }

    // Private + Owner
    if (soldTo === 'owner') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Supplier Notice',
            type: 'Preliminary Notice / Optional Notice',
            due_timing: 'Optional when applicable',
            required: false,
          },
          {
            doc_number: '1',
            name: 'Verified Statement of Lien',
            type: 'Mechanics Lien',
            due_timing: '6 months after last furnishing',
            enforcement_timing: '6 months after debt becomes due',
            required: true,
          },
          {
            doc_number: 'REL',
            name: 'Release of Lien',
            type: 'Release',
            due_timing: 'Within 30 days after payment or expiration',
            required: true,
          },
        ],
        noRights: false,
      };
    }

    // Private + Supplier
    if (soldTo === 'supplier') {
      return {
        documents: [
          {
            doc_number: '3SN',
            name: 'Supplier Notice',
            type: 'Preliminary Notice / Optional Notice',
            due_timing: 'Optional, no specific statutory deadline',
            required: false,
          },
          {
            doc_number: '2',
            name: 'Notice to Owner – Unpaid Balance',
            type: 'Notice of Intent',
            due_timing: 'Prior to filing lien when applicable',
            required: false,
          },
          {
            doc_number: '1',
            name: 'Verified Statement of Lien',
            type: 'Mechanics Lien',
            due_timing: '4 months after last furnishing',
            enforcement_timing: '6 months after debt becomes due',
            required: true,
          },
          {
            doc_number: 'REL',
            name: 'Release of Lien',
            type: 'Release',
            due_timing: 'Within 30 days after payment or expiration',
            required: true,
          },
        ],
        noRights: false,
      };
    }

    // Private + GC or Sub
    const filtered = docs
      .filter(d => d.applicable_project_types?.includes('private') && ['3', '2', '1', 'REL'].includes(d.doc_number))
      .map(d => {
        if (d.doc_number === '1') {
          return { ...d, due_timing: '4 months after last furnishing', enforcement_timing: '6 months after debt becomes due' };
        }
        if (d.doc_number === '2') {
          return { ...d, type: 'Notice of Intent' };
        }
        return d;
      });
    return { documents: filtered, noRights: false };
  }

  // Default generic filtering for other states
  if (projectType === 'public') {
    return {
      documents: docs.filter(d => d.applicable_project_types?.includes('public')),
      noRights: false,
    };
  }

  const filtered = docs
    .filter(d => d.applicable_project_types?.includes('private'))
    .map(d => d.doc_number === '1' ? { ...d, enforcement_timing: '6 months after debt becomes due' } : d);
  return { documents: filtered, noRights: false };
}

function ToggleGroup({ label, options, value, onChange }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-lg">
        {options.map(opt => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
              value === opt.value
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function StateDetailModal({ state, onClose, isClientView = false }) {
  const [projectType, setProjectType] = useState('private');
  const [soldTo, setSoldTo] = useState('gc');

  if (!state) return null;

  const { documents, noRights } = getFilteredDocs(state.documents, projectType, soldTo, state.state_name);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200 px-6 py-4 flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{state.state_name}</h2>
            {state.quick_summary && (
              <p className="text-sm text-gray-600 mt-0.5 max-w-xl">
                {state.quick_summary}
              </p>
            )}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0 ml-4">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6 space-y-6">

          {/* Toggle Controls */}
          <div className="flex flex-wrap gap-6">
            <ToggleGroup
              label="Project Type"
              options={PROJECT_TYPES}
              value={projectType}
              onChange={setProjectType}
            />
            {(projectType === 'private' || projectType === 'public' || projectType === 'federal') && (
              <ToggleGroup
                label="Sold To"
                options={SOLD_TO_OPTIONS}
                value={soldTo}
                onChange={setSoldTo}
              />
            )}
          </div>

          {/* Document List */}
          <div>
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-3">Available Documents</p>

            {noRights ? (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800">
                  No lien rights available for supplier-to-supplier claims in {state.state_name}.
                </p>
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-6 text-sm text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                No documents found for this scenario.
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map((doc, idx) => (
                  <div key={idx} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex gap-3">
                      <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900">{doc.name}</h4>
                        <p className="text-xs text-gray-500 mt-0.5 uppercase tracking-wide">{doc.type}</p>
                        {doc.due_timing && (
                          <p className="text-sm text-gray-700 mt-2">
                            <span className="font-medium">Filing Deadline:</span> {doc.due_timing}
                          </p>
                        )}
                        {doc.follow_up_timing && (
                          <p className="text-sm text-gray-700 mt-1">
                            <span className="font-medium">Follow Up:</span> {doc.follow_up_timing}
                          </p>
                        )}
                        {doc.enforcement_timing && (
                          <p className="text-sm text-gray-700 mt-1">
                            <span className="font-medium">Enforcement Deadline:</span> {doc.enforcement_timing}
                          </p>
                        )}
                        {!doc.required && !doc.cct_review_flag && (
                          <p className="text-xs text-gray-400 mt-1 italic">Optional when applicable</p>
                        )}
                        {/* CCT Review Flag for Delaware */}
                        {doc.cct_review_flag && (
                          <div className="mt-3 bg-amber-50 border border-amber-300 rounded-lg p-3">
                            <p className="text-sm font-semibold text-amber-900 mb-1">⚠️ No Automatic Lien Filing</p>
                            <p className="text-xs text-amber-800">
                              CCT does not file mechanic's liens in Delaware. To pursue lien action, request internal review so our team can coordinate with an attorney.
                            </p>
                            {!isClientView && (
                              <button className="mt-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded transition-colors">
                                Request CCT Review
                              </button>
                            )}
                          </div>
                        )}
                        {/* Attorney Review Required for Florida Liens */}
                        {doc.attorney_review_required && (
                          <div className="mt-3 bg-purple-50 border border-purple-300 rounded-lg p-3">
                            <p className="text-sm font-semibold text-purple-900 mb-1">⚖️ Attorney Review Required</p>
                            <p className="text-xs text-purple-800 mb-2">
                              Florida liens must be reviewed by attorney before filing. Status workflow: Draft → Internal Review → Attorney Review → Approved for Filing → Filed.
                            </p>
                            {!isClientView && (
                              <div className="text-xs text-purple-700 space-y-1">
                                <p>• Mail within 15 days of recording</p>
                                <p>• Follow up 60 days after recording</p>
                                <p>• Enforcement within 1 year after recording</p>
                              </div>
                            )}
                          </div>
                        )}
                        {/* Internal notes — hidden from clients */}
                        {!isClientView && doc.internal_notes && (
                          <p className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded p-2 mt-2">
                            {doc.internal_notes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Internal-only: Key Notes + Cautions */}
          {!isClientView && (
            <>
              {state.key_notes && (
                <div className="border-t pt-4">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Key Notes</h3>
                  <ul className="space-y-2 text-sm text-gray-600">
                    {state.key_notes.split('\n').filter(n => n.trim()).map((note, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="text-blue-600 font-bold">•</span>
                        <span>{note.trim()}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {state.internal_cautions && (
                <div className="border-t pt-4">
                  <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                    <div className="flex gap-3">
                      <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h3 className="font-semibold text-red-900 mb-2">⚠ Critical Compliance Cautions</h3>
                        <ul className="space-y-1.5 text-sm text-red-800">
                          {state.internal_cautions.split('\n').filter(c => c.trim()).map((caution, idx) => (
                            <li key={idx} className="flex gap-2">
                              <span className="text-red-600 font-bold">•</span>
                              <span>{caution.trim()}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Client footer */}
          {isClientView && (
            <div className="border-t pt-4">
              <p className="text-xs text-gray-400">
                Document availability and deadlines vary based on your project type and role.
                Contact your compliance team for guidance specific to your project.
              </p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}