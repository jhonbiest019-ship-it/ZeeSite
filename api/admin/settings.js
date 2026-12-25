const { json, readJsonBody, sbRest, requireAdmin } = require('../_supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'PATCH') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;

  try {
    const body = await readJsonBody(req);
    const patch = {};
    if (body.scheduler_enabled !== undefined) patch.scheduler_enabled = Boolean(body.scheduler_enabled);
    if (body.timezone !== undefined) patch.timezone = String(body.timezone || 'America/New_York').trim();

    const updated = await sbRest('site_settings?id=eq.1', { method: 'PATCH', body: patch });
    return json(res, 200, { settings: updated[0] || null });
  } catch (err) {
    return json(res, 500, { error: err.message || 'Failed to update settings' });
  }
};
