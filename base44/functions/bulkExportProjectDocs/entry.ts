import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import JSZip from 'npm:jszip@3.10.1';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { projectIds, format } = await req.json();

    if (!projectIds || !Array.isArray(projectIds) || projectIds.length === 0) {
      return Response.json({ error: 'projectIds array is required' }, { status: 400 });
    }

    // Fetch projects
    const allProjects = [];
    for (const pid of projectIds) {
      try {
        const p = await base44.asServiceRole.entities.Project.get(pid);
        if (p) allProjects.push(p);
      } catch {}
    }

    // Fetch all documents for these projects (status = sent, recorded, completed)
    const allDocuments = await base44.asServiceRole.entities.Document.filter(
      {},
      '-created_date',
      2000
    );

    const projectIdSet = new Set(projectIds);
    const relevantDocs = allDocuments.filter(
      d => projectIdSet.has(d.project_id) && ['sent', 'served', 'recorded', 'completed'].includes(d.status)
    );

    if (relevantDocs.length === 0) {
      return Response.json({ error: 'No finalized documents found for the selected projects.' }, { status: 404 });
    }

    // Build project lookup
    const projectMap = {};
    allProjects.forEach(p => { projectMap[p.id] = p; });

    // Always build a ZIP (even for "pdf" mode, since we bundle individual PDFs)
    const zip = new JSZip();

    // Group docs by project
    const docsByProject = {};
    relevantDocs.forEach(d => {
      if (!docsByProject[d.project_id]) docsByProject[d.project_id] = [];
      docsByProject[d.project_id].push(d);
    });

    let fileCount = 0;

    for (const [projectId, docs] of Object.entries(docsByProject)) {
      const project = projectMap[projectId];
      const folderName = project
        ? `${(project.job_number || '').replace(/[^a-zA-Z0-9_-]/g, '')}__${(project.name || 'project').replace(/[^a-zA-Z0-9_ -]/g, '').substring(0, 40)}`
        : projectId;

      const folder = zip.folder(folderName);

      for (const doc of docs) {
        // If doc has a file_url, fetch and include it
        if (doc.file_url) {
          try {
            const resp = await fetch(doc.file_url);
            if (resp.ok) {
              const buffer = await resp.arrayBuffer();
              const ext = doc.file_url.includes('.pdf') ? '.pdf' : (doc.file_url.includes('.png') ? '.png' : '.pdf');
              const safeName = (doc.title || doc.type || 'document').replace(/[^a-zA-Z0-9_ -]/g, '').substring(0, 60);
              folder.file(`${safeName}${ext}`, buffer);
              fileCount++;
            }
          } catch {}
        }

        // If doc has a content_snapshot, include it as a JSON reference
        if (doc.content_snapshot && !doc.file_url) {
          const safeName = (doc.title || doc.type || 'document').replace(/[^a-zA-Z0-9_ -]/g, '').substring(0, 60);
          folder.file(`${safeName}_snapshot.json`, doc.content_snapshot);
          fileCount++;
        }
      }
    }

    // Add a manifest
    const manifest = {
      exported_at: new Date().toISOString(),
      exported_by: user.email,
      project_count: Object.keys(docsByProject).length,
      document_count: fileCount,
      projects: Object.entries(docsByProject).map(([pid, docs]) => ({
        project_id: pid,
        job_number: projectMap[pid]?.job_number || null,
        project_name: projectMap[pid]?.name || null,
        document_count: docs.length,
        documents: docs.map(d => ({
          id: d.id,
          title: d.title,
          type: d.type,
          status: d.status,
          has_file: !!d.file_url,
        })),
      })),
    };
    zip.file('_manifest.json', JSON.stringify(manifest, null, 2));

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const dateStr = new Date().toISOString().slice(0, 10);

    return new Response(zipBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="project_documents_${dateStr}.zip"`,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});