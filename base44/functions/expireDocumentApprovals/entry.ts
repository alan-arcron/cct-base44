import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const FOUR_MONTHS_MS = 4 * 30 * 24 * 60 * 60 * 1000;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (user?.role !== 'admin' && user?.role !== 'master_admin') {
      // Allow scheduled (no-user) calls via service role
    }

    const serviceBase44 = base44.asServiceRole;
    const now = Date.now();

    // Get all CRM_DOCUMENT_APPROVED audit events
    const approvedEvents = await serviceBase44.entities.AuditEvent.filter({
      action: 'CRM_DOCUMENT_APPROVED'
    });

    // Get all revoked events to skip already-revoked docs
    const revokedEvents = await serviceBase44.entities.AuditEvent.filter({
      action: 'CRM_DOCUMENT_APPROVAL_REVOKED'
    });

    // Get all re-approved events after revocation
    const revokedSet = new Set(revokedEvents.map(e => {
      const match = e.details?.match(/^doc_type:([^\s|]+)/);
      return match ? `${e.entity_id}:${match[1]}` : null;
    }).filter(Boolean));

    // Get already expired notifications to avoid duplicates
    const alreadyExpiredEvents = await serviceBase44.entities.AuditEvent.filter({
      action: 'CRM_DOCUMENT_APPROVAL_EXPIRED'
    });
    const alreadyExpiredSet = new Set(alreadyExpiredEvents.map(e => {
      const match = e.details?.match(/^doc_type:([^\s|]+)/);
      return match ? `${e.entity_id}:${match[1]}` : null;
    }).filter(Boolean));

    let expiredCount = 0;

    for (const event of approvedEvents) {
      const match = event.details?.match(/^doc_type:([^\s|]+)/);
      const docType = match ? match[1] : null;
      if (!docType) continue;

      const key = `${event.entity_id}:${docType}`;

      // Skip if already revoked or already marked expired
      if (revokedSet.has(key) || alreadyExpiredSet.has(key)) continue;

      const approvedAt = new Date(event.created_date).getTime();
      if ((now - approvedAt) > FOUR_MONTHS_MS) {
        // Check if document has been mailed (sent status)
        const documents = await serviceBase44.entities.Document.filter({
          project_id: event.entity_id,
          status: 'sent',
        });
        const isMailed = documents.some(d => d.type === docType || d.title?.includes(docType));

        if (!isMailed) {
          // Create expiry audit event
          await serviceBase44.entities.AuditEvent.create({
            entity_type: 'Project',
            entity_id: event.entity_id,
            action: 'CRM_DOCUMENT_APPROVAL_EXPIRED',
            user_email: 'system',
            details: `doc_type:${docType} | Approval expired after 4 months without mailing. Re-approval required.`,
            organization_id: event.organization_id,
          });
          expiredCount++;
        }
      }
    }

    return Response.json({ success: true, expired: expiredCount });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});