const { isConfigured, json, sbRest, sbRpc } = require('../_supabase');
const localStore = require('../_local_store');

async function evaluateScheduler() {
  const settingsRows = await sbRest('site_settings?id=eq.1&select=*');
  const settings = settingsRows && settingsRows[0] ? settingsRows[0] : { id: 1, active_event_id: null, scheduler_enabled: true };
  if (!settings.scheduler_enabled) return settings;

  const nowIso = new Date().toISOString();
  const events = await sbRest('events?select=*&order=priority.desc,start_date.asc');

  const currentActive = events.find((e) => e.is_active);
  if (currentActive && currentActive.auto_deactivate && currentActive.end_date && currentActive.end_date <= nowIso) {
    await sbRpc('activate_seasonal_event', { target_event_id: null });
    currentActive.is_active = false;
  }

  const stillActive = events.find((e) => e.is_active);
  if (!stillActive) {
    const eligible = events.find((e) => {
      if (!e.auto_activate || !e.start_date) return false;
      const started = e.start_date <= nowIso;
      const notEnded = !e.end_date || e.end_date > nowIso;
      return started && notEnded;
    });
    if (eligible) {
      await sbRpc('activate_seasonal_event', { target_event_id: eligible.id });
    }
  }
  return settings;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return json(res, 405, { error: 'Method not allowed' });
  }

  if (!isConfigured()) {
    try {
      const db = localStore.evaluateScheduler(localStore.readDb());
      const activeEvents = db.events.filter((e) => e.is_active);
      if (activeEvents.length === 0) {
        return json(res, 200, {
          mode: 'local',
          configured: false,
          active: false,
          event: null,
          events: [],
          banners: [],
          promotional_posts: [],
          highlights: [],
          updated_at: db.site_settings.updated_at
        });
      }
      const activeIds = new Set(activeEvents.map((e) => e.id));
      const sortFn = (a, b) => (a.display_order - b.display_order) || String(a.created_at).localeCompare(String(b.created_at));
      return json(res, 200, {
        mode: 'local',
        configured: false,
        active: true,
        event: activeEvents[0],
        events: activeEvents,
        banners: db.banners.filter((x) => activeIds.has(x.event_id) && x.is_enabled).sort(sortFn),
        promotional_posts: db.promotional_posts.filter((x) => activeIds.has(x.event_id) && x.is_enabled).sort(sortFn),
        highlights: db.highlights.filter((x) => activeIds.has(x.event_id) && x.is_enabled).sort(sortFn),
        updated_at: db.site_settings.updated_at
      });
    } catch (err) {
      return json(res, 200, { mode: 'local', configured: false, active: false, event: null, events: [], banners: [], promotional_posts: [], highlights: [] });
    }
  }

  try {
    await evaluateScheduler();

    const activeEvents = await sbRest('events?is_active=eq.true&order=priority.desc,updated_at.desc&select=*');
    if (!activeEvents || activeEvents.length === 0) {
      return json(res, 200, {
        configured: true,
        active: false,
        event: null,
        events: [],
        banners: [],
        promotional_posts: [],
        highlights: [],
        updated_at: new Date().toISOString()
      });
    }

    const inList = activeEvents.map((e) => e.id).join(',');
    const [banners, promotional_posts, highlights] = await Promise.all([
      sbRest(`banners?event_id=in.(${inList})&is_enabled=eq.true&order=display_order.asc,created_at.asc&select=*`),
      sbRest(`promotional_posts?event_id=in.(${inList})&is_enabled=eq.true&order=display_order.asc,created_at.asc&select=*`),
      sbRest(`highlights?event_id=in.(${inList})&is_enabled=eq.true&order=display_order.asc,created_at.asc&select=*`)
    ]);

    return json(res, 200, {
      configured: true,
      active: true,
      event: activeEvents[0],
      events: activeEvents,
      banners: banners || [],
      promotional_posts: promotional_posts || [],
      highlights: highlights || [],
      updated_at: activeEvents[0].updated_at || new Date().toISOString()
    });
  } catch (err) {
    return json(res, 500, { error: err.message || 'Failed to load active campaign', active: false });
  }
};
