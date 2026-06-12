import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const { username, email, password, full_name, organization_name } = await req.json();

    if (!username || !password || !email || !organization_name) {
      return Response.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const base44 = createClientFromRequest(req);

    // Check if username already exists
    const existingAccounts = await base44.asServiceRole.entities.AuthAccount.filter({});
    if (existingAccounts.some(u => u.username?.toLowerCase() === username.toLowerCase())) {
      return Response.json(
        { error: 'Username already exists' },
        { status: 409 }
      );
    }

    if (existingAccounts.some(u => u.email?.toLowerCase() === email.toLowerCase())) {
      return Response.json(
        { error: 'Email already exists' },
        { status: 409 }
      );
    }

    // Simple hash with crypto - SHA256
    const encoder = new TextEncoder();
    const passwordBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(password + 'cct-salt-2026'));
    const passwordHash = Array.from(new Uint8Array(passwordBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    // Create new organization (type: agency)
    const newOrganization = await base44.asServiceRole.entities.Organization.create({
      name: organization_name,
      type: 'agency',
      slug: organization_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    });

    // Create auth account
    const newAccount = await base44.asServiceRole.entities.AuthAccount.create({
      username,
      email,
      full_name: full_name || username,
      password_hash: passwordHash,
      is_active: true,
      organization_id: newOrganization.id,
      role: 'staff'
    });

    // Create organization membership
    await base44.asServiceRole.entities.OrganizationUser.create({
      organization_id: newOrganization.id,
      user_id: newAccount.id,
      role: 'staff',
      is_active: true
    });

    return Response.json({
      success: true,
      user: {
        id: newAccount.id,
        username: newAccount.username,
        email: newAccount.email,
        full_name: newAccount.full_name,
        organization_id: newAccount.organization_id
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    return Response.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
});