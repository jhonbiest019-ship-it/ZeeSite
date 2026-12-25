const crypto = require('crypto');
const { json, readJsonBody, sbRest, requireAdmin } = require('../_supabase');
const localStore = require('../_local_store');

const ALLOWED_TABLES = {
  banners: ['event_id', 'title', 'subtitle', 'image_url', 'button_text', 'button_url', 'placement', 'is_enabled', 'display_order'],
  promotional_posts: ['event_id', 'title', 'description', 'image_url', 'button_text', 'button_url', 'placement', 'is_enabled', 'display_order'],
  highlights: ['event_id', 'title', 'description', 'image_url', 'button_url', 'is_enabled', 'display_order']
};

function sanitizePayload(table, body) {
  const cols = ALLOWED_TABLES[table];
  const out = {};
  for (const col of cols) {
    if (body[col] !== undefined) {
      if (col === 'is_enabled') out[col] = Boolean(body[col]);
      else if (col === 'display_order') out[col] = Number(body[col]) || 0;
      else out[col] = String(body[col] ?? '').trim();
    }
  }
  return out;
}

module.exports = async function handler(req, res) {
  const auth = await requireAdmin(req, res);
  if (!auth) return;

  try {
    const body = await readJsonBody(req);
    const table = body.table || (req.query && req.query.table);
    if (!ALLOWED_TABLES[table]) {
      return json(res, 400, { error: 'Invalid item table. Must be banners, promotional_posts, or highlights.' });
    }

    if (auth.mode === 'local') {
      const db = localStore.readDb();
      const now = new Date().toISOString();
      if (req.method === 'POST') {
        const payload = sanitizePayload(table, body);
        if (!payload.event_id) return json(res, 400, { error: 'event_id is required' });
        if (!payload.image_url) return json(res, 400, { error: 'image_url is required' });
        const item = { id: crypto.randomUUID(), ...payload, created_at: now, updated_at: now };
        db[table].push(item);
        localStore.writeDb(db);
        return json(res, 201, { item });
      }
      if (req.method === 'PATCH') {
        if (body.action === 'reorder' && Array.isArray(body.orders)) {
          body.orders.forEach((entry) => {
            const found = db[table].find((x) => x.id === entry.id);
            if (found) { found.display_order = Number(entry.display_order) || 0; found.updated_at = now; }
          });
          localStore.writeDb(db);
          return json(res, 200, { success: true });
        }
        const found = db[table].find((x) => x.id === body.id);
        if (!found) return json(res, 404, { error: 'Item not found' });
        Object.assign(found, sanitizePayload(table, body), { updated_at: now });
        localStore.writeDb(db);
        return json(res, 200, { item: found });
      }
      if (req.method === 'DELETE') {
        const id = body.id || (req.query && req.query.id);
        db[table] = db[table].filter((x) => x.id !== id);
        localStore.writeDb(db);
        return json(res, 200, { success: true });
      }
      return json(res, 405, { error: 'Method not allowed' });
    }

    if (req.method === 'POST') {
      const payload = sanitizePayload(table, body);
      if (!payload.event_id) return json(res, 400, { error: 'event_id is required' });
      if (!payload.image_url) return json(res, 400, { error: 'image_url is required' });
      const created = await sbRest(table, { method: 'POST', body: payload });
      return json(res, 201, { item: created[0] });
    }

    if (req.method === 'PATCH') {
      if (body.action === 'reorder' && Array.isArray(body.orders)) {
        await Promise.all(
          body.orders.map((entry) =>
            sbRest(`${table}?id=eq.${encodeURIComponent(entry.id)}`, {
              method: 'PATCH',
              body: { display_order: Number(entry.display_order) || 0 }
            })
          )
        );
        return json(res, 200, { success: true });
      }

      if (!body.id) return json(res, 400, { error: 'Item id is required' });
      const payload = sanitizePayload(table, body);
      const updated = await sbRest(`${table}?id=eq.${encodeURIComponent(body.id)}`, { method: 'PATCH', body: payload });
      return json(res, 200, { item: updated[0] || null });
    }

    if (req.method === 'DELETE') {
      const id = body.id || (req.query && req.query.id);
      if (!id) return json(res, 400, { error: 'Item id is required' });
      await sbRest(`${table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return json(res, 200, { success: true });
    }

    return json(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return json(res, err.status || 500, { error: err.message || 'Item operation failed' });
  }
};
