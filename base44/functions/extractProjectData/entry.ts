import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

/**
 * Checks raw PDF bytes for PDF Portfolio markers.
 * PDF Portfolios contain a /Collection dictionary and often /EmbeddedFile entries.
 */
function detectPDFPortfolio(bytes) {
  // Convert first 64KB to string for header inspection
  const sampleSize = Math.min(bytes.length, 65536);
  const sample = new TextDecoder('latin1').decode(bytes.slice(0, sampleSize));
  const isPortfolio = sample.includes('/Collection') || sample.includes('/EmbeddedFiles');
  return isPortfolio;
}

/**
 * Attempts to extract embedded file data from a PDF Portfolio using raw byte inspection.
 * PDF Portfolios embed files in /EmbeddedFile streams.
 * Returns array of { name, data } for each found embedded file.
 */
function extractEmbeddedFiles(bytes) {
  const text = new TextDecoder('latin1').decode(bytes);
  const embedded = [];

  // Look for /EmbeddedFile entries with /F (filename) references
  const filespecPattern = /\/F\s*\(([^)]+)\)/g;
  let match;
  const fileNames = [];
  while ((match = filespecPattern.exec(text)) !== null) {
    const name = match[1];
    if (name && !fileNames.includes(name)) {
      fileNames.push(name);
    }
  }

  // Also look for /UF (unicode filename)
  const ufPattern = /\/UF\s*\(([^)]+)\)/g;
  while ((match = ufPattern.exec(text)) !== null) {
    const name = match[1];
    if (name && !fileNames.includes(name)) {
      fileNames.push(name);
    }
  }

  console.log('[extractProjectData] Embedded file names found:', fileNames);

  // Find EmbeddedFile stream boundaries to extract raw data
  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  const streams = [];
  while ((match = streamPattern.exec(text)) !== null) {
    const streamContent = match[1];
    // Filter out tiny or obviously non-form streams
    if (streamContent && streamContent.length > 200) {
      streams.push(streamContent);
    }
  }

  console.log('[extractProjectData] PDF streams found:', streams.length);

  return { fileNames, streamCount: streams.length };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { file_url } = await req.json();
    if (!file_url) {
      return Response.json({ error: 'file_url is required' }, { status: 400 });
    }

    console.log('[extractProjectData] Processing file:', file_url);

    // Step 1: Download the file bytes
    const fileResponse = await fetch(file_url);
    if (!fileResponse.ok) {
      return Response.json({ error: 'Failed to download file' }, { status: 400 });
    }
    const fileBytes = new Uint8Array(await fileResponse.arrayBuffer());
    console.log('[extractProjectData] File size:', fileBytes.length, 'bytes');

    // Step 2: Detect PDF Portfolio
    const isPortfolio = detectPDFPortfolio(fileBytes);
    console.log('[extractProjectData] Is PDF Portfolio:', isPortfolio);

    let embeddedInfo = { fileNames: [], streamCount: 0 };
    if (isPortfolio) {
      embeddedInfo = extractEmbeddedFiles(fileBytes);
      console.log('[extractProjectData] Embedded files:', embeddedInfo.fileNames);
      console.log('[extractProjectData] Stream count:', embeddedInfo.streamCount);

      // We cannot unpack PDF Portfolio streams without a full PDF parser.
      // Return a specific portfolio error so the UI can show the right message.
      if (embeddedInfo.fileNames.length === 0 && embeddedInfo.streamCount < 3) {
        return Response.json({
          status: 'portfolio_error',
          is_portfolio: true,
          embedded_files: embeddedInfo.fileNames,
          message: 'This file is a PDF Portfolio and cannot be read as a standard PDF. Please open the PDF in Adobe Acrobat, find the embedded form inside it, and upload that file directly.',
          data: null,
        });
      }
    }

    // Step 3: Try structured text extraction via ExtractDataFromUploadedFile
    const extractionSchema = {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Short project or job name ONLY. Do NOT include labor/material descriptions.' },
        street: { type: 'string', description: 'Jobsite/property street address (NOT the claimant company address)' },
        city: { type: 'string', description: 'Jobsite city' },
        state: { type: 'string', description: 'Jobsite state, 2-letter abbreviation' },
        zip: { type: 'string', description: 'Jobsite ZIP code' },
        project_type: { type: 'string', description: 'One of: Commercial, Residential, Public, DOT, Federal' },
        contract_date: { type: 'string', description: 'Contract date YYYY-MM-DD' },
        first_day: { type: 'string', description: 'First furnishing/start date YYYY-MM-DD' },
        last_day: { type: 'string', description: 'Last furnishing/completion date YYYY-MM-DD' },
        labor_and_materials: { type: 'string', description: 'Exact description of labor/materials supplied. From labeled field only.' },
        primary_customer_name: { type: 'string', description: 'GC or sold-to company name. Labeled as: General Contractor, Customer, Prime Contractor, Hired By. NOT the claimant.' },
        primary_customer_role: { type: 'string', description: 'One of: owner, reputed_owner, general_contractor, subcontractor, supplier, other' },
        primary_customer_address: { type: 'string', description: 'GC address from GC section only' },
        primary_customer_city: { type: 'string', description: 'GC city' },
        primary_customer_state: { type: 'string', description: 'GC state' },
        primary_customer_zip: { type: 'string', description: 'GC ZIP' },
        primary_customer_phone: { type: 'string', description: 'GC phone ONLY if explicitly labeled under GC. Null otherwise.' },
        primary_customer_email: { type: 'string', description: 'GC email ONLY if explicitly labeled under GC. Null otherwise.' },
        owner_name: { type: 'string', description: 'Property owner ONLY if explicitly labeled as Owner or Property Owner. Null if not found.' },
        owner_address: { type: 'string', description: 'Owner address from Owner section only' },
        contract_amount: { type: 'number', description: 'Total contract value as number. Strip $ and commas.' },
        payments_received: { type: 'number', description: 'Amount paid/payments made as number. Strip $ and commas.' },
        balance_due: { type: 'number', description: 'Outstanding balance as number. Strip $ and commas.' },
        payment_terms: { type: 'string', description: 'Payment terms e.g. Net 30' },
      },
    };

    console.log('[extractProjectData] Running structured text extraction...');
    let result = null;
    let extractionMethod = null;

    try {
      const textExtraction = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
        file_url,
        json_schema: extractionSchema,
      });

      console.log('[extractProjectData] Text extraction status:', textExtraction?.status);

      if (textExtraction?.status === 'success' && textExtraction?.output) {
        const raw = Array.isArray(textExtraction.output) ? textExtraction.output[0] : textExtraction.output;
        const hasData = raw && (raw.name || raw.street || raw.primary_customer_name || raw.city || raw.labor_and_materials);
        console.log('[extractProjectData] Text extraction has data:', hasData);
        console.log('[extractProjectData] Extracted fields:', raw ? Object.keys(raw).filter(k => raw[k]) : []);

        if (hasData) {
          result = raw;
          extractionMethod = 'structured_text';
        }
      }
    } catch (err) {
      console.log('[extractProjectData] Text extraction failed:', err.message);
    }

    // Step 4: If structured extraction got nothing or is a portfolio (may have some text), try vision LLM
    if (!result) {
      if (isPortfolio) {
        // For portfolios, vision will just see the cover page — return portfolio error
        return Response.json({
          status: 'portfolio_error',
          is_portfolio: true,
          embedded_files: embeddedInfo.fileNames,
          message: 'This file is a PDF Portfolio (a container format). Please open the PDF in Adobe Acrobat or Reader, locate the embedded form inside the portfolio, and save/export it as a flat PDF before uploading.',
          data: null,
        });
      }

      console.log('[extractProjectData] Falling back to vision LLM extraction...');
      try {
        result = await base44.asServiceRole.integrations.Core.InvokeLLM({
          model: 'claude_sonnet_4_6',
          prompt: `You are a precise data extraction agent for construction project intake forms. Your ONLY job is to extract explicitly labeled fields from the document.

=== CRITICAL RULES — NO EXCEPTIONS ===

1. NO HALLUCINATION: If a field is not explicitly present in the document, return null. Never infer, guess, or copy from nearby fields.
2. NO CROSS-PARTY CONTAMINATION: Never assign one party's contact info to another party. Each party's email/phone must be directly labeled under THAT party in the document.
3. ACCURACY > COMPLETENESS: A blank field is always better than a wrong field.

=== PARTY SEPARATION ===

This document has up to THREE distinct parties. Extract them strictly separately:

- CLAIMANT / CLIENT (the company submitting this form — our customer)
- CUSTOMER / GC / SOLD-TO (who the claimant is working for: labeled as "General Contractor", "Customer", "Prime Contractor", "Hired By", "Contracted With")
- OWNER (the property owner: labeled as "Owner", "Property Owner", "Reputed Owner")

Rules:
- Only populate a party's phone/email if it is CLEARLY labeled under that specific party
- If the GC has no labeled phone/email → leave those fields null
- If Owner is not explicitly labeled → set owner_name to null
- NEVER copy the claimant's email/phone to the GC or Owner

=== PROJECT NAME RULE ===

- Extract ONLY the project name or job name (short identifier)
- DO NOT include labor descriptions, material descriptions, or scope of work in the name
- If you see descriptive work text (e.g. "framing labor", "concrete materials") → put it ONLY in labor_and_materials, never in name

=== FINANCIAL EXTRACTION ===

Extract ALL financial fields present. Look in tables, labeled sections, and paragraphs:
- contract_amount: labeled "Contract Amount", "Contract Value", "Total Contract"
- payments_received: labeled "Payments Made", "Amount Paid", "Payments Received"
- balance_due: labeled "Balance Due", "Outstanding Balance", "Amount Owed"
- payment_terms: labeled "Payment Terms", "Terms", "Net 30" etc.

Strip $ and commas. Return as number (not string). If a financial field is present in the doc but you skip it → that is an extraction failure.

=== FIELD LABEL MATCHING ===

Prioritize exact or near-exact label matches. Only use contextual inference if a label exists nearby AND confidence is very high. Otherwise return null.

=== OUTPUT FORMAT ===

Return ONLY valid JSON. Use null for any field not explicitly found. Do not add explanations.

Fields:
- name: Short project or job name only (NOT labor descriptions)
- street: Jobsite street address (NOT the claimant's office address)
- city: Jobsite city
- state: Jobsite state (2-letter)
- zip: Jobsite ZIP
- project_type: One of: Commercial, Residential, Public, DOT, Federal (guess from context only if clearly implied)
- contract_date: YYYY-MM-DD
- first_day: First furnishing/start date YYYY-MM-DD
- last_day: Last furnishing/completion date YYYY-MM-DD
- labor_and_materials: Exact description of labor/materials being supplied (from labeled field only)
- primary_customer_name: GC or sold-to company name (NOT the claimant)
- primary_customer_role: One of: owner, reputed_owner, general_contractor, subcontractor, supplier, other
- primary_customer_address: GC's address (labeled under GC section)
- primary_customer_city: GC's city
- primary_customer_state: GC's state
- primary_customer_zip: GC's ZIP
- primary_customer_phone: GC's phone ONLY if explicitly labeled under GC (null otherwise)
- primary_customer_email: GC's email ONLY if explicitly labeled under GC (null otherwise)
- owner_name: Property owner name ONLY if explicitly labeled as Owner (null if not found)
- owner_address: Owner's address ONLY if labeled under Owner section
- contract_amount: Number, no formatting
- payments_received: Number, no formatting
- balance_due: Number, no formatting
- payment_terms: String (e.g. "Net 30")`,
          file_urls: [file_url],
          response_json_schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              street: { type: 'string' },
              city: { type: 'string' },
              state: { type: 'string' },
              zip: { type: 'string' },
              project_type: { type: 'string' },
              contract_date: { type: 'string' },
              first_day: { type: 'string' },
              last_day: { type: 'string' },
              labor_and_materials: { type: 'string' },
              primary_customer_name: { type: 'string' },
              primary_customer_role: { type: 'string' },
              primary_customer_address: { type: 'string' },
              primary_customer_city: { type: 'string' },
              primary_customer_state: { type: 'string' },
              primary_customer_zip: { type: 'string' },
              primary_customer_phone: { type: 'string' },
              primary_customer_email: { type: 'string' },
              owner_name: { type: 'string' },
              owner_address: { type: 'string' },
              contract_amount: { type: 'number' },
              payments_received: { type: 'number' },
              balance_due: { type: 'number' },
              payment_terms: { type: 'string' },
            },
          },
        });
        extractionMethod = 'vision_llm';
        console.log('[extractProjectData] Vision LLM extraction complete, fields found:', result ? Object.keys(result).filter(k => result[k]) : []);
      } catch (err) {
        console.log('[extractProjectData] Vision LLM extraction failed:', err.message);
      }
    }

    // Step 5: Evaluate result quality
    if (!result) {
      return Response.json({
        status: 'extraction_failed',
        is_portfolio: isPortfolio,
        message: 'Could not extract data from this document. Please fill in the form manually.',
        data: null,
      });
    }

    const populatedFields = Object.keys(result).filter(k => result[k] !== null && result[k] !== '');
    console.log('[extractProjectData] Final populated fields:', populatedFields);

    const isPartial = populatedFields.length > 0 && populatedFields.length < 5;
    const isEmpty = populatedFields.length === 0;

    if (isEmpty) {
      return Response.json({
        status: 'extraction_empty',
        is_portfolio: isPortfolio,
        extraction_method: extractionMethod,
        message: 'The document was processed but no recognizable fields were found. Please fill in the form manually.',
        data: null,
      });
    }

    return Response.json({
      status: isPartial ? 'partial' : 'success',
      is_portfolio: isPortfolio,
      extraction_method: extractionMethod,
      populated_fields: populatedFields,
      data: result,
      message: isPartial
        ? `Partial extraction: found ${populatedFields.length} fields. Some fields will need to be filled manually.`
        : null,
    });

  } catch (error) {
    console.error('[extractProjectData] Unhandled error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});