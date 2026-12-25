(function () {
  'use strict';

  const snapshots = {
    topStripHtml: null,
    sliderSlidesHtml: null,
    gridsHtml: [],
    bannerText: null,
    highlightsHtml: null,
    newArrivalsSlidesHtml: null
  };

  let lastSignature = null;
  let realtimeStarted = false;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function extractCleanSlides(container) {
    if (!container) return '';
    return Array.from(container.querySelectorAll('.bm-slick-item:not(.slick-cloned)'))
      .map((el) => {
        const clone = el.cloneNode(true);
        clone.classList.remove('slick-slide', 'slick-current', 'slick-active');
        clone.removeAttribute('style');
        clone.removeAttribute('tabindex');
        clone.removeAttribute('aria-hidden');
        clone.removeAttribute('data-slick-index');
        clone.removeAttribute('id');
        return clone.outerHTML;
      })
      .join('');
  }

  function filterHtmlItems(html, predicate) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html || '';
    Array.from(tmp.children).forEach((child) => {
      if (!predicate(child)) child.remove();
    });
    return tmp.innerHTML;
  }

  function isChristmasNode(node) {
    const html = (node.outerHTML || '').toLowerCase();
    return html.includes('christmas') || html.includes('437206') || html.includes('437455');
  }

  function isBlackFridayNode(node) {
    const html = (node.outerHTML || '').toLowerCase();
    return html.includes('black-friday') || html.includes('black friday');
  }

  function isDefaultAllowedNode(node, isChristmasActive, isBlackFridayActive) {
    if (!isChristmasActive && isChristmasNode(node)) return false;
    if (!isBlackFridayActive && isBlackFridayNode(node)) return false;
    return true;
  }

  function getTopStripWrap() {
    const header = document.querySelector('header.bm-navbar');
    if (header && header.previousElementSibling && header.previousElementSibling.classList.contains('text-center')) {
      return header.previousElementSibling;
    }
    const link = document.querySelector('a[href="/products/christmas"]');
    return link ? link.closest('div.text-center') : null;
  }

  function captureOriginalSnapshots() {
    const topStripWrap = getTopStripWrap();
    if (topStripWrap && snapshots.topStripHtml === null) {
      snapshots.topStripHtml = topStripWrap.innerHTML;
    }

    const slider = document.querySelector('.bm-slick[data-slider="default"]');
    if (slider && snapshots.sliderSlidesHtml === null) {
      snapshots.sliderSlidesHtml = extractCleanSlides(slider);
    }

    const grids = document.querySelectorAll('.bm-img-grid.bm-img-grid-alt');
    if (grids.length && snapshots.gridsHtml.length === 0) {
      snapshots.gridsHtml = Array.from(grids).map((g) => g.innerHTML);
    }

    const bannerTextEl = document.querySelector('.bm-banner-text p');
    if (bannerTextEl && snapshots.bannerText === null) {
      snapshots.bannerText = bannerTextEl.textContent;
    }

    const listEl = document.querySelector('.bm-img-list');
    if (listEl && snapshots.highlightsHtml === null) {
      snapshots.highlightsHtml = listEl.innerHTML;
    }

    const newArrivalsSlider = document.querySelector('#new-arrivals .bm-slick');
    if (newArrivalsSlider && snapshots.newArrivalsSlidesHtml === null) {
      snapshots.newArrivalsSlidesHtml = extractCleanSlides(newArrivalsSlider);
    }
  }

  function updateSlickContainer(selector, html, defaultOpts) {
    const el = document.querySelector(selector);
    if (!el || !html) return;

    const $ = window.jQuery;
    if ($ && $.fn && $.fn.slick && $(el).hasClass('slick-initialized')) {
      try {
        $(el).slick('unslick');
      } catch (e) {
        console.warn('[seasonal-sync] unslick warning:', e);
      }
      el.innerHTML = html;
      try {
        const slideCount = el.querySelectorAll('.bm-slick-item').length;
        const opts = Object.assign({}, defaultOpts || {}, {
          infinite: slideCount > (defaultOpts && defaultOpts.slidesToShow ? defaultOpts.slidesToShow : 1)
        });
        $(el).slick(opts);
      } catch (e) {
        console.warn('[seasonal-sync] re-slick warning:', e);
      }
    } else {
      el.innerHTML = html;
    }
  }

  function applySeasonalVisibility(isChristmasActive, isBlackFridayActive, headerStripBanner) {
    window.__isChristmasActive = isChristmasActive;
    window.__isBlackFridayActive = isBlackFridayActive;
    document.documentElement.setAttribute('data-christmas-active', isChristmasActive ? 'true' : 'false');
    document.documentElement.setAttribute('data-black-friday-active', isBlackFridayActive ? 'true' : 'false');

    // 1. Top Strip Ad (Header Top Strip above navbar)
    const topStripWrap = getTopStripWrap();
    if (topStripWrap) {
      if (headerStripBanner) {
        const alt = esc(headerStripBanner.title || 'Seasonal Offer');
        const url = esc(headerStripBanner.button_url || '/');
        const img = esc(headerStripBanner.image_url);
        topStripWrap.innerHTML = `
          <a class="d-block" href="${url}" target="_self">
            <div class="container overflow-hidden bm-container-md">
              <img alt="${alt}" class="rounded-0" height="46" src="${img}" style="max-height:46px;width:auto;max-width:100%;object-fit:contain;">
            </div>
          </a>`;
        topStripWrap.style.display = '';
      } else {
        if (snapshots.topStripHtml !== null) topStripWrap.innerHTML = snapshots.topStripHtml;
        topStripWrap.style.display = isChristmasActive ? '' : 'none';
      }
    }

    // 2. Department Menu Tag ("Christmas & Seasonal")
    const deptLink = document.querySelector('a.bm-dept-link[data-dept="Christmas & Seasonal"]');
    if (deptLink && deptLink.closest('li.nav-item')) {
      deptLink.closest('li.nav-item').style.display = isChristmasActive ? '' : 'none';
    }

    // 3. Promotions Menu Tag ("Christmas Shop")
    const promoLink = document.querySelector('a.bm-menu-link[data-promo="Christmas"]');
    if (promoLink && promoLink.closest('li.nav-item')) {
      promoLink.closest('li.nav-item').style.display = isChristmasActive ? '' : 'none';
    }

    // 4. Promotions Menu Tag ("Black Friday Deals")
    const bfPromoLink = document.querySelector('a.bm-menu-link[data-promo="Black Friday"]');
    if (bfPromoLink && bfPromoLink.closest('li.nav-item')) {
      bfPromoLink.closest('li.nav-item').style.display = isBlackFridayActive ? '' : 'none';
    }

    // 5. New Arrivals Carousel Christmas Products
    if (snapshots.newArrivalsSlidesHtml) {
      const targetSlides = isChristmasActive
        ? snapshots.newArrivalsSlidesHtml
        : filterHtmlItems(snapshots.newArrivalsSlidesHtml, (el) => !isChristmasNode(el));
      updateSlickContainer('#new-arrivals .bm-slick', targetSlides, {
        dots: false,
        infinite: true,
        slidesToShow: 4,
        slidesToScroll: 1
      });
    }
  }

  function buildBannerSlideHtml(b) {
    const alt = esc(b.title || 'Seasonal Banner');
    const url = esc(b.button_url || '/');
    const img = esc(b.image_url);
    return `
      <div class="bm-slick-item">
        <a class="d-block bm-slider-link click-graphic" data-source="${alt}" href="${url}" target="_self">
          <picture>
            <source media="(min-width: 1200px)" srcset="${img}">
            <source media="(min-width: 992px)" srcset="${img}">
            <source media="(min-width: 576px)" srcset="${img}">
            <img alt="${alt}" class="h-auto w-100" height="632" src="${img}" width="1124">
          </picture>
        </a>
      </div>`;
  }

  function buildPromoPostHtml(p) {
    const alt = esc(p.title || 'Seasonal Promotion');
    const url = esc(p.button_url || '/');
    const img = esc(p.image_url);
    return `
      <a class="d-block overflow-hidden bm-img-item-sm click-graphic" data-source="${alt}" href="${url}" target="_self">
        <picture>
          <source media="(min-width: 1200px)" srcset="${img}">
          <source media="(min-width: 768px)" srcset="${img}">
          <source media="(min-width: 576px)" srcset="${img}">
          <img alt="${alt}" class="h-100 w-100 bm-lazyload lazyloaded" data-src="${img}" height="562" src="${img}" width="562">
        </picture>
      </a>`;
  }

  function buildHighlightHtml(h) {
    const alt = esc(h.title || 'Seasonal Highlight');
    const url = esc(h.button_url || '/');
    const img = esc(h.image_url);
    return `
      <a class="d-block overflow-hidden bm-img-list-item click-graphic" data-source="${alt}" href="${url}" target="_self">
        <picture>
          <source media="(min-width: 1200px)" srcset="${img}">
          <source media="(min-width: 992px)" srcset="${img}">
          <source media="(min-width: 768px)" srcset="${img}">
          <source media="(min-width: 576px)" srcset="${img}">
          <img alt="${alt}" class="h-100 w-100 bm-lazyload lazyloaded" data-src="${img}" height="192" src="${img}" width="384">
        </picture>
      </a>`;
  }

  function restoreDefaultWithoutSeasonal() {
    if (snapshots.sliderSlidesHtml) {
      const cleanSlides = filterHtmlItems(snapshots.sliderSlidesHtml, (el) => isDefaultAllowedNode(el, false, false));
      updateSlickContainer('.bm-slick[data-slider="default"]', cleanSlides, {
        dots: true,
        infinite: true,
        autoplay: true,
        autoplaySpeed: 5000,
        slidesToShow: 1,
        slidesToScroll: 1
      });
    }
    const grids = document.querySelectorAll('.bm-img-grid.bm-img-grid-alt');
    grids.forEach((g, idx) => {
      if (snapshots.gridsHtml[idx] !== undefined) g.innerHTML = snapshots.gridsHtml[idx];
    });
    const bannerTextEl = document.querySelector('.bm-banner-text p');
    if (bannerTextEl && snapshots.bannerText !== null) {
      bannerTextEl.textContent = snapshots.bannerText;
    }
    const listEl = document.querySelector('.bm-img-list');
    if (listEl && snapshots.highlightsHtml !== null) {
      listEl.innerHTML = filterHtmlItems(snapshots.highlightsHtml, (el) => isDefaultAllowedNode(el, false, false));
    }
  }

  function applyCampaign(payload) {
    captureOriginalSnapshots();

    const activeEvents = payload && Array.isArray(payload.events)
      ? payload.events
      : (payload && payload.event ? [payload.event] : []);
    const isActive = Boolean(payload && payload.active && activeEvents.length > 0);
    const isChristmasActive = isActive && activeEvents.some((e) => e.slug === 'christmas');
    const isBlackFridayActive = isActive && activeEvents.some((e) => e.slug === 'black-friday');
    const primaryEvent = activeEvents[0] || null;

    const sig = isActive
      ? JSON.stringify({
          ev: activeEvents.map((e) => [e.id, e.slug, e.updated_at, e.banner_text]),
          b: (payload.banners || []).map((x) => [x.id, x.image_url, x.button_url, x.placement || 'hero_slider', x.display_order]),
          p: (payload.promotional_posts || []).map((x) => [x.id, x.image_url, x.button_url, x.placement || 'promo_grid', x.display_order]),
          h: (payload.highlights || []).map((x) => [x.id, x.image_url, x.button_url, x.display_order])
        })
      : 'default-no-seasonal';

    if (sig === lastSignature) return;
    lastSignature = sig;

    const allBanners = payload && payload.banners ? payload.banners : [];
    const headerStripBanner = allBanners.find((b) => b.placement === 'header_strip') || null;
    const bannerGrid1 = allBanners.filter((b) => b.placement === 'promo_grid_1');
    const bannerGrid2 = allBanners.filter((b) => b.placement === 'promo_grid_2');
    const heroSliderBanners = allBanners.filter((b) => !b.placement || b.placement === 'hero_slider');

    applySeasonalVisibility(isChristmasActive, isBlackFridayActive, headerStripBanner);

    if (!isActive) {
      restoreDefaultWithoutSeasonal();
      window.dispatchEvent(new CustomEvent('bm-seasonal-updated', { detail: { isChristmasActive: false, payload } }));
      return;
    }

    if (heroSliderBanners.length > 0) {
      updateSlickContainer('.bm-slick[data-slider="default"]', heroSliderBanners.map(buildBannerSlideHtml).join(''), {
        dots: true,
        infinite: true,
        autoplay: true,
        autoplaySpeed: 5000,
        slidesToShow: 1,
        slidesToScroll: 1
      });
    } else if (snapshots.sliderSlidesHtml) {
      const slidesHtml = filterHtmlItems(snapshots.sliderSlidesHtml, (el) => isDefaultAllowedNode(el, isChristmasActive, isBlackFridayActive));
      updateSlickContainer('.bm-slick[data-slider="default"]', slidesHtml, {
        dots: true,
        infinite: true,
        autoplay: true,
        autoplaySpeed: 5000,
        slidesToShow: 1,
        slidesToScroll: 1
      });
    }

    const bannerTextEl = document.querySelector('.bm-banner-text p');
    if (bannerTextEl) {
      const customTextEv = activeEvents.find((e) => e.banner_text && e.banner_text.trim());
      bannerTextEl.textContent = customTextEv
        ? customTextEv.banner_text
        : (primaryEvent && primaryEvent.banner_text ? primaryEvent.banner_text : (snapshots.bannerText || bannerTextEl.textContent));
    }

    const grids = document.querySelectorAll('.bm-img-grid.bm-img-grid-alt');
    const posts = (payload && payload.promotional_posts) ? payload.promotional_posts : [];
    if ((posts.length > 0 || bannerGrid1.length > 0 || bannerGrid2.length > 0) && grids.length > 0) {
      const g1Explicit = bannerGrid1.concat(posts.filter((p) => p.placement === 'promo_grid_1'));
      const g2Explicit = bannerGrid2.concat(posts.filter((p) => p.placement === 'promo_grid_2'));
      const autoPosts = posts.filter((p) => !p.placement || p.placement === 'promo_grid');

      if (grids.length >= 2) {
        const g1 = g1Explicit.length ? g1Explicit : autoPosts.slice(0, 2);
        const g2 = g2Explicit.length ? g2Explicit : autoPosts.slice(2);
        grids[0].innerHTML = g1.length ? g1.map(buildPromoPostHtml).join('') : (snapshots.gridsHtml[0] || '');
        grids[1].innerHTML = g2.length ? g2.map(buildPromoPostHtml).join('') : (snapshots.gridsHtml[1] || '');
      } else {
        grids[0].innerHTML = bannerGrid1.concat(bannerGrid2, posts).map(buildPromoPostHtml).join('');
      }
    } else {
      grids.forEach((g, idx) => {
        if (snapshots.gridsHtml[idx] !== undefined) g.innerHTML = snapshots.gridsHtml[idx];
      });
    }

    const listEl = document.querySelector('.bm-img-list');
    if (listEl) {
      if (payload.highlights && payload.highlights.length > 0) {
        listEl.innerHTML = payload.highlights.map(buildHighlightHtml).join('');
      } else if (snapshots.highlightsHtml !== null) {
        listEl.innerHTML = isChristmasActive
          ? snapshots.highlightsHtml
          : filterHtmlItems(snapshots.highlightsHtml, (el) => !isChristmasNode(el));
      }
    }

    window.dispatchEvent(new CustomEvent('bm-seasonal-updated', { detail: { isChristmasActive, payload } }));
  }

  function readLocalBroadcastCache() {
    try {
      const raw = localStorage.getItem('zeeesite_live_campaign');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.payload || !parsed.ts) return null;
      if (Date.now() - parsed.ts > 2 * 60 * 60 * 1000) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  async function fetchAndApply() {
    try {
      const resp = await fetch(`/api/public/active-campaign?_t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && data.mode === 'local') {
        const cached = readLocalBroadcastCache();
        const serverTs = data.updated_at ? Date.parse(data.updated_at) : 0;
        if (cached && cached.ts > serverTs) {
          applyCampaign(cached.payload);
          return;
        }
      }
      applyCampaign(data);
    } catch (err) {
      console.warn('[seasonal-sync] fetchAndApply error:', err);
    }
  }

  async function startRealtime() {
    if (realtimeStarted) return;
    realtimeStarted = true;

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('zeeesite-seasonal');
      bc.onmessage = (ev) => {
        if (ev && ev.data && ev.data.payload) {
          applyCampaign(ev.data.payload);
        } else {
          fetchAndApply();
        }
      };
    }
    window.addEventListener('storage', (e) => {
      if (e.key === 'zeeesite_live_campaign' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.payload) {
            applyCampaign(parsed.payload);
            return;
          }
        } catch {}
      }
      if (e.key === 'zeeesite_seasonal_ping' || e.key === 'zeeesite_live_campaign') {
        fetchAndApply();
      }
    });

    let pollMs = 1500;
    let pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchAndApply();
    }, pollMs);

    try {
      const cfg = await fetch(`/api/public-config?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json());
      if (!cfg || !cfg.configured || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
        return;
      }

      clearInterval(pollTimer);
      pollTimer = setInterval(() => {
        if (document.visibilityState === 'visible') fetchAndApply();
      }, 3500);

      await new Promise((resolve, reject) => {
        if (window.supabase && window.supabase.createClient) return resolve();
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.async = true;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });

      const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      let debounceTimer = null;
      const triggerRefresh = () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(fetchAndApply, 200);
      };

      client
        .channel('zeeesite-seasonal-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, triggerRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, triggerRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'banners' }, triggerRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'promotional_posts' }, triggerRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'highlights' }, triggerRefresh)
        .subscribe();
    } catch {
      // Fallback: visibilitychange refresh still active
    }
  }

  function boot() {
    captureOriginalSnapshots();
    fetchAndApply();
    startRealtime();
    window.addEventListener('focus', fetchAndApply);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') fetchAndApply();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 50));
  } else {
    setTimeout(boot, 50);
  }
})();
