// State-specific document filtering configurations
// Each function returns { documents: [], noRights: boolean }

export function getMinnesotaDocuments(projectType, soldTo) {
  if (projectType === 'public') {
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
          follow_up_timing: '90 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '7',
          name: 'Notice of Claim Under Bond',
          type: 'Bond Claim',
          due_timing: '120 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '1 year after last day of work',
          required: false,
          internal_notes: 'Check bond for mailing requirements. Certified mail to GC/Surety.',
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
          doc_number: '3',
          name: "Contractor's Pre-Lien Notice",
          type: 'Preliminary Notice',
          due_timing: '10 days after contract date',
          follow_up_timing: '90 days after last day of work',
          required: false,
          internal_notes: 'Required to preserve lien rights for direct contractors. Notice considered served when mailed. Certified mail to Owner.',
        },
        {
          doc_number: '1',
          name: 'Statement of Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '120 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '1 year after last day of work',
          required: false,
          internal_notes: 'Must be sent within same deadline as lien filing. Certified mail to Owner/Reputed Owner.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Statement of Claim of Lien',
          type: 'Release',
          due_timing: 'Must be released within 10 days of satisfaction or request to release',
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
          doc_number: '3',
          name: "Subcontractor's Pre-Lien Notice",
          type: 'Preliminary Notice',
          due_timing: '45 days after first day of work',
          follow_up_timing: '90 days after last day of work',
          required: false,
          internal_notes: 'Required to preserve lien rights. Notice considered served when mailed. Certified mail to Owner/Reputed Owner.',
        },
        {
          doc_number: '1',
          name: 'Statement of Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '120 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '1 year after last day of work',
          required: false,
          internal_notes: 'Must be sent within same deadline as lien filing. Certified mail to Owner/Reputed Owner.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Statement of Claim of Lien',
          type: 'Release',
          due_timing: 'Must be released within 10 days of satisfaction or request to release',
          required: false,
          internal_notes: 'Regular mail to all parties.',
        },
      ],
      noRights: false,
    };
  }

  // Private + Sub/Supplier - NO LIEN RIGHTS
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
    ],
    noRights: true,
  };
}

export function getMichiganDocuments(projectType, soldTo) {
  if (projectType === 'public') {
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

    if (soldTo === 'gc') {
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '30 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Bond',
            type: 'Bond Claim',
            due_timing: 'Highway projects: 60 days after last day of work OR Public work: 90 days after last day of work',
            follow_up_timing: '60 days after placement',
            required: false,
            internal_notes: 'Deadline depends on project type. RRR to Owner/GC, regular mail to Surety.',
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
          name: 'Preliminary Notice of Furnishing',
          type: 'Preliminary Notice',
          due_timing: '30 days after first day of work',
          follow_up_timing: '30 days after last day of work',
          required: false,
          internal_notes: 'Only required if not contracted to GC; only send to surety if known. Certified mail to GC, regular mail to Surety.',
        },
        {
          doc_number: '7',
          name: 'Notice of Claim Under Bond',
          type: 'Bond Claim',
          due_timing: 'Highway projects: 60 days after last day of work OR Public work: 90 days after last day of work',
          follow_up_timing: '60 days after placement',
          required: false,
          internal_notes: 'Deadline depends on project type. RRR to Owner/GC, regular mail to Surety.',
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
          name: 'Claim of Lien',
          type: 'Mechanics Lien',
          due_timing: '90 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '1 year after recording',
          required: false,
          internal_notes: 'Must be mailed within 15 days of recording. Restricted mail to Owner/Registered Agent.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Claim of Lien',
          type: 'Release',
          due_timing: 'Must release when lien has been satisfied',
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
        name: 'Notice of Furnishing',
        type: 'Preliminary Notice',
        due_timing: '20 days after first day of work',
        follow_up_timing: '60 days after last day of work',
        required: false,
        internal_notes: 'Required to preserve lien rights. Certified mail to Owner/GC.',
      },
      {
        doc_number: '1',
        name: 'Claim of Lien',
        type: 'Mechanics Lien',
        due_timing: '90 days after last day of work',
        follow_up_timing: '60 days after placement',
        enforcement_timing: '1 year after recording',
        required: false,
        internal_notes: 'Must be mailed within 15 days of recording. Restricted mail to Owner/Registered Agent.',
      },
      {
        doc_number: 'REL',
        name: 'Release of Claim of Lien',
        type: 'Release',
        due_timing: 'Must release when lien has been satisfied',
        required: false,
        internal_notes: 'Regular mail to all parties.',
      },
    ],
    noRights: false,
  };
}

