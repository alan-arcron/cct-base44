import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

/**
 * transitionWorkflow — handles all file status transitions.
 *
 * Payload:
 *   project_id: string (required)
 *   to_status: string (required)
 *   reason?: string
 *   review_tag?: 'escalation' | 'compliance_review' | 'client_review_request'
 *   recording_type?: string
 *   document_number?: string
 *   recording_date?: string
 *   recording_fees?: string
 */

const ALLOWED_TRANSITIONS = {
  in_research: ['pending_crm_review', 'client_document_creation', 'in_compliance', 'completed'],
  pending_crm_review: ['in_research', 'in_compliance', 'client_document_creation', 'completed'],
  client_document_creation: ['ready_to_mail', 'pending_crm_review'],
  ready_to_mail: ['mailed', 'mailing_canceled'],
  in_compliance: ['pending_crm_review', 'pending_client_review', 'completed'],
  pending_client_review: ['compliance_post_signature', 'in_compliance'],
  compliance_post_signature: ['submitted_for_recording', 'pending_crm_review'],
  submitted_for_recording: ['recording_complete', 'compliance_post_signature'],
  recording_complete: ['ready_to_mail', 'completed'],
  mailed: ['completed'],
};

const ROLE_ALLOWED = {
  in_research: {
    pending_crm_review: ['researcher', 'crm', 'admin', 'master_admin'],
    client_document_creation: ['researcher', 'crm', 'admin', 'master_admin'],
    in_compliance: ['researcher', 'crm', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  pending_crm_review: {
    in_research: ['crm', 'admin', 'master_admin'],
    in_compliance: ['crm', 'admin', 'master_admin'],
    client_document_creation: ['crm', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  client_document_creation: {
    ready_to_mail: ['client_admin', 'client_user', 'crm', 'admin', 'master_admin'],
    pending_crm_review: ['client_admin', 'client_user', 'crm', 'admin', 'master_admin'],
  },
  ready_to_mail: {
    mailed: ['crm', 'admin', 'master_admin'],
    mailing_canceled: ['crm', 'admin', 'master_admin'],
  },
  in_compliance: {
    pending_crm_review: ['compliance', 'processing', 'crm', 'admin', 'master_admin'],
    pending_client_review: ['compliance', 'processing', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  pending_client_review: {
    compliance_post_signature: ['client_admin', 'client_user', 'compliance', 'processing', 'admin', 'master_admin'],
    in_compliance: ['compliance', 'processing', 'admin', 'master_admin'],
  },
  compliance_post_signature: {
    submitted_for_recording: ['compliance', 'processing', 'admin', 'master_admin'],
    pending_crm_review: ['compliance', 'processing', 'admin', 'master_admin'],
  },
  submitted_for_recording: {
    recording_complete: ['compliance', 'processing', 'admin', 'master_admin'],
    compliance_post_signature: ['compliance', 'processing', 'admin', 'master_admin'],
  },
  recording_complete: {
    ready_to_mail: ['compliance', 'processing', 'crm', 'admin', 'master_admin'],
    completed: ['admin', 'master_admin'],
  },
  mailed: {
    completed: ['crm', 'admin', 'master_admin'],
  },
};

async function findAvailableAssignee(base44, crmEmail, role, excludeEmail = null) {
  const users = await base44.asServiceRole.entities.User.list('-created_date', 200);
  const teamMembers = users.filter(u =>
    u.role === role &&
    u.assigned_crm_email === crmEmail &&
    u.system_access_enabled !== false &&
    u.employment_status !== 'terminated' &&
    u.email !== excludeEmail
  );
  if (teamMembers.length === 0) return null;
  // simple round-robin by fewest active projects
  const projects = await base44.asServiceRole.entities.Project.list('-created_date', 500);
  const ACTIVE = ['in_research', 'pending_crm_review', 'client_document_creation', 'in_compliance', 'pending_client_review', 'compliance_post_signature', 'submitted_for_recording'];
  const loads = teamMembers.map(u => ({
    user: u,
    count: projects.filter(p => p.assigned_researcher === u.email && ACTIVE.includes(p.workflow_status)).length,
  }));
  loads.sort((a, b) => a.count - b.count);
  return loads[0]?.user || null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json();
    const { project_id, to_status, reason, review_tag, recording_type, document_number, recording_date, recording_fees } = payload;

    if (!project_id || !to_status) {
      return Response.json({ error: 'project_id and to_status are required' }, { status: 400 });
    }

    // Load project
    const projects = await base44.entities.Project.filter({ id: project_id });
    const project = Array.isArray(projects) ? projects[0] : projects;
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });

    const fromStatus = project.workflow_status || 'in_research';
    const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
    if (!allowed.includes(to_status)) {
      return Response.json({ error: `Transition ${fromStatus} → ${to_status} is not allowed` }, { status: 400 });
    }

    const roleAllowed = ROLE_ALLOWED[fromStatus]?.[to_status] || [];
    if (!roleAllowed.includes(user.role)) {
      return Response.json({ error: `Your role (${user.role}) cannot perform this transition` }, { status: 403 });
    }

    // Resolve new assignee
    let newAssigneeEmail = project.assigned_researcher;
    let newAssigneeName = project.assigned_researcher_name;
    const crmEmail = project.assigned_crm_email;

    if (to_status === 'in_research') {
      // Return to original researcher if still valid, else reassign
      const prevAssignee = project.assigned_researcher;
      if (prevAssignee) {
        const users = await base44.asServiceRole.entities.User.list('-created_date', 200);
        const prev = users.find(u => u.email === prevAssignee);
        const valid = prev && prev.system_access_enabled !== false && prev.employment_status !== 'terminated' && prev.assigned_crm_email === crmEmail;
        if (!valid) {
          const avail = await findAvailableAssignee(base44, crmEmail, 'researcher', null);
          if (avail) { newAssigneeEmail = avail.email; newAssigneeName = avail.full_name || avail.email; }
        }
      }
    }

    if (to_status === 'in_compliance') {
      const avail = await findAvailableAssignee(base44, crmEmail, 'compliance', null) ||
                    await findAvailableAssignee(base44, crmEmail, 'processing', null);
      if (avail) { newAssigneeEmail = avail.email; newAssigneeName = avail.full_name || avail.email; }
    }

    if (to_status === 'compliance_post_signature') {
      // Same compliance assignee
      newAssigneeEmail = project.assigned_compliance_email || newAssigneeEmail;
      newAssigneeName = project.assigned_compliance_name || newAssigneeName;
    }

    // Build project update
    const projectUpdate = {
      workflow_status: to_status,
      assigned_at: new Date().toISOString(),
    };

    if (to_status === 'in_compliance') {
      projectUpdate.assigned_compliance_email = newAssigneeEmail;
      projectUpdate.assigned_compliance_name = newAssigneeName;
    }

    if (to_status === 'in_research') {
      projectUpdate.assigned_researcher = newAssigneeEmail;
      projectUpdate.assigned_researcher_name = newAssigneeName;
    }

    if (to_status === 'recording_complete') {
      if (document_number) projectUpdate.recording_document_number = document_number;
      if (recording_date) projectUpdate.recording_date = recording_date;
      if (recording_fees) projectUpdate.recording_fees_final = recording_fees;
    }

    if (to_status === 'submitted_for_recording' && recording_type) {
      projectUpdate.recording_method = recording_type;
    }

    if (to_status === 'pending_crm_review') {
      projectUpdate.crm_review_tag = review_tag || 'escalation';
      projectUpdate.crm_review_reason = reason || null;
      projectUpdate.pre_review_status = fromStatus;
      projectUpdate.pre_review_assignee = project.assigned_researcher || null;
    }

    if (to_status === 'completed') {
      projectUpdate.status = 'completed';
    }

    await base44.entities.Project.update(project_id, projectUpdate);

    // Log WorkflowEvent
    await base44.asServiceRole.entities.WorkflowEvent.create({
      project_id,
      organization_id: project.organization_id,
      from_status: fromStatus,
      to_status,
      triggered_by_email: user.email,
      triggered_by_name: user.full_name || user.email,
      review_tag: review_tag || null,
      reason: reason || null,
      recording_type: recording_type || null,
      previous_assignee_email: project.assigned_researcher || null,
      new_assignee_email: newAssigneeEmail || null,
      document_number: document_number || null,
      recording_date: recording_date || null,
      recording_fees: recording_fees || null,
    });

    // Also create AuditEvent for visibility
    await base44.asServiceRole.entities.AuditEvent.create({
      entity_type: 'Project',
      entity_id: project_id,
      action: `WORKFLOW_${to_status.toUpperCase()}`,
      user_email: user.email,
      organization_id: project.organization_id,
      details: `File moved from "${fromStatus.replace(/_/g, ' ')}" → "${to_status.replace(/_/g, ' ')}"${reason ? `: ${reason}` : ''} by ${user.full_name || user.email}`,
    });

    // If completed → send client notification (best effort)
    if (to_status === 'completed') {
      try {
        const orgUsers = await base44.asServiceRole.entities.OrganizationUser.filter({ organization_id: project.organization_id });
        const users = await base44.asServiceRole.entities.User.list('-created_date', 200);
        const clientUsers = orgUsers.map(ou => users.find(u => u.id === ou.user_id)).filter(Boolean);
        for (const cu of clientUsers) {
          if (cu.email) {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to: cu.email,
              subject: `File Complete: ${project.name}`,
              body: `Hi ${cu.full_name || 'there'},\n\nYour file "${project.name}" (${project.job_number || project.id}) has been completed. All documents are now available in your file.\n\nThank you for your business.`,
            });
          }
        }
      } catch (_) { /* non-fatal */ }
    }

    return Response.json({ success: true, from_status: fromStatus, to_status, project_id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});