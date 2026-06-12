import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';
import { parse } from 'npm:csv-parse@5.5.3/sync';
import * as XLSX from 'npm:xlsx@0.18.5';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    // Admin-only access
    if (!user || !['master_admin', 'admin'].includes(user.role)) {
      return Response.json({ 
        error: 'County recorder imports are restricted to Admin and Master Admin users.',
        role: user?.role 
      }, { status: 403 });
    }

    const { file_url } = await req.json();

    if (!file_url) {
      return Response.json({ error: 'file_url is required' }, { status: 400 });
    }

    // Fetch file
    const response = await fetch(file_url);
    if (!response.ok) {
      return Response.json({ error: 'Failed to fetch file' }, { status: 400 });
    }
    const arrayBuffer = await response.arrayBuffer();

    // Auto-detect and parse Excel or CSV
    let rows;
    const isExcel = file_url.endsWith('.xlsx') || file_url.endsWith('.xls');
    
    if (isExcel) {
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

    console.log(`Parsed ${rows.length} rows from ${isExcel ? 'Excel' : 'CSV'}`);

    // Fetch existing records for duplicate detection
    const existingRecorders = await base44.asServiceRole.entities.CountyRecorder.list('-created_date', 10000);
    const existingMap = new Map();
    existingRecorders.forEach(r => {
      const key = `${r.state_abbr}|${r.county_name}|${r.recorder_office_name}`.toLowerCase();
      existingMap.set(key, r);
    });

    // Process in batches
    const BATCH_SIZE = 50;
    let totalImported = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    let totalFailed = 0;
    const failedBatches = [];

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
      
      try {
        const toCreate = [];
        const toUpdate = [];

        for (const row of batch) {
          // Parse arrays
          let citiesArray = [];
          if (row.cities || row.cities_served) {
            const citiesRaw = row.cities || row.cities_served;
            try {
              citiesArray = typeof citiesRaw === 'string' 
                ? JSON.parse(citiesRaw.replace(/'/g, '"'))
                : (Array.isArray(citiesRaw) ? citiesRaw : []);
            } catch {}
          }

          let tipsArray = [];
          if (row.tips || row.filing_tips) {
            const tipsRaw = row.tips || row.filing_tips;
            try {
              tipsArray = typeof tipsRaw === 'string'
                ? JSON.parse(tipsRaw.replace(/'/g, '"'))
                : (Array.isArray(tipsRaw) ? tipsRaw : []);
            } catch {}
          }

          const record = {
            state_abbr: row.stateAbbr || row.state_abbr || '',
            state_name: row.longName || row.state_name || '',
            county_name: row.countyLinkLabel || row.county_name || '',
            recorder_office_name: row.countyLinkLabel || row.recorder_office_name || '',
            address: row.address || '',
            phone: row.phone || '',
            email: row.email || '',
            website: row.website || '',
            cities_served: citiesArray,
            filing_tips: tipsArray,
            document_type: row.document || row.document_type || '',
            source_url: row.source || row.source_url || '',
            notes: row.notes || '',
          };

          // Check for duplicate
          const key = `${record.state_abbr}|${record.county_name}|${record.recorder_office_name}`.toLowerCase();
          const existing = existingMap.get(key);

          if (existing) {
            toUpdate.push({ id: existing.id, ...record });
            totalUpdated++;
          } else {
            toCreate.push(record);
            totalImported++;
          }
        }

        // Batch operations
        if (toCreate.length > 0) {
          await base44.asServiceRole.entities.CountyRecorder.bulkCreate(toCreate);
        }
        
        for (const updateRecord of toUpdate) {
          const { id, ...data } = updateRecord;
          await base44.asServiceRole.entities.CountyRecorder.update(id, data);
        }

        console.log(`Batch ${batchNumber}/${Math.ceil(rows.length / BATCH_SIZE)}: ${i + batch.length}/${rows.length} processed`);
      } catch (error) {
        console.error(`Batch ${batchNumber} failed:`, error);
        failedBatches.push({ batch: batchNumber, error: error.message });
        totalFailed += batch.length;
      }
    }

    return Response.json({
      success: totalFailed === 0,
      summary: {
        total_rows_found: rows.length,
        total_imported: totalImported,
        total_updated: totalUpdated,
        total_skipped: totalSkipped,
        total_failed: totalFailed,
      },
      failed_batches: failedBatches.length > 0 ? failedBatches : undefined,
      message: totalFailed === 0 
        ? `Successfully processed ${rows.length} records (${totalImported} new, ${totalUpdated} updated)`
        : `Partial import: ${totalImported + totalUpdated} succeeded, ${totalFailed} failed`,
    });
  } catch (error) {
    console.error('Import error:', error);
    return Response.json({ 
      error: error.message, 
      stack: error.stack 
    }, { status: 500 });
  }
});