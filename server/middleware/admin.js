import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';

export async function adminMiddleware(req, res, next) {
  if (!isSupabaseConfigured || !supabaseAdmin) {
    return res.status(503).json({
      error: 'Supabase is not configured on the server. Check server/.env.',
    });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Missing access token.' });
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, full_name, email')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      return res.status(500).json({ error: 'Failed to verify admin privileges.' });
    }

    if (!profile || profile.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin privileges required.' });
    }

    req.user = user;
    req.adminProfile = profile;
    next();
  } catch (err) {
    console.error('[AdminMiddleware] Error:', err.message);
    return res.status(500).json({ error: 'Admin authorization check failed.' });
  }
}
