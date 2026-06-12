import React from 'react';
import { resolvePartyName, resolvePartyAddress } from './complianceRules';
import { format } from 'date-fns';

/**
 * Resolves a structured address block from a party record.
 */
function resolvePartyAddressBlock(party) {
  if (!party) return null;
  // Prefer structured Address records (new entity — uses street/street2)
  if (party.addresses && party.addresses.length > 0) {
    const addr =
      party.addresses.find(a => a.type === 'mailing' && (a.street || a.line1)) ||
      party.addresses.find(a => a.street || a.line1);
    if (addr) return {
      line1: addr.street || addr.line1 || '',
      line2: addr.street2 || addr.line2 || '',
      city: addr.city || '',
      state: addr.state || '',
      zip: addr.zip || '',
    };
  }
  // Fall back to flat address fields stored directly on the Party record
  if (party.address || party.city || party.state) {
    return {
      line1: party.address || '',
      line2: '',
      city: party.city || '',
      state: party.state || '',
      zip: party.zip || '',
    };
  }
  return null;
}

/**
 * Renders a party address block in document headers.
 */
function PartyHeaderBlock({ label, name, addrBlock, placeholder }) {
  const displayName = name || placeholder || '[Party Name]';
  return (
    <div>
      <p className="font-bold text-xs uppercase tracking-widest">{label}</p>
      <p className="font-bold mt-0.5">{displayName}</p>
      {addrBlock?.line1 && <p className="text-xs">{addrBlock.line1}</p>}
      {addrBlock?.line2 && <p className="text-xs">{addrBlock.line2}</p>}
      {(addrBlock?.city || addrBlock?.state || addrBlock?.zip) && (
        <p className="text-xs">
          {[addrBlock.city, addrBlock.state].filter(Boolean).join(', ')}{addrBlock.zip ? ` ${addrBlock.zip}` : ''}
        </p>
      )}
      {!addrBlock && <p className="text-xs text-gray-400 italic">[Address not on file]</p>}
    </div>
  );
}

/**
 * Builds the Alabama property description as a single continuous sentence.
 *
 * Format:
 *   {Jobsite Name}, {Address}, {Address2}, {City}, {State} {ZIP}; Parcel No. {Parcel}; {Legal}; {County} County, State of Alabama.
 *
 * Blank-field rules:
 *   - Jobsite address parts: only included if present
 *   - Parcel / Legal / County: if blank in preview mode, shown as "______" placeholder
 *     If blank and research has been approved (researchApproved=true), the section is omitted
 */
function buildALPropertyDescription(project, extraValues, researchApproved = false) {
  // Jobsite address parts — only include non-empty values
  const jobsiteParts = [
    project.name,
    project.address,
    project.address_line2,
    [project.city, project.state].filter(Boolean).join(', ') + (project.zip ? ` ${project.zip}` : ''),
  ].filter(Boolean);
  const jobsiteStr = jobsiteParts.join(', ');

  const parcel = project.parcel_numbers || project.parcel_number || extraValues.parcel_numbers || extraValues.parcel_number || null;
  const legal = project.legal_description || extraValues.legal_description || null;
  const county = project.county || extraValues.county || null;

  // Build each research segment — placeholder if missing, omit if approved+missing
  const parcelSegment = parcel
    ? `Parcel No. ${parcel}`
    : researchApproved ? null : 'Parcel No. ______';

  const legalSegment = legal
    ? legal
    : researchApproved ? null : '______';

  const countySegment = county
    ? `${county} County, State of Alabama`
    : researchApproved ? null : '______ County, State of Alabama';

  const segments = [
    jobsiteStr || '[Jobsite Address]',
    parcelSegment,
    legalSegment,
    countySegment,
  ].filter(s => s !== null);

  return segments.join('; ') + '.';
}

/**
 * Construction hierarchy order for header party display.
 * Parties are sorted by this order, then rendered in the document header.
 */
const ROLE_HIERARCHY = [
  { role: 'owner',              label: 'Owner' },
  { role: 'reputed_owner',      label: 'Reputed Owner' },
  { role: 'general_contractor', label: 'General Contractor' },
  { role: 'subcontractor',      label: 'Subcontractor' },
  { role: 'supplier',           label: 'Supplier' },
  { role: 'lender',             label: 'Construction Lender' },
  { role: 'surety',             label: 'Surety' },
  { role: 'other',              label: 'Other Party' },
];

/**
 * Builds header party blocks for ALL parties on the project,
 * sorted by construction hierarchy order.
 * Only includes parties that are actually present (no blank placeholders).
 */
