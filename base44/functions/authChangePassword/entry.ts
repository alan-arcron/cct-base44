import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { current_password, new_password } = await req.json();

    if (!current_password || !new_password) {
      return Response.json(
        { error: 'Both passwords required' },
        { status: 400 }
      );
    }

    // Fetch auth account to verify current password — match by email since AuthAccount IDs differ from platform user IDs
    const accounts = await base44.asServiceRole.entities.AuthAccount.filter({ email: user.email });
    const userRecord = accounts[0];

    if (!userRecord || !userRecord.password_hash) {
      return Response.json(
        { error: 'User record not found' },
        { status: 404 }
      );
    }

    // Verify current password - SHA256
    const encoder = new TextEncoder();
    const currentBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(current_password + 'cct-salt-2026'));
    const currentHash = Array.from(new Uint8Array(currentBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    if (currentHash !== userRecord.password_hash) {
      return Response.json(
        { error: 'Current password is incorrect' },
        { status: 401 }
      );
    }

    // Hash new password
    const newBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(new_password + 'cct-salt-2026'));
    const newPasswordHash = Array.from(new Uint8Array(newBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    // Update password
    await base44.asServiceRole.entities.AuthAccount.update(userRecord.id, {
      password_hash: newPasswordHash
    });

    return Response.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Password change error:', error);
    return Response.json(
      { error: 'Failed to change password' },
      { status: 500 }
    );
  }
});