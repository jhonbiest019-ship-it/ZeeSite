(function () {
  'use strict';

  const snapshots = {
    sliderSlidesHtml: null,
    gridsHtml: [],
    bannerText: null,
    highlightsHtml: null
  };

  let lastSignature = 'default';
  let realtimeStarted = false;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function captureOriginalSnapshots() {
    const slider = document.querySelector('.bm-slick[data-slider="default"]');
    if (slider && snapshots.sliderSlidesHtml === null) {
      const slides = Array.from(slider.querySelectorAll('.bm-slick-item:not(.slick-cloned)'));
      snapshots.sliderSlidesHtml = slides.map((el) => {
        const clone = el.cloneNode(true);
        clone.classList.remove('slick-slide', 'slick-current', 'slick-active');
        clone.removeAttribute('style');
        clone.removeAttribute('tabindex');
        clone.removeAttribute('aria-hidden');
        clone.removeAttribute('data-slick-index');
        clone.removeAttribute('id');
        return clone.outerHTML;
      }).join('');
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
  }

  function updateSlickSlider(html) {
    const slider = document.querySelector('.bm-slick[data-slider="default"]');
    if (!slider || !html) return;

    const $ = window.jQuery;
    if ($ && $.fn && $.fn.slick && $(slider).hasClass('slick-initialized')) {
      const slickOpts = $(slider).slick('getSlick').options || { dots: true, infinite: true, autoplay: true };
      $(slider).slick('unslick');
      slider.innerHTML = html;
      $(slider).slick({
        dots: slickOpts.dots !== undefined ? slickOpts.dots : true,
        infinite: true,
        autoplay: slickOpts.autoplay !== undefined ? slickOpts.autoplay : true,
        autoplaySpeed: slickOpts.autoplaySpeed || 5000,
        arrows: slickOpts.arrows !== undefined ? slickOpts.arrows : true,
        slidesToShow: 1,
        slidesToScroll: 1
      });
    } else {
      slider.innerHTML = html;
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

  function restoreOriginalContent() {
    if (lastSignature === 'default') return;
    lastSignature = 'default';

    if (snapshots.sliderSlidesHtml) {
      updateSlickSlider(snapshots.sliderSlidesHtml);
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
      listEl.innerHTML = snapshots.highlightsHtml;
    }
  }

  function applyCampaign(payload) {
    captureOriginalSnapshots();

    if (!payload || !payload.active || !payload.event) {
      restoreOriginalContent();
      return;
    }

    const sig = JSON.stringify({
      id: payload.event.id,
      u: payload.event.updated_at,
      bt: payload.event.banner_text,
      b: payload.banners.map((x) => [x.id, x.image_url, x.button_url, x.display_order]),
      p: payload.promotional_posts.map((x) => [x.id, x.image_url, x.button_url, x.display_order]),
      h: payload.highlights.map((x) => [x.id, x.image_url, x.button_url, x.display_order])
    });
    if (sig === lastSignature) return;
    lastSignature = sig;

    if (payload.banners && payload.banners.length > 0) {
      updateSlickSlider(payload.banners.map(buildBannerSlideHtml).join(''));
    } else if (snapshots.sliderSlidesHtml) {
      updateSlickSlider(snapshots.sliderSlidesHtml);
    }

    const bannerTextEl = document.querySelector('.bm-banner-text p');
    if (bannerTextEl) {
      bannerTextEl.textContent = payload.event.banner_text
        ? payload.event.banner_text
        : (snapshots.bannerText || bannerTextEl.textContent);
    }

    const grids = document.querySelectorAll('.bm-img-grid.bm-img-grid-alt');
    if (payload.promotional_posts && payload.promotional_posts.length > 0 && grids.length > 0) {
      const posts = payload.promotional_posts;
      if (grids.length >= 2) {
        grids[0].innerHTML = posts.slice(0, 2).map(buildPromoPostHtml).join('');
        grids[1].innerHTML = posts.slice(2).map(buildPromoPostHtml).join('');
      } else {
        grids[0].innerHTML = posts.map(buildPromoPostHtml).join('');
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
        listEl.innerHTML = snapshots.highlightsHtml;
      }
    }
  }

  async function fetchAndApply() {
    try {
      const resp = await fetch('/api/public/active-campaign', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      applyCampaign(data);
    } catch {
      // Keep original content untouched on network errors
    }
  }

  async function startRealtime() {
    if (realtimeStarted) return;
    realtimeStarted = true;
    try {
      const cfg = await fetch('/api/public-config', { cache: 'no-store' }).then((r) => r.json());
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('zeeesite-seasonal');
        bc.onmessage = () => fetchAndApply();
      }
      if (!cfg || !cfg.configured || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
        setInterval(() => {
          if (document.visibilityState === 'visible') fetchAndApply();
        }, 2500);
        return;
      }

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
        debounceTimer = setTimeout(fetchAndApply, 250);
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
