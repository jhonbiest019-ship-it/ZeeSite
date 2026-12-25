(function () {
  'use strict';

  const state = {
    mode: 'local',
    supabase: null,
    session: null,
    overview: null,
    lastOverviewSig: null,
    realtimeTimer: null,
    switchingEvent: false,
    media: [],
    section: 'overview',
    bc: typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('zeeesite-seasonal') : null
  };

  const $ = (sel) => document.querySelector(sel);
  const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('#toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  async function apiFetch(path, options = {}) {
    const token = state.session ? state.session.access_token : '';
    const resp = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `Request failed (${resp.status})`);
    }
    return data;
  }

  function openModal(title, html) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#admin-modal').classList.remove('hidden');
  }

  function closeModal() {
    $('#admin-modal').classList.add('hidden');
    $('#modal-body').innerHTML = '';
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageFile(file) {
    const base64 = await fileToBase64(file);
    const res = await apiFetch('/api/admin/media', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type || 'image/webp',
        base64
      })
    });
    return res.url;
  }

  async function init() {
    $('#modal-close').addEventListener('click', closeModal);
    $('#admin-modal').addEventListener('click', (e) => {
      if (e.target.id === 'admin-modal') closeModal();
    });

    $('#open-sidebar').addEventListener('click', () => $('#sidebar').classList.add('open'));
    $('#close-sidebar').addEventListener('click', () => $('#sidebar').classList.remove('open'));

    document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchSection(btn.dataset.section);
        $('#sidebar').classList.remove('open');
      });
    });

    $('#login-form').addEventListener('submit', handleLogin);
    if ($('#quick-local-login-btn')) {
      $('#quick-local-login-btn').addEventListener('click', handleQuickLocalLogin);
    }
    if ($('#toggle-password-btn')) {
      $('#toggle-password-btn').addEventListener('click', () => {
        const pwInput = $('#login-password');
        const icon = $('#toggle-password-btn i');
        const isHidden = pwInput.type === 'password';
        pwInput.type = isHidden ? 'text' : 'password';
        icon.className = isHidden ? 'fas fa-eye-slash' : 'fas fa-eye';
        $('#toggle-password-btn').setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      });
    }
    [$('#login-email'), $('#login-password')].forEach((input) => {
      if (input) {
        input.addEventListener('input', () => $('#login-error').classList.add('hidden'));
      }
    });
    $('#logout-btn').addEventListener('click', handleLogout);
    $('#deactivate-all-btn').addEventListener('click', () => confirmSwitchEvent(null, false));
    $('#new-event-btn').addEventListener('click', () => openEventModal(null));
    $('#add-banner-btn').addEventListener('click', () => openItemModal('banners', null));
    $('#add-post-btn').addEventListener('click', () => openItemModal('promotional_posts', null));
    $('#add-highlight-btn').addEventListener('click', () => openItemModal('highlights', null));
    $('#banner-event-filter').addEventListener('change', renderBanners);
    $('#post-event-filter').addEventListener('change', renderPosts);
    $('#highlight-event-filter').addEventListener('change', renderHighlights);
    if ($('#media-filter')) $('#media-filter').addEventListener('change', renderMedia);
    if ($('#open-media-upload-btn')) $('#open-media-upload-btn').addEventListener('click', () => openMediaConfigModal(null));
    $('#settings-form').addEventListener('submit', handleSaveSettings);

    const cfg = await fetch('/api/public-config').then((r) => r.json()).catch(() => ({ mode: 'local', configured: false }));
    state.mode = cfg.mode || (cfg.configured ? 'supabase' : 'local');

    if (state.mode === 'local') {
      if (cfg.localQuickLogin && $('#quick-local-login-btn')) {
        $('#quick-local-login-btn').classList.remove('hidden');
      }
      window.addEventListener('storage', async (ev) => {
        if (ev.key !== 'zeeesite_local_admin_token') return;
        if (ev.newValue) {
          state.session = { access_token: ev.newValue };
          await enterDashboard({ silentError: true });
        } else {
          state.session = null;
          state.overview = null;
          $('#admin-shell').classList.add('hidden');
          $('#login-screen').classList.remove('hidden');
        }
      });
      const savedToken = localStorage.getItem('zeeesite_local_admin_token');
      if (savedToken) {
        state.session = { access_token: savedToken };
        await enterDashboard({ silentError: true });
      }
      return;
    }

    state.supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    state.supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        state.session = null;
        state.overview = null;
        $('#admin-shell').classList.add('hidden');
        $('#login-screen').classList.remove('hidden');
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        state.session = session;
        if ($('#admin-shell').classList.contains('hidden')) {
          await enterDashboard({ silentError: true });
        }
      }
    });
    const { data } = await state.supabase.auth.getSession();
    if (data && data.session) {
      state.session = data.session;
      await enterDashboard({ silentError: true });
    }
  }

  function setLoginBusy(busy, labelHtml = '<i class="fas fa-lock"></i> Sign In to Admin') {
    const btn = $('#login-btn');
    const quickBtn = $('#quick-local-login-btn');
    btn.disabled = busy;
    btn.innerHTML = busy ? '<i class="fas fa-spinner fa-spin"></i> Signing in...' : labelHtml;
    if (quickBtn) quickBtn.disabled = busy;
  }

  async function handleQuickLocalLogin() {
    const errEl = $('#login-error');
    errEl.classList.add('hidden');
    setLoginBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quickLocal: true })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Quick login failed');
      state.session = { access_token: data.access_token };
      localStorage.setItem('zeeesite_local_admin_token', data.access_token);
      await enterDashboard();
    } catch (err) {
      errEl.textContent = err.message || 'Quick login failed';
      errEl.classList.remove('hidden');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const errEl = $('#login-error');
    errEl.classList.add('hidden');

    const email = $('#login-email').value.trim();
    const password = $('#login-password').value;
    setLoginBusy(true);
    try {
      if (state.mode === 'local') {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Login failed');
        state.session = { access_token: data.access_token };
        localStorage.setItem('zeeesite_local_admin_token', data.access_token);
        await enterDashboard();
        return;
      }
      const { data, error } = await state.supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      state.session = data.session;
      await enterDashboard();
    } catch (err) {
      errEl.textContent = err.message || 'Login failed';
      errEl.classList.remove('hidden');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogout() {
    if (state.supabase) await state.supabase.auth.signOut();
    localStorage.removeItem('zeeesite_local_admin_token');
    state.session = null;
    state.overview = null;
    $('#admin-shell').classList.add('hidden');
    $('#login-screen').classList.remove('hidden');
  }

  async function enterDashboard({ silentError = false } = {}) {
    try {
      await loadOverview();
      $('#login-screen').classList.add('hidden');
      $('#admin-shell').classList.remove('hidden');
      $('#admin-email-label').textContent = state.overview.admin.email || 'Admin';
      startAdminRealtime();
      await loadMedia();
    } catch (err) {
      if (state.supabase) await state.supabase.auth.signOut();
      localStorage.removeItem('zeeesite_local_admin_token');
      state.session = null;
      if (!silentError) {
        const errEl = $('#login-error');
        errEl.textContent = err.message || 'Access denied';
        errEl.classList.remove('hidden');
      }
    }
  }

  function startAdminRealtime() {
    if (state.realtimeTimer) return;
    if (state.bc) {
      state.bc.onmessage = (ev) => {
        if (ev && ev.data && ev.data.source !== 'admin-self' && state.session) {
          loadOverview({ notify: false });
        }
      };
    }
    window.addEventListener('focus', () => {
      if (state.session) loadOverview({ notify: false });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.session) loadOverview({ notify: false });
    });
    state.realtimeTimer = setInterval(() => {
      const modalOpen = !$('#admin-modal').classList.contains('hidden');
      if (state.session && document.visibilityState === 'visible' && !modalOpen && !state.switchingEvent) {
        loadOverview({ notify: false }).catch(() => {});
      }
    }, 3000);
  }

  function buildLiveCampaignPayload(ov) {
    if (!ov) return null;
    const activeEvents = (ov.events || []).filter((e) => e.is_active);
    if (activeEvents.length === 0) {
      return {
        mode: ov.mode || 'local',
        active: false,
        event: null,
        events: [],
        banners: [],
        promotional_posts: [],
        highlights: [],
        updated_at: new Date().toISOString()
      };
    }
    const activeIds = new Set(activeEvents.map((e) => e.id));
    const sortFn = (a, b) => (a.display_order - b.display_order) || String(a.created_at).localeCompare(String(b.created_at));
    return {
      mode: ov.mode || 'local',
      active: true,
      event: activeEvents[0],
      events: activeEvents,
      banners: (ov.banners || []).filter((x) => activeIds.has(x.event_id) && x.is_enabled).sort(sortFn),
      promotional_posts: (ov.promotional_posts || []).filter((x) => activeIds.has(x.event_id) && x.is_enabled).sort(sortFn),
      highlights: (ov.highlights || []).filter((x) => activeIds.has(x.event_id) && x.is_enabled).sort(sortFn),
      updated_at: new Date().toISOString()
    };
  }

  function broadcastLiveCampaign(ov) {
    const payload = buildLiveCampaignPayload(ov);
    if (!payload) return;
    if (state.bc) state.bc.postMessage({ type: 'refresh', source: 'admin-self', payload, ts: Date.now() });
    try {
      localStorage.setItem('zeeesite_live_campaign', JSON.stringify({ ts: Date.now(), payload }));
      localStorage.setItem('zeeesite_seasonal_ping', String(Date.now()));
    } catch {}
  }

  async function loadOverview({ notify = true, forceRender = false } = {}) {
    const data = await apiFetch('/api/admin/overview');
    const sig = JSON.stringify({
      s: data.settings,
      e: data.events,
      b: data.banners,
      p: data.promotional_posts,
      h: data.highlights
    });
    state.overview = data;
    if (notify) {
      broadcastLiveCampaign(data);
    }
    if (forceRender || sig !== state.lastOverviewSig) {
      state.lastOverviewSig = sig;
      renderAll();
    }
  }

  async function loadMedia() {
    try {
      const res = await apiFetch('/api/admin/media');
      state.media = res.items || [];
      renderMedia();
    } catch {
      state.media = [];
      renderMedia();
    }
  }

  function switchSection(sec) {
    state.section = sec;
    document.querySelectorAll('#sidebar-nav .nav-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.section === sec);
    });
    document.querySelectorAll('.section').forEach((s) => {
      s.classList.toggle('active', s.id === `sec-${sec}`);
    });
    const activeBtn = document.querySelector(`#sidebar-nav .nav-item[data-section="${sec}"]`);
    $('#page-title').textContent = activeBtn ? activeBtn.textContent.trim() : 'Dashboard';
  }

  function populateEventFilters() {
    const events = state.overview.events || [];
    const activeId = state.overview.activeEvent ? state.overview.activeEvent.id : '';
    const opts = `<option value="">All Events</option>` + events.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}${e.is_active ? ' (ACTIVE)' : ''}</option>`).join('');
    ['#banner-event-filter', '#post-event-filter', '#highlight-event-filter'].forEach((id) => {
      const el = $(id);
      const prev = el.value;
      el.innerHTML = opts;
      if (prev && events.some((e) => e.id === prev)) el.value = prev;
      else if (activeId) el.value = activeId;
    });
  }

  function renderAll() {
    const ov = state.overview;
    if (!ov) return;
    const activeList = ov.activeEvents || (ov.activeEvent ? [ov.activeEvent] : []);
    $('#topbar-active-pill').textContent = activeList.length
      ? `Active (${activeList.length}): ${activeList.map((e) => e.name).join(', ')}`
      : 'Default Site (No Event Active)';
    populateEventFilters();
    renderOverview();
    renderEvents();
    renderActiveCampaign();
    renderBanners();
    renderPosts();
    renderHighlights();
    renderScheduler();
    renderSettings();
  }

  function getEventContentCount(eventId) {
    const b = (state.overview.banners || []).filter((x) => x.event_id === eventId && x.is_enabled).length;
    const p = (state.overview.promotional_posts || []).filter((x) => x.event_id === eventId && x.is_enabled).length;
    const h = (state.overview.highlights || []).filter((x) => x.event_id === eventId && x.is_enabled).length;
    return b + p + h;
  }

  function renderOverview() {
    const ov = state.overview;
    const s = ov.stats;
    const activeList = ov.activeEvents || (ov.activeEvent ? [ov.activeEvent] : []);
    $('#overview-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Total Campaigns</div><div class="stat-val">${s.totalEvents}</div></div>
      <div class="stat-card"><div class="stat-label">Active Events (${activeList.length})</div><div class="stat-val" style="font-size:1.05rem">${activeList.length ? activeList.map((e) => esc(e.name)).join(', ') : 'Default Site'}</div></div>
      <div class="stat-card"><div class="stat-label">Total Banners</div><div class="stat-val">${s.totalBanners}</div></div>
      <div class="stat-card"><div class="stat-label">Promo Posts</div><div class="stat-val">${s.totalPosts}</div></div>
      <div class="stat-card"><div class="stat-label">Highlights</div><div class="stat-val">${s.totalHighlights}</div></div>
    `;

    $('#quick-switch-grid').innerHTML = ov.events.map((ev) => {
      const count = getEventContentCount(ev.id);
      const isAvailable = count > 0;
      const badgeHtml = ev.is_active
        ? `<span class="badge badge-on"><span class="live-dot"></span>ON • LIVE</span>`
        : (isAvailable
            ? `<span class="badge badge-available">AVAILABLE</span>`
            : `<span class="badge badge-unavailable">UNAVAILABLE</span>`);
      const statusText = ev.is_active
        ? `<span style="color:#86efac;font-weight:600;">Active on Website</span> &bull; ${count} item${count === 1 ? '' : 's'}`
        : (isAvailable
            ? `${count} enabled item${count === 1 ? '' : 's'} &bull; Ready`
            : `No enabled content &bull; Add banner/post`);
      return `
      <div class="switch-card ${ev.is_active ? 'is-active' : ''}">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <h4>${esc(ev.name)}</h4>
            ${badgeHtml}
          </div>
          <p class="muted" style="font-size:0.8rem;margin:6px 0 0;">${esc(ev.description || 'Seasonal campaign')}</p>
          <p class="muted" style="font-size:0.74rem;margin:6px 0 0;">${statusText}</p>
        </div>
        ${ev.is_active
          ? `<button class="btn btn-danger btn-sm" onclick="window.__admin.switchEvent('${esc(ev.id)}', false)">Turn OFF</button>`
          : (isAvailable
              ? `<button class="btn btn-primary btn-sm" onclick="window.__admin.switchEvent('${esc(ev.id)}', true)">Turn ON</button>`
              : `<button class="btn btn-outline btn-sm" disabled title="Add at least 1 enabled banner, post, or highlight first">Unavailable</button>`)
        }
      </div>`;
    }).join('');
  }

  function renderEvents() {
    const events = state.overview.events || [];
    $('#events-tbody').innerHTML = events.map((ev) => {
      const count = getEventContentCount(ev.id);
      const isAvailable = count > 0;
      return `
      <tr>
        <td><strong>${esc(ev.name)}</strong></td>
        <td><code>${esc(ev.slug)}</code></td>
        <td>${ev.start_date ? new Date(ev.start_date).toLocaleDateString() : '—'} to ${ev.end_date ? new Date(ev.end_date).toLocaleDateString() : '—'}</td>
        <td>
          ${ev.is_active
            ? '<span class="badge badge-on"><span class="live-dot"></span>ON • LIVE</span>'
            : (isAvailable ? '<span class="badge badge-available">AVAILABLE</span>' : '<span class="badge badge-unavailable">UNAVAILABLE</span>')}
          <span class="badge badge-off" style="margin-left:6px;">${count} item${count === 1 ? '' : 's'}</span>
        </td>
        <td>
          <div class="toolbar">
            ${ev.is_active
              ? `<button class="btn btn-danger btn-sm" onclick="window.__admin.switchEvent('${esc(ev.id)}', false)">Turn OFF</button>`
              : (isAvailable
                  ? `<button class="btn btn-success btn-sm" onclick="window.__admin.switchEvent('${esc(ev.id)}', true)">Turn ON</button>`
                  : `<button class="btn btn-outline btn-sm" disabled title="Add at least 1 enabled banner, post, or highlight first">Unavailable</button>`)}
            <button class="btn btn-outline btn-sm" onclick="window.__admin.editEvent('${esc(ev.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="window.__admin.deleteEvent('${esc(ev.id)}')"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>`;
    }).join('');
  }

  function renderActiveCampaign() {
    const activeList = state.overview.activeEvents || (state.overview.activeEvent ? [state.overview.activeEvent] : []);
    const card = $('#active-campaign-card');
    if (activeList.length === 0) {
      card.innerHTML = `
        <div class="card-header"><h3>Active Campaigns</h3></div>
        <p class="muted">No seasonal event is currently active. The public website is displaying its original default content.</p>
      `;
      return;
    }
    const activeIds = new Set(activeList.map((e) => e.id));
    const banners = state.overview.banners.filter((b) => activeIds.has(b.event_id) && b.is_enabled);
    const posts = state.overview.promotional_posts.filter((p) => activeIds.has(p.event_id) && p.is_enabled);
    const highlights = state.overview.highlights.filter((h) => activeIds.has(h.event_id) && h.is_enabled);

    card.innerHTML = `
      <div class="card-header">
        <div>
          <h3>Active Campaigns (${activeList.length}): ${activeList.map((e) => esc(e.name)).join(', ')}</h3>
          <p class="muted">All enabled banners, posts, and highlights from these active events are live simultaneously.</p>
        </div>
        <button class="btn btn-danger" onclick="window.__admin.switchEvent(null, false)">Turn OFF All &amp; Restore Default</button>
      </div>
      <p><strong>Enabled Banners:</strong> ${banners.length} &nbsp;|&nbsp; <strong>Enabled Posts:</strong> ${posts.length} &nbsp;|&nbsp; <strong>Enabled Highlights:</strong> ${highlights.length}</p>
      <div class="quick-switch-grid">
        ${banners.map((b) => `<div class="media-card"><img src="${esc(b.image_url)}" alt=""><div class="media-card-body"><strong>Banner: ${esc(b.title || 'Untitled')}</strong><span class="media-name">${esc(b.button_url)}</span></div></div>`).join('')}
        ${posts.map((p) => `<div class="media-card"><img src="${esc(p.image_url)}" alt=""><div class="media-card-body"><strong>Post: ${esc(p.title || 'Untitled')}</strong><span class="media-name">${esc(p.button_url)}</span></div></div>`).join('')}
        ${highlights.map((h) => `<div class="media-card"><img src="${esc(h.image_url)}" alt=""><div class="media-card-body"><strong>Highlight: ${esc(h.title || 'Untitled')}</strong><span class="media-name">${esc(h.button_url)}</span></div></div>`).join('')}
      </div>
    `;
  }

  function renderItemList(table, containerId, filterSelectId) {
    const filterVal = $(filterSelectId).value;
    const eventsById = Object.fromEntries(state.overview.events.map((e) => [e.id, e]));
    const list = (state.overview[table] || []).filter((item) => !filterVal || item.event_id === filterVal);

    if (list.length === 0) {
      $(containerId).innerHTML = '<p class="muted">No items found for this filter. Click Add to create one.</p>';
      return;
    }

    $(containerId).innerHTML = list.map((item, idx) => {
      const ev = eventsById[item.event_id];
      const placeMap = {
        hero_slider: 'Hero Slider (Main Top Carousel)',
        header_strip: 'Header Top Strip (Above Navbar)',
        promo_grid: 'Auto 2x2 Grid',
        promo_grid_1: 'Hero Promo Grid — Top Row',
        promo_grid_2: 'Hero Promo Grid — Middle Row'
      };
      const placeLabel = placeMap[item.placement] ? ` &bull; Place: <strong>${placeMap[item.placement]}</strong>` : '';
      return `
        <div class="item-row">
          <img class="item-thumb" src="${esc(item.image_url)}" alt="">
          <div class="item-meta">
            <h4>${esc(item.title || 'Untitled')} <span class="badge ${item.is_enabled ? 'badge-on' : 'badge-off'}">${item.is_enabled ? 'Enabled' : 'Disabled'}</span></h4>
            <div class="muted">Event: <strong>${esc(ev ? ev.name : 'Unknown')}</strong>${placeLabel} &bull; Order: ${item.display_order} &bull; URL: <code>${esc(item.button_url || '/')}</code></div>
          </div>
          <div class="item-actions">
            <button class="btn btn-outline btn-sm" onclick="window.__admin.moveItem('${table}','${esc(item.id)}',-1)" ${idx === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
            <button class="btn btn-outline btn-sm" onclick="window.__admin.moveItem('${table}','${esc(item.id)}',1)" ${idx === list.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
            <button class="btn btn-outline btn-sm" onclick="window.__admin.toggleItem('${table}','${esc(item.id)}',${!item.is_enabled})">${item.is_enabled ? 'Disable' : 'Enable'}</button>
            <button class="btn btn-outline btn-sm" onclick="window.__admin.editItem('${table}','${esc(item.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="window.__admin.deleteItem('${table}','${esc(item.id)}')"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderBanners() { renderItemList('banners', '#banners-list', '#banner-event-filter'); }
  function renderPosts() { renderItemList('promotional_posts', '#posts-list', '#post-event-filter'); }
  function renderHighlights() { renderItemList('highlights', '#highlights-list', '#highlight-event-filter'); }

  function renderMedia() {
    const grid = $('#media-grid');
    const filter = $('#media-filter') ? $('#media-filter').value : 'all';
    const banners = state.overview ? state.overview.banners : [];
    const posts = state.overview ? state.overview.promotional_posts : [];

    const items = (state.media || []).map((m) => {
      const matchedBanner = banners.find((b) => b.image_url === m.url);
      const matchedPost = posts.find((p) => p.image_url === m.url);
      const assigned = matchedBanner || matchedPost;
      const role = matchedBanner ? 'banner' : (matchedPost ? 'poster' : (m.category || 'product'));
      return {
        ...m,
        role,
        displayName: (assigned && assigned.title) || m.name,
        isActive: assigned ? Boolean(assigned.is_enabled) : null
      };
    }).filter((m) => {
      if (filter === 'all') return true;
      if (filter === 'uploaded') return m.source === 'uploaded';
      return m.role === filter;
    });

    if (!items.length) {
      grid.innerHTML = '<p class="muted">No images found for this filter.</p>';
      return;
    }
    grid.innerHTML = items.map((m) => {
      const roleLabel = m.role === 'banner' ? 'Banner' : (m.role === 'poster' ? 'Poster' : (m.role === 'product' ? 'Product' : 'Image'));
      const statusBadge = m.isActive === true
        ? '<span class="badge badge-on">Active</span>'
        : (m.isActive === false ? '<span class="badge badge-off">Deactive</span>' : '<span class="badge badge-off">Library</span>');
      return `
      <div class="media-card">
        <img src="${esc(m.url)}" alt="${esc(m.displayName)}" loading="lazy">
        <div class="media-card-body">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <span class="badge badge-off">${roleLabel}</span>
            ${statusBadge}
          </div>
          <div class="media-name" title="${esc(m.displayName)}" style="color:var(--text);font-weight:600;">${esc(m.displayName)}</div>
          <div class="toolbar">
            <button class="btn btn-primary btn-sm" onclick="window.__admin.configureMedia('${esc(m.url)}','${esc(m.displayName)}','${esc(m.role)}')">Configure</button>
            <button class="btn btn-outline btn-sm" onclick="window.__admin.copyUrl('${esc(m.url)}')">URL</button>
            ${m.source === 'uploaded' ? `<button class="btn btn-danger btn-sm" onclick="window.__admin.deleteMedia('${esc(m.name)}')"><i class="fas fa-trash"></i></button>` : ''}
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function renderScheduler() {
    const events = state.overview.events || [];
    $('#scheduler-list').innerHTML = events.map((ev) => `
      <div class="item-row">
        <div class="item-meta">
          <h4>${esc(ev.name)} <span class="badge ${ev.auto_activate ? 'badge-on' : 'badge-off'}">${ev.auto_activate ? 'Auto-Schedule ON' : 'Manual Only'}</span></h4>
          <div class="muted">Start: ${ev.start_date ? new Date(ev.start_date).toLocaleString() : 'Not set'} &bull; End: ${ev.end_date ? new Date(ev.end_date).toLocaleString() : 'Not set'} &bull; Priority: ${ev.priority}</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="window.__admin.editEvent('${esc(ev.id)}')">Configure Schedule</button>
      </div>
    `).join('');
  }

  function renderSettings() {
    const s = state.overview.settings || {};
    $('#setting-scheduler-enabled').checked = Boolean(s.scheduler_enabled);
    if (s.timezone) $('#setting-timezone').value = s.timezone;
  }

  async function confirmSwitchEvent(targetId, turnOn = true) {
    if (state.switchingEvent) return;
    const ev = targetId ? state.overview.events.find((e) => e.id === targetId) : null;
    if (!targetId) {
      if (!window.confirm('Turn OFF all active seasonal events and restore the original default website?')) return;
    }

    state.switchingEvent = true;
    const prevStates = state.overview.events.map((e) => ({ id: e.id, is_active: e.is_active }));
    const prevActiveEvents = state.overview.activeEvents;
    const prevActiveEvent = state.overview.activeEvent;

    // Optimistic instant UI update so ON/OFF switches smoothly at 0ms
    if (!targetId) {
      state.overview.events.forEach((e) => { e.is_active = false; });
    } else if (ev) {
      ev.is_active = Boolean(turnOn);
    }
    state.overview.activeEvents = state.overview.events.filter((e) => e.is_active);
    state.overview.activeEvent = state.overview.activeEvents[0] || null;
    renderAll();
    broadcastLiveCampaign(state.overview);

    try {
      await apiFetch('/api/admin/events', {
        method: 'PATCH',
        body: JSON.stringify({ action: ev && turnOn ? 'activate' : 'deactivate', id: targetId || null })
      });
      toast(ev ? (turnOn ? `"${ev.name}" is now ON & LIVE!` : `"${ev.name}" turned OFF.`) : 'All events turned OFF.');
      await loadOverview({ notify: true, forceRender: true });
    } catch (err) {
      prevStates.forEach((p) => {
        const match = state.overview.events.find((e) => e.id === p.id);
        if (match) match.is_active = p.is_active;
      });
      state.overview.activeEvents = prevActiveEvents;
      state.overview.activeEvent = prevActiveEvent;
      renderAll();
      toast(err.message);
    } finally {
      state.switchingEvent = false;
    }
  }

  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function openEventModal(eventId) {
    const ev = eventId ? state.overview.events.find((e) => e.id === eventId) : null;
    openModal(ev ? `Edit Event: ${ev.name}` : 'Create Seasonal Event', `
      <form id="event-modal-form">
        <div class="form-group"><label>Event Name *</label><input id="ev-name" required value="${esc(ev ? ev.name : '')}" placeholder="e.g. Eid Sale"></div>
        <div class="form-group"><label>Slug</label><input id="ev-slug" value="${esc(ev ? ev.slug : '')}" placeholder="auto-generated if blank"></div>
        <div class="form-group"><label>Description</label><textarea id="ev-desc" rows="2">${esc(ev ? ev.description : '')}</textarea></div>
        <div class="form-group"><label>Banner Strip Text (Optional)</label><input id="ev-banner-text" value="${esc(ev ? ev.banner_text : '')}" placeholder="Leave blank to keep default text"></div>
        <div class="form-group"><label>Start Date &amp; Time</label><input type="datetime-local" id="ev-start" value="${toLocalInput(ev && ev.start_date)}"></div>
        <div class="form-group"><label>End Date &amp; Time</label><input type="datetime-local" id="ev-end" value="${toLocalInput(ev && ev.end_date)}"></div>
        <div class="form-group"><label>Priority (higher wins if overlapping)</label><input type="number" id="ev-priority" value="${ev ? ev.priority : 0}"></div>
        <div class="form-row-check"><input type="checkbox" id="ev-auto-act" ${ev && ev.auto_activate ? 'checked' : ''}><label for="ev-auto-act">Auto-Activate on Start Date</label></div>
        <div class="form-row-check"><input type="checkbox" id="ev-auto-deact" ${ev && ev.auto_deactivate ? 'checked' : ''}><label for="ev-auto-deact">Auto-Deactivate on End Date</label></div>
        <button type="submit" class="btn btn-primary btn-block">${ev ? 'Save Changes' : 'Create Event'}</button>
      </form>
    `);

    $('#event-modal-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const sVal = $('#ev-start').value;
      const eVal = $('#ev-end').value;
      const payload = {
        id: ev ? ev.id : undefined,
        name: $('#ev-name').value.trim(),
        slug: $('#ev-slug').value.trim() || undefined,
        description: $('#ev-desc').value.trim(),
        banner_text: $('#ev-banner-text').value.trim(),
        start_date: sVal ? new Date(sVal).toISOString() : null,
        end_date: eVal ? new Date(eVal).toISOString() : null,
        priority: Number($('#ev-priority').value) || 0,
        auto_activate: $('#ev-auto-act').checked,
        auto_deactivate: $('#ev-auto-deact').checked
      };
      try {
        await apiFetch('/api/admin/events', { method: ev ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
        closeModal();
        toast(ev ? 'Event updated' : 'Event created');
        await loadOverview();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function openItemModal(table, itemId) {
    const item = itemId ? state.overview[table].find((x) => x.id === itemId) : null;
    const events = state.overview.events || [];
    const filterMap = {
      banners: '#banner-event-filter',
      promotional_posts: '#post-event-filter',
      highlights: '#highlight-event-filter'
    };
    const selectedFilterEv = filterMap[table] && $(filterMap[table]) ? $(filterMap[table]).value : '';
    const defaultEv = item
      ? item.event_id
      : (selectedFilterEv || (state.overview.activeEvent ? state.overview.activeEvent.id : (events[0] && events[0].id) || ''));
    const isBanner = table === 'banners';
    const isHighlight = table === 'highlights';
    const currentPlacement = (item && item.placement) || (isBanner ? 'hero_slider' : 'promo_grid');

    const placementFieldHtml = isBanner
      ? `<div class="form-group">
           <label>Placement (Where to show on Website)</label>
           <select id="it-placement">
             <option value="hero_slider" ${currentPlacement === 'hero_slider' ? 'selected' : ''}>1. Hero Slider (Main Top Carousel)</option>
             <option value="header_strip" ${currentPlacement === 'header_strip' ? 'selected' : ''}>2. Header Top Strip (Above Navbar)</option>
             <option value="promo_grid_1" ${currentPlacement === 'promo_grid_1' ? 'selected' : ''}>3. Hero Promo Grid — Top Row (Below Slider)</option>
             <option value="promo_grid_2" ${currentPlacement === 'promo_grid_2' ? 'selected' : ''}>4. Hero Promo Grid — Middle Row (Below Banner Text)</option>
           </select>
         </div>`
      : (!isHighlight
        ? `<div class="form-group">
             <label>Placement (Where to show on Hero Page)</label>
             <select id="it-placement">
               <option value="promo_grid" ${currentPlacement === 'promo_grid' ? 'selected' : ''}>Auto 2×2 Promotional Grids</option>
               <option value="promo_grid_1" ${currentPlacement === 'promo_grid_1' ? 'selected' : ''}>Top 2×2 Grid (Row 1)</option>
               <option value="promo_grid_2" ${currentPlacement === 'promo_grid_2' ? 'selected' : ''}>Middle 2×2 Grid (Row 2)</option>
             </select>
           </div>`
        : '');

    openModal(item ? 'Edit Item' : 'Add Item', `
      <form id="item-modal-form">
        <div class="form-group">
          <label>Event *</label>
          <select id="it-event" required>
            ${events.map((e) => `<option value="${esc(e.id)}" ${e.id === defaultEv ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Title / Heading</label><input id="it-title" value="${esc(item ? item.title : '')}"></div>
        ${placementFieldHtml}
        ${isBanner
          ? `<div class="form-group"><label>Subtitle</label><input id="it-sub" value="${esc(item ? item.subtitle : '')}"></div>`
          : `<div class="form-group"><label>Description</label><textarea id="it-desc" rows="2">${esc(item ? item.description : '')}</textarea></div>`}
        <div class="form-group">
          <label>Image URL * (or upload below)</label>
          <input id="it-img" required value="${esc(item ? item.image_url : '')}" placeholder="https://... or /wsimages/...">
        </div>
        <div class="form-group">
          <label>Upload New Image to Supabase Storage</label>
          <input type="file" id="it-file" accept="image/*">
        </div>
        ${!isHighlight ? `<div class="form-group"><label>Button / CTA Text</label><input id="it-btn-text" value="${esc(item ? item.button_text : '')}"></div>` : ''}
        <div class="form-group"><label>Destination URL</label><input id="it-btn-url" value="${esc(item ? item.button_url : '/')}" placeholder="/products/deals"></div>
        <div class="form-group"><label>Display Order</label><input type="number" id="it-order" value="${item ? item.display_order : 0}"></div>
        <div class="form-row-check"><input type="checkbox" id="it-enabled" ${!item || item.is_enabled ? 'checked' : ''}><label for="it-enabled">Enabled</label></div>
        <button type="submit" class="btn btn-primary btn-block" id="it-save-btn">Save</button>
      </form>
    `);

    $('#it-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      $('#it-save-btn').disabled = true;
      try {
        const url = await uploadImageFile(file);
        $('#it-img').value = url;
        toast('Image uploaded!');
        await loadMedia();
      } catch (err) {
        alert(err.message);
      } finally {
        $('#it-save-btn').disabled = false;
      }
    });

    $('#item-modal-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        table,
        id: item ? item.id : undefined,
        event_id: $('#it-event').value,
        title: $('#it-title').value.trim(),
        image_url: $('#it-img').value.trim(),
        button_url: $('#it-btn-url').value.trim() || '/',
        display_order: Number($('#it-order').value) || 0,
        is_enabled: $('#it-enabled').checked
      };
      if (isBanner) payload.subtitle = $('#it-sub').value.trim();
      else payload.description = $('#it-desc').value.trim();
      if (!isHighlight) {
        payload.button_text = $('#it-btn-text').value.trim();
        if ($('#it-placement')) payload.placement = $('#it-placement').value;
      }

      try {
        await apiFetch('/api/admin/items', { method: item ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
        closeModal();
        toast('Saved!');
        await loadOverview();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function openMediaConfigModal(preset) {
    const events = state.overview ? state.overview.events : [];
    const defaultEv = (state.overview && state.overview.activeEvent && state.overview.activeEvent.id) || (events[0] && events[0].id) || '';
    const isUpload = !preset;
    const initialRole = (preset && (preset.role === 'banner' || preset.role === 'poster' || preset.role === 'product')) ? preset.role : 'banner';

    openModal(isUpload ? 'Upload Image to Media Library' : 'Configure Image', `
      <form id="media-cfg-form">
        ${isUpload ? `
        <div class="form-group">
          <label>Select Image File * (Images Only)</label>
          <input type="file" id="mc-file" accept="image/*" required>
        </div>` : `
        <div style="text-align:center;margin-bottom:12px;">
          <img src="${esc(preset.url)}" style="max-height:120px;border-radius:8px;max-width:100%;object-fit:contain;">
        </div>`}
        <div class="form-group">
          <label>Image Name *</label>
          <input id="mc-name" required value="${esc(preset ? preset.name : '')}" placeholder="e.g. Black Friday Hero Banner">
        </div>
        <div class="form-group">
          <label>Image Type *</label>
          <select id="mc-type">
            <option value="banner" ${initialRole === 'banner' ? 'selected' : ''}>Banner</option>
            <option value="poster" ${initialRole === 'poster' ? 'selected' : ''}>Poster (Promotional Post)</option>
            <option value="product" ${initialRole === 'product' ? 'selected' : ''}>Product Image</option>
          </select>
        </div>
        <div id="mc-campaign-fields">
          <div class="form-group">
            <label>Assign to Event</label>
            <select id="mc-event">
              ${events.map((e) => `<option value="${esc(e.id)}" ${e.id === defaultEv ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Placement on Website</label>
            <select id="mc-placement">
              <option value="hero_slider">Hero Slider (Main Top Carousel)</option>
              <option value="header_strip">Header Top Strip (Above Navbar)</option>
              <option value="promo_grid_1">Hero Promo Grid — Top Row</option>
              <option value="promo_grid_2">Hero Promo Grid — Middle Row</option>
            </select>
          </div>
          <div class="form-group">
            <label>Destination URL</label>
            <input id="mc-url" value="/" placeholder="/products/deals">
          </div>
        </div>
        <div class="form-group">
          <label>Status *</label>
          <select id="mc-status">
            <option value="active">Active (Show when event is ON)</option>
            <option value="deactive">Deactive (Keep Hidden)</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-block" id="mc-save-btn">Save</button>
      </form>
    `);

    const toggleFields = () => {
      const t = $('#mc-type').value;
      $('#mc-campaign-fields').style.display = t === 'product' ? 'none' : 'block';
    };
    $('#mc-type').addEventListener('change', toggleFields);
    toggleFields();

    $('#media-cfg-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#mc-save-btn').disabled = true;
      try {
        let imageUrl = preset ? preset.url : '';
        if (isUpload) {
          const file = $('#mc-file').files[0];
          if (!file) throw new Error('Please select an image file');
          imageUrl = await uploadImageFile(file);
        }
        const imgType = $('#mc-type').value;
        const imgName = $('#mc-name').value.trim();
        const isEnabled = $('#mc-status').value === 'active';

        if (imgType === 'banner' || imgType === 'poster') {
          const table = imgType === 'banner' ? 'banners' : 'promotional_posts';
          await apiFetch('/api/admin/items', {
            method: 'POST',
            body: JSON.stringify({
              table,
              event_id: $('#mc-event').value,
              title: imgName,
              image_url: imageUrl,
              placement: $('#mc-placement').value,
              button_url: $('#mc-url').value.trim() || '/',
              is_enabled: isEnabled,
              display_order: 0
            })
          });
          toast(`${imgType === 'banner' ? 'Banner' : 'Poster'} saved (${isEnabled ? 'Active' : 'Deactive'})!`);
        } else {
          toast('Product image saved to Media Library!');
        }
        closeModal();
        await loadOverview();
        await loadMedia();
      } catch (err) {
        alert(err.message);
      } finally {
        $('#mc-save-btn').disabled = false;
      }
    });
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          scheduler_enabled: $('#setting-scheduler-enabled').checked,
          timezone: $('#setting-timezone').value
        })
      });
      toast('Settings saved');
      await loadOverview();
    } catch (err) {
      toast(err.message);
    }
  }

  window.__admin = {
    switchEvent: confirmSwitchEvent,
    editEvent: openEventModal,
    deleteEvent: async (id) => {
      if (!window.confirm('Delete this event and all its banners, posts, and highlights?')) return;
      await apiFetch('/api/admin/events', { method: 'DELETE', body: JSON.stringify({ id }) });
      toast('Event deleted');
      await loadOverview();
    },
    editItem: openItemModal,
    toggleItem: async (table, id, is_enabled) => {
      await apiFetch('/api/admin/items', { method: 'PATCH', body: JSON.stringify({ table, id, is_enabled }) });
      await loadOverview();
    },
    deleteItem: async (table, id) => {
      if (!window.confirm('Delete this item?')) return;
      await apiFetch('/api/admin/items', { method: 'DELETE', body: JSON.stringify({ table, id }) });
      toast('Deleted');
      await loadOverview();
    },
    moveItem: async (table, id, dir) => {
      const list = [...(state.overview[table] || [])];
      const idx = list.findIndex((x) => x.id === id);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;
      const a = list[idx];
      const b = list[swapIdx];
      await apiFetch('/api/admin/items', {
        method: 'PATCH',
        body: JSON.stringify({
          table,
          action: 'reorder',
          orders: [
            { id: a.id, display_order: b.display_order !== a.display_order ? b.display_order : swapIdx },
            { id: b.id, display_order: a.display_order !== b.display_order ? a.display_order : idx }
          ]
        })
      });
      await loadOverview();
    },
    copyUrl: (url) => {
      navigator.clipboard.writeText(url);
      toast('Image URL copied');
    },
    configureMedia: (url, name, role) => openMediaConfigModal({ url, name, role }),
    deleteMedia: async (name) => {
      if (!window.confirm(`Delete "${name}" from storage?`)) return;
      await apiFetch('/api/admin/media', { method: 'DELETE', body: JSON.stringify({ name }) });
      toast('Media deleted');
      await loadMedia();
    }
  };

  document.addEventListener('DOMContentLoaded', init);
})();
