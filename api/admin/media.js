const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, json, readJsonBody, requireAdmin } = require('../_supabase');
const localStore = require('../_local_store');

const BUCKET = 'campaign-media';
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']);

module.exports = async function handler(req, res) {
  const auth = await requireAdmin(req, res);
  if (!auth) return;

  try {
    if (auth.mode === 'local') {
      if (req.method === 'GET') return json(res, 200, { items: localStore.listMedia() });
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const ct = String(body.contentType || 'image/webp');
        if (!ALLOWED_MIME.has(ct)) {
          return json(res, 400, { error: 'Unsupported image type. Use JPG, PNG, WebP, GIF, or SVG.' });
        }
        return json(res, 201, localStore.saveMedia(body.fileName, body.base64, ct));
      }
      if (req.method === 'DELETE') {
        const body = await readJsonBody(req);
        localStore.deleteMedia(body.name);
        return json(res, 200, { success: true });
      }
      return json(res, 405, { error: 'Method not allowed' });
    }
    if (req.method === 'GET') {
      const resp = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${BUCKET}`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prefix: '', limit: 200, offset: 0, sortBy: { column: 'created_at', order: 'desc' } })
      });
      if (!resp.ok) {
        const txt = await resp.text();
        return json(res, resp.status, { error: txt || 'Failed to list media' });
      }
      const files = await resp.json();
      const items = (Array.isArray(files) ? files : [])
        .filter((f) => f.name && !f.name.endsWith('/'))
        .map((f) => ({
          name: f.name,
          id: f.id,
          created_at: f.created_at,
          size: f.metadata && f.metadata.size ? f.metadata.size : 0,
          url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(f.name)}`
        }));
      return json(res, 200, { items });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const rawName = String(body.fileName || `upload-${Date.now()}.webp`).replace(/[^a-zA-Z0-9._-]/g, '-');
      const contentType = String(body.contentType || 'image/webp');
      if (!ALLOWED_MIME.has(contentType)) {
        return json(res, 400, { error: 'Unsupported image type. Use JPG, PNG, WebP, GIF, or SVG.' });
      }
      const base64Data = String(body.base64 || '').replace(/^data:[^;]+;base64,/, '');
      if (!base64Data) return json(res, 400, { error: 'Missing image data' });

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length > 8 * 1024 * 1024) {
        return json(res, 400, { error: 'Image must be 8 MB or smaller' });
      }

      const objectPath = `${Date.now()}-${rawName}`;
      const uploadResp = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeURIComponent(objectPath)}`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': contentType,
          'x-upsert': 'true'
        },
        body: buffer
      });
      if (!uploadResp.ok) {
        const txt = await uploadResp.text();
        return json(res, uploadResp.status, { error: txt || 'Upload failed' });
      }
      const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(objectPath)}`;
      return json(res, 201, { name: objectPath, url: publicUrl });
    }

    if (req.method === 'DELETE') {
      const body = await readJsonBody(req);
      const name = String(body.name || '');
      if (!name) return json(res, 400, { error: 'File name is required' });

      const delResp = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
        method: 'DELETE',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prefixes: [name] })
      });
      if (!delResp.ok) {
        const txt = await delResp.text();
        return json(res, delResp.status, { error: txt || 'Delete failed' });
      }
      return json(res, 200, { success: true });
    }

    return json(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return json(res, 500, { error: err.message || 'Media error' });
  }
};
