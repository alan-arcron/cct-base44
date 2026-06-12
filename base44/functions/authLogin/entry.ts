import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return Response.json(
        { error: 'Username and password required' },
        { status: 400 }
      );
    }

    const base44 = createClientFromRequest(req);

    // Find auth account by username or email (case-insensitive)
    const accounts = await base44.asServiceRole.entities.AuthAccount.filter({});
    const account = accounts.find(
      u => (u.username && u.username.toLowerCase() === username.toLowerCase()) ||
           (u.email && u.email.toLowerCase() === username.toLowerCase())
    );

    if (!account || !account.password_hash) {
      return Response.json(
        { error: 'Invalid username or password' },
        { status: 401 }
      );
    }

    // Verify password - SHA256
    const encoder = new TextEncoder();
    const passwordBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(password + 'cct-salt-2026'));
    const passwordHash = Array.from(new Uint8Array(passwordBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    if (passwordHash !== account.password_hash) {
      return Response.json(
        { error: 'Invalid username or password' },
        { status: 401 }
      );
    }

    if (!account.is_active) {
      return Response.json(
        { error: 'Account is inactive' },
        { status: 403 }
      );
    }

    // Get organization membership
    const orgUsers = await base44.asServiceRole.entities.OrganizationUser.filter({
      user_id: account.id,
      is_active: true
    });

    if (orgUsers.length === 0) {
      return Response.json(
        { error: 'No active organization membership' },
        { status: 403 }
      );
    }

    // Return account data with auth context
    return Response.json({
      success: true,
      user: {
        id: account.id,
        username: account.username,
        full_name: account.full_name,
        email: account.email,
        role: account.role,
        organization_id: account.organization_id,
        organizations: orgUsers.map(ou => ({
          id: ou.organization_id,
          role: ou.role,
          is_active: ou.is_active
        }))
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return Response.json(
      { error: 'Authentication failed' },
      { status: 500 }
    );
  }
});