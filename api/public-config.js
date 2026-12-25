const { SUPABASE_URL, SUPABASE_ANON_KEY, isConfigured, json } = require('./_supabase');

function isLocalhostReq(req) {
  const host = String(req.headers.host || '').toLowerCase();
  return !process.env.VERCEL && (host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]'));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  const configured = isConfigured();
  return json(res, 200, {
    mode: configured ? 'supabase' : 'local',
    configured,
    localQuickLogin: !configured && isLocalhostReq(req),
    supabaseUrl: SUPABASE_URL || null,
    supabaseAnonKey: SUPABASE_ANON_KEY || null
  });
};
