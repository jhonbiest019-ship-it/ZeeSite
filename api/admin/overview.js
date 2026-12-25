const { json, sbRest, requireAdmin } = require('../_supabase');
const localStore = require('../_local_store');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return json(res, 405, { error: 'Method not allowed' });
  }
  const auth = await requireAdmin(req, res);
  if (!auth) return;

  try {
    if (auth.mode === 'local') {
      const db = localStore.evaluateScheduler(localStore.readDb());
      const activeEvents = db.events.filter((e) => e.is_active);
      return json(res, 200, {
        mode: 'local',
        admin: auth.admin,
        settings: db.site_settings,
        activeEvent: activeEvents[0] || null,
        activeEvents,
        stats: {
          totalEvents: db.events.length,
          activeCount: activeEvents.length,
          totalBanners: db.banners.length,
          totalPosts: db.promotional_posts.length,
          totalHighlights: db.highlights.length,
          scheduledEvents: db.events.filter((e) => e.auto_activate && e.start_date).length
        },
        events: db.events,
        banners: db.banners,
        promotional_posts: db.promotional_posts,
        highlights: db.highlights
      });
    }
    const [events, banners, promotional_posts, highlights, settingsRows] = await Promise.all([
      sbRest('events?select=*&order=created_at.asc'),
      sbRest('banners?select=*&order=display_order.asc,created_at.asc'),
      sbRest('promotional_posts?select=*&order=display_order.asc,created_at.asc'),
      sbRest('highlights?select=*&order=display_order.asc,created_at.asc'),
      sbRest('site_settings?id=eq.1&select=*')
    ]);

    const settings = (settingsRows && settingsRows[0]) || { id: 1, active_event_id: null, scheduler_enabled: true, timezone: 'America/New_York' };
    const activeEvents = events.filter((e) => e.is_active);

    return json(res, 200, {
      admin: auth.admin,
      settings,
      activeEvent: activeEvents[0] || null,
      activeEvents,
      stats: {
        totalEvents: events.length,
        activeCount: activeEvents.length,
        totalBanners: banners.length,
        totalPosts: promotional_posts.length,
        totalHighlights: highlights.length,
        scheduledEvents: events.filter((e) => e.auto_activate && e.start_date).length
      },
      events,
      banners,
      promotional_posts,
      highlights
    });
  } catch (err) {
    return json(res, 500, { error: err.message || 'Failed to load admin overview' });
  }
};
