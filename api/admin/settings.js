const { json, readJsonBody, sbRest, requireAdmin } = require('../_supabase');
const localStore = require('../_local_store');

module.exports = async function handler(req, res) {
  if (req.method !== 'PATCH') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;

  try {
    const body = await readJsonBody(req);
    if (auth.mode === 'local') {
      const db = localStore.readDb();
      if (body.scheduler_enabled !== undefined) db.site_settings.scheduler_enabled = Boolean(body.scheduler_enabled);
      if (body.timezone !== undefined) db.site_settings.timezone = String(body.timezone || 'America/New_York').trim();
      db.site_settings.updated_at = new Date().toISOString();
      localStore.writeDb(db);
      return json(res, 200, { settings: db.site_settings });
    }
    const patch = {};
    if (body.scheduler_enabled !== undefined) patch.scheduler_enabled = Boolean(body.scheduler_enabled);
    if (body.timezone !== undefined) patch.timezone = String(body.timezone || 'America/New_York').trim();

    const updated = await sbRest('site_settings?id=eq.1', { method: 'PATCH', body: patch });
    return json(res, 200, { settings: updated[0] || null });
  } catch (err) {
    return json(res, 500, { error: err.message || 'Failed to update settings' });
  }
};
