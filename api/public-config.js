const { SUPABASE_URL, SUPABASE_ANON_KEY, isConfigured, json } = require('./_supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  const configured = isConfigured();
  return json(res, 200, {
    mode: configured ? 'supabase' : 'local',
    configured,
    supabaseUrl: SUPABASE_URL || null,
    supabaseAnonKey: SUPABASE_ANON_KEY || null
  });
};
