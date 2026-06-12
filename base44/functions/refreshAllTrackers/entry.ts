import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const EASYPOST_API_KEY = Deno.env.get('EASYPOST_API_KEY');
const EASYPOST_BASE = 'https://api.easypost.com/v2';

async function easypostGet(path) {
  const res = await fetch(`${EASYPOST_BASE}${path}`, {
    headers: {
      'Authorization': `Basic ${btoa(EASYPOST_API_KEY + ':')}`,
      'Content-Type': 'application/json',
    },
  });
  return res.json();
}

function normalizeStatus(epStatus) {
  const map = {
    'pre_transit': 'pre_transit', 'in_transit': 'in_transit',
    'out_for_delivery': 'out_for_delivery', 'delivered': 'delivered',
    'return_to_sender': 'return_to_sender', 'failure': 'failure',
    'cancelled': 'cancelled', 'error': 'error', 'unknown': 'unknown',
  };
  return map[epStatus] || 'unknown';
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (user?.role !== 'admin' && user?.role !== 'master_admin') {
    return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  // Fetch all active (non-terminal) trackers
  const trackers = await base44.asServiceRole.entities.MailingTracker.filter({});
  const activeTrackers = trackers.filter(t =>
    t.easypost_tracker_id &&
    !['delivered', 'return_to_sender', 'failure', 'cancelled'].includes(t.status)
  );

  let updated = 0;
  let returned = 0;

  for (const tracker of activeTrackers) {
    const epResult = await easypostGet(`/trackers/${tracker.easypost_tracker_id}`);
    if (epResult.error) {
      console.error(`Error refreshing tracker ${tracker.id}: ${epResult.error.message}`);
      continue;
    }

    const lastEvent = epResult.tracking_details?.slice(-1)[0];
    const newStatus = normalizeStatus(epResult.status);

    const updateData = {
      status: newStatus,
      status_detail: epResult.status_detail || lastEvent?.message || '',
      est_delivery_date: epResult.est_delivery_date || tracker.est_delivery_date || null,
      last_event_at: lastEvent?.datetime || tracker.last_event_at || null,
      last_event_location: lastEvent?.tracking_location
        ? [lastEvent.tracking_location.city, lastEvent.tracking_location.state].filter(Boolean).join(', ')
        : tracker.last_event_location || '',
      events_json: JSON.stringify(epResult.tracking_details || []),
    };

    if (newStatus === 'delivered' && !tracker.delivered_at) {
      updateData.delivered_at = lastEvent?.datetime || new Date().toISOString();
    }

    await base44.asServiceRole.entities.MailingTracker.update(tracker.id, updateData);
    updated++;

    // Auto-notify on returned mail
    if (['return_to_sender', 'failure'].includes(newStatus) && !tracker.return_notified) {
      // Find the project to get organization info
      if (tracker.project_id) {
        const projects = await base44.asServiceRole.entities.Project.filter({ id: tracker.project_id });
        const project = projects[0];
        if (project?.organization_id) {
          const orgs = await base44.asServiceRole.entities.Organization.filter({ id: project.organization_id });
          const org = orgs[0];

          // Send notification email to assigned CRM or admin
          const notifyEmail = project.assigned_crm_email || user.email;
          const docTitle = tracker.recipient_name ? `to ${tracker.recipient_name}` : `(Tracking: ${tracker.tracking_number})`;

          await base44.asServiceRole.integrations.Core.SendEmail({
            to: notifyEmail,
            subject: `⚠️ Mail Returned — ${project.name}`,
            body: `<div style="font-family:Inter,sans-serif;color:#111827">
              <h2 style="color:#DC2626">Mail Returned Undelivered</h2>
              <p>A mailed document for project <strong>${project.name}</strong> (${org?.name || 'Unknown Client'}) has been returned by the carrier.</p>
              <table style="margin:16px 0;border-collapse:collapse;font-size:14px">
                <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Document:</td><td style="padding:4px 0">${docTitle}</td></tr>
                <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Tracking #:</td><td style="padding:4px 0">${tracker.tracking_number}</td></tr>
                <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Carrier:</td><td style="padding:4px 0">${tracker.carrier}</td></tr>
                <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Status:</td><td style="padding:4px 0;color:#DC2626;font-weight:600">${newStatus === 'return_to_sender' ? 'Return to Sender' : 'Delivery Failure'}</td></tr>
                <tr><td style="padding:4px 12px 4px 0;color:#6b7280">Last Location:</td><td style="padding:4px 0">${updateData.last_event_location || 'Unknown'}</td></tr>
              </table>
              <p style="color:#6b7280;font-size:13px">Please investigate and re-mail if necessary. Check the Mailing Queue tracking dashboard for full details.</p>
            </div>`,
          });

          // Also create an audit event
          await base44.asServiceRole.entities.AuditEvent.create({
            entity_type: 'Document',
            entity_id: tracker.document_id,
            action: 'MAIL_RETURNED',
            user_email: 'system',
            organization_id: project.organization_id,
            details: `Mail returned for project "${project.name}". Tracking: ${tracker.tracking_number}. Status: ${newStatus}. Notification sent to ${notifyEmail}.`,
          });

          await base44.asServiceRole.entities.MailingTracker.update(tracker.id, { return_notified: true });
          returned++;
        }
      }
    }
  }

  return Response.json({
    message: `Refreshed ${updated} trackers. ${returned} return notifications sent.`,
    updated,
    returned,
    total_active: activeTrackers.length,
  });
});