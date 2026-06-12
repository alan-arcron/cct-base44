import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user || (user.role !== 'admin' && user.role !== 'master_admin')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const allProjects = await base44.asServiceRole.entities.Project.list('-created_date', 2000);

  // Group projects by client_prefix, sort each group by created_date ascending
  const byPrefix = {};
  for (const p of allProjects) {
    if (!p.client_prefix) continue;
    if (!byPrefix[p.client_prefix]) byPrefix[p.client_prefix] = [];
    byPrefix[p.client_prefix].push(p);
  }

  const updates = [];
  const errors = [];

  for (const [prefix, projects] of Object.entries(byPrefix)) {
    // Sort oldest first to assign sequence numbers correctly
    projects.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));

    for (let i = 0; i < projects.length; i++) {
      const p = projects[i];
      const correctJobNumber = `${prefix}-${String(i + 1).padStart(4, '0')}`;
      if (p.job_number !== correctJobNumber) {
        try {
          await base44.asServiceRole.entities.Project.update(p.id, {
            job_number: correctJobNumber,
          });
          updates.push({ id: p.id, name: p.name, old: p.job_number, new: correctJobNumber });
        } catch (err) {
          errors.push({ id: p.id, error: err.message });
        }
      }
    }
  }

  return Response.json({ success: true, updated: updates.length, updates, errors });
});