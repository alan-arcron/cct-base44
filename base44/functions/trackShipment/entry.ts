import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const EASYPOST_API_KEY = Deno.env.get('EASYPOST_API_KEY');
const EASYPOST_BASE = 'https://api.easypost.com/v2';

async function easypostRequest(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: {
      'Authorization': `Basic ${btoa(EASYPOST_API_KEY + ':')}`,
      'Content-Type': 'application/json',
    },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${EASYPOST_BASE}${path}`, opts);
  return res.json();
}

function normalizeStatus(epStatus) {
  const map = {
    'pre_transit': 'pre_transit',
    'in_transit': 'in_transit',
    'out_for_delivery': 'out_for_delivery',
    'delivered': 'delivered',
    'return_to_sender': 'return_to_sender',
    'failure': 'failure',
    'cancelled': 'cancelled',
    'error': 'error',
    'unknown': 'unknown',
  };
  return map[epStatus] || 'unknown';
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { action, tracking_number, carrier, document_id, project_id, organization_id, recipient_name, recipient_address, tracker_id } = await req.json();

  // ACTION: create — register a new tracker with EasyPost
  if (action === 'create') {
    if (!tracking_number || !carrier) {
      return Response.json({ error: 'tracking_number and carrier are required' }, { status: 400 });
    }

    const epResult = await easypostRequest('/trackers', 'POST', {
      tracker: { tracking_code: tracking_number, carrier: carrier },
    });

    if (epResult.error) {
      return Response.json({ error: epResult.error.message || 'EasyPost error' }, { status: 400 });
    }

    const lastEvent = epResult.tracking_details?.slice(-1)[0];

    return Response.json({
      easypost_tracker_id: epResult.id,
      status: normalizeStatus(epResult.status),
      status_detail: epResult.status_detail || lastEvent?.message || '',
      est_delivery_date: epResult.est_delivery_date || null,
      delivered_at: epResult.status === 'delivered' ? (lastEvent?.datetime || null) : null,
      last_event_at: lastEvent?.datetime || null,
      last_event_location: lastEvent?.tracking_location
        ? [lastEvent.tracking_location.city, lastEvent.tracking_location.state].filter(Boolean).join(', ')
        : '',
      events_json: JSON.stringify(epResult.tracking_details || []),
    });
  }

  // ACTION: refresh — get latest status for an existing tracker
  if (action === 'refresh') {
    if (!tracker_id) {
      return Response.json({ error: 'tracker_id is required' }, { status: 400 });
    }

    const epResult = await easypostRequest(`/trackers/${tracker_id}`);

    if (epResult.error) {
      return Response.json({ error: epResult.error.message || 'EasyPost error' }, { status: 400 });
    }

    const lastEvent = epResult.tracking_details?.slice(-1)[0];

    return Response.json({
      status: normalizeStatus(epResult.status),
      status_detail: epResult.status_detail || lastEvent?.message || '',
      est_delivery_date: epResult.est_delivery_date || null,
      delivered_at: epResult.status === 'delivered' ? (lastEvent?.datetime || null) : null,
      last_event_at: lastEvent?.datetime || null,
      last_event_location: lastEvent?.tracking_location
        ? [lastEvent.tracking_location.city, lastEvent.tracking_location.state].filter(Boolean).join(', ')
        : '',
      events_json: JSON.stringify(epResult.tracking_details || []),
    });
  }

  return Response.json({ error: 'Invalid action. Use "create" or "refresh".' }, { status: 400 });
});