function buildHeaderPartyBlocks(docId, resolvedParties) {
  if (!resolvedParties || resolvedParties.length === 0) return [];

  const blocks = [];

  for (const { role, label } of ROLE_HIERARCHY) {
    const matches = resolvedParties.filter(pp => pp.role_on_project === role);
    for (const pp of matches) {
      const party = pp.party || {};
      const name = resolvePartyName(party);
      if (!name) continue; // skip unnamed parties
      blocks.push({
        label,
        name,
        addrBlock: resolvePartyAddressBlock(party),
        placeholder: null,
      });
    }
  }

  return blocks;
}

/**
 * Shared helper: extract all common rendering variables from context.
 */
function buildRenderContext(doc, project, resolvedParties, extraValues, organization) {
  const ownerParty = resolvedParties?.find(pp => ['owner', 'reputed_owner'].includes(pp.role_on_project))?.party;
  const gcParty = resolvedParties?.find(pp => pp.role_on_project === 'general_contractor')?.party;
  const suretyParty = resolvedParties?.find(pp => pp.role_on_project === 'surety')?.party;
  // Debtor is the primary customer (who we sold to)
  const debtorParty = resolvedParties?.find(pp => pp.is_primary_customer)?.party;

  const ownerName = resolvePartyName(ownerParty) || extraValues.owner_name || '[Owner]';
  const gcName = resolvePartyName(gcParty) || extraValues.contractor_name || '[General Contractor]';
  const suretyName = resolvePartyName(suretyParty) || extraValues.surety_name || '[Surety]';

  const claimantName = organization?.name || extraValues.claimant_name || '[Your Business Name]';
  const orgStreet1 = organization?.address || '';
  const orgStreet2 = organization?.address_line2 || '';
  const orgCity = organization?.city || '';
  const orgState = organization?.state || '';
  const orgZip = organization?.zip || '';
  const orgPhone = organization?.phone || extraValues.claimant_phone || '';
  const orgCityLine = [orgCity, orgState].filter(Boolean).join(', ') + (orgZip ? ` ${orgZip}` : '');
  const claimantAddr = [orgStreet1, orgStreet2, orgCityLine].filter(Boolean).join(', ') || extraValues.claimant_address || '[Your Business Address]';
  const signatureDataUrl = organization?.signature_data_url || null;
  const laborAndMaterials = project.labor_and_materials || organization?.default_labor_and_materials || extraValues.labor_and_materials || '[Labor and/or Materials]';
  const jobsite = [project.address, project.city, project.state, project.zip].filter(Boolean).join(', ');
  const dated = format(new Date(), 'M/d/yyyy');
  const balanceDue = `$${Number(project.balance_due || 0).toLocaleString()}`;
  const bondNumber = extraValues.bond_number || '[Bond Number]';
  const headerPartyBlocks = buildHeaderPartyBlocks(doc.id, resolvedParties);

  return {
    ownerName, gcName, suretyName,
    claimantName, claimantAddr,
    orgStreet1, orgStreet2, orgCityLine, orgPhone,
    signatureDataUrl, laborAndMaterials, jobsite, dated,
    balanceDue, bondNumber, headerPartyBlocks,
  };
}

/**
 * Shared signature block used across all templates.
 */
