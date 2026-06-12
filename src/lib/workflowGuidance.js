/**
 * Workflow Guidance Engine
 * Returns role + status specific task instructions, steps, blockers, and state notes.
 */

// State-specific guidance injected contextually into the working file
const STATE_GUIDANCE = {
  CA: {
    in_research: 'CA requires Preliminary Notice within 20 days of first furnishing. Confirm NOC recording date if applicable. Identify all parties in the payment chain.',
    in_compliance: 'CA Mechanics Lien must be recorded within 90 days of completion. Verify last furnishing date. Claimant must serve lien on owner within 20 days of recording.',
    compliance_post_signature: 'CA requires the lien claimant to have a valid contractor\'s license if applicable. Confirm notarization is complete before recording.',
  },
  FL: {
    in_research: 'FL requires Notice to Owner (NTO) served before or within 45 days of first furnishing for sub-tier claimants. Identify all required parties and verify service addresses.',
    in_compliance: 'FL Claim of Lien must be recorded within 90 days of last furnishing. All parties must be properly identified. Verify service of lien on owner within 15 days of recording.',
    compliance_post_signature: 'FL lien must be served on owner within 15 days of recording. Plan service method before submitting for recording.',
  },
  TX: {
    in_research: 'TX has month-specific notice deadlines on the 2nd and 15th. Confirm first furnishing date, project tier (GC vs Sub vs Sub-sub), and which monthly notices have been sent.',
    in_compliance: 'TX lien perfection deadlines depend on party tier and project type. Sub-tier claimants must perfect lien by 15th day of 3rd month after each month of furnishing. Verify all monthly notices were sent.',
    compliance_post_signature: 'TX Affidavit of Lien must be filed with the county clerk. Verify county and property details are accurate on the document.',
  },
  NY: {
    in_research: 'NY Notice of Furnishing required within 5 days of first furnishing on public jobs. For private jobs, confirm lien filing deadline based on last furnishing date. Verify owner and property info.',
    in_compliance: 'NY Mechanics Lien filing deadline varies by project type. Private: 8 months after last work; single-family: 4 months. Verify improvement type and confirm proper county filing.',
  },
  WA: {
    in_research: 'WA requires Notice to Owner within 60 days of first furnishing for sub-tier claimants. Confirm whether claimant qualifies for the exception. Verify owner address for service.',
    in_compliance: 'WA lien claim must be filed within 90 days of substantial completion or last furnishing. Notice of Claim of Lien must be served on owner within 14 days of recording.',
  },
  AZ: {
    in_research: 'AZ requires Preliminary 20-day Notice for most claimants. Confirm furnishing start date and ensure notice was sent within 20 days of first furnishing.',
    in_compliance: 'AZ Mechanic\'s and Materialman\'s Lien must be recorded within 120 days of project completion for original contractors, 60 days for others.',
  },
  GA: {
    in_research: 'GA requires Notice of Commencement if value exceeds $2,500. Verify whether NOC was filed and identify all materialmen and subcontractors.',
    in_compliance: 'GA Claim of Lien must be filed within 90 days of last furnishing. Claimant must serve a copy on the property owner within 2 business days of filing.',
  },
  NC: {
    in_research: 'NC requires Notice of Contract if project is over $30,000 for first-tier subs. Confirm whether Notice to Lien Agent applies and identify lien agent if designated.',
    in_compliance: 'NC Claim of Lien on Real Property must be filed within 120 days of last furnishing. Verify lien agent notice was provided if required.',
  },
  OH: {
    in_research: 'OH requires Notice of Furnishing within 21 days of first furnishing for sub-tier claimants. Confirm whether project has a Notice of Commencement on file.',
    in_compliance: 'OH Mechanics Lien must be filed within 75 days of last work/furnishing. Verify proper county filing and confirm affidavit requirements.',
  },
  CO: {
    in_research: 'CO requires Notice of Intent to Lien served on owner at least 10 days before filing. Verify furnishing dates and identify owner address for service.',
    in_compliance: 'CO Statement of Mechanics Lien must be filed within 4 months of last furnishing. Serve on owner at least 10 days before filing.',
  },
};

export function getStateGuidance(state, status) {
  return STATE_GUIDANCE[state]?.[status] || null;
}

