import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

/**
 * Strips spaces and special characters, returns uppercase letters only.
 */
function cleanName(name) {
  return (name || '').toUpperCase().replace(/[^A-Z]/g, '');
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { client_name, party_id, organization_id } = await req.json();

  if (!client_name) {
    return Response.json({ error: 'client_name is required' }, { status: 400 });
  }

  // Load all existing projects that have a job_number and client_prefix
  const allProjects = await base44.asServiceRole.entities.Project.list('-created_date', 2000);
  const projectsWithJobNumbers = allProjects.filter(p => p.job_number && p.client_prefix);

  // Step 1: Check if the Organization has a stored prefix (set via Client Profile settings).
  // This is the authoritative source — always use it if present.
  let existingPrefix = null;

  if (organization_id) {
    const orgs = await base44.asServiceRole.entities.Organization.filter({ id: organization_id });
    const org = orgs[0];
    if (org) {
      // Check notes JSON for stored prefix
      let orgNotes = {};
      try { orgNotes = JSON.parse(org.notes || '{}'); } catch {}
      if (orgNotes.file_number_prefix) {
        existingPrefix = orgNotes.file_number_prefix;
      }
    }
  }

  // Step 1b: Fall back to looking at existing projects for this party
  if (!existingPrefix && party_id) {
    const partyLinks = await base44.asServiceRole.entities.ProjectParty.filter({
      party_id: party_id,
      is_primary_customer: true,
    });
    if (partyLinks.length > 0) {
      const partyProjectIds = partyLinks.map(pl => pl.project_id);
      const existingProject = projectsWithJobNumbers.find(p => partyProjectIds.includes(p.id));
      if (existingProject) {
        existingPrefix = existingProject.client_prefix;
      }
    }
  }

  // Step 2: Build a set of all taken prefixes (by other clients)
  // Collect all known prefixes
  const allPrefixes = new Set(projectsWithJobNumbers.map(p => p.client_prefix));

  // Step 3: If this client already has a prefix, reuse it
  let prefix = existingPrefix;

  if (!prefix) {
    const cleanedName = cleanName(client_name);

    // Try expanding prefix from 2 letters upward, skipping taken prefixes
    for (let len = Math.min(2, cleanedName.length); len <= cleanedName.length; len++) {
      const candidate = cleanedName.slice(0, len);
      if (!allPrefixes.has(candidate)) {
        prefix = candidate;
        break;
      }
    }

    // If still no prefix (full name conflicts), append numeric suffix
    if (!prefix) {
      const base = cleanName(client_name);
      let suffix = 2;
      while (allPrefixes.has(`${base}${suffix}`)) {
        suffix++;
      }
      prefix = `${base}${suffix}`;
    }
  }

  // Step 4: Count existing projects for this prefix to get next sequence number
  const prefixProjects = projectsWithJobNumbers.filter(p => p.client_prefix === prefix);
  const nextSeq = prefixProjects.length + 1;
  const seqStr = String(nextSeq).padStart(4, '0');
  const jobNumber = `${prefix}-${seqStr}`;

  return Response.json({ job_number: jobNumber, client_prefix: prefix });
});