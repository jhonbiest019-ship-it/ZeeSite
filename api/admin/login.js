const { isConfigured, json, readJsonBody } = require('../_supabase');
const localStore = require('../_local_store');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  if (isConfigured()) {
    return json(res, 400, { error: 'Use Supabase Auth when Supabase is configured.' });
  }
  try {
    const body = await readJsonBody(req);
    const result = localStore.authenticate(body.email, body.password);
    if (!result) {
      return json(res, 401, { error: 'Invalid admin email or password.' });
    }
    return json(res, 200, result);
  } catch (err) {
    return json(res, 400, { error: err.message || 'Login failed' });
  }
};
