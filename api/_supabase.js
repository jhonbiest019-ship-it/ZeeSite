const localStore = require('./_local_store');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY);
}

function json(res, status, data, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  Object.entries(extraHeaders).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 12 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

async function sbRest(path, { method = 'GET', body, headers = {}, useService = true } = {}) {
  const key = useService ? SUPABASE_SERVICE_ROLE_KEY : SUPABASE_ANON_KEY;
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await resp.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (!resp.ok) {
    const msg = (parsed && (parsed.message || parsed.error_description || parsed.error)) || `Supabase error (${resp.status})`;
    const err = new Error(msg);
    err.status = resp.status;
    err.details = parsed;
    throw err;
  }
  return parsed;
}

async function sbRpc(fnName, params = {}) {
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(params)
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`RPC ${fnName} failed (${resp.status}): ${text}`);
  }
  const text = await resp.text();
  return text ? JSON.parse(text) : null;
}

async function requireAdmin(req, res) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    json(res, 401, { error: 'Unauthorized: Missing bearer token' });
    return null;
  }

  if (!isConfigured()) {
    const localUser = localStore.verifyToken(token);
    if (!localUser) {
      json(res, 401, { error: 'Unauthorized: Invalid or expired session' });
      return null;
    }
    return {
      mode: 'local',
      user: { id: 'local-admin', email: localUser.email },
      admin: { user_id: 'local-admin', email: localUser.email, role: 'admin' }
    };
  }

  const userResp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`
    }
  });
  if (!userResp.ok) {
    json(res, 401, { error: 'Unauthorized: Invalid or expired session' });
    return null;
  }
  const user = await userResp.json();
  const admins = await sbRest(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&select=user_id,email,role`);
  if (!Array.isArray(admins) || admins.length === 0) {
    json(res, 403, { error: 'Forbidden: User is not an authorized administrator' });
    return null;
  }
  return { user, admin: admins[0] };
}

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `event-${Date.now()}`;
}

module.exports = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
  isConfigured,
  json,
  readJsonBody,
  sbRest,
  sbRpc,
  requireAdmin,
  slugify
};
