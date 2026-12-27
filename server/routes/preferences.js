import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/preferences
router.get('/', async (req, res) => {
  try {
    let { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    if (!profile) {
      const { data: created, error: createError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: req.user.id,
          full_name: req.user.user_metadata?.full_name || '',
          email: req.user.email || '',
          email_notifications: true,
          in_app_notifications: true,
          push_notifications: false,
        })
        .select()
        .single();

      if (createError) {
        return res.status(400).json({ error: createError.message });
      }
      profile = created;
    }

    return res.json({ data: profile });
  } catch (err) {
    console.error('[Preferences Route] GET / error:', err);
    return res.status(500).json({ error: 'Failed to load user preferences.' });
  }
});

// PUT /api/preferences
router.put('/', async (req, res) => {
  try {
    const body = req.body || {};

    const { data: existing } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .maybeSingle();

    const upsertPayload = {
      id: req.user.id,
      full_name:
        typeof body.full_name === 'string'
          ? body.full_name.trim()
          : existing?.full_name ?? req.user.user_metadata?.full_name ?? '',
      email: existing?.email || req.user.email || '',
      email_notifications:
        typeof body.email_notifications === 'boolean'
          ? body.email_notifications
          : existing?.email_notifications ?? true,
      in_app_notifications:
        typeof body.in_app_notifications === 'boolean'
          ? body.in_app_notifications
          : existing?.in_app_notifications ?? true,
      push_notifications:
        typeof body.push_notifications === 'boolean'
          ? body.push_notifications
          : existing?.push_notifications ?? false,
    };

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .upsert(upsertPayload)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    // Keep auth metadata full_name synced when updated
    if (typeof body.full_name === 'string') {
      await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
        user_metadata: {
          ...req.user.user_metadata,
          full_name: upsertPayload.full_name,
        },
      });
    }

    return res.json({ data });
  } catch (err) {
    console.error('[Preferences Route] PUT / error:', err);
    return res.status(500).json({ error: 'Failed to update preferences.' });
  }
});

// DELETE /api/preferences/account
router.delete('/account', async (req, res) => {
  try {
    // Clean up user's storage files
    const { data: files } = await supabaseAdmin.storage
      .from('expirex-documents')
      .list(req.user.id, { limit: 1000 });

    if (files && files.length > 0) {
      const paths = files.map((f) => `${req.user.id}/${f.name}`);
      await supabaseAdmin.storage.from('expirex-documents').remove(paths);
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(req.user.id);
    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('[Preferences Route] DELETE /account error:', err);
    return res.status(500).json({ error: 'Failed to delete account.' });
  }
});

export default router;
