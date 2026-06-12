import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    const email = 'btaylor@lienguard.us';
    
    // Check if user exists
    const users = await base44.asServiceRole.entities.User.filter({ email });
    
    if (users.length === 0) {
      // Create user if doesn't exist
      const newUser = await base44.asServiceRole.entities.User.create({
        email,
        full_name: 'Brian Taylor',
        role: 'internal_admin',
        is_active: true
      });
      
      return Response.json({ 
        success: true, 
        message: 'User created. They can now use the "Forgot Password" feature on the login page.',
        user: newUser
      });
    }
    
    // User exists - update role if needed
    const user = users[0];
    if (user.role !== 'internal_admin') {
      await base44.asServiceRole.entities.User.update(user.id, {
        role: 'internal_admin'
      });
    }
    
    return Response.json({ 
      success: true, 
      message: 'User exists. They can use the "Forgot Password" feature on the login page to set/reset their password.',
      email
    });
  } catch (error) {
    return Response.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
});