import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Find project BA-0001
    const projects = await base44.entities.Project.filter({ job_number: 'BA-0001' });
    if (projects.length === 0) {
      return Response.json({ error: 'Project BA-0001 not found' }, { status: 404 });
    }

    const project = projects[0];

    // Update bond_info_waived to true
    await base44.entities.Project.update(project.id, {
      bond_info_waived: true,
      bond_info_status: 'not_required',
    });

    // Audit trail
    await base44.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project.id,
      action: 'BOND_INFO_WAIVED',
      user_email: user.email,
      details: 'Bond/surety requirement waived — public project sold to owner',
      organization_id: project.organization_id,
    });

    return Response.json({ success: true, projectId: project.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});