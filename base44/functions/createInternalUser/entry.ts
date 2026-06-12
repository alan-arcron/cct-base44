import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Check if user already exists
    const existingUsers = await base44.asServiceRole.entities.User.filter({ 
      email: 'btaylor@lienguard.us' 
    });
    
    if (existingUsers.length > 0) {
      return Response.json({ 
        success: false, 
        message: 'User already exists',
        user: existingUsers[0]
      });
    }
    
    // Create internal admin user
    const user = await base44.asServiceRole.entities.User.create({
      email: 'btaylor@lienguard.us',
      full_name: 'Brian Taylor',
      role: 'internal_admin',
      is_active: true
    });
    
    return Response.json({ 
      success: true, 
      message: 'Internal user created successfully. Please set password via login.',
      user 
    });
  } catch (error) {
    return Response.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
});