import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const email = 'btaylor@lienguard.us';
    const username = 'btaylor@lienguard.us';
    const password = 'Lienguard123!';
    
    // Hash password with SHA256
    const encoder = new TextEncoder();
    const passwordBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(password + 'cct-salt-2026'));
    const passwordHash = Array.from(new Uint8Array(passwordBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Check if AuthAccount already exists
    const existingAccounts = await base44.asServiceRole.entities.AuthAccount.filter({ email });
    
    if (existingAccounts.length > 0) {
      // Update existing account
      await base44.asServiceRole.entities.AuthAccount.update(existingAccounts[0].id, {
        username,
        password_hash: passwordHash,
        full_name: 'Brian Taylor',
        role: 'internal_admin',
        is_active: true
      });
      
      return Response.json({ 
        success: true, 
        message: 'Internal user updated successfully',
        credentials: { username, password }
      });
    }
    
    // Create new AuthAccount
    const authAccount = await base44.asServiceRole.entities.AuthAccount.create({
      username,
      email,
      password_hash: passwordHash,
      full_name: 'Brian Taylor',
      role: 'internal_admin',
      is_active: true
    });
    
    return Response.json({ 
      success: true, 
      message: 'Internal user created successfully',
      credentials: { username, password },
      account: authAccount
    });
  } catch (error) {
    return Response.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
});