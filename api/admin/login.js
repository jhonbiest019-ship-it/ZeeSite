const { isConfigured, json, readJsonBody } = require('../_supabase');
const localStore = require('../_local_store');

function isLocalhostReq(req) {
  const host = String(req.headers.host || '').toLowerCase();
  const remote = String(req.socket?.remoteAddress || '');
  const isLocalHost = host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]');
  const isLocalAddr = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  return !process.env.VERCEL && isLocalHost && isLocalAddr;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  if (isConfigured()) {
    return json(res, 400, { error: 'Use Supabase Auth when Supabase is configured.' });
  }
  try {
    const body = await readJsonBody(req);
    if (body.quickLocal === true) {
      if (!isLocalhostReq(req)) {
        return json(res, 403, { error: 'Quick local login is only available on localhost.' });
      }
      const result = localStore.authenticate(
        localStore.LOCAL_ADMIN_EMAIL,
        process.env.LOCAL_ADMIN_PASSWORD || 'Zeeeadmin@2026'
      );
      return json(res, 200, result);
    }

    const result = localStore.authenticate(body.email, body.password);
    if (!result) {
      return json(res, 401, { error: 'Invalid admin email or password.' });
    }
    return json(res, 200, result);
  } catch (err) {
    return json(res, 400, { error: err.message || 'Login failed' });
  }
};
