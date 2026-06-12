import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const email = 'btaylor@lienguard.us';
    const role = 'admin';
    
    // Invite user through Base44's built-in system
    await base44.users.inviteUser(email, role);
    
    return Response.json({ 
      success: true, 
      message: 'Internal user invited successfully. Check email for password setup link.',
      email
    });
  } catch (error) {
    return Response.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
});