const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');

function resolveWritableBase() {
  if (process.env.VERCEL) return path.join(os.tmpdir(), 'zeeesite');
  try {
    fs.accessSync(ROOT_DIR, fs.constants.W_OK);
    return ROOT_DIR;
  } catch {
    return path.join(os.tmpdir(), 'zeeesite');
  }
}

const WRITABLE_BASE = resolveWritableBase();
const DATA_DIR = path.join(WRITABLE_BASE, 'data');
const DB_FILE = path.join(DATA_DIR, 'seasonal-db.json');
const MEDIA_DIR = WRITABLE_BASE === ROOT_DIR
  ? path.join(ROOT_DIR, 'wsimages', 'campaigns')
  : path.join(WRITABLE_BASE, 'campaigns');

const LOCAL_ADMIN_EMAIL = process.env.LOCAL_ADMIN_EMAIL || 'admin@zeeesite.com';
const LOCAL_ADMIN_PASSWORD = process.env.LOCAL_ADMIN_PASSWORD || 'Zeeeadmin@2026';
const TOKEN_SECRET = process.env.LOCAL_AUTH_SECRET || 'zeeesite-local-seasonal-secret-2026';

const SEED_EVENTS = [
  { name: 'Black Friday', slug: 'black-friday', description: 'Black Friday deals, doorbusters, and flash savings across all departments.' },
  { name: 'Christmas', slug: 'christmas', description: 'Christmas gifts, festive decor, toys, and holiday entertaining essentials.' },
  { name: 'New Year', slug: 'new-year', description: 'New Year refresh, home organization, fitness, and January clearance.' },
  { name: "Valentine's Day", slug: 'valentines-day', description: "Valentine's Day gifts, fragrances, chocolates, and romantic homeware." },
  { name: 'Easter', slug: 'easter', description: 'Easter treats, spring garden, family games, and seasonal decor.' },
  { name: 'Summer Sale', slug: 'summer-sale', description: 'Summer outdoor living, garden furniture, BBQ, and travel deals.' },
  { name: 'Halloween', slug: 'halloween', description: 'Halloween costumes, spooky decor, party supplies, and candy.' },
  { name: 'Cyber Monday', slug: 'cyber-monday', description: 'Online tech, small appliances, and home electronics savings.' },
  { name: 'Independence Day', slug: 'independence-day', description: '4th of July outdoor entertaining, patriotic decor, and summer specials.' }
];

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });

  if (!fs.existsSync(DB_FILE)) {
    const now = new Date().toISOString();
    const events = SEED_EVENTS.map((e) => ({
      id: crypto.randomUUID(),
      name: e.name,
      slug: e.slug,
      description: e.description,
      banner_text: '',
      start_date: null,
      end_date: null,
      auto_activate: false,
      auto_deactivate: false,
      priority: 0,
      is_active: e.slug === 'christmas',
      created_at: now,
      updated_at: now
    }));
    const defaultActive = events.find((e) => e.is_active) || null;
    const initial = {
      events,
      banners: [],
      promotional_posts: [],
      highlights: [],
      site_settings: {
        id: 1,
        active_event_id: defaultActive ? defaultActive.id : null,
        scheduler_enabled: true,
        timezone: 'America/New_York',
        updated_at: now
      }
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

const DEFAULT_CAMPAIGN_SEEDS = {
  'black-friday': {
    banner: {
      title: 'H-US Mart Black Friday.',
      subtitle: 'Up to 50% Off Black Friday Deals across all departments',
      image_url: '/wsimages/slider/slide1.webp',
      button_text: 'Shop Black Friday',
      button_url: '/products/black-friday',
      placement: 'hero_slider'
    }
  },
  christmas: {
    banner: {
      title: 'H-US Mart Christmas Shop Now Open.',
      subtitle: 'Festive gifts, decorations, toys & seasonal essentials',
      image_url: '/wsimages/slider/slide2.webp',
      button_text: 'Shop Christmas',
      button_url: '/products/christmas',
      placement: 'hero_slider'
    },
    highlight: {
      title: 'Save on Lynx and Dove Gifts at H-US Mart.',
      description: 'Christmas Gifts & Festive Sets',
      image_url: '/wsimages/banners/8.webp',
      button_url: '/products/christmas-gifts'
    }
  },
  'new-year': {
    banner: {
      title: 'H-US Mart New Year Refresh.',
      subtitle: 'Home organization, fitness & January clearance savings',
      image_url: '/wsimages/slider/slide3.webp',
      button_text: 'Shop New Year',
      button_url: '/products/new-year',
      placement: 'hero_slider'
    }
  },
  'valentines-day': {
    banner: {
      title: "Valentine's Day Gifts & Specials.",
      subtitle: 'Fragrances, chocolates & romantic homeware',
      image_url: '/wsimages/banners/2.webp',
      button_text: "Shop Valentine's",
      button_url: '/products/valentines-day',
      placement: 'hero_slider'
    }
  },
  easter: {
    banner: {
      title: 'Easter Treats & Spring Sale.',
      subtitle: 'Family games, spring garden & seasonal decor',
      image_url: '/wsimages/banners/3.webp',
      button_text: 'Shop Easter',
      button_url: '/products/easter',
      placement: 'hero_slider'
    }
  },
  'summer-sale': {
    banner: {
      title: 'H-US Mart Summer Sale.',
      subtitle: 'Outdoor living, garden furniture, BBQ & travel deals',
      image_url: '/wsimages/banners/4.webp',
      button_text: 'Shop Summer Sale',
      button_url: '/products/summer-sale',
      placement: 'hero_slider'
    }
  },
  halloween: {
    banner: {
      title: 'Halloween Spooky Deals.',
      subtitle: 'Costumes, spooky decor, party supplies & candy',
      image_url: '/wsimages/banners/5.webp',
      button_text: 'Shop Halloween',
      button_url: '/products/halloween',
      placement: 'hero_slider'
    }
  },
  'cyber-monday': {
    banner: {
      title: 'Cyber Monday Tech & Home.',
      subtitle: 'Online tech, small appliances & electronics savings',
      image_url: '/wsimages/banners/6.webp',
      button_text: 'Shop Cyber Monday',
      button_url: '/products/cyber-monday',
      placement: 'hero_slider'
    }
  },
  'independence-day': {
    banner: {
      title: '4th of July Summer Specials.',
      subtitle: 'Outdoor entertaining, patriotic decor & BBQ deals',
      image_url: '/wsimages/banners/7.webp',
      button_text: 'Shop 4th of July',
      button_url: '/products/independence-day',
      placement: 'hero_slider'
    }
  }
};

function seedChristmasDefaults(db) {
  const now = new Date().toISOString();
  let changed = false;

  for (const [slug, seed] of Object.entries(DEFAULT_CAMPAIGN_SEEDS)) {
    const ev = db.events.find((e) => e.slug === slug);
    if (!ev) continue;

    const hasAnyContent =
      db.banners.some((b) => b.event_id === ev.id) ||
      db.promotional_posts.some((p) => p.event_id === ev.id) ||
      db.highlights.some((h) => h.event_id === ev.id);

    if (!hasAnyContent && seed.banner) {
      db.banners.push({
        id: crypto.randomUUID(),
        event_id: ev.id,
        ...seed.banner,
        is_enabled: true,
        display_order: 0,
        created_at: now,
        updated_at: now
      });
      changed = true;
    }

    if (seed.highlight && !db.highlights.some((h) => h.event_id === ev.id)) {
      db.highlights.push({
        id: crypto.randomUUID(),
        event_id: ev.id,
        ...seed.highlight,
        is_enabled: true,
        display_order: 0,
        created_at: now,
        updated_at: now
      });
      changed = true;
    }
  }

  return changed;
}

function readDb() {
  ensureDb();
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (seedChristmasDefaults(db)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  }
  return db;
}

function writeDb(db) {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function signToken(email) {
  const payload = Buffer.from(JSON.stringify({
    email,
    role: 'admin',
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function authenticate(email, password) {
  if (String(email || '').trim().toLowerCase() === LOCAL_ADMIN_EMAIL.toLowerCase() && password === LOCAL_ADMIN_PASSWORD) {
    return {
      access_token: signToken(LOCAL_ADMIN_EMAIL),
      user: { id: 'local-admin', email: LOCAL_ADMIN_EMAIL, role: 'admin' }
    };
  }
  return null;
}

function evaluateScheduler(db) {
  if (!db.site_settings.scheduler_enabled) return db;
  const nowIso = new Date().toISOString();
  let changed = false;

  const active = db.events.find((e) => e.is_active);
  if (active && active.auto_deactivate && active.end_date && active.end_date <= nowIso) {
    active.is_active = false;
    active.updated_at = nowIso;
    db.site_settings.active_event_id = null;
    db.site_settings.updated_at = nowIso;
    changed = true;
  }

  if (!db.events.some((e) => e.is_active)) {
    const candidates = db.events
      .filter((e) => e.auto_activate && e.start_date && e.start_date <= nowIso && (!e.end_date || e.end_date > nowIso))
      .sort((a, b) => (b.priority - a.priority) || String(a.start_date).localeCompare(String(b.start_date)));
    if (candidates[0]) {
      candidates[0].is_active = true;
      candidates[0].updated_at = nowIso;
      db.site_settings.active_event_id = candidates[0].id;
      db.site_settings.updated_at = nowIso;
      changed = true;
    }
  }

  if (changed) writeDb(db);
  return db;
}

function activateEvent(db, targetId, active = true) {
  const nowIso = new Date().toISOString();
  if (!targetId) {
    db.events.forEach((e) => {
      if (e.is_active) {
        e.is_active = false;
        e.updated_at = nowIso;
      }
    });
  } else {
    const ev = db.events.find((e) => e.id === targetId);
    if (ev) {
      ev.is_active = Boolean(active);
      ev.updated_at = nowIso;
    }
  }
  const firstActive = db.events.find((e) => e.is_active);
  db.site_settings.active_event_id = firstActive ? firstActive.id : null;
  db.site_settings.updated_at = nowIso;
  writeDb(db);
}

function listMedia() {
  ensureDb();
  return fs.readdirSync(MEDIA_DIR)
    .filter((f) => !f.startsWith('.'))
    .map((f) => {
      const st = fs.statSync(path.join(MEDIA_DIR, f));
      return {
        name: f,
        id: f,
        created_at: st.birthtime.toISOString(),
        size: st.size,
        url: `/wsimages/campaigns/${encodeURIComponent(f)}`
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function saveMedia(fileName, base64Data, contentType = 'image/webp') {
  ensureDb();
  const safe = String(fileName || `upload-${Date.now()}.webp`).replace(/[^a-zA-Z0-9._-]/g, '-');
  const finalName = `${Date.now()}-${safe}`;
  const clean = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  const buf = Buffer.from(clean, 'base64');
  if (buf.length > 8 * 1024 * 1024) throw new Error('Image must be 8 MB or smaller');
  fs.writeFileSync(path.join(MEDIA_DIR, finalName), buf);
  const url = WRITABLE_BASE === ROOT_DIR
    ? `/wsimages/campaigns/${encodeURIComponent(finalName)}`
    : `data:${contentType};base64,${clean}`;
  return { name: finalName, url };
}

function deleteMedia(name) {
  ensureDb();
  const target = path.join(MEDIA_DIR, path.basename(name));
  if (fs.existsSync(target)) fs.unlinkSync(target);
}

module.exports = {
  readDb,
  writeDb,
  verifyToken,
  authenticate,
  evaluateScheduler,
  activateEvent,
  listMedia,
  saveMedia,
  deleteMedia,
  LOCAL_ADMIN_EMAIL
};
