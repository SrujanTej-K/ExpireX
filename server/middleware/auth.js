import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';

export async function requireAuth(req, res, next) {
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
      error,
    } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('[AuthMiddleware] Error verifying token:', err.message);
    return res.status(500).json({ error: 'Authentication verification failed.' });
  }
}
