const { SUPABASE_URL, SUPABASE_ANON_KEY, isConfigured, json } = require('./_supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  return json(res, 200, {
    configured: isConfigured(),
    supabaseUrl: SUPABASE_URL || null,
    supabaseAnonKey: SUPABASE_ANON_KEY || null
  });
};