function deriveBlockers(project, status) {
  const blockers = [];
  if (!project.state) blockers.push('Project state is required — update the project before proceeding');
  if (!project.address) blockers.push('Jobsite address is missing — required for all document preparation');
  if (['in_compliance', 'compliance_post_signature', 'submitted_for_recording'].includes(status)) {
    if (!project.county) blockers.push('County not set — required for county recorder lookup and recording submission');
  }
  if (['compliance_post_signature', 'submitted_for_recording'].includes(status)) {
    if (!project.recording_method) blockers.push('Recording method not selected — choose Mail to County, Simplifile, or eFile before proceeding');
  }
  return blockers;
}

// Per-document-type mailing requirements
const DOC_MAILING_REQUIREMENTS = {
  preliminary_notice: [
    'Send via Certified Mail (return receipt recommended)',
    'Required recipients: Owner, General Contractor, Lender (if applicable)',
    'Keep certified mail receipt as proof of service',
  ],
  notice_to_owner_prior: [
    'Send via Certified Mail AND First Class Mail',
    'Required recipients: Owner, Reputed Owner',
    'Retain both the certified mail receipt and proof of first class mailing',
  ],
  notice_unpaid_balance: [
    'Send via Certified Mail — return receipt required',
    'Required recipients: Owner, General Contractor',
    'Document must be served before filing a lien',
  ],
  notice_nonpayment: [
    'Send via Certified Mail — return receipt required',
    'Required recipients: General Contractor, Surety (bond holder)',
    'Must be served within required statutory window',
  ],
  bond_prelim: [
    'Send via Certified Mail to the Surety and General Contractor',
    'Keep certified mail receipt as proof of service',
    'Verify surety contact address from bond documents',
  ],
  bond_claim: [
    'Send via Certified Mail — return receipt required',
    'Required recipients: Surety, General Contractor',
    'Strict deadline — confirm statutory window before mailing',
  ],
  claim_of_lien: [
    'Original lien must be recorded at the County Recorder office',
    'After recording, serve a copy on Owner within required timeframe (FL: 15 days)',
    'Send service copy via Certified Mail — retain proof of recording and service',
  ],
  lien_release: [
    'Deliver executed release to the party who requested it (Owner or GC)',
    'Certified Mail recommended for documentation purposes',
    'Ensure release is fully signed and notarized before mailing',
  ],
};