export function getMassachusettsDocuments(projectType, soldTo) {
  if (projectType === 'public') {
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

    if (soldTo === 'gc') {
      return {
        documents: [
          {
            doc_number: '6SN',
            name: 'Preliminary Notice of Furnishing',
            type: 'Preliminary Notice',
            due_timing: 'No statutory deadline',
            follow_up_timing: '30 days after last day of work',
            required: false,
            internal_notes: 'Generic optional notice. Regular mail to all parties.',
          },
          {
            doc_number: '7',
            name: 'Notice of Claim Under Payment Bond',
            type: 'Bond Claim',
            due_timing: 'No statutory deadline',
            follow_up_timing: '60 days after placement',
            required: false,
            internal_notes: 'Not required if contracted with GC. Certified mail to GC, regular mail to Surety/Owner.',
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
          name: 'Notice of Identification',
          type: 'Preliminary Notice',
          due_timing: '20 days after contract date',
          follow_up_timing: '35 days after last day of work',
          required: false,
          internal_notes: 'Deadline based on when order was placed/received. Certified mail to GC.',
        },
        {
          doc_number: '7',
          name: 'Notice of Claim Under Payment Bond',
          type: 'Bond Claim',
          due_timing: '65 days after last day of work',
          follow_up_timing: '60 days after placement',
          required: false,
          internal_notes: 'Required if not contracted with GC. Certified mail to GC, regular mail to Surety/Owner.',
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
          follow_up_timing: '30 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '4',
          name: 'Notice of Contract',
          type: 'Recorded Notice',
          due_timing: '60 days after Notice of Substantial Completion OR 90 days after Notice of Termination OR 90 days after last day of work',
          follow_up_timing: '7 days after mailing',
          required: false,
          internal_notes: 'Must be filed after contract is executed and no later than the earliest of the dates outlined. Service satisfied once mailed. Certified mail to Owner.',
        },
        {
          doc_number: '1',
          name: 'Statement of Account',
          type: 'Mechanics Lien',
          due_timing: '90 days after Notice of Substantial Completion OR 120 days after Notice of Termination OR 120 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '90 days after filing',
          required: false,
          internal_notes: 'Can be filed 10 days after mailing #4. Must be filed with copy of #4 and invoices. Must be recorded no later than earliest of dates outlined. Certified mail to Owner.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Statement of Account',
          type: 'Release',
          due_timing: 'Release upon satisfaction of lien',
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
          follow_up_timing: '30 days after last day of work',
          required: false,
          internal_notes: 'Generic optional notice. Regular mail to all parties.',
        },
        {
          doc_number: '4',
          name: 'Notice of Subcontract',
          type: 'Recorded Notice',
          due_timing: '60 days after Notice of Substantial Completion OR 90 days after Notice of Termination OR 90 days after last day of work',
          follow_up_timing: '7 days after mailing',
          required: false,
          internal_notes: 'Must be filed after contract is executed and no later than the earliest of the dates outlined. Service satisfied once mailed. RRR to Owner.',
        },
        {
          doc_number: '1',
          name: 'Statement of Account',
          type: 'Mechanics Lien',
          due_timing: '90 days after Notice of Substantial Completion OR 120 days after Notice of Termination OR 120 days after last day of work',
          follow_up_timing: '60 days after placement',
          enforcement_timing: '90 days after filing',
          required: false,
          internal_notes: 'Can be filed 10 days after mailing #4. Must be filed with copy of #4 and invoices. Must be recorded no later than earliest of dates outlined. Certified mail to Owner.',
        },
        {
          doc_number: 'REL',
          name: 'Release of Statement of Account',
          type: 'Release',
          due_timing: 'Release upon satisfaction of lien',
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
        doc_number: '3',
        name: 'Notice of Identification',
        type: 'Preliminary Notice',
        due_timing: '30 days after first day of work',
        follow_up_timing: '30 days after last day of work',
        required: false,
        internal_notes: 'Only required if not contracted with GC. RRR to GC.',
      },
      {
        doc_number: '4',
        name: 'Notice of Subcontract',
        type: 'Recorded Notice',
        due_timing: '60 days after Notice of Substantial Completion OR 90 days after Notice of Termination OR 90 days after last day of work',
        follow_up_timing: '7 days after mailing',
        required: false,
        internal_notes: 'Must be filed after contract is executed and no later than the earliest of the dates outlined. Service satisfied once mailed. RRR to Owner.',
      },
      {
        doc_number: '1',
        name: 'Statement of Account',
        type: 'Mechanics Lien',
        due_timing: '90 days after Notice of Substantial Completion OR 120 days after Notice of Termination OR 120 days after last day of work',
        follow_up_timing: '60 days after placement',
        enforcement_timing: '90 days after filing',
        required: false,
        internal_notes: 'Can be filed 10 days after mailing #4. Must be filed with copy of #4 and invoices. Must be recorded no later than earliest of dates outlined. Certified mail to Owner.',
      },
      {
        doc_number: 'REL',
        name: 'Release of Statement of Account',
        type: 'Release',
        due_timing: 'Release upon satisfaction of lien',
        required: false,
        internal_notes: 'Regular mail to all parties.',
      },
    ],
    noRights: false,
  };
}