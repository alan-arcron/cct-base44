import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Hash "admin123" with the same salt used in authChangePassword
    const encoder = new TextEncoder();
    const buffer = await crypto.subtle.digest('SHA-256', encoder.encode('admin123' + 'cct-salt-2026'));
    const passwordHash = Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    // Find AuthAccount by email
    const accounts = await base44.asServiceRole.entities.AuthAccount.filter({ email: user.email });
    const authAccount = accounts[0];

    if (!authAccount) {
      return Response.json({ error: 'Auth account not found' }, { status: 404 });
    }

    // Update password
    await base44.asServiceRole.entities.AuthAccount.update(authAccount.id, {
      password_hash: passwordHash
    });

    return Response.json({
      success: true,
      message: 'Password set to admin123'
    });
  } catch (error) {
    console.error('Error:', error);
    return Response.json({ error: 'Failed to set password' }, { status: 500 });
  }
});