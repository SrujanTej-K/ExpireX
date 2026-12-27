import express from 'express';
import { adminMiddleware } from '../middleware/admin.js';
import { supabaseAdmin } from '../config/supabase.js';
import { runReminderCheck } from '../jobs/reminderCron.js';

const router = express.Router();
router.use(adminMiddleware);

function getTodayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function parseDateUtcMidnight(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

function getRelevantDate(item) {
  if (item.category === 'electronics') {
    return item.warranty_end_date || item.expiry_date || null;
  }
  return item.expiry_date || item.warranty_end_date || null;
}

function extractStoragePath(urlOrPath) {
  if (!urlOrPath) return null;
  if (!urlOrPath.startsWith('http')) return urlOrPath;
  const marker = '/expirex-documents/';
  const idx = urlOrPath.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(urlOrPath.slice(idx + marker.length).split('?')[0]);
}

// GET /api/admin/stats
router.get('/stats', async (_req, res) => {
  try {
    const [{ count: totalUsers, error: usersErr }, { data: items, error: itemsErr }] =
      await Promise.all([
        supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }),
        supabaseAdmin.from('items').select('*'),
      ]);

    if (usersErr) return res.status(400).json({ error: usersErr.message });
    if (itemsErr) return res.status(400).json({ error: itemsErr.message });

    const today = getTodayUtcMidnight();
    let expiringSoon = 0;
    let expiredItems = 0;
    let activeWarranties = 0;
    let ocrScansProcessed = 0;
    const categoryBreakdown = {
      grocery: 0,
      medicine: 0,
      electronics: 0,
    };

    for (const item of items || []) {
      if (categoryBreakdown[item.category] !== undefined) {
        categoryBreakdown[item.category] += 1;
      }

      if (item.image_url || item.document_url) {
        ocrScansProcessed += 1;
      }

      const targetDate = getRelevantDate(item);
      if (!targetDate) continue;
      const targetMidnight = parseDateUtcMidnight(targetDate);
      if (!targetMidnight) continue;

      const daysLeft = Math.round((targetMidnight.getTime() - today.getTime()) / 86400000);

      if (daysLeft <= 0) {
        expiredItems += 1;
      } else if (daysLeft <= 14) {
        expiringSoon += 1;
      }

      if (item.category === 'electronics' && daysLeft > 0) {
        activeWarranties += 1;
      }
    }

    return res.json({
      data: {
        totalUsers: totalUsers || 0,
        totalItems: (items || []).length,
        expiringSoon,
        expiredItems,
        activeWarranties,
        ocrScansProcessed,
        categoryBreakdown,
      },
    });
  } catch (err) {
    console.error('[Admin Route] GET /stats error:', err);
    return res.status(500).json({ error: 'Failed to load admin statistics.' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || '').trim().toLowerCase();

    const [{ data: profiles, error: profErr }, { data: items, error: itemsErr }] =
      await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select('id, full_name, email, role, created_at')
          .order('created_at', { ascending: false }),
        supabaseAdmin.from('items').select('user_id'),
      ]);

    if (profErr) return res.status(400).json({ error: profErr.message });
    if (itemsErr) return res.status(400).json({ error: itemsErr.message });

    const countsByUser = new Map();
    for (const row of items || []) {
      countsByUser.set(row.user_id, (countsByUser.get(row.user_id) || 0) + 1);
    }

    let users = (profiles || []).map((p) => ({
      ...p,
      role: p.role || 'user',
      total_items_count: countsByUser.get(p.id) || 0,
    }));

    if (roleFilter === 'user' || roleFilter === 'admin') {
      users = users.filter((u) => u.role === roleFilter);
    }

    if (search) {
      users = users.filter(
        (u) =>
          (u.full_name || '').toLowerCase().includes(search) ||
          (u.email || '').toLowerCase().includes(search)
      );
    }

    return res.json({ data: users });
  } catch (err) {
    console.error('[Admin Route] GET /users error:', err);
    return res.status(500).json({ error: 'Failed to load users.' });
  }
});

