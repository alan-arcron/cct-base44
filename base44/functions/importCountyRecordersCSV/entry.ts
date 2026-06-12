import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';
import { parse } from 'npm:csv-parse@5.5.3/sync';
import * as XLSX from 'npm:xlsx@0.18.5';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || !['master_admin', 'admin'].includes(user.role)) {
      return Response.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { csv_url } = await req.json();

    if (!csv_url) {
      return Response.json({ error: 'csv_url is required' }, { status: 400 });
    }

    // Fetch file
    const response = await fetch(csv_url);
    const arrayBuffer = await response.arrayBuffer();

    // Parse Excel or CSV
    let rows;
    if (csv_url.endsWith('.xlsx') || csv_url.endsWith('.xls')) {
      const workbook = XLSX.read(arrayBuffer);
      const sheetName = workbook.SheetNames[0];
      rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    } else {
      const csvText = new TextDecoder().decode(arrayBuffer);
      rows = parse(csvText, {
        columns: true,
        skip_empty_lines: true,
      });
    }

    console.log(`Parsed ${rows.length} rows`);

    // Process in batches to avoid timeout
    const BATCH_SIZE = 100;
    let totalImported = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      
      const records = batch.map(row => {
        let citiesArray = [];
        if (row.cities) {
          try {
            citiesArray = typeof row.cities === 'string' 
              ? JSON.parse(row.cities.replace(/'/g, '"'))
              : (Array.isArray(row.cities) ? row.cities : []);
          } catch {}
        }

        let tipsArray = [];
        if (row.tips) {
          try {
            tipsArray = typeof row.tips === 'string'
              ? JSON.parse(row.tips.replace(/'/g, '"'))
              : (Array.isArray(row.tips) ? row.tips : []);
          } catch {}
        }

        return {
          state_abbr: row.stateAbbr || '',
          state_name: row.longName || '',
          county_name: row.countyLinkLabel || '',
          recorder_office_name: row.countyLinkLabel || '',
          address: row.address || '',
          phone: row.phone || '',
          email: '',
          website: '',
          cities_served: citiesArray,
          filing_tips: tipsArray,
          document_type: row.document || '',
          source_url: row.source || '',
          notes: '',
        };
      });

      await base44.asServiceRole.entities.CountyRecorder.bulkCreate(records);
      totalImported += records.length;
      console.log(`Batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(rows.length / BATCH_SIZE)}: ${totalImported}/${rows.length}`);
    }

    return Response.json({
      success: true,
      count: totalImported,
      message: `Successfully imported ${totalImported} county recorder records`,
    });
  } catch (error) {
    console.error('Import error:', error);
    return Response.json({ error: error.message, stack: error.stack }, { status: 500 });
  }
});