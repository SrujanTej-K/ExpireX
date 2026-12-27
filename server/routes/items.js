import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();
router.use(requireAuth);

const VALID_CATEGORIES = new Set(['grocery', 'medicine', 'electronics']);

function emptyToNull(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildItemPayload(body) {
  return {
    category: body.category,
    name: String(body.name || '').trim(),
    brand_or_manufacturer: emptyToNull(body.brand_or_manufacturer),
    batch_or_model_number: emptyToNull(body.batch_or_model_number),
    serial_number: emptyToNull(body.serial_number),
    manufacturing_date: emptyToNull(body.manufacturing_date),
    purchase_date: emptyToNull(body.purchase_date),
    expiry_date: emptyToNull(body.expiry_date),
    warranty_start_date: emptyToNull(body.warranty_start_date),
    warranty_end_date: emptyToNull(body.warranty_end_date),
    notes: emptyToNull(body.notes),
    image_url: emptyToNull(body.image_url),
    document_url: emptyToNull(body.document_url),
    document_name: emptyToNull(body.document_name),
  };
}

function extractStoragePath(urlOrPath) {
  if (!urlOrPath) return null;
  if (!urlOrPath.startsWith('http')) return urlOrPath;
  const marker = '/expirex-documents/';
  const idx = urlOrPath.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(urlOrPath.slice(idx + marker.length).split('?')[0]);
}

// GET /api/items
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = supabaseAdmin
      .from('items')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (category && VALID_CATEGORIES.has(category)) {
      query = query.eq('category', category);
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      query = query.or(
        `name.ilike.%${q}%,brand_or_manufacturer.ilike.%${q}%,batch_or_model_number.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    return res.json({ data: data || [] });
  } catch (err) {
    console.error('[Items Route] GET / error:', err);
    return res.status(500).json({ error: 'Failed to load items.' });
  }
});

// GET /api/items/:id
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('items')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (error) {
      return res.status(400).json({ error: error.message });
    }
    if (!data) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    return res.json({ data });
  } catch (err) {
    console.error('[Items Route] GET /:id error:', err);
    return res.status(500).json({ error: 'Failed to load item.' });
  }
});

// POST /api/items
router.post('/', async (req, res) => {
  try {
    const payload = buildItemPayload(req.body || {});
    if (!VALID_CATEGORIES.has(payload.category)) {
      return res.status(400).json({ error: 'Invalid item category.' });
    }
    if (!payload.name) {
      return res.status(400).json({ error: 'Item name is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('items')
      .insert({
        ...payload,
        user_id: req.user.id,
      })
      .select()
      .single();

    if (error) {
      return res.status(400).json({ error: error.message });
    }
    return res.status(201).json({ data });
  } catch (err) {
    console.error('[Items Route] POST / error:', err);
    return res.status(500).json({ error: 'Failed to create item.' });
  }
});

// PUT /api/items/:id
router.put('/:id', async (req, res) => {
  try {
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('items')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (fetchError) {
      return res.status(400).json({ error: fetchError.message });
    }
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const merged = {
      ...existing,
      ...(req.body || {}),
    };
    const payload = buildItemPayload(merged);

    if (!VALID_CATEGORIES.has(payload.category)) {
      return res.status(400).json({ error: 'Invalid item category.' });
    }
    if (!payload.name) {
      return res.status(400).json({ error: 'Item name is required.' });
    }

    const { data, error } = await supabaseAdmin
      .from('items')
      .update(payload)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    // Reset milestone notifications if tracked dates changed so future reminders stay accurate
    if (
      existing.expiry_date !== data.expiry_date ||
      existing.warranty_end_date !== data.warranty_end_date
    ) {
      await supabaseAdmin
        .from('notifications')
        .delete()
        .eq('item_id', data.id)
        .eq('user_id', req.user.id);
    }

    return res.json({ data });
  } catch (err) {
    console.error('[Items Route] PUT /:id error:', err);
    return res.status(500).json({ error: 'Failed to update item.' });
  }
});

// DELETE /api/items/:id
router.delete('/:id', async (req, res) => {
  try {
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('items')
      .select('id, image_url, document_url')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (fetchError) {
      return res.status(400).json({ error: fetchError.message });
    }
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const pathsToDelete = Array.from(
      new Set(
        [extractStoragePath(existing.image_url), extractStoragePath(existing.document_url)].filter(
          (p) => p && p.startsWith(`${req.user.id}/`)
        )
      )
    );

    if (pathsToDelete.length > 0) {
      await supabaseAdmin.storage.from('expirex-documents').remove(pathsToDelete);
    }

    const { error } = await supabaseAdmin
      .from('items')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.json({ success: true, id: req.params.id });
  } catch (err) {
    console.error('[Items Route] DELETE /:id error:', err);
    return res.status(500).json({ error: 'Failed to delete item.' });
  }
});

export default router;
