import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { file_url } = await req.json();
  if (!file_url) {
    return Response.json({ error: 'file_url is required' }, { status: 400 });
  }

  // Use ExtractDataFromUploadedFile to pull text content from the file
  let extraction;
  try {
    extraction = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
      file_url,
      json_schema: {
        type: 'object',
        properties: {
          full_text: {
            type: 'string',
            description: 'The complete raw text content of the document, preserving all bracket-enclosed tokens like [Owner Name], {{claimant_address}}, {Balance Due}, [[Property Address]], etc.'
          }
        },
        required: ['full_text']
      }
    });
  } catch (err) {
    console.error('Extraction error:', err.message);
    return Response.json({ error: 'Failed to extract text from file. Make sure the file is a valid PDF or DOCX.' }, { status: 400 });
  }

  if (extraction.status === 'error') {
    return Response.json({ error: extraction.details || 'Failed to extract text from file' }, { status: 500 });
  }

  const fullText = extraction.output?.full_text || '';

  // Detect placeholders: match patterns like [text], {{text}}, {text}, [[text]]
  // But exclude very short matches (1 char) and pure numbers
  const patterns = [
    /\{\{([^{}]+?)\}\}/g,      // {{placeholder}}
    /\[\[([^\[\]]+?)\]\]/g,    // [[placeholder]]
    /\[([^\[\]]{2,60})\]/g,    // [placeholder] (2-60 chars)
    /\{([^{}]{2,60})\}/g,      // {placeholder} (2-60 chars)
    /__([A-Za-z_]{2,40})__/g,  // __PLACEHOLDER__
  ];

  const found = new Map(); // key (normalized) → { raw, pattern, count }

  for (const regex of patterns) {
    let match;
    while ((match = regex.exec(fullText)) !== null) {
      const raw = match[0];
      const inner = match[1].trim();
      // Skip pure numbers, single chars, or very generic strings
      if (!inner || /^\d+$/.test(inner) || inner.length < 2) continue;
      // Skip common non-placeholder bracket uses like [1], [a], [x]
      if (/^[a-z]$/i.test(inner)) continue;

      const normalized = inner
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_]/g, '');

      if (!found.has(normalized)) {
        found.set(normalized, { raw, inner, normalized, count: 1 });
      } else {
        found.get(normalized).count++;
      }
    }
  }

  const placeholders = Array.from(found.values()).sort((a, b) => b.count - a.count);

  return Response.json({
    placeholders,
    total_found: placeholders.length,
    text_length: fullText.length,
  });
});