// PATCH /api/admin/users/:id/role
router.patch('/users/:id/role', async (req, res) => {
  try {
    const { role } = req.body || {};
    const targetId = req.params.id;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ error: "role must be either 'user' or 'admin'." });
    }

    if (targetId === req.user.id && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot demote your own admin account.' });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ role })
      .eq('id', targetId)
      .select()
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'User profile not found.' });

    return res.json({ data });
  } catch (err) {
    console.error('[Admin Route] PATCH /users/:id/role error:', err);
    return res.status(500).json({ error: 'Failed to update user role.' });
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    }

    const { data: files } = await supabaseAdmin.storage
      .from('expirex-documents')
      .list(targetId, { limit: 1000 });

    if (files && files.length > 0) {
      const paths = files.map((f) => `${targetId}/${f.name}`);
      await supabaseAdmin.storage.from('expirex-documents').remove(paths);
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(targetId);
    if (error) return res.status(400).json({ error: error.message });

    return res.json({ success: true, id: targetId });
  } catch (err) {
    console.error('[Admin Route] DELETE /users/:id error:', err);
    return res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// GET /api/admin/items
router.get('/items', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();

    let itemsQuery = supabaseAdmin
      .from('items')
      .select('*')
      .order('created_at', { ascending: false });

    if (['grocery', 'medicine', 'electronics'].includes(category)) {
      itemsQuery = itemsQuery.eq('category', category);
    }

    const [{ data: items, error: itemsErr }, { data: profiles, error: profErr }] =
      await Promise.all([
        itemsQuery,
        supabaseAdmin.from('profiles').select('id, full_name, email'),
      ]);

    if (itemsErr) return res.status(400).json({ error: itemsErr.message });
    if (profErr) return res.status(400).json({ error: profErr.message });

    const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

    let enriched = (items || []).map((item) => {
      const owner = profileMap.get(item.user_id);
      return {
        ...item,
        owner_name: owner?.full_name || 'Unknown',
        owner_email: owner?.email || '',
      };
    });

    if (search) {
      enriched = enriched.filter((item) => {
        const haystack = [
          item.name,
          item.brand_or_manufacturer,
          item.batch_or_model_number,
          item.serial_number,
          item.owner_name,
          item.owner_email,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(search);
      });
    }

    return res.json({ data: enriched });
  } catch (err) {
    console.error('[Admin Route] GET /items error:', err);
    return res.status(500).json({ error: 'Failed to load platform items.' });
  }
});

// DELETE /api/admin/items/:id
router.delete('/items/:id', async (req, res) => {
  try {
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('items')
      .select('id, user_id, image_url, document_url')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchError) return res.status(400).json({ error: fetchError.message });
    if (!existing) return res.status(404).json({ error: 'Item not found.' });

    const pathsToDelete = Array.from(
      new Set(
        [extractStoragePath(existing.image_url), extractStoragePath(existing.document_url)].filter(
          Boolean
        )
      )
    );

    if (pathsToDelete.length > 0) {
      await supabaseAdmin.storage.from('expirex-documents').remove(pathsToDelete);
    }

    const { error } = await supabaseAdmin.from('items').delete().eq('id', req.params.id);
    if (error) return res.status(400).json({ error: error.message });

    return res.json({ success: true, id: req.params.id });
  } catch (err) {
    console.error('[Admin Route] DELETE /items/:id error:', err);
    return res.status(500).json({ error: 'Failed to delete item.' });
  }
});

// POST /api/admin/trigger-reminders
router.post('/trigger-reminders', async (_req, res) => {
  try {
    const summary = await runReminderCheck();
    return res.json({
      message: 'Global reminder check completed across all users.',
      data: summary,
    });
  } catch (err) {
    console.error('[Admin Route] POST /trigger-reminders error:', err);
    return res.status(500).json({
      error: err.message || 'Failed to run global reminder check.',
    });
  }
});

export default router;
