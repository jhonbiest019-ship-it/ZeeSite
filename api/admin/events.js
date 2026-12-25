const { json, readJsonBody, sbRest, sbRpc, requireAdmin, slugify } = require('../_supabase');

function validateDates(startDate, endDate) {
  if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
    return 'End date must be after start date.';
  }
  return null;
}

async function checkScheduleConflict(eventId, startDate, endDate, autoActivate) {
  if (!autoActivate || !startDate) return null;
  const events = await sbRest('events?auto_activate=eq.true&select=id,name,start_date,end_date');
  const s1 = new Date(startDate).getTime();
  const e1 = endDate ? new Date(endDate).getTime() : Number.MAX_SAFE_INTEGER;

  for (const ev of events) {
    if (eventId && ev.id === eventId) continue;
    if (!ev.start_date) continue;
    const s2 = new Date(ev.start_date).getTime();
    const e2 = ev.end_date ? new Date(ev.end_date).getTime() : Number.MAX_SAFE_INTEGER;
    if (s1 < e2 && s2 < e1) {
      return `Schedule overlaps with "${ev.name}". Adjust dates or priority.`;
    }
  }
  return null;
}

module.exports = async function handler(req, res) {
  const auth = await requireAdmin(req, res);
  if (!auth) return;

  try {
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) return json(res, 400, { error: 'Event name is required' });

      const start_date = body.start_date || null;
      const end_date = body.end_date || null;
      const dateErr = validateDates(start_date, end_date);
      if (dateErr) return json(res, 400, { error: dateErr });

      const conflict = await checkScheduleConflict(null, start_date, end_date, Boolean(body.auto_activate));
      if (conflict && !body.allow_overlap) return json(res, 409, { error: conflict });

      const payload = {
        name,
        slug: slugify(body.slug || name),
        description: String(body.description || '').trim(),
        banner_text: String(body.banner_text || '').trim(),
        start_date,
        end_date,
        auto_activate: Boolean(body.auto_activate),
        auto_deactivate: Boolean(body.auto_deactivate),
        priority: Number.isFinite(Number(body.priority)) ? Number(body.priority) : 0,
        is_active: false
      };

      const created = await sbRest('events', { method: 'POST', body: payload });
      const event = created[0];
      if (body.activate_now && event) {
        await sbRpc('activate_seasonal_event', { target_event_id: event.id });
        event.is_active = true;
      }
      return json(res, 201, { event });
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const action = body.action || 'update';

      if (action === 'activate') {
        if (!body.id) return json(res, 400, { error: 'Event id is required' });
        await sbRpc('activate_seasonal_event', { target_event_id: body.id });
        return json(res, 200, { success: true, active_event_id: body.id });
      }

      if (action === 'deactivate') {
        await sbRpc('activate_seasonal_event', { target_event_id: null });
        return json(res, 200, { success: true, active_event_id: null });
      }

      const id = body.id;
      if (!id) return json(res, 400, { error: 'Event id is required' });

      const start_date = body.start_date !== undefined ? (body.start_date || null) : undefined;
      const end_date = body.end_date !== undefined ? (body.end_date || null) : undefined;
      const dateErr = validateDates(start_date, end_date);
      if (dateErr) return json(res, 400, { error: dateErr });

      if (body.auto_activate && start_date) {
        const conflict = await checkScheduleConflict(id, start_date, end_date, true);
        if (conflict && !body.allow_overlap) return json(res, 409, { error: conflict });
      }

      const patch = {};
      if (body.name !== undefined) patch.name = String(body.name).trim();
      if (body.slug !== undefined) patch.slug = slugify(body.slug);
      if (body.description !== undefined) patch.description = String(body.description).trim();
      if (body.banner_text !== undefined) patch.banner_text = String(body.banner_text).trim();
      if (start_date !== undefined) patch.start_date = start_date;
      if (end_date !== undefined) patch.end_date = end_date;
      if (body.auto_activate !== undefined) patch.auto_activate = Boolean(body.auto_activate);
      if (body.auto_deactivate !== undefined) patch.auto_deactivate = Boolean(body.auto_deactivate);
      if (body.priority !== undefined) patch.priority = Number(body.priority) || 0;

      const updated = await sbRest(`events?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: patch });
      return json(res, 200, { event: updated[0] || null });
    }

    if (req.method === 'DELETE') {
      const body = await readJsonBody(req);
      const id = body.id || (req.query && req.query.id);
      if (!id) return json(res, 400, { error: 'Event id is required' });

      const existing = await sbRest(`events?id=eq.${encodeURIComponent(id)}&select=id,is_active`);
      if (existing[0] && existing[0].is_active) {
        await sbRpc('activate_seasonal_event', { target_event_id: null });
      }
      await sbRest(`events?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return json(res, 200, { success: true });
    }

    return json(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return json(res, err.status || 500, { error: err.message || 'Event operation failed' });
  }
};
