import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

/**
 * Auto-assigns the best available researcher to a project based on:
 * 1. The CRM assigned to the client (via OrganizationUser where role='owner')
 * 2. Researchers assigned to that CRM (via OrganizationUser where role='researcher')
 * 3. Lowest active queue count (active = in_research_queue | in_research | research_in_progress)
 * 4. Tiebreaker: researcher whose last assigned_at is oldest
 *
 * Falls back to any available researcher if no CRM-scoped researchers found.
 * Returns { assigned: true, researcher_email, researcher_name } or { assigned: false, reason }
 */

const ACTIVE_RESEARCH_STATUSES = [
  'in_research_queue',
  'in_research',
  'research_in_progress',
];

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { project_id, organization_id } = await req.json();

  if (!project_id || !organization_id) {
    return Response.json({ error: 'project_id and organization_id are required' }, { status: 400 });
  }

  // 1. Find the CRM assigned to this client (role='owner' in OrganizationUser)
  const orgUsers = await base44.asServiceRole.entities.OrganizationUser.filter({ organization_id });
  const crmOrgUser = orgUsers.find(ou => ou.role === 'owner');

  // 2. Get all internal users
  const allUsers = await base44.asServiceRole.entities.User.list('-created_date', 500);
  const researchers = allUsers.filter(u => u.role === 'researcher');

  if (researchers.length === 0) {
    return Response.json({ assigned: false, reason: 'No researchers exist in the system' });
  }

  // 3. Find researchers scoped to this CRM
  let eligibleResearchers = researchers;

  if (crmOrgUser) {
    const crmUserId = crmOrgUser.user_id;
    // Researchers "under" a CRM = OrganizationUser entries where role='researcher' and the CRM owns that org
    // In this system, we scope by: researchers who have any OrganizationUser record linking them to the same org as the CRM
    // Simpler approach: look for OrganizationUser records for this org where role is researcher
    const researcherOrgUsers = orgUsers.filter(ou => ou.role === 'researcher');
    
    if (researcherOrgUsers.length > 0) {
      const researcherUserIds = researcherOrgUsers.map(ou => ou.user_id);
      const scopedResearchers = researchers.filter(r => researcherUserIds.includes(r.id));
      if (scopedResearchers.length > 0) {
        eligibleResearchers = scopedResearchers;
      }
      // else fall back to all researchers
    }
    // If no researcher org_users found for this org, we look at all researchers (no scoping possible)
  }

  // 4. Get all active projects to compute queue counts
  const allProjects = await base44.asServiceRole.entities.Project.list('-created_date', 2000);

  // 5. Build workload map: researcher email → { activeCount, lastAssignedAt }
  const workload = eligibleResearchers.map(r => {
    const active = allProjects.filter(p =>
      p.assigned_researcher === r.email &&
      ACTIVE_RESEARCH_STATUSES.includes(p.workflow_status)
    );
    
    // Find most recent assigned_at among all their assigned projects
    const assignedProjects = allProjects.filter(p =>
      p.assigned_researcher === r.email && p.assigned_at
    );
    const lastAssignedAt = assignedProjects.length > 0
      ? Math.max(...assignedProjects.map(p => new Date(p.assigned_at).getTime()))
      : 0;

    return {
      researcher: r,
      activeCount: active.length,
      lastAssignedAt,
    };
  });

  if (workload.length === 0) {
    return Response.json({ assigned: false, reason: 'No eligible researchers available for this CRM' });
  }

  // 6. Sort: lowest active count first; tiebreaker = oldest lastAssignedAt (ascending)
  workload.sort((a, b) => {
    if (a.activeCount !== b.activeCount) return a.activeCount - b.activeCount;
    return a.lastAssignedAt - b.lastAssignedAt;
  });

  const winner = workload[0].researcher;

  // 7. Update the project
  const now = new Date().toISOString();
  await base44.asServiceRole.entities.Project.update(project_id, {
    assigned_researcher: winner.email,
    assigned_researcher_name: winner.full_name || winner.email,
    assigned_at: now,
    workflow_status: 'in_research',
  });

  // 8. Audit log
  await base44.asServiceRole.entities.AuditEvent.create({
    entity_type: 'Project',
    entity_id: project_id,
    action: 'RESEARCHER_AUTO_ASSIGNED',
    user_email: 'system',
    details: `Auto-assigned to researcher ${winner.full_name || winner.email} (queue: ${workload[0].activeCount} active files).`,
  });

  return Response.json({
    assigned: true,
    researcher_email: winner.email,
    researcher_name: winner.full_name || winner.email,
    active_count: workload[0].activeCount,
  });
});