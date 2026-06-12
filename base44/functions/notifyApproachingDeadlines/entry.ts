import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const ALERT_WINDOWS = [14, 7, 3, 1]; // days before due date to send alerts

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  // Allow scheduled (no auth) or admin-only manual trigger
  let isScheduled = false;
  try {
    const body = await req.clone().json().catch(() => ({}));
    isScheduled = body?.trigger === 'scheduled';
  } catch {}

  if (!isScheduled) {
    const user = await base44.auth.me().catch(() => null);
    if (user?.role !== 'admin' && user?.role !== 'master_admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Fetch all upcoming/due_soon deadlines
  const allDeadlines = await base44.asServiceRole.entities.Deadline.list('-due_date', 2000);
  const activeDeadlines = allDeadlines.filter(d =>
    d.due_date && !['completed', 'waived'].includes(d.status)
  );

  // Fetch projects and users
  const [allProjects, allUsers] = await Promise.all([
    base44.asServiceRole.entities.Project.list('-created_date', 2000),
    base44.asServiceRole.entities.User.list('-created_date', 500),
  ]);

  const projectMap = Object.fromEntries(allProjects.map(p => [p.id, p]));
  const userByEmail = Object.fromEntries(allUsers.map(u => [u.email, u]));

  const DEADLINE_TYPE_LABELS = {
    preliminary_notice: 'Preliminary Notice',
    lien_filing: 'Lien Filing',
    bond_claim: 'Bond Claim',
    lien_release: 'Lien Release',
    suit_deadline: 'Suit Deadline',
    other: 'Deadline',
  };

  let notificationsSent = 0;
  const errors = [];

  for (const deadline of activeDeadlines) {
    const dueDate = new Date(deadline.due_date);
    dueDate.setHours(0, 0, 0, 0);
    const daysLeft = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));

    if (!ALERT_WINDOWS.includes(daysLeft)) continue;

    const project = projectMap[deadline.project_id];
    if (!project) continue;

    const typeLabel = DEADLINE_TYPE_LABELS[deadline.type] || deadline.type;
    const dueDateStr = dueDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const urgencyLabel = daysLeft === 1 ? '🚨 DUE TOMORROW' : daysLeft <= 3 ? '⚠️ URGENT' : daysLeft <= 7 ? '⏰ Due Soon' : '📅 Upcoming';

    const subject = `${urgencyLabel}: ${typeLabel} due in ${daysLeft} day${daysLeft !== 1 ? 's' : ''} — ${project.job_number || project.name}`;

    const body = `
<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
  <div style="background: ${daysLeft <= 1 ? '#FEF2F2' : daysLeft <= 3 ? '#FFFBEB' : '#EFF6FF'}; border-left: 4px solid ${daysLeft <= 1 ? '#EF4444' : daysLeft <= 3 ? '#F59E0B' : '#3B82F6'}; padding: 16px 20px; border-radius: 4px; margin-bottom: 20px;">
    <p style="margin: 0; font-size: 18px; font-weight: bold; color: ${daysLeft <= 1 ? '#991B1B' : daysLeft <= 3 ? '#92400E' : '#1E3A8A'}">
      ${urgencyLabel}: ${typeLabel}
    </p>
    <p style="margin: 4px 0 0; color: #374151;">Due in <strong>${daysLeft} day${daysLeft !== 1 ? 's' : ''}</strong> — ${dueDateStr}</p>
  </div>

  <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
    <tr style="border-bottom: 1px solid #E5E7EB;">
      <td style="padding: 8px 4px; color: #6B7280; width: 140px;">Project</td>
      <td style="padding: 8px 4px; font-weight: 600;">${project.job_number ? `${project.job_number} — ` : ''}${project.name}</td>
    </tr>
    <tr style="border-bottom: 1px solid #E5E7EB;">
      <td style="padding: 8px 4px; color: #6B7280;">State</td>
      <td style="padding: 8px 4px;">${project.state || '—'}</td>
    </tr>
    <tr style="border-bottom: 1px solid #E5E7EB;">
      <td style="padding: 8px 4px; color: #6B7280;">Deadline Type</td>
      <td style="padding: 8px 4px;">${typeLabel}</td>
    </tr>
    <tr style="border-bottom: 1px solid #E5E7EB;">
      <td style="padding: 8px 4px; color: #6B7280;">Due Date</td>
      <td style="padding: 8px 4px; font-weight: 600; color: ${daysLeft <= 3 ? '#DC2626' : '#111827'};">${dueDateStr}</td>
    </tr>
    ${project.address ? `<tr style="border-bottom: 1px solid #E5E7EB;"><td style="padding: 8px 4px; color: #6B7280;">Jobsite</td><td style="padding: 8px 4px;">${project.address}${project.city ? ', ' + project.city : ''}${project.state ? ', ' + project.state : ''}</td></tr>` : ''}
    ${deadline.notes ? `<tr><td style="padding: 8px 4px; color: #6B7280;">Notes</td><td style="padding: 8px 4px;">${deadline.notes}</td></tr>` : ''}
  </table>

  <p style="margin-top: 24px; font-size: 12px; color: #9CA3AF;">This is an automated deadline alert from CCT Portal. Please log in to take action.</p>
</div>
    `.trim();

    // Collect recipients: assigned researcher + assigned CRM
    const recipients = new Set();
    if (project.assigned_researcher) recipients.add(project.assigned_researcher);
    if (project.assigned_crm_email) recipients.add(project.assigned_crm_email);
    if (project.assigned_compliance_email) recipients.add(project.assigned_compliance_email);

    // Always notify admins for ≤3 day alerts
    if (daysLeft <= 3) {
      allUsers
        .filter(u => u.role === 'admin' || u.role === 'master_admin')
        .forEach(u => recipients.add(u.email));
    }

    for (const email of recipients) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: email,
          subject,
          body,
          from_name: 'CCT Portal — Deadline Alerts',
        });
        notificationsSent++;
      } catch (err) {
        errors.push({ email, deadline_id: deadline.id, error: err.message });
      }
    }
  }

  return Response.json({
    success: true,
    deadlines_checked: activeDeadlines.length,
    notifications_sent: notificationsSent,
    errors,
    run_at: new Date().toISOString(),
  });
});