function SignatureBlock({ claimantName, orgStreet1, orgStreet2, orgCityLine, orgPhone, signatureDataUrl, dated }) {
  return (
    <div className="mt-8 pt-4 border-t border-gray-300">
      <p className="text-xs mb-4">Dated: <strong>{dated}</strong></p>
      <div>
        <p className="text-xs text-gray-500 mb-1">By:</p>
        {signatureDataUrl ? (
          <img src={signatureDataUrl} alt="Authorized signature" className="h-14 object-contain mb-1" style={{ maxWidth: 260 }} />
        ) : (
          <div className="h-10 border-b border-gray-400 w-64 mb-1 flex items-end">
            <span className="text-[10px] text-amber-600 italic pb-0.5">⚠ No signature on file — configure in Company Profile</span>
          </div>
        )}
        <div className="mt-3 text-xs leading-relaxed space-y-0.5">
          <p className="font-semibold">{claimantName}</p>
          {orgStreet1 && <p>{orgStreet1}</p>}
          {orgStreet2 && <p>{orgStreet2}</p>}
          {orgCityLine && <p>{orgCityLine}</p>}
          {orgPhone && <p>{orgPhone}</p>}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// STATE-SPECIFIC TEMPLATE RENDERERS
// Each function receives (doc, project, resolvedParties, extraValues, organization)
// and returns JSX for that state's specific document.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Florida – preliminary_notice (FL3 Notice to Owner / Notice to Contractor)
 */
function renderFL_PreliminaryNotice(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-2">Notice to Owner / Notice to Contractor</div>
      <div className="text-center text-xs italic mb-4">(Florida Statute §713.06)</div>
      <div className="bg-yellow-50 border-2 border-yellow-400 p-3 text-xs leading-snug">
        <p className="font-bold text-yellow-800 mb-1">⚠ IMPORTANT NOTICE TO PROPERTY OWNER:</p>
        <p className="text-yellow-700">
          This notice is given to inform you of your rights under Florida law. Under Florida's Construction Lien Law (Sections 713.001–713.37, Florida Statutes), those who work on your property or provide materials and services and are not paid in full have a right to enforce their claim for payment against your property. This claim is known as a construction lien.
        </p>
      </div>
      <div className="space-y-3 pt-2">
        <p>
          NOTICE TO PROPERTY OWNER: <strong>{ctx.ownerName}</strong>
        </p>
        <p>
          You are hereby notified that <strong>{ctx.claimantName}</strong>, whose address is <strong>{ctx.claimantAddr}</strong>, has furnished or will furnish labor, services, or materials consisting of <strong>{ctx.laborAndMaterials}</strong> for improvements to the property located at <strong>{ctx.jobsite}</strong>.
        </p>
        <p>
          The contractor/lienor contracting directly with the owner is <strong>{ctx.gcName}</strong>. Pursuant to Florida Statute §713.06, this notice is required to preserve lien rights.
        </p>
        <p>
          As of the date of this notice, there is due and owing to <strong>{ctx.claimantName}</strong> the sum of <strong>{ctx.balanceDue}</strong>.
        </p>
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Florida – bond_prelim (FL6 Notice to Contractor / Public Bond Prelim)
 */
function renderFL_BondPrelim(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-4">Preliminary Notice of Furnishing (Public Bond)</div>
      <div className="text-center text-xs italic mb-4">(Florida Statute §255.05)</div>
      <div className="space-y-3 pt-2">
        <p>
          Please take notice that <strong>{ctx.claimantName}</strong>, whose address is <strong>{ctx.claimantAddr}</strong>, has furnished or will furnish labor and/or materials consisting of <strong>{ctx.laborAndMaterials}</strong> for improvements to the project located at <strong>{ctx.jobsite}</strong>.
        </p>
        {!extraValues?.bypassBondInfo && (
          <p>
            Bond No.: <strong>{ctx.bondNumber}</strong>. Surety: <strong>{ctx.suretyName}</strong>.
          </p>
        )}
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Florida – notice_nonpayment (FL7 Notice of Nonpayment)
 */
function renderFL_NoticeNonpayment(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-4">Notice of Nonpayment and Claim Under Bond</div>
      <div className="text-center text-xs italic mb-4">(Florida Statute §255.05)</div>
      <div className="space-y-3 pt-2">
        <p>
          Please take notice that <strong>{ctx.claimantName}</strong>, whose address is <strong>{ctx.claimantAddr}</strong>, has furnished labor and/or materials consisting of <strong>{ctx.laborAndMaterials}</strong> for the project located at <strong>{ctx.jobsite}</strong>, and has not been paid in full.
        </p>
        <p>
          The amount due and unpaid is <strong>{ctx.balanceDue}</strong>.
          {!extraValues?.bypassBondInfo && <> Bond No.: <strong>{ctx.bondNumber}</strong>. Surety: <strong>{ctx.suretyName}</strong>.</>}
        </p>
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Alabama – preliminary_notice (AL3SN Supplier/Preliminary Notice of Furnishing)
 */
function renderAL_PreliminaryNotice(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-2">Preliminary Notice of Furnishing</div>
      <div className="text-center text-xs italic mb-4">(Alabama Code §35-11-210 et seq.)</div>
      <div className="space-y-3 pt-2">
        <p>
          Please take notice that <strong>{ctx.claimantName}</strong>, whose mailing address is <strong>{ctx.claimantAddr}</strong>, has furnished or will furnish labor, services, or materials consisting of <strong>{ctx.laborAndMaterials}</strong> in connection with improvements to the property located at <strong>{ctx.jobsite}</strong>.
        </p>
        <p>
          This notice is provided to preserve the lien and payment rights of <strong>{ctx.claimantName}</strong> under Alabama law. The general contractor on the project is <strong>{ctx.gcName}</strong>.
        </p>
        {project.balance_due > 0 && (
          <p>As of the date of this notice, the amount due and owing is <strong>{ctx.balanceDue}</strong>.</p>
        )}
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Alabama – notice_to_owner_prior (AL3 Notice to Owner – Prior to Performance)
 */
function renderAL_NoticeToOwnerPrior(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);

  const ownerParty = resolvedParties?.find(pp => ['owner', 'reputed_owner'].includes(pp.role_on_project))?.party;
  const ownerAddrBlock = resolvePartyAddressBlock(ownerParty);

  // Debtors are the direct customer (GC or Sub)
  const primaryPP = resolvedParties?.find(pp => pp.is_primary_customer);
  const debtorParty = primaryPP?.party || resolvedParties?.find(pp => pp.role_on_project === 'general_contractor')?.party;
  const debtorName = resolvePartyName(debtorParty) || extraValues.contractor_name || '[Contractor / Subcontractor Name]';
  const debtorAddr = resolvePartyAddress(debtorParty) || extraValues.contractor_address || '[Contractor Address]';

  const lenderParty = resolvedParties?.find(pp => pp.role_on_project === 'lender')?.party;
  const lenderName = resolvePartyName(lenderParty) || null;

  const contractAmount = project.total_contract_value
    ? `$${Number(project.total_contract_value).toLocaleString()}`
    : extraValues.contract_amount || '[Contract Amount]';
  const creditTerms = project.credit_terms || extraValues.credit_terms || '________________';

  const propertyDescription = buildALPropertyDescription(project, extraValues);

  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800">
      {/* All project parties header */}
      <div className="border-b-2 border-gray-800 pb-4 mb-8 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>

      {/* Document title */}
      <div className="text-center mb-6">
        <p className="font-bold text-base">Notice to Owner – Prior to Performance</p>
        <p className="text-xs italic mt-1">(Ala. Code § 35-11-210)</p>
      </div>

      {/* Body */}
      <div className="space-y-4">
        <p>
          Take notice, that the undersigned is about to furnish{' '}
          <strong>{debtorName}{debtorAddr ? `, ${debtorAddr}` : ''}</strong>, your contractor or subcontractor,
          certain material for the construction, or for the repairing, altering or beautifying of a building or
          buildings, or improvement or improvements on the following described property:{' '}
          <strong>{propertyDescription}</strong>
        </p>

        <p>
          There will become due to the undersigned on account thereof, the price of said materials,
          for the payment of which the undersigned would have the right to claim a lien. The provided
          materials and their prices are as follows:{' '}
          <strong>{ctx.laborAndMaterials}</strong>, with an overall contract amount of{' '}
          <strong>{contractAmount}</strong>.
        </p>

        <p>
          The credit terms are as follows: <strong>{creditTerms}</strong>
        </p>

        <div className="mt-4 pt-3 border-t border-gray-200">
          <p className="font-bold text-xs uppercase tracking-wide">TO OWNER: PRESENT A COPY OF THIS NOTICE TO LENDER</p>
          {lenderName && (
            <p className="text-xs text-gray-600 mt-1">Lender on file: <strong>{lenderName}</strong></p>
          )}
        </div>
      </div>

      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Alabama – notice_unpaid_balance (AL2 Notice to Owner – Unpaid Balance)
 */
function renderAL_NoticeUnpaidBalance(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);

  const primaryPP = resolvedParties?.find(pp => pp.is_primary_customer);
  const debtorParty = primaryPP?.party || resolvedParties?.find(pp => pp.role_on_project === 'general_contractor')?.party;
  const debtorName = resolvePartyName(debtorParty) || extraValues.contractor_name || '[Contractor / Subcontractor Name]';
  const debtorAddr = resolvePartyAddress(debtorParty) || extraValues.contractor_address || '[Contractor Address]';

  const lenderParty = resolvedParties?.find(pp => pp.role_on_project === 'lender')?.party;
  const lenderName = resolvePartyName(lenderParty) || null;

  const propertyDescription = buildALPropertyDescription(project, extraValues);

  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800">
      {/* All project parties header */}
      <div className="border-b-2 border-gray-800 pb-4 mb-8 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>

      {/* Document title */}
      <div className="text-center mb-6">
        <p className="font-bold text-base">Notice to Owner – Unpaid Balance</p>
        <p className="text-xs italic mt-1">(Ala. Code § 35-11-210)</p>
      </div>

      {/* Body */}
      <div className="space-y-4">
        <p>
          Take notice, that the undersigned has or will furnish to{' '}
          <strong>{debtorName}{debtorAddr ? `, ${debtorAddr}` : ''}</strong>, your contractor or
          subcontractor, certain material for the construction, or for the repairing, altering or
          beautifying of a building or buildings, or improvement or improvements consisting of{' '}
          <strong>{ctx.laborAndMaterials}</strong>, all related materials and/or labor, on the
          following described property:{' '}
          <strong>{propertyDescription}</strong>
        </p>

        <p>
          There will become due to the undersigned on account thereof, the price of said labor,
          materials, or equipment, for the payment of which the undersigned would have the right to
          claim a lien.
        </p>

        <p>
          The amount due claimant is <strong>{ctx.balanceDue}</strong>.
        </p>

        <p>
          PLEASE TAKE FURTHER NOTICE that upon receipt of this notice, any unpaid balance in the
          hands of the owner, property owner, or their agent which is otherwise due and owing to the
          contractor or subcontractor named above shall be held subject to the claim of the
          undersigned to the extent of <strong>{ctx.balanceDue}</strong>.
        </p>

        <div className="mt-4 pt-3 border-t border-gray-200">
          <p className="font-bold text-xs uppercase tracking-wide">TO OWNER: PRESENT A COPY OF THIS NOTICE TO LENDER</p>
          {lenderName && (
            <p className="text-xs text-gray-600 mt-1">Lender on file: <strong>{lenderName}</strong></p>
          )}
        </div>
      </div>

      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Alabama – bond_claim (AL7 Notice of Claim Under Bond) — NO bond info version
 * Used when user proceeds without bond info.
 */
function renderAL_BondClaim_NoBondInfo(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-4">Notice of Claim Under Payment Bond</div>
      <div className="text-center text-xs italic mb-4">(Alabama Code §39-1-1 et seq.)</div>
      <div className="space-y-3 pt-2">
        <p>
          Please take notice that <strong>{ctx.claimantName}</strong>, whose address is <strong>{ctx.claimantAddr}</strong>, has furnished labor and/or materials consisting of <strong>{ctx.laborAndMaterials}</strong> for the public works project located at <strong>{ctx.jobsite}</strong>, and has not been paid in full.
        </p>
        <p>
          The amount due and unpaid to <strong>{ctx.claimantName}</strong> is <strong>{ctx.balanceDue}</strong>.
        </p>
        <p>
          This notice is provided pursuant to Alabama Code §39-1-1 to preserve the right to make a claim on the payment bond.
        </p>
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Alabama – bond_claim (AL7 Notice of Claim Under Bond)
 */
function renderAL_BondClaim(doc, project, resolvedParties, extraValues, organization) {
  if (extraValues?.bypassBondInfo) {
    return renderAL_BondClaim_NoBondInfo(doc, project, resolvedParties, extraValues, organization);
  }
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-4">Notice of Claim Under Payment Bond</div>
      <div className="text-center text-xs italic mb-4">(Alabama Code §39-1-1 et seq.)</div>
      <div className="space-y-3 pt-2">
        <p>
          Please take notice that <strong>{ctx.claimantName}</strong>, whose address is <strong>{ctx.claimantAddr}</strong>, has furnished labor and/or materials consisting of <strong>{ctx.laborAndMaterials}</strong> for the public works project located at <strong>{ctx.jobsite}</strong>, and has not been paid in full.
        </p>
        <p>
          The amount due and unpaid to <strong>{ctx.claimantName}</strong> is <strong>{ctx.balanceDue}</strong>.
        </p>
        {!extraValues?.bypassBondInfo && (
          <p>
            Bond No.: <strong>{ctx.bondNumber}</strong>. Surety: <strong>{ctx.suretyName}</strong>. General Contractor: <strong>{ctx.gcName}</strong>.
          </p>
        )}
        <p>
          This notice is provided pursuant to Alabama Code §39-1-1 to preserve the right to make a claim on the payment bond.
        </p>
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Alabama – claim_of_lien (AL1 Statement of Lien / Mechanics Lien)
 */
function renderAL_ClaimOfLien(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);

  const primaryPP = resolvedParties?.find(pp => pp.is_primary_customer);
  const debtorParty = primaryPP?.party || resolvedParties?.find(pp => pp.role_on_project === 'general_contractor')?.party;
  const debtorName = resolvePartyName(debtorParty) || extraValues.contractor_name || '[Contractor / Subcontractor Name]';
  const debtorAddr = resolvePartyAddress(debtorParty) || extraValues.contractor_address || '[Contractor Address]';

  const propertyDescription = buildALPropertyDescription(project, extraValues);

  const lastFurnishingDate = project.last_furnishing_date
    ? format(new Date(project.last_furnishing_date), 'MMMM d, yyyy')
    : extraValues.last_furnishing_date || '________________';

  const contractDate = project.contract_date
    ? format(new Date(project.contract_date), 'MMMM d, yyyy')
    : extraValues.contract_date || '________________';

  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800">
      {/* Document title */}
      <div className="text-center mb-6">
        <p className="font-bold text-base">Statement of Lien</p>
        <p className="text-xs italic mt-1">(Ala. Code § 35-11-213)</p>
      </div>

      {/* Body */}
      <div className="space-y-4">
        <p>
          The undersigned, <strong>{ctx.claimantName}</strong>, whose address is <strong>{ctx.claimantAddr}</strong>,
          claims a lien upon the property hereinafter described for labor, materials, or both, furnished
          for the improvement of said property, the description of which is as follows:
        </p>

        <p>
          <strong>{propertyDescription}</strong>
        </p>

        <p>
          Said labor and/or materials consist of: <strong>{ctx.laborAndMaterials}</strong>.
        </p>

        <p>
          Said labor and/or materials were furnished to <strong>{debtorName}</strong>
          {debtorAddr && debtorAddr !== '[Contractor Address]' ? `, ${debtorAddr}` : ''},
          as contractor or subcontractor on said property.
        </p>

        <p>
          The contract for furnishing said labor and/or materials was entered into on
          <strong> {contractDate}</strong>. The last item of labor and/or materials was furnished on
          <strong> {lastFurnishingDate}</strong>.
        </p>

        <p>
          The amount claimed as due and unpaid is <strong>{ctx.balanceDue}</strong>.
        </p>

        <p>
          The name of the owner or reputed owner of the property is <strong>{ctx.ownerName}</strong>.
        </p>
      </div>

      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Generic #6SN Supplier Notice – Public Preliminary Notice
 * Used on public projects where state has no required public preliminary notice.
 */
function renderGeneric_SupplierNotice(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);

  // Debtor is the party we sold to (primary customer)
  const primaryPP = resolvedParties?.find(pp => pp.is_primary_customer);
  const debtorParty = primaryPP?.party || {};
  const debtorName = resolvePartyName(debtorParty) || extraValues.debtor_name || '[Contractor/Subcontractor Name]';
  const debtorAddr = resolvePartyAddress(debtorParty) || extraValues.debtor_address || '[Contractor Address]';

  const propertySection = [
    project.name,
    project.address,
    project.address_line2,
    [project.city, project.state].filter(Boolean).join(', ') + (project.zip ? ` ${project.zip}` : ''),
    project.parcel_number ? `Parcel No. ${project.parcel_number}` : null,
    project.legal_description || null,
    project.county ? `${project.county} County` : null,
    project.state ? `State of ${project.state}` : null,
  ].filter(Boolean).join('; ') + '.';

  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-4">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>

      <div className="text-center mb-6">
        <p className="font-bold text-base">PRELIMINARY NOTICE OF FURNISHING – PUBLIC WORK</p>
      </div>

      <div className="space-y-4">
        <p>
          Please be advised that <strong>{ctx.claimantName}</strong> {ctx.claimantAddr && <>, whose address is <strong>{ctx.claimantAddr}</strong></>}, is furnishing/has furnished materials and labor consisting of <strong>{ctx.laborAndMaterials}</strong> to <strong>{debtorName}{debtorAddr ? `, ${debtorAddr}` : ''}</strong>, Contractor/Subcontractor, for the erection, improvement, alteration, repair or removal of the building or structure commonly known as:
        </p>

        <p>
          <strong>{propertySection}</strong>
        </p>

        <p>
          said property being owned by <strong>{ctx.ownerName}</strong>.
        </p>
      </div>

      <SignatureBlock {...ctx} />
    </div>
  );
}

/**
 * Generic / multi-state preliminary notice template.
 * Used for states where the structure is similar (NTO/prelim notice) but no bespoke template exists.
 */
function renderGeneric_PreliminaryNotice(doc, project, resolvedParties, extraValues, organization) {
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);
  const stateCode = project?.state?.toUpperCase() || '';
  return (
    <div className="bg-white p-12 text-sm leading-relaxed text-gray-800 space-y-3">
      <div className="border-b-2 border-gray-800 pb-4 mb-6 space-y-4">
        {ctx.headerPartyBlocks?.length > 0
          ? ctx.headerPartyBlocks.map((b, i) => <PartyHeaderBlock key={i} {...b} />)
          : <p className="text-xs text-gray-400 italic">[No parties entered on project]</p>
        }
      </div>
      <div className="text-center font-bold uppercase text-base mb-2">{doc.title}</div>
      <div className="text-center text-xs italic mb-4">{doc.subtitle || doc.code}</div>
      <div className="space-y-3 pt-2">
        <p>
          Please take notice that <strong>{ctx.claimantName}</strong>, whose mailing address is <strong>{ctx.claimantAddr}</strong>, has furnished or will furnish labor, services, or materials consisting of <strong>{ctx.laborAndMaterials}</strong> in connection with improvements to the property located at <strong>{ctx.jobsite}</strong>.
        </p>
        <p>
          The general contractor on the project is <strong>{ctx.gcName}</strong>. This notice is provided to preserve the lien and payment rights of <strong>{ctx.claimantName}</strong> under {stateCode} law.
        </p>
        {project.balance_due > 0 && (
          <p>As of the date of this notice, the amount due and owing is <strong>{ctx.balanceDue}</strong>.</p>
        )}
      </div>
      <SignatureBlock {...ctx} />
    </div>
  );
}



// ─────────────────────────────────────────────────────────────────────────────
// TEMPLATE DISPATCH MAP
// Key format: "STATE_CODE:doc_id"
// STATE_CODE is normalized to uppercase 2-letter abbreviation.
// ─────────────────────────────────────────────────────────────────────────────

const STATE_ABBREVS = {
  ALABAMA: 'AL', ALASKA: 'AK', ARIZONA: 'AZ', ARKANSAS: 'AR', CALIFORNIA: 'CA',
  COLORADO: 'CO', CONNECTICUT: 'CT', DELAWARE: 'DE', FLORIDA: 'FL', GEORGIA: 'GA',
  HAWAII: 'HI', IDAHO: 'ID', ILLINOIS: 'IL', INDIANA: 'IN', IOWA: 'IA',
  KANSAS: 'KS', KENTUCKY: 'KY', LOUISIANA: 'LA', MAINE: 'ME', MARYLAND: 'MD',
  MASSACHUSETTS: 'MA', MICHIGAN: 'MI', MINNESOTA: 'MN', MISSISSIPPI: 'MS', MISSOURI: 'MO',
  MONTANA: 'MT', NEBRASKA: 'NE', NEVADA: 'NV', 'NEW HAMPSHIRE': 'NH', 'NEW JERSEY': 'NJ',
  'NEW MEXICO': 'NM', 'NEW YORK': 'NY', 'NORTH CAROLINA': 'NC', 'NORTH DAKOTA': 'ND',
  OHIO: 'OH', OKLAHOMA: 'OK', OREGON: 'OR', PENNSYLVANIA: 'PA', 'RHODE ISLAND': 'RI',
  'SOUTH CAROLINA': 'SC', 'SOUTH DAKOTA': 'SD', TENNESSEE: 'TN', TEXAS: 'TX',
  UTAH: 'UT', VERMONT: 'VT', VIRGINIA: 'VA', WASHINGTON: 'WA', 'WEST VIRGINIA': 'WV',
  WISCONSIN: 'WI', WYOMING: 'WY',
};

function normalizeStateCode(stateRaw) {
  if (!stateRaw) return '';
  const upper = stateRaw.trim().toUpperCase();
  // Already a 2-letter code
  if (upper.length === 2) return upper;
  // Full state name
  return STATE_ABBREVS[upper] || upper.slice(0, 2);
}

const TEMPLATE_MAP = {
  // ── Florida ──
  'FL:preliminary_notice': renderFL_PreliminaryNotice,
  'FL:bond_prelim':        renderFL_BondPrelim,
  'FL:notice_nonpayment':  renderFL_NoticeNonpayment,

  // ── Alabama ──
  'AL:preliminary_notice':      renderAL_PreliminaryNotice,
  'AL:notice_to_owner_prior':   renderAL_NoticeToOwnerPrior,
  'AL:notice_unpaid_balance':   renderAL_NoticeUnpaidBalance,
  'AL:bond_claim':              renderAL_BondClaim,
  'AL:claim_of_lien':           renderAL_ClaimOfLien,

  // ── Generic #6SN Supplier Notice (all states with public projects and no required prelim) ──
  ...Object.fromEntries([
    'FL','AL','AR','CT','DE','GA','ID','IL','IA','KY','ME','MD','MA','MI','MN'
  ].map(s => [`${s}:supplier_notice`, renderGeneric_SupplierNotice])),

  // ── States using the generic prelim notice template (3SN) ──
  ...Object.fromEntries([
    'AR','CT','DE','GA','ID','IL','IA','KY','ME','MD','MA','MI','MN'
  ].map(s => [`${s}:3sn`, renderGeneric_PreliminaryNotice])),


};

/**
 * Returns true if a built-in code renderer exists for a given state + doc dispatch key.
 * Used by the template library to show "Built-in Template" status.
 */
export function hasBuiltInRenderer(stateCode, docDispatchId) {
  const key = `${stateCode?.toUpperCase()}:${docDispatchId}`;
  return !!TEMPLATE_MAP[key];
}

/**
 * Returns a Set of all dispatch keys that have built-in renderers.
 */
export function getBuiltInRendererKeys() {
  return new Set(Object.keys(TEMPLATE_MAP));
}

/**
 * Main entry point — dispatches to the correct state + doc type template.
 * Falls back to "State template not yet available" if no match.
 */
export function renderDocumentTemplate(doc, project, resolvedParties, extraValues = {}, organization = null) {
  const stateCode = normalizeStateCode(project?.state);
  const dispatchKey = `${stateCode}:${doc.id}`;
  const renderer = TEMPLATE_MAP[dispatchKey];

  if (renderer) {
    return renderer(doc, project, resolvedParties, extraValues, organization);
  }

  // No template available for this state + doc type combination
  return (
    <div className="p-10 text-center space-y-3">
      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto">
        <span className="text-2xl">📄</span>
      </div>
      <p className="text-sm font-semibold text-gray-700">State Template Not Yet Available</p>
      <p className="text-xs text-gray-500 max-w-sm mx-auto">
        A state-specific template for <strong>{doc.title}</strong> in <strong>{stateCode || project?.state || 'this state'}</strong> has not yet been configured.
        Contact your compliance team to have it added.
      </p>
      <p className="text-xs text-gray-400 italic">Template key: {dispatchKey}</p>
    </div>
  );
}

// ── Legacy export alias (keeps DocumentPreviewModal working without rename) ──
export const renderTexasNoticeTemplate = renderDocumentTemplate;

/**
 * Returns a list of human-readable descriptions for blank/placeholder fields
 * that would appear in the document. An empty array means the document is complete.
 */
export function getBlankFields(doc, project, resolvedParties, extraValues = {}, organization = null) {
  const missing = [];

  // Use the exact same render context as the document preview — single source of truth
  const ctx = buildRenderContext(doc, project, resolvedParties, extraValues, organization);

  // A field is only missing if null, undefined, or empty string after trim
  const isEmpty = (v) => v === null || v === undefined || !String(v).trim();

  if (isEmpty(ctx.claimantName)) missing.push('Company Name (configure in Company Profile)');
  if (isEmpty(ctx.claimantAddr)) missing.push('Company Address (configure in Company Profile)');
  if (isEmpty(ctx.laborAndMaterials)) missing.push('Labor and/or Materials description (on Project or Company Profile)');
  if (isEmpty(ctx.jobsite)) missing.push('Project jobsite address');

  if (isEmpty(ctx.ownerName)) missing.push('Owner party (add Owner to project People & Parties)');

  // 6SN supplier notice doesn't require a GC
  if (doc.id !== 'supplier_notice') {
    if (isEmpty(ctx.gcName)) missing.push('General Contractor party (add GC to project People & Parties)');
  }

  // Bond-specific fields
  const isBondDoc = ['bond_claim', 'bond_prelim', 'notice_nonpayment'].includes(doc.id);
  if (isBondDoc && !extraValues?.bypassBondInfo) {
    if (isEmpty(ctx.bondNumber)) missing.push('Bond Number');
    if (isEmpty(ctx.suretyName)) missing.push('Surety party (add Surety to project People & Parties)');
  }

  // AL-specific: parcel number and legal description
  const isALDoc = ['notice_to_owner_prior', 'notice_unpaid_balance', 'claim_of_lien'].includes(doc.id);
  const stateCode = project?.state?.toUpperCase();
  const isAL = stateCode === 'AL' || stateCode === 'ALABAMA';
  if (isALDoc && isAL) {
    const parcel = project.parcel_numbers || project.parcel_number || extraValues?.parcel_numbers || null;
    if (isEmpty(parcel)) missing.push('Parcel Number(s) (on the project jobsite tab)');
    if (isEmpty(project.legal_description) && isEmpty(extraValues?.legal_description)) missing.push('Legal Description of Property (on the project jobsite tab)');
    const county = project.county || extraValues?.county || null;
    if (isEmpty(county)) missing.push('County (on the project jobsite tab)');
  }

  // No parties at all
  if (!ctx.headerPartyBlocks || ctx.headerPartyBlocks.length === 0) {
    missing.push('Project parties (at least one party must be added under People & Parties)');
  }

  return missing;
}

/**
 * Preview disclaimer box shown only during preview mode.
 */
export function PreviewDisclaimer({ docTitle }) {
  return (
    <div className="bg-yellow-50 border-l-4 border-yellow-400 px-4 py-3 mb-4">
      <div className="flex gap-3">
        <div className="text-yellow-600 font-bold text-lg">⚠</div>
        <div className="flex-1">
          <p className="font-semibold text-yellow-900 text-sm">Preview Mode</p>
          <p className="text-xs text-yellow-800 mt-1">
            This is a preview of <strong>{docTitle}</strong>. The document has not yet been finalized or submitted. All information is subject to change.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Watermark overlay for preview documents.
 */
export function PreviewWatermark() {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none" style={{ zIndex: 1 }}>
      <p
        className="text-gray-200 font-black uppercase tracking-widest"
        style={{
          fontSize: 72,
          transform: 'rotate(-35deg)',
          whiteSpace: 'nowrap',
          opacity: 0.15,
          textShadow: '2px 2px 4px rgba(0,0,0,0.1)',
        }}
      >
        PREVIEW
      </p>
    </div>
  );
}