export function getWorkflowGuidance(status, role, project, documents = []) {
  const blockers = deriveBlockers(project, status);
  const stateNote = getStateGuidance(project?.state, status);
  const tag = project?.crm_review_tag;
  const rm = project?.recording_method;

  const tagTitle = {
    escalation: 'Escalation — Researcher Needs Guidance',
    compliance_review: 'Compliance Review — Your Input Needed',
    client_review_request: 'Client Review Request — Action Required',
  }[tag] || 'File Requires Your Review';

  const tagDesc = {
    escalation: 'A researcher has escalated this file and cannot proceed without CRM guidance. Review the escalation reason in the Activity Log and determine the resolution path.',
    compliance_review: 'Compliance has flagged a question requiring your review before they can proceed. Review the issue and provide direction.',
    client_review_request: 'The client has submitted a question or concern that requires your attention before the file can move forward.',
  }[tag] || 'Review the reason for escalation in the Activity Log and determine next steps.';

  const recordingMethodSteps = {
    mail_to_county: [
      '⚠ MAIL TO COUNTY: Prepare original signed documents (originals may be required)',
      'Check County Library for cover sheet requirements for this county',
      'Confirm exact mailing address for the county recorder office',
      'Calculate and include required recording fees (check or money order)',
      'Send via certified/trackable mail — save tracking number',
    ],
    simplifile: [
      'Log in to Simplifile and create a new submission',
      'Upload signed documents in the required format (PDF)',
      'Enter required document metadata (grantor, grantee, legal description)',
      'Confirm recording fees and submit — save confirmation number',
    ],
    efile: [
      'Log in to the county eFile portal',
      'Upload signed documents and enter required metadata',
      'Confirm fees and submit — note the submission confirmation number',
    ],
  }[rm] || ['Select recording method before preparing submission'];

  const guidanceMap = {
    in_research: {
      researcher: {
        title: 'Research Assignment — Your Active File',
        description: 'You are responsible for completing research on this file. Work through the steps below before marking complete. Do not mark complete if any steps are outstanding.',
        steps: [
          'Open the Overview tab — review all project details for accuracy',
          'Open the Jobsite tab — confirm address, city, state, county, and parcel numbers',
          'Open the People & Parties tab — add all required parties: Owner, General Contractor, Subcontractor (your client)',
          'Confirm state-specific document pathway (Preliminary Notice, Mechanics Lien, Bond Claim, etc.) based on state rules',
          'Open the Compliance tab — review applicable documents and deadline windows for this state',
          'Verify contract date, start date, and last furnishing date are entered if known',
          'If any research question requires CRM guidance, click "Request CRM Review" before marking complete — do not guess',
        ],
        blockers,
        stateNote,
        canComplete: blockers.length === 0,
        nextAction: 'Mark Complete → Submits to CRM for approval before routing forward',
        completeLabel: 'Submit for CRM Review',
      },
      crm: {
        title: 'CRM View — File In Research',
        description: 'This file is assigned to a researcher. You can approve research directly, reassign, or send back if needed. Monitor SLA.',
        steps: [
          'Verify the assigned researcher is actively working this file',
          'Check that parties, address, state, and document pathway are correctly identified',
          'Approve and route forward, or return to researcher if corrections are needed',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Approve Research → Routes to Compliance or Client Document Creation',
        completeLabel: 'Approve Research',
      },
      admin: {
        title: 'Admin View — File In Research',
        description: 'File is in the research queue. Assigned researcher should complete within 2 business days.',
        steps: ['Monitor SLA and researcher assignment', 'Reassign in Assignment Center if SLA is breached or researcher is overloaded'],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Override or reassign as needed',
        completeLabel: 'Admin Override',
      },
    },

    pending_crm_review: {
      crm: {
        title: 'CRM Review — Accuracy Check & Approval',
        description: 'Review research findings and all compliance documents for accuracy and completeness before client can generate documents. Approve both sections before marking file as Compliant & Ready.',
        steps: [
          'STEP 1: REVIEW RESEARCH — Open the Agency tab to view research findings, jobsite verification, and all research attachments',
          'Verify all research data is accurate and complete (parties, dates, address, county, parcel info)',
          'If research needs corrections: add a note explaining the issue and send back to research for updates',
          'Once research is correct: manually approve the research section',
          'STEP 2: REVIEW COMPLIANCE — Open the Compliance tab to review all applicable documents',
          'Check each document for missing information or placeholders that need to be filled in',
          'For any document with missing info: click into the document to enter the missing data yourself at this time',
          'If critical information cannot be obtained: add a note and send back to research',
          'Once all documents are complete and accurate: manually approve the compliance section',
          'STEP 3: MARK COMPLIANT — Once both research AND compliance sections are approved, mark the file as Compliant & Ready for Client Processing',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Approve Research → Approve Compliance → Mark Compliant & Ready',
        completeLabel: 'Mark Compliant & Ready',
      },
      admin: {
        title: 'CRM Review Queue — Monitoring',
        description: 'File is pending CRM response. SLA: 1 business day. If CRM is unresponsive, reassign or override.',
        steps: [
          'Verify CRM has been notified',
          'If SLA breached, reassign in Assignment Center or override route directly',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Admin Override Route',
        completeLabel: 'Override Route',
      },
    },

    client_document_creation: {
      crm: {
        title: 'Client Document Ready — Action Required Today',
        description: 'Documents are ready to be prepared and distributed to the client. Complete within 1 business day.',
        steps: [
          'Open the Documents tab — verify all document drafts are finalized and accurate',
          'Prepare the client package with clear signing and notarization instructions',
          'Send documents to the client via your standard communication method',
          'Instruct client: print, sign, notarize if required, return within 7 business days',
          'Note: if no client action within 3 business days, send a follow-up reminder',
          'Note: if no client action within 7 business days, partial billing rule activates',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Move to Ready to Mail once documents are sent',
        completeLabel: 'Mark Ready to Mail',
      },
      compliance: {
        title: 'Compliance — Client Document Preparation',
        description: 'Prepare compliance documents for client distribution.',
        steps: [
          'Finalize and review compliance document for accuracy',
          'Confirm state-specific requirements are reflected in the document',
          'Route to CRM for client distribution once ready',
        ],
        blockers,
        stateNote,
        canComplete: blockers.length === 0,
        nextAction: 'Route to Mailing Queue or Pending Client Review',
        completeLabel: 'Route Forward',
      },
    },

    ready_to_mail: {
      crm: (() => {
        // Identify queued mailing documents for this project
        const queuedDocs = documents.filter(d =>
          d.project_id === project.id &&
          d.status === 'ready' &&
          d.notes?.startsWith('Mailing:')
        );

        // Build doc-specific mailing requirements
        const docRequirements = queuedDocs.flatMap(doc => {
          const reqs = DOC_MAILING_REQUIREMENTS[doc.type] || ['Send via Certified Mail — retain proof of mailing'];
          return [`📄 ${doc.title || doc.type?.replace(/_/g, ' ')}:`, ...reqs.map(r => `   · ${r}`)];
        });

        return {
          title: 'Ready to Mail — Action Required',
          description: `${queuedDocs.length} document${queuedDocs.length !== 1 ? 's' : ''} queued for mailing. SLA: 1 business day. Process today.`,
          steps: [
            'Open the Mailing Queue — confirm the full document package is ready',
            'Verify all recipient names and mailing addresses are correct and current',
            ...(docRequirements.length > 0 ? ['── Document-Specific Mailing Requirements ──', ...docRequirements] : []),
            'Prepare envelopes and mailing packages per requirements above',
            'Record the mail date for each document when sent',
            'If certified or tracked mail: retain tracking numbers and receipts on file',
          ],
          blockers,
          stateNote,
          canComplete: true,
          nextAction: 'Mark each document as Mailed in the Mailing Queue → retain tracking receipts',
          completeLabel: 'Go to Mailing Queue',
        };
      })(),
    },

    in_compliance: {
      compliance: {
        title: 'Compliance Processing — Your Assignment',
        description: 'You are responsible for preparing this compliance document. Target: 2 business days. Review all requirements before preparing.',
        steps: [
          'Open the Compliance tab — review applicable documents and confirm document type',
          'Verify all required project fields: state, county, address, parties, dates',
          'Check the County Library for this county\'s recording requirements and any cover sheet needs',
          'Confirm whether notarization is required by the state and document type',
          'Prepare document package per state-specific rules',
          'Once document is ready, route to Pending Client Review for signature',
        ],
        blockers,
        stateNote,
        canComplete: blockers.length === 0,
        nextAction: 'Route to Pending Client Review → Client signs and returns document',
        completeLabel: 'Send for Client Review',
      },
      processing: {
        title: 'Processing — Compliance Document Prep',
        description: 'Prepare this compliance document for client signature.',
        steps: [
          'Verify document type, state, and county requirements',
          'Check county recording method and any special requirements',
          'Prepare and review document for accuracy',
          'Confirm notarization requirements',
          'Send to client for signature',
        ],
        blockers,
        stateNote,
        canComplete: blockers.length === 0,
        nextAction: 'Route to Pending Client Review',
        completeLabel: 'Send for Client Review',
      },
      admin: {
        title: 'Admin View — In Compliance',
        description: 'File is in compliance queue. SLA: 2 business days.',
        steps: ['Monitor compliance SLA', 'Escalate or reassign if breach is approaching'],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Admin Override Route',
        completeLabel: 'Override Route',
      },
    },

    pending_client_review: {
      compliance: {
        title: 'Waiting on Client — Monitor & Follow Up',
        description: 'Document has been sent to client for review and signature. Client has 7 business days. Monitor closely.',
        steps: [
          'Confirm client received the document (check email confirmation or delivery receipt)',
          'Day 3: Send follow-up reminder if no client response',
          'Day 7: Partial billing rule activates if no action — notify CRM',
          'When signed document is received: verify it is properly signed and notarized if required',
          'Move immediately to Post-Signature Review once signed documents are confirmed received',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Move to Post-Signature Review → Once signed docs are received and verified',
        completeLabel: 'Move to Post-Signature Review',
      },
      crm: {
        title: 'Client Review — Monitoring',
        description: 'Client has been sent documents. 7-day window active. Alert client if approaching deadline.',
        steps: [
          'Verify client has been notified and received document',
          'Follow up at day 3 if no response',
          'At day 7, partial billing rule activates — escalate to billing if needed',
        ],
        blockers,
        stateNote,
        canComplete: false,
        nextAction: 'Wait for client to sign and return documents',
        completeLabel: null,
      },
      admin: {
        title: 'Admin View — Pending Client Review',
        description: 'Monitoring client response. SLA: 7 business days before partial billing trigger.',
        steps: ['Monitor client response window', 'Flag at day 7 if no response'],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Admin Override',
        completeLabel: 'Admin Override',
      },
    },

    compliance_post_signature: {
      compliance: {
        title: 'Post-Signature Review — Prepare for Recording',
        description: 'Signed documents received. Review thoroughly and prepare for recording submission. SLA: 1 business day.',
        steps: [
          'Verify signed documents are complete — all signature lines executed',
          'Confirm notarization is present and properly completed if required by state/county',
          'Check County Library for this county\'s recording requirements and cover sheet',
          'Confirm recording method is set on the file (Mail to County, Simplifile, or eFile)',
          ...recordingMethodSteps,
          'Confirm recording fees have been verified',
          'Once all above are complete, submit for recording',
        ],
        blockers,
        stateNote,
        canComplete: blockers.length === 0,
        nextAction: 'Mark Submitted for Recording → Provide recording method and confirmation',
        completeLabel: 'Submit for Recording',
      },
      processing: {
        title: 'Post-Signature Review',
        description: 'Signed documents received. Verify and submit for recording.',
        steps: [
          'Verify signed/notarized documents',
          'Confirm recording method and required fees',
          ...recordingMethodSteps,
        ],
        blockers,
        stateNote,
        canComplete: blockers.length === 0,
        nextAction: 'Submit for Recording',
        completeLabel: 'Submit for Recording',
      },
    },

    submitted_for_recording: {
      compliance: {
        title: 'Submitted — Awaiting County Recording',
        description: 'Document has been submitted to the county for recording. Monitor status and record confirmation data when received. No internal SLA — this is external tracking.',
        steps: [
          rm === 'mail_to_county' ? 'Track USPS/courier delivery to county recorder using your tracking number' : null,
          rm === 'simplifile' ? 'Monitor Simplifile dashboard for county acceptance and recording status' : null,
          rm === 'efile' ? 'Monitor eFile portal for county acceptance and document number assignment' : null,
          !rm ? 'Confirm which submission channel was used and monitor accordingly' : null,
          'When recording confirmation is received: enter document/instrument number on the file',
          'Enter the official recording date',
          'Enter final recording fees paid',
          'Upload the recorded document or recording confirmation to the file',
          'Once all recording data is entered, mark as Recording Complete',
        ].filter(Boolean),
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Mark Recording Complete → Enter document number, date, and fees',
        completeLabel: 'Mark Recording Complete',
      },
      processing: {
        title: 'Submitted — Awaiting County',
        description: 'Monitor county processing and record confirmation when received.',
        steps: [
          'Monitor submission channel for county acceptance',
          'When confirmed: enter document number, date, and fees',
          'Upload recorded document proof',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Mark Recording Complete',
        completeLabel: 'Mark Recording Complete',
      },
    },

    recording_complete: {
      compliance: {
        title: 'Recording Complete — Final File Steps',
        description: 'Document has been officially recorded. Complete final documentation and close out this compliance stage.',
        steps: [
          'Confirm recording document/instrument number is entered on the file',
          'Confirm recording date is entered',
          'Confirm final recording fees paid are recorded',
          'Upload the recorded document (stamped copy from county) to the Documents tab',
          'Determine next step: if mailing is required, route to Mailing Queue; otherwise, mark Completed',
        ],
        blockers,
        stateNote,
        canComplete: true,
        nextAction: 'Route to Mailing Queue, or mark Completed if no further action required',
        completeLabel: 'Route to Mailing',
      },
    },
  };

  const statusGuidance = guidanceMap[status];
  if (!statusGuidance) return null;

  const roleMap = { master_admin: 'admin', processing: 'processing' };
  const effectiveRole = roleMap[role] || role;

  const roleGuidance = statusGuidance[effectiveRole]
    || statusGuidance['admin']
    || statusGuidance['compliance']
    || statusGuidance['crm']
    || null;

  if (!roleGuidance) return null;

  return {
    ...roleGuidance,
    blockers: [...(roleGuidance.blockers || [])],
    stateNote,
    canComplete: (roleGuidance.canComplete !== false) && blockers.length === 0,
  };
}