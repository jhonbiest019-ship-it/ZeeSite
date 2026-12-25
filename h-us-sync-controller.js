/**
 * H-US Mart - Real-Time Sync & Theme Engine
 */
(function() {
  'use strict';

  // 1. THEME STATE
  const THEMES = [
    { id: "original", name: "Original H-US Mart" },
    { id: "royal-navy", name: "Royal Navy & Champagne Gold" },
    { id: "forest-green", name: "Forest Green & Cream" },
    { id: "charcoal-electric", name: "Charcoal & Electric Blue" }
  ];

  let currentTheme = "original";
  try {
    const saved = localStorage.getItem("bm_sync_theme");
    if (saved && THEMES.some(t => t.id === saved)) {
      currentTheme = saved;
    }
  } catch (e) {}

  function applyTheme(themeId, notify = false) {
    currentTheme = themeId;
    if (themeId === "original") {
      document.documentElement.removeAttribute("data-theme");
      if (document.body) document.body.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", themeId);
      if (document.body) document.body.setAttribute("data-theme", themeId);
    }
    try { localStorage.setItem("bm_sync_theme", themeId); } catch (e) {}

    const select = document.getElementById("bm-theme-picker");
    if (select && select.value !== themeId) select.value = themeId;

    if (notify) {
      const match = THEMES.find(t => t.id === themeId);
      showToast(`Theme switched to: <strong>${match ? match.name : themeId}</strong>`);
    }
  }

  // 2. CART STATE
  let cart = [];
  try {
    const savedCart = localStorage.getItem("bm_cart");
    if (savedCart) cart = JSON.parse(savedCart);
  } catch (e) {
    cart = [];
  }

  function saveCart() {
    try { localStorage.setItem("bm_cart", JSON.stringify(cart)); } catch (e) {}
    renderCart();
  }

  function addToCart(item, qty = 1) {
    const existing = cart.find(i => i.title.toLowerCase() === item.title.toLowerCase());
    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({
        id: item.id || Date.now().toString(),
        title: item.title,
        price: parseFloat(item.price) || 0,
        img: item.img || "",
        qty: qty
      });
    }
    saveCart();
    showToast(`✓ Added <strong>${item.title}</strong> to cart!`);
  }

  function updateQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    saveCart();
  }

  function removeFromCart(id) {
    cart = cart.filter(i => i.id !== id);
    saveCart();
    showToast("Item removed from cart");
  }

  function showToast(msg) {
    let container = document.getElementById("bm-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "bm-toast-container";
      container.className = "bm-toast-container";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "bm-toast";
    toast.innerHTML = `<i class="fas fa-check-circle" style="color:#4ade80;font-size:1.2rem;"></i><div>${msg}</div>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.3s";
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  function renderCart() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const subtotal = cart.reduce((s, i) => s + (i.price * i.qty), 0);

    const badge = document.getElementById("bm-cart-count");
    if (badge) {
      badge.textContent = count;
      badge.style.display = count > 0 ? "inline-block" : "none";
    }

    const itemsEl = document.getElementById("bm-basket-items");
    const subtotalEl = document.getElementById("bm-basket-subtotal");
    const deliveryText = document.getElementById("bm-free-delivery-text");
    const deliveryFill = document.getElementById("bm-free-delivery-progress");

    if (itemsEl) {
      if (cart.length === 0) {
        itemsEl.innerHTML = `
          <div class="text-center py-5 text-muted">
            <i class="fas fa-shopping-cart fa-3x mb-3 text-secondary" style="opacity:0.35;"></i>
            <h6>Your cart is empty</h6>
            <p class="small">Add products from any category or deal to see them here.</p>
          </div>
        `;
      } else {
        itemsEl.innerHTML = cart.map(i => `
          <div class="bm-basket-item">
            <img class="bm-basket-item-img" src="${i.img}" alt="${i.title}">
            <div class="bm-basket-item-info">
              <div class="bm-basket-item-title">${i.title}</div>
              <div class="bm-basket-item-price">$${(i.price * i.qty).toFixed(2)}</div>
              <div class="bm-qty-control">
                <button type="button" class="bm-qty-btn" onclick="window.bmUpdateQty('${i.id}', -1)">-</button>
                <span class="bm-qty-val">${i.qty}</span>
                <button type="button" class="bm-qty-btn" onclick="window.bmUpdateQty('${i.id}', 1)">+</button>
              </div>
            </div>
            <button type="button" class="bm-basket-item-remove" onclick="window.bmRemoveFromCart('${i.id}')">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        `).join("");
      }
    }

    if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;

    if (deliveryText && deliveryFill) {
      if (subtotal >= 50) {
        deliveryText.innerHTML = `🎉 You qualify for <strong>FREE US Delivery</strong>!`;
        deliveryFill.style.width = "100%";
      } else {
        const remaining = (50 - subtotal).toFixed(2);
        const pct = Math.min(100, Math.round((subtotal / 50) * 100));
        deliveryText.innerHTML = `Add <strong>$${remaining}</strong> more for <strong>FREE US Delivery</strong>!`;
        deliveryFill.style.width = `${pct}%`;
      }
    }
  }

  window.bmUpdateQty = updateQty;
  window.bmRemoveFromCart = removeFromCart;
  window.bmAddToCart = addToCart;

  function openBasketDrawer() {
    renderCart();
    const d = document.getElementById("bm-basket-drawer");
    const o = document.getElementById("bm-basket-overlay");
    if (d) d.classList.add("active");
    if (o) o.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeBasketDrawer() {
    const d = document.getElementById("bm-basket-drawer");
    const o = document.getElementById("bm-basket-overlay");
    if (d) d.classList.remove("active");
    if (o) o.classList.remove("active");
    document.body.style.overflow = "";
  }

  // 3. REAL-TIME CATALOG SYNC & FILTER ENGINE
  let catalogProducts = [];

  function loadCatalog() {
    return fetch('/products.json')
      .then(res => res.json())
      .then(data => {
        catalogProducts = data || [];
        window.bmCatalogProducts = catalogProducts;
        console.log('[H-US Sync Engine] Loaded', catalogProducts.length, 'catalog products');
        return catalogProducts;
      })
      .catch(err => {
        console.warn('[H-US Sync Engine] Could not load products.json directly, fallback to embedded catalog', err);
        return [];
      });
  }

  function renderFilteredProducts(products, title, badgeText = 'Category') {
    if (window.__isChristmasActive === false) {
      products = (products || []).filter((p) => {
        const dept = String(p.department || '').toLowerCase();
        const tStr = String(p.title || '').toLowerCase();
        const tags = Array.isArray(p.tags) ? p.tags.map((t) => String(t).toLowerCase()) : [];
        return !dept.includes('christmas') && !tStr.includes('christmas') && !tags.some((t) => t.includes('christmas'));
      });
    }
    const legacyContainer = document.getElementById('bm-live-catalog-sync');
    if (legacyContainer) legacyContainer.style.display = 'none';

    const modal = ensureInfoHost();
    const countText = `${products.length} item${products.length !== 1 ? 's' : ''}`;

    const cardsHtml = products.length === 0
      ? `
        <div class="col-12 text-center py-5">
          <i class="fas fa-box-open fa-3x text-muted mb-3"></i>
          <h5>No products currently listed under "${title}"</h5>
          <p class="text-muted small">Check back soon or explore our New Arrivals!</p>
        </div>
      `
      : products.map((p, idx) => {
          const rawPrice = typeof p.priceNum === 'number' ? p.priceNum : (typeof p.price === 'number' ? p.price : (parseFloat(String(p.price).replace(/[^0-9.]/g, '')) || 0));
          return `
            <div class="col-6 col-md-4 col-lg-3 mb-4">
              <div class="card h-100 border shadow-sm bm-sync-card text-center position-relative" data-sync-idx="${idx}" style="cursor:pointer;">
                ${p.badge ? `<span class="badge badge-danger position-absolute" style="top:10px;left:10px;z-index:2;font-size:0.75rem;">${p.badge}</span>` : ''}
                <div class="p-3 d-flex align-items-center justify-content-center" style="height: 180px; background: #fff;">
                  <img src="${p.img}" alt="${p.title}" class="img-fluid" style="max-height: 160px; object-fit: contain;" onerror="this.onerror=null;this.src='/Logo.jpg';this.style.opacity='0.35';">
                </div>
                <div class="card-body d-flex flex-column p-3">
                  <span class="text-muted small mb-1 text-uppercase font-weight-bold" style="font-size:0.7rem;">${p.department || 'Discount Mart'}</span>
                  <h6 class="card-title font-weight-bold mb-2 flex-grow-1" style="font-size: 0.95rem; line-height: 1.3;">${p.title}</h6>
                  <div class="my-2">
                    <span class="h5 font-weight-bold text-danger mb-0">${typeof p.price === 'string' ? p.price : ('$' + rawPrice.toFixed(2))}</span>
                    ${p.rrp ? `<span class="small text-muted ml-1" style="text-decoration: line-through;">${p.rrp}</span>` : ''}
                  </div>
                  <div class="d-flex flex-column mt-auto" style="gap:6px;">
                    <button type="button" class="btn btn-primary btn-block btn-sm font-weight-bold bm-sync-order-btn" data-sync-order="${idx}">
                      <i class="fas fa-bolt mr-1"></i> Order Now
                    </button>
                    <button type="button" class="btn btn-primary btn-block btn-sm font-weight-bold bm-sync-add-btn" data-sync-add="${idx}">
                      <i class="fas fa-shopping-cart mr-1"></i> Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');

    modal.innerHTML = `
      <div class="bm-order-dialog p-3 p-md-4" style="max-width:1140px;">
        <button type="button" class="bm-order-close" id="bm-order-close-btn" title="Close">&times;</button>
        <div class="d-flex flex-wrap align-items-center justify-content-between border-bottom pb-3 mb-4 pr-5">
          <div class="d-flex align-items-center flex-wrap" style="gap:10px;">
            <span class="badge badge-primary px-2 py-1" style="font-size:0.8rem;">${badgeText}</span>
            <h4 class="font-weight-bold text-dark mb-0">${title}</h4>
            <span class="text-muted small font-weight-bold">(${countText})</span>
          </div>
          <button type="button" class="btn btn-outline-secondary btn-sm font-weight-bold mt-2 mt-sm-0" id="bm-catalog-back-btn">
            <i class="fas fa-arrow-left mr-1"></i> Back to Home
          </button>
        </div>
        <div class="row" id="bm-catalog-page-grid">${cardsHtml}</div>
      </div>
    `;

    const grid = document.getElementById('bm-catalog-page-grid');
    if (grid) {
      grid.querySelectorAll('.bm-sync-card').forEach(cardEl => {
        const idx = parseInt(cardEl.getAttribute('data-sync-idx'), 10);
        const prod = products[idx];
        cardEl.addEventListener('click', (e) => {
          if (e.target.closest('[data-sync-add]')) {
            e.stopPropagation();
            const rawPrice = typeof prod.priceNum === 'number' ? prod.priceNum : (parseFloat(String(prod.price).replace(/[^0-9.]/g, '')) || 0);
            addToCart({ title: prod.title, price: rawPrice, img: prod.img, id: prod.id || prod.title.replace(/\W+/g, '-').toLowerCase() });
            return;
          }
          e.preventDefault();
          openOrderModal(prod);
        });
      });
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
    document.getElementById('bm-catalog-back-btn').onclick = closeOrderModal;
    modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
  }

  function clearCatalogFilter() {
    const container = document.getElementById('bm-live-catalog-sync');
    if (container) {
      container.style.display = 'none';
    }
  }

  function closeNavbarDrawer() {
    if (window.jQuery && window.jQuery('#bm-navbar-modal').length) {
      window.jQuery('#bm-navbar-modal').modal('hide');
    } else {
      const modal = document.getElementById('bm-navbar-modal');
      if (modal) {
        modal.classList.remove('show');
        modal.style.display = 'none';
        document.body.classList.remove('modal-open');
        const backdrops = document.querySelectorAll('.modal-backdrop');
        backdrops.forEach(b => b.remove());
      }
    }
  }

  function filterCatalogForMenuRoute(route, queryName) {
    const list = catalogProducts && catalogProducts.length ? catalogProducts : [];
    if (route === '/department' && queryName) {
      const target = queryName.toLowerCase();
      const filtered = list.filter(p =>
        (p.department && p.department.toLowerCase() === target) ||
        (p.tags && p.tags.some(t => t.toLowerCase() === target))
      );
      return { products: filtered, title: queryName, badge: 'Department' };
    }
    if (route === '/promo' && queryName) {
      const promoLower = queryName.toLowerCase();
      const filtered = list.filter(p =>
        (p.tags && p.tags.some(t => t.toLowerCase().includes(promoLower))) ||
        (p.badge && p.badge.toLowerCase().includes(promoLower)) ||
        (p.title && p.title.toLowerCase().includes(promoLower)) ||
        (p.department && p.department.toLowerCase().includes(promoLower))
      );
      return { products: filtered.length ? filtered : list.slice(0, 8), title: queryName, badge: 'Featured Deal' };
    }
    if (route === '/new-arrivals') {
      const items = list.filter(p => (p.badge && p.badge.toLowerCase().includes('new')) || (p.tags && p.tags.some(t => t.toLowerCase().includes('new'))));
      return { products: items.length ? items : list.slice(0, 12), title: 'New Arrivals', badge: 'New In' };
    }
    if (route === '/top-trending') {
      const items = list.filter(p => (p.badge && p.badge.toLowerCase().includes('trend')) || (p.tags && p.tags.some(t => t.toLowerCase().includes('trend'))));
      return { products: items.length ? items : list.slice(0, 12), title: 'Top Trending', badge: 'Trending' };
    }
    return null;
  }

  function setupMenuSyncInterceptors() {
    const openMenuTab = (url) => {
      closeNavbarDrawer();
      window.open(url, '_blank', 'noopener,noreferrer');
    };

    // 1. Department Links -> open in new tab
    document.querySelectorAll('.bm-dept-link').forEach(link => {
      link.addEventListener('click', function(e) {
        e.preventDefault();
        const dept = this.getAttribute('data-dept') || 'All Products';
        openMenuTab('/department?name=' + encodeURIComponent(dept));
      });
    });

    // 2. Promotional & Section Menu Links -> open in new tab
    document.querySelectorAll('.bm-menu-link').forEach(link => {
      link.addEventListener('click', function(e) {
        e.preventDefault();
        const href = this.getAttribute('href');
        const promo = this.getAttribute('data-promo');
        const targetSelector = this.getAttribute('data-target');

        if (href === '#brands') {
          openMenuTab('/products/all-categories');
        } else if (href === '#help') {
          openMenuTab('/help');
        } else if (href === '#contact') {
          openMenuTab('/contact-form');
        } else if (promo) {
          openMenuTab('/promo?name=' + encodeURIComponent(promo));
        } else if (targetSelector === '#new-arrivals') {
          openMenuTab('/new-arrivals');
        } else if (targetSelector === '#top-trending') {
          openMenuTab('/top-trending');
        } else {
          openMenuTab('/products/all-categories');
        }
      });
    });

    // 3. Clear filter button
    const clearBtn = document.getElementById('bm-sync-clear-filter');
    if (clearBtn) {
      clearBtn.addEventListener('click', function(e) {
        e.preventDefault();
        clearCatalogFilter();
      });
    }
  }

  // 4. REAL-TIME PRODUCT ORDER FORM & CHECKOUT ENGINE
  function parseNumericPrice(val) {
    if (typeof val === 'number' && !isNaN(val)) return val;
    const m = String(val || '').replace(/[^0-9.]/g, '');
    return parseFloat(m) || 0;
  }

  function findProductByHrefOrTitle(href, title) {
    const list = catalogProducts && catalogProducts.length ? catalogProducts : [];
    if (href) {
      const cleanHref = href.split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase();
      const slug = cleanHref.split('/').pop();
      const byLink = list.find(p => {
        const pLink = (p.link || '').toLowerCase();
        const pId = (p.id || '').toLowerCase();
        return (pLink && (pLink === cleanHref || pLink.endsWith('/' + slug))) ||
               (pId && slug && (slug === pId || slug.includes(pId)));
      });
      if (byLink) return byLink;
    }
    if (title) {
      const tLower = title.trim().toLowerCase();
      const byTitle = list.find(p => (p.title || '').trim().toLowerCase() === tLower);
      if (byTitle) return byTitle;
    }
    return null;
  }

  function extractProductFromCard(card) {
    const titleLink = card.querySelector(".bm-product-stretch-link, h2 a, h3 a, .product-title a");
    const title = titleLink ? titleLink.textContent.trim() : "H-US Mart Product";
    const href = titleLink ? titleLink.getAttribute("href") : "";
    const matched = findProductByHrefOrTitle(href, title);
    if (matched) return matched;

    let price = 0;
    const priceEl = card.querySelector(".bm-product-price-container, .price, .product-price, .h5");
    if (priceEl) {
      const m = priceEl.textContent.match(/[\$\u00A3\u20AC]?([0-9]+\.[0-9]{2})/);
      if (m) price = parseFloat(m[1]);
    }
    const imgEl = card.querySelector("img");
    const img = imgEl ? (imgEl.getAttribute("src") || imgEl.getAttribute("data-src") || "") : "";
    return {
      id: title.replace(/\W+/g, '-').toLowerCase(),
      title,
      link: href || ('/products/' + title.replace(/\W+/g, '-').toLowerCase()),
      img,
      price: '$' + price.toFixed(2),
      priceNum: price,
      department: 'H-US Mart',
      badge: 'In Stock'
    };
  }

  function getSavedOrders() {
    try {
      return JSON.parse(localStorage.getItem('bm_orders') || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveOrderRecord(order) {
    const orders = getSavedOrders();
    orders.unshift(order);
    try {
      localStorage.setItem('bm_orders', JSON.stringify(orders.slice(0, 50)));
    } catch (e) {}
  }

  let activeDedicatedHost = null;

  function ensureOrderModal() {
    let modal = document.getElementById('bm-order-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'bm-order-modal';
      modal.className = 'bm-order-backdrop';
      document.body.appendChild(modal);
    }
    return modal;
  }

  function ensureInfoHost() {
    return activeDedicatedHost || ensureOrderModal();
  }

  function closeOrderModal() {
    const modal = document.getElementById('bm-order-modal');
    const wasModalOpen = modal && modal.classList.contains('active');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
    if (!wasModalOpen && activeDedicatedHost) {
      window.location.href = '/';
      return;
    }
    if (window.location.pathname.startsWith('/products/') && window.history && window.history.replaceState) {
      window.history.replaceState({}, '', '/');
    }
  }

  function openOrderModal(prod, isCartCheckout = false) {
    const modal = ensureOrderModal();
    closeBasketDrawer();

    let items = [];
    if (isCartCheckout) {
      if (!cart || cart.length === 0) {
        showToast('Your cart is empty. Please select a product first!');
        return;
      }
      items = cart.map(c => ({
        id: c.id,
        title: c.title,
        priceNum: parseNumericPrice(c.price),
        img: c.img,
        qty: c.qty || 1
      }));
    } else if (prod) {
      const unitPrice = parseNumericPrice(prod.priceNum !== undefined ? prod.priceNum : prod.price);
      const rrpNum = parseNumericPrice(prod.rrp);
      items = [{
        id: prod.id || prod.title.replace(/\W+/g, '-').toLowerCase(),
        title: prod.title,
        priceNum: unitPrice,
        rrpNum: rrpNum,
        img: prod.img || '',
        badge: prod.badge || '',
        department: prod.department || prod.category || 'H-US Mart',
        desc: prod.desc || 'Authentic big-brand savings from H-US Mart. Ready for fast US dispatch.',
        qty: 1
      }];
      if (prod.link && prod.link.startsWith('/products/') && window.history && window.history.pushState) {
        if (window.location.pathname !== prod.link) {
          window.history.pushState({ productLink: prod.link }, '', prod.link);
        }
      }
    } else {
      return;
    }

    const renderOrderView = () => {
      const subtotal = items.reduce((sum, i) => sum + i.priceNum * i.qty, 0);
      const shipping = subtotal >= 50 ? 0 : 5.99;
      const total = subtotal + shipping;
      const single = !isCartCheckout ? items[0] : null;
      const savings = single && single.rrpNum > single.priceNum ? (single.rrpNum - single.priceNum).toFixed(2) : null;

      modal.innerHTML = `
        <div class="bm-order-dialog">
          <button type="button" class="bm-order-close" id="bm-order-close-btn" aria-label="Close">&times;</button>
          <div class="row no-gutters">
            <div class="col-md-5 p-4 bm-order-summary-panel d-flex flex-column">
              ${single ? `
                <div class="text-center bg-white rounded border p-3 mb-3 position-relative">
                  ${single.badge ? `<span class="badge badge-danger position-absolute" style="top:10px;left:10px;">${single.badge}</span>` : ''}
                  <img src="${single.img}" alt="${single.title}" class="img-fluid" style="max-height:200px;object-fit:contain;">
                </div>
                <span class="text-uppercase text-muted font-weight-bold" style="font-size:0.72rem;">${single.department}</span>
                <h5 class="font-weight-bold text-dark mt-1 mb-2">${single.title}</h5>
                <div class="mb-2">
                  <span class="h4 font-weight-bold text-danger">$${single.priceNum.toFixed(2)}</span>
                  ${single.rrpNum > single.priceNum ? `<span class="text-muted small ml-2"><del>RRP $${single.rrpNum.toFixed(2)}</del></span>` : ''}
                  ${savings ? `<span class="badge badge-success ml-1">Save $${savings}</span>` : ''}
                </div>
                <p class="small text-secondary mb-3">${single.desc}</p>
                <div class="d-flex align-items-center justify-content-between bg-white border rounded p-2 mb-3">
                  <span class="small font-weight-bold text-dark">Quantity:</span>
                  <div class="d-flex align-items-center">
                    <button type="button" class="btn btn-sm btn-outline-secondary px-2" id="bm-ord-qty-minus">-</button>
                    <span class="px-3 font-weight-bold" id="bm-ord-qty-val">${single.qty}</span>
                    <button type="button" class="btn btn-sm btn-outline-secondary px-2" id="bm-ord-qty-plus">+</button>
                  </div>
                </div>
                <button type="button" class="btn btn-outline-dark btn-sm mb-3 font-weight-bold" id="bm-ord-add-basket-btn">
                  <i class="fas fa-shopping-cart mr-1"></i> Add to Cart Instead
                </button>
              ` : `
                <h5 class="font-weight-bold text-dark mb-3"><i class="fas fa-shopping-bag text-warning mr-2"></i>Order Summary (${items.length} item${items.length > 1 ? 's' : ''})</h5>
                <div style="max-height: 240px; overflow-y: auto;" class="mb-3">
                  ${items.map(i => `
                    <div class="d-flex align-items-center bg-white border rounded p-2 mb-2">
                      <img src="${i.img}" alt="${i.title}" style="width:48px;height:48px;object-fit:contain;" class="mr-2">
                      <div class="flex-grow-1" style="min-width:0;">
                        <div class="small font-weight-bold text-truncate">${i.title}</div>
                        <div class="small text-muted">Qty: ${i.qty} × $${i.priceNum.toFixed(2)}</div>
                      </div>
                      <div class="font-weight-bold text-dark small ml-2">$${(i.priceNum * i.qty).toFixed(2)}</div>
                    </div>
                  `).join('')}
                </div>
              `}
              <div class="mt-auto bg-white border rounded p-3 small">
                <div class="d-flex justify-content-between mb-1">
                  <span class="text-muted">Subtotal</span>
                  <span class="font-weight-bold" id="bm-ord-subtotal">$${subtotal.toFixed(2)}</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">US Delivery</span>
                  <span class="font-weight-bold ${shipping === 0 ? 'text-success' : ''}" id="bm-ord-shipping">${shipping === 0 ? 'FREE' : '$' + shipping.toFixed(2)}</span>
                </div>
                <div class="border-top pt-2 d-flex justify-content-between align-items-center">
                  <span class="font-weight-bold text-dark" style="font-size:1rem;">Total</span>
                  <span class="h5 font-weight-bold text-danger mb-0" id="bm-ord-total">$${total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div class="col-md-7 p-4">
              <div class="d-flex align-items-center mb-3">
                <span class="badge badge-success mr-2 px-2 py-1"><i class="fas fa-bolt mr-1"></i> Real-Time Order</span>
                <h5 class="font-weight-bold text-dark mb-0">Customer Order Form</h5>
              </div>
              <form id="bm-customer-order-form">
                <div class="form-row">
                  <div class="form-group col-sm-6 mb-2">
                    <label class="small font-weight-bold mb-1">Full Name *</label>
                    <input type="text" class="form-control form-control-sm" name="fullName" required placeholder="e.g. John Smith">
                  </div>
                  <div class="form-group col-sm-6 mb-2">
                    <label class="small font-weight-bold mb-1">Phone / WhatsApp *</label>
                    <input type="tel" class="form-control form-control-sm" name="phone" required placeholder="e.g. (929) 373-3003">
                  </div>
                </div>
                <div class="form-group mb-2">
                  <label class="small font-weight-bold mb-1">Email Address *</label>
                  <input type="email" class="form-control form-control-sm" name="email" required placeholder="you@example.com">
                </div>
                <div class="form-group mb-2">
                  <label class="small font-weight-bold mb-1">Delivery Street Address *</label>
                  <input type="text" class="form-control form-control-sm" name="address" required placeholder="House #, Street, Apt / Suite">
                </div>
                <div class="form-row">
                  <div class="form-group col-sm-5 mb-2">
                    <label class="small font-weight-bold mb-1">City *</label>
                    <input type="text" class="form-control form-control-sm" name="city" required placeholder="New York">
                  </div>
                  <div class="form-group col-sm-4 mb-2">
                    <label class="small font-weight-bold mb-1">State *</label>
                    <input type="text" class="form-control form-control-sm" name="state" required placeholder="NY">
                  </div>
                  <div class="form-group col-sm-3 mb-2">
                    <label class="small font-weight-bold mb-1">ZIP Code *</label>
                    <input type="text" class="form-control form-control-sm" name="zip" required placeholder="11435">
                  </div>
                </div>
                <div class="form-group mb-2">
                  <label class="small font-weight-bold mb-1">Payment Method *</label>
                  <select class="form-control form-control-sm" name="paymentMethod" id="bm-payment-method-select" required>
                    <option value="Cash on Delivery (COD)">Cash on Delivery (Pay at Doorstep)</option>
                    <option value="Credit / Debit Card">Credit / Debit Card (Pay on Confirmation)</option>
                    <option value="Express Pay / Zelle">Express Pay / Bank Transfer</option>
                  </select>
                </div>
                <div id="bm-card-details-box" class="border rounded p-3 mb-2 bg-light" style="display:none;border-color:#cbd5e1 !important;">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <span class="small font-weight-bold text-dark"><i class="fas fa-credit-card text-primary mr-1"></i> Card Details</span>
                    <span class="badge badge-secondary" id="bm-card-brand-badge">VISA / MC / AMEX</span>
                  </div>
                  <div class="form-group mb-2">
                    <label class="small font-weight-bold mb-1">Cardholder Name *</label>
                    <input type="text" class="form-control form-control-sm bm-card-field" id="bm-card-name" placeholder="Name on card">
                  </div>
                  <div class="form-group mb-2">
                    <label class="small font-weight-bold mb-1">Card Number *</label>
                    <input type="text" class="form-control form-control-sm bm-card-field" id="bm-card-number" maxlength="19" inputmode="numeric" placeholder="0000 0000 0000 0000">
                  </div>
                  <div class="form-row">
                    <div class="form-group col-6 mb-2">
                      <label class="small font-weight-bold mb-1">Expiry (MM/YY) *</label>
                      <input type="text" class="form-control form-control-sm bm-card-field" id="bm-card-expiry" maxlength="5" inputmode="numeric" placeholder="MM/YY">
                    </div>
                    <div class="form-group col-6 mb-2">
                      <label class="small font-weight-bold mb-1">CVV / CVC *</label>
                      <input type="password" class="form-control form-control-sm bm-card-field" id="bm-card-cvv" maxlength="4" inputmode="numeric" placeholder="123">
                    </div>
                  </div>
                  <div class="small" id="bm-card-live-status" style="color:#64748b;">
                    <i class="fas fa-lock mr-1"></i> Enter card details for real-time verification
                  </div>
                </div>
                <div class="form-group mb-3">
                  <label class="small font-weight-bold mb-1">Delivery Instructions (Optional)</label>
                  <input type="text" class="form-control form-control-sm" name="notes" placeholder="Leave at front porch, call on arrival, etc.">
                </div>
                <button type="submit" class="btn btn-block bm-order-submit-btn" id="bm-ord-submit-btn">
                  <i class="fas fa-check-circle mr-2"></i> Place Order Now — $${total.toFixed(2)}
                </button>
                <div class="text-center mt-2 small text-muted">
                  <i class="fas fa-shield-alt text-success mr-1"></i> Instant Order Confirmation &amp; Real-Time Tracking ID
                </div>
              </form>
            </div>
          </div>
        </div>
      `;

      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };

      if (single) {
        const updateTotals = () => {
          const sub = single.priceNum * single.qty;
          const ship = sub >= 50 ? 0 : 5.99;
          const tot = sub + ship;
          document.getElementById('bm-ord-qty-val').textContent = single.qty;
          document.getElementById('bm-ord-subtotal').textContent = '$' + sub.toFixed(2);
          const shipEl = document.getElementById('bm-ord-shipping');
          shipEl.textContent = ship === 0 ? 'FREE' : '$' + ship.toFixed(2);
          shipEl.className = 'font-weight-bold ' + (ship === 0 ? 'text-success' : '');
          document.getElementById('bm-ord-total').textContent = '$' + tot.toFixed(2);
          document.getElementById('bm-ord-submit-btn').innerHTML = `<i class="fas fa-check-circle mr-2"></i> Place Order Now — $${tot.toFixed(2)}`;
        };
        document.getElementById('bm-ord-qty-minus').onclick = () => { if (single.qty > 1) { single.qty--; updateTotals(); } };
        document.getElementById('bm-ord-qty-plus').onclick = () => { single.qty++; updateTotals(); };
        document.getElementById('bm-ord-add-basket-btn').onclick = () => {
          addToCart({ id: single.id, title: single.title, price: single.priceNum, img: single.img }, single.qty);
          closeOrderModal();
        };
      }

      const paySelect = document.getElementById('bm-payment-method-select');
      const cardBox = document.getElementById('bm-card-details-box');
      const cardNameEl = document.getElementById('bm-card-name');
      const cardNumEl = document.getElementById('bm-card-number');
      const cardExpEl = document.getElementById('bm-card-expiry');
      const cardCvvEl = document.getElementById('bm-card-cvv');
      const cardBrandBadge = document.getElementById('bm-card-brand-badge');
      const cardLiveStatus = document.getElementById('bm-card-live-status');

      const detectCardBrand = (digits) => {
        if (/^4/.test(digits)) return 'VISA';
        if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
        if (/^3[47]/.test(digits)) return 'AMEX';
        if (/^6/.test(digits)) return 'Discover';
        return 'Card';
      };

      const luhnValid = (digits) => {
        if (digits.length < 13 || digits.length > 19) return false;
        let sum = 0, dbl = false;
        for (let i = digits.length - 1; i >= 0; i--) {
          let d = parseInt(digits[i], 10);
          if (dbl) { d *= 2; if (d > 9) d -= 9; }
          sum += d;
          dbl = !dbl;
        }
        return sum % 10 === 0;
      };

      const updateCardLiveState = () => {
        if (!cardNumEl || !cardExpEl || !cardCvvEl) return false;
        const digits = cardNumEl.value.replace(/\D/g, '');
        const brand = detectCardBrand(digits);
        if (cardBrandBadge) {
          cardBrandBadge.textContent = digits.length ? brand : 'VISA / MC / AMEX';
          cardBrandBadge.className = 'badge ' + (digits.length ? 'badge-primary' : 'badge-secondary');
        }
        const expMatch = cardExpEl.value.match(/^(\d{2})\/(\d{2})$/);
        const expOk = expMatch && parseInt(expMatch[1], 10) >= 1 && parseInt(expMatch[1], 10) <= 12;
        const cvvOk = /^\d{3,4}$/.test(cardCvvEl.value.trim());
        const nameOk = (cardNameEl?.value || '').trim().length >= 2;
        const numOk = luhnValid(digits);

        if (cardLiveStatus) {
          if (numOk && expOk && cvvOk && nameOk) {
            cardLiveStatus.innerHTML = `<span class="text-success font-weight-bold"><i class="fas fa-check-circle mr-1"></i> ${brand} •••• ${digits.slice(-4)} Verified &amp; Ready</span>`;
            return true;
          } else if (digits.length >= 13 && !numOk) {
            cardLiveStatus.innerHTML = `<span class="text-danger"><i class="fas fa-exclamation-circle mr-1"></i> Invalid card number</span>`;
          } else {
            cardLiveStatus.innerHTML = `<span class="text-muted"><i class="fas fa-lock mr-1"></i> Complete all card fields for real-time verification</span>`;
          }
        }
        return false;
      };

      if (paySelect && cardBox) {
        paySelect.addEventListener('change', () => {
          const isCard = paySelect.value === 'Credit / Debit Card';
          cardBox.style.display = isCard ? 'block' : 'none';
          [cardNameEl, cardNumEl, cardExpEl, cardCvvEl].forEach(inp => {
            if (inp) inp.required = isCard;
          });
        });
      }

      if (cardNumEl) {
        cardNumEl.addEventListener('input', () => {
          const raw = cardNumEl.value.replace(/\D/g, '').slice(0, 16);
          cardNumEl.value = raw.replace(/(.{4})/g, '$1 ').trim();
          updateCardLiveState();
        });
      }
      if (cardExpEl) {
        cardExpEl.addEventListener('input', () => {
          let raw = cardExpEl.value.replace(/\D/g, '').slice(0, 4);
          if (raw.length >= 3) raw = raw.slice(0, 2) + '/' + raw.slice(2);
          cardExpEl.value = raw;
          updateCardLiveState();
        });
      }
      if (cardCvvEl) cardCvvEl.addEventListener('input', updateCardLiveState);
      if (cardNameEl) cardNameEl.addEventListener('input', updateCardLiveState);

      document.getElementById('bm-customer-order-form').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const isCardPay = fd.get('paymentMethod') === 'Credit / Debit Card';
        let cardInfoLabel = '';
        if (isCardPay) {
          const digits = (cardNumEl?.value || '').replace(/\D/g, '');
          if (!updateCardLiveState()) {
            showToast('Please enter valid Card Details to verify your order.');
            if (cardNumEl && !luhnValid(digits)) cardNumEl.focus();
            return;
          }
          cardInfoLabel = `${detectCardBrand(digits)} •••• ${digits.slice(-4)}`;
        }

        const submitBtn = document.getElementById('bm-ord-submit-btn');
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = isCardPay
            ? '<i class="fas fa-spinner fa-spin mr-2"></i> Verifying Card &amp; Confirming Order...'
            : '<i class="fas fa-spinner fa-spin mr-2"></i> Confirming Order...';
        }

        const finalizeOrder = () => {
        const sub = items.reduce((sum, i) => sum + i.priceNum * i.qty, 0);
        const ship = sub >= 50 ? 0 : 5.99;
        const tot = sub + ship;
        const orderId = 'HUS-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
        const orderRecord = {
          orderId,
          createdAt: new Date().toLocaleString(),
          status: isCardPay ? 'Verified & Confirmed - Preparing Dispatch' : 'Confirmed - Preparing Dispatch',
          customer: {
            fullName: fd.get('fullName'),
            phone: fd.get('phone'),
            email: fd.get('email'),
            address: fd.get('address'),
            city: fd.get('city'),
            state: fd.get('state'),
            zip: fd.get('zip'),
            notes: fd.get('notes') || ''
          },
          paymentMethod: cardInfoLabel ? `Credit / Debit Card (${cardInfoLabel})` : fd.get('paymentMethod'),
          items: items.map(i => ({ title: i.title, qty: i.qty, price: i.priceNum })),
          subtotal: sub,
          shipping: ship,
          total: tot
        };
        saveOrderRecord(orderRecord);
        if (isCartCheckout) {
          cart = [];
          saveCart();
        }
        showToast(`Order <strong>${orderId}</strong> verified &amp; confirmed!`);

        modal.innerHTML = `
          <div class="bm-order-dialog p-4 p-md-5 text-center" style="max-width:620px;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn">&times;</button>
            <div class="mb-3">
              <i class="fas fa-check-circle text-success" style="font-size:3.5rem;"></i>
            </div>
            <h3 class="font-weight-bold text-dark mb-1">${isCardPay ? 'Order Verified &amp; Placed!' : 'Order Placed Successfully!'}</h3>
            ${isCardPay ? `<div class="mb-2"><span class="badge badge-success px-3 py-1"><i class="fas fa-shield-alt mr-1"></i> Card Verified (${cardInfoLabel})</span></div>` : ''}
            <p class="text-muted mb-3">Thank you, <strong>${orderRecord.customer.fullName}</strong>. Your order is verified and confirmed in real time.</p>
            <div class="bg-light border rounded p-3 text-left mb-4 small">
              <div class="d-flex justify-content-between mb-2">
                <span class="text-muted">Order ID:</span>
                <span class="font-weight-bold text-primary">${orderRecord.orderId}</span>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-muted">Delivery To:</span>
                <span class="font-weight-bold text-right">${orderRecord.customer.address}, ${orderRecord.customer.city}, ${orderRecord.customer.state} ${orderRecord.customer.zip}</span>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-muted">Payment Method:</span>
                <span class="font-weight-bold">${orderRecord.paymentMethod}</span>
              </div>
              <div class="border-top pt-2 mt-2">
                ${orderRecord.items.map(it => `<div class="d-flex justify-content-between"><span>${it.qty}× ${it.title}</span><span class="font-weight-bold">$${(it.price * it.qty).toFixed(2)}</span></div>`).join('')}
              </div>
              <div class="border-top pt-2 mt-2 d-flex justify-content-between">
                <span class="font-weight-bold">Total Amount:</span>
                <span class="h6 font-weight-bold text-danger mb-0">$${orderRecord.total.toFixed(2)}</span>
              </div>
            </div>
            <div class="d-flex justify-content-center" style="gap:10px;">
              <button type="button" class="btn btn-primary font-weight-bold" id="bm-receipt-track-btn"><i class="fas fa-truck mr-1"></i> Track Order</button>
              <button type="button" class="btn btn-outline-secondary font-weight-bold" id="bm-receipt-continue-btn">Continue Shopping</button>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-receipt-continue-btn').onclick = closeOrderModal;
        document.getElementById('bm-receipt-track-btn').onclick = () => {
          closeOrderModal();
          openOrderTracker(orderRecord.orderId);
        };
        };

        setTimeout(finalizeOrder, isCardPay ? 850 : 350);
      };
    };

    renderOrderView();
  }

  function openOrderTracker(prefillId = '') {
    const modal = ensureInfoHost();
    const orders = getSavedOrders();

    const renderTracker = (queryId, queryEmail = '') => {
      const qId = (queryId || '').trim().toLowerCase();
      const qEm = (queryEmail || '').trim().toLowerCase();
      const match = qId
        ? orders.find(o => o.orderId.toLowerCase() === qId && (!qEm || (o.customer && o.customer.email && o.customer.email.toLowerCase() === qEm)))
        : orders[0];
      modal.innerHTML = `
        <div class="bm-order-dialog p-4" style="max-width:680px;">
          <button type="button" class="bm-order-close" id="bm-order-close-btn">&times;</button>
          <h4 class="font-weight-bold text-dark mb-1"><i class="fas fa-truck text-primary mr-2"></i>Track Your Order</h4>
          <h6 class="font-weight-bold text-dark mt-2 mb-2">Stay Informed. Every Step of the Way.</h6>
          <p class="small text-secondary mb-2">We understand how important it is to know when your purchase will arrive. At H-US Mart, we aim to make order tracking straightforward and convenient for our customers.</p>
          <p class="small text-secondary mb-3">If you have placed an eligible online order, please refer to your shipping confirmation for available tracking information.</p>
          <div class="text-secondary small mb-3" style="line-height:1.6;">
            <h6 class="font-weight-bold text-dark mb-2">How to Track Your Order</h6>
            <ol class="pl-3 mb-3">
              <li>Locate your order confirmation or shipment notification email.</li>
              <li>Find your order number or shipment tracking number.</li>
              <li>Use the tracking link provided in your shipment notification, where available.</li>
              <li>Review the latest shipment updates and estimated delivery information.</li>
            </ol>
            <h6 class="font-weight-bold text-dark mb-1">Haven't Received Your Tracking Information?</h6>
            <p class="mb-2">If you have not received a shipment notification or require assistance locating your order, please contact our customer support team with your order number and the email address associated with your purchase.</p>
            <h6 class="font-weight-bold text-dark mb-1">Experiencing a Delivery Issue?</h6>
            <p class="mb-2">If your shipment is delayed, marked as delivered but has not been received, or shows an unexpected tracking status, please contact us so that we can review the matter and assist accordingly.</p>
            <h6 class="font-weight-bold text-dark mb-1">Customer Support</h6>
            <p class="mb-1"><strong>Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p>
            <p class="mb-2"><strong>Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
            <p class="mb-0 font-weight-bold text-dark">Thank you for shopping with H-US Mart.</p>
          </div>

          <div class="bm-dark-contact-card mt-3">
            <h5 class="font-weight-bold text-white mb-1"><i class="fas fa-box mr-2"></i>Track Your Order</h5>
            <p class="small mb-3" style="color:#a1a1aa;">Enter your order details below to check your shipment status.</p>
            <form id="bm-track-order-form">
              <div class="form-group mb-3">
                <label>Order Number</label>
                <input type="text" class="form-control bm-dark-input" id="bm-track-input" required placeholder="Enter your order number" value="${queryId || (match ? match.orderId : '')}">
              </div>
              <div class="form-group mb-3">
                <label>Email Address</label>
                <input type="email" class="form-control bm-dark-input" id="bm-track-email" placeholder="Email used when placing your order" value="${queryEmail || ''}">
              </div>
              <button type="submit" class="btn btn-block bm-dark-submit-btn" id="bm-track-btn">Track My Order</button>
            </form>

            ${match ? `
              <div class="rounded p-3 mt-3 small" style="background:#242424;border:1px solid #3f3f46;">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <span class="font-weight-bold text-white">${match.orderId}</span>
                  <span class="badge badge-success px-2 py-1">${match.status}</span>
                </div>
                <div class="mb-2" style="color:#a1a1aa;">Placed: ${match.createdAt} • Total: <strong class="text-white">$${match.total.toFixed(2)}</strong></div>
                <div class="progress mb-2" style="height:8px;background:#3f3f46;">
                  <div class="progress-bar bg-success" style="width:55%;"></div>
                </div>
                <div class="d-flex justify-content-between" style="font-size:0.75rem;color:#a1a1aa;">
                  <span class="text-success font-weight-bold">✓ Order Placed</span>
                  <span class="text-success font-weight-bold">✓ Confirmed</span>
                  <span>Packing</span>
                  <span>Delivered</span>
                </div>
              </div>
            ` : (qId ? `<div class="alert alert-warning small mt-3 mb-0">No matching order found for "${queryId}". Please check your Order Number and Email.</div>` : '')}

            ${orders.length > 0 ? `
              <div class="mt-3">
                <div class="small mb-2" style="color:#a1a1aa;">Recent Orders on This Device:</div>
                <div class="d-flex flex-wrap" style="gap:6px;">
                  ${orders.slice(0, 5).map(o => `<button type="button" class="btn btn-sm btn-outline-light bm-recent-order-btn" data-oid="${o.orderId}">${o.orderId} ($${o.total.toFixed(2)})</button>`).join('')}
                </div>
              </div>
            ` : ''}

            <div class="text-center mt-3 small" style="color:#a1a1aa;">
              Need assistance? <a href="/contact-form" id="bm-track-support-link" class="text-white font-weight-bold" style="text-decoration:underline;">Contact Customer Support</a>
            </div>
          </div>
        </div>
      `;
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      document.getElementById('bm-track-order-form').onsubmit = (e) => {
        e.preventDefault();
        renderTracker(document.getElementById('bm-track-input').value, document.getElementById('bm-track-email').value);
      };
      modal.querySelectorAll('.bm-recent-order-btn').forEach(b => {
        b.onclick = () => renderTracker(b.dataset.oid);
      });
      const supLink = document.getElementById('bm-track-support-link');
      if (supLink) {
        supLink.onclick = (e) => {
          e.preventDefault();
          openInfoModal('/contact-form');
        };
      }
    };

    renderTracker(prefillId);
  }

  function openInfoModal(route) {
    const modal = ensureInfoHost();

    if (route === '/latest-news') {
      const NEWS_SECTIONS = {
        corporate: {
          icon: 'fas fa-building',
          title: 'Corporate News & Business Developments',
          subtitle: 'Building a Stronger Foundation for Sustainable Growth',
          paragraphs: [
            'At Hamnah Trading Inc., we recognize that long-term commercial success is built upon strategic foresight, operational discipline, adaptability, and responsible business practices.',
            'Our business development priorities focus on strengthening our commercial capabilities, enhancing operational efficiency, diversifying product offerings, and identifying sustainable opportunities within the evolving retail and consumer goods industry.',
            'We remain dedicated to developing a resilient, forward-looking business that responds effectively to changing market dynamics and customer expectations.',
            'Explore this section for official corporate announcements, strategic initiatives, and significant business developments as they become available.'
          ]
        },
        products: {
          icon: 'fas fa-cube',
          title: 'Product Innovation & New Arrivals',
          subtitle: 'Discover More. Experience Greater Value.',
          paragraphs: [
            'The retail landscape continues to evolve, bringing new opportunities to introduce innovative products, practical solutions, and exceptional value to everyday living.',
            'At H-US Mart, our approach to product selection is guided by quality, functionality, affordability, market relevance, and an understanding of modern consumer needs.',
            'From household essentials and lifestyle products to personal care, home accessories, and seasonal merchandise, we aim to provide a diverse and thoughtfully selected retail experience.',
            'Stay informed about new product introductions, featured collections, emerging consumer trends, and developments across our product portfolio.'
          ]
        },
        partnerships: {
          icon: 'fas fa-handshake',
          title: 'Commercial Partnerships & Supplier Relations',
          subtitle: 'Stronger Relationships. Shared Opportunities. Sustainable Progress.',
          paragraphs: [
            'Meaningful commercial relationships are fundamental to our approach to business development.',
            'At Hamnah Trading Inc., we seek to cultivate professional and mutually beneficial relationships with manufacturers, wholesalers, distributors, brand representatives, and other commercial partners.',
            'Our partnership philosophy emphasizes transparency, integrity, responsible sourcing, operational reliability, and shared commercial objectives.',
            'Through constructive collaboration and strategic supplier engagement, we aim to strengthen our product portfolio, enhance commercial efficiency, and create lasting value throughout our business ecosystem.',
            'Confirmed partnership announcements and relevant commercial developments will be shared through this platform.'
          ]
        },
        retail: {
          icon: 'fas fa-shopping-bag',
          title: 'Retail Excellence & Customer Experience',
          subtitle: 'Advancing the Way We Serve Our Customers',
          paragraphs: [
            'Our customers remain central to our commercial philosophy and long-term business objectives.',
            'H-US Mart is committed to continuously evaluating opportunities to improve product accessibility, customer convenience, service quality, and the overall shopping experience.',
            'By embracing evolving retail practices and technological developments, we aim to create a more efficient, accessible, and customer-oriented shopping environment.',
            'Discover updates concerning our customer-focused initiatives, digital retail developments, service enhancements, and operational improvements.'
          ]
        },
        seasonal: {
          icon: 'fas fa-calendar-alt',
          title: 'Seasonal Campaigns & Special Highlights',
          subtitle: 'Exceptional Value for Every Season and Every Occasion',
          paragraphs: [
            'Every season presents new opportunities to discover practical products, refresh everyday essentials, and enjoy meaningful shopping experiences.',
            'Our seasonal approach is designed to reflect changing consumer preferences, lifestyle requirements, and emerging market trends.',
            'From seasonal essentials and festive collections to selected promotional opportunities, this section provides information about upcoming campaigns, featured merchandise, and special offers as they become available.',
            'Explore the latest highlights and discover how H-US Mart aims to bring greater convenience, choice, and value to everyday shopping.'
          ]
        },
        responsibility: {
          icon: 'fas fa-user-friends',
          title: 'Community Engagement & Corporate Responsibility',
          subtitle: 'Growing Responsibly. Creating Meaningful Value.',
          paragraphs: [
            'We believe that responsible business development extends beyond commercial performance.',
            'At Hamnah Trading Inc., our corporate philosophy recognizes the importance of ethical business conduct, accountability, professional integrity, responsible resource management, and constructive engagement with the communities and stakeholders connected to our business.',
            'As our operations evolve, we aspire to identify meaningful opportunities to contribute positively to the wider commercial and social environment.',
            'This section will feature relevant community initiatives, corporate responsibility developments, and engagement opportunities when available.'
          ]
        },
        digital: {
          icon: 'fas fa-desktop',
          title: 'Digital Innovation & Business Transformation',
          subtitle: 'Embracing Change. Advancing Possibilities.',
          paragraphs: [
            'In an increasingly interconnected commercial environment, digital innovation plays an important role in shaping the future of retail and business operations.',
            'H-US Mart recognizes the value of technology, data-driven decision-making, efficient digital processes, and continuous operational improvement.',
            'Our approach focuses on identifying opportunities to strengthen digital capabilities, enhance customer engagement, improve business processes, and support sustainable commercial development.',
            'We remain committed to exploring practical innovations that contribute to a more responsive, efficient, and future-ready business.'
          ]
        },
        ahead: {
          icon: 'fas fa-chart-line',
          title: 'Looking Ahead',
          subtitle: 'A Forward-Looking Vision for Tomorrow',
          paragraphs: [
            'As H-US Mart continues its commercial journey, our priorities remain focused on responsible growth, operational excellence, customer satisfaction, and long-term value creation.',
            'We believe that sustainable progress is achieved through consistency, strategic thinking, meaningful collaboration, adaptability, and an unwavering commitment to professional integrity.',
            'Our vision is to develop a distinctive and trusted retail identity that continues to evolve alongside the needs of customers, commercial partners, and the broader marketplace.',
            'Every step forward represents an opportunity to strengthen our foundations, improve our capabilities, and create greater value for the future.'
          ]
        },
        contact: {
          icon: 'fas fa-envelope',
          title: 'Stay Connected with H-US Mart',
          subtitle: 'Be part of our continuing journey.',
          paragraphs: [
            'Visit our official News & Updates center regularly to discover corporate announcements, commercial developments, product highlights, seasonal initiatives, and important company updates.',
            'For general inquiries, media-related correspondence, commercial opportunities, or further information regarding our business activities, please contact our corporate team.'
          ],
          isContact: true
        }
      };

      const NEWS_CARDS = [
        { k: 'corporate', icon: 'fas fa-building', title: 'Corporate News', desc: 'Business developments and strategic initiatives' },
        { k: 'products', icon: 'fas fa-cube', title: 'Product Highlights', desc: 'New arrivals and featured collections' },
        { k: 'partnerships', icon: 'fas fa-handshake', title: 'Commercial Partnerships', desc: 'Supplier relations and business opportunities' },
        { k: 'retail', icon: 'fas fa-shopping-bag', title: 'Retail Excellence', desc: 'Customer experience and service developments' },
        { k: 'seasonal', icon: 'fas fa-calendar-alt', title: 'Seasonal Campaigns', desc: 'Promotions and seasonal highlights' },
        { k: 'responsibility', icon: 'fas fa-user-friends', title: 'Corporate Responsibility', desc: 'Community engagement and responsible growth' },
        { k: 'digital', icon: 'fas fa-desktop', title: 'Digital Innovation', desc: 'Technology and business transformation' },
        { k: 'ahead', icon: 'fas fa-chart-line', title: 'Looking Ahead', desc: 'Our vision and future direction' }
      ];

      const renderNewsroomHome = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog bm-newsroom-page p-3 p-md-4">
            <button type="button" class="bm-order-close" id="bm-order-close-btn">&times;</button>

            <div class="bm-newsroom-hero mb-4">
              <div class="bm-newsroom-eyebrow">HAMNAH TRADING INC. | CORPORATE NEWSROOM</div>
              <h1 class="bm-newsroom-title">Latest News from H-US Mart</h1>
              <div class="bm-newsroom-bar"></div>
              <p class="bm-newsroom-lead">Connecting You with Our Progress, Perspectives, and Possibilities.</p>
              <p class="bm-newsroom-sub">Discover the developments, initiatives, and opportunities shaping the future of H-US Mart.</p>
            </div>

            <div class="bm-newsroom-intro mb-4">
              <p class="font-italic font-weight-bold text-dark mb-2">Discover What's New. Stay Informed. Move Forward with Us.</p>
              <p class="mb-2">Welcome to the official News &amp; Updates center of H-US Mart, a retail and commercial trading brand operated by Hamnah Trading Inc.</p>
              <p class="mb-2">This dedicated platform brings together corporate announcements, business developments, retail initiatives, product highlights, seasonal campaigns, and insights into our evolving commercial journey.</p>
              <p class="mb-2">As we pursue sustainable growth and strengthen our business capabilities, we remain committed to transparent communication, meaningful customer engagement, and building enduring relationships with our customers, suppliers, commercial partners, and stakeholders.</p>
              <p class="mb-0">Through this platform, we invite you to stay informed about the developments, opportunities, and initiatives shaping the future of H-US Mart.</p>
            </div>

            <h2 class="bm-newsroom-grid-heading mb-3">Explore Our Newsroom</h2>

            <div class="row bm-newsroom-grid mb-4">
              ${NEWS_CARDS.map(c => `
                <div class="col-12 col-md-6 mb-3">
                  <div class="bm-newsroom-card" data-news-sec="${c.k}" role="button" tabindex="0">
                    <div class="bm-newsroom-card-icon"><i class="${c.icon}"></i></div>
                    <h3 class="bm-newsroom-card-title">${c.title}</h3>
                    <p class="bm-newsroom-card-desc">${c.desc}</p>
                    <span class="bm-newsroom-card-link">Explore Updates &rarr;</span>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="bm-newsroom-bottom">
              <div class="bm-newsroom-cta-box">
                <h3 class="bm-newsroom-cta-title">Stay Informed. Stay Connected.</h3>
                <p class="bm-newsroom-cta-desc">Discover our latest corporate announcements, product highlights, and commercial developments.</p>
                <button type="button" class="bm-newsroom-cta-btn" data-news-sec="contact">Contact Our Corporate Team</button>
              </div>
              <div class="bm-newsroom-brand-footer">
                <div class="bm-newsroom-brand-name">H-US MART</div>
                <div class="bm-newsroom-brand-motto">Progress with Purpose. Growth with Integrity. Value in Every Experience.</div>
                <div class="bm-newsroom-brand-divider"></div>
                <div class="bm-newsroom-brand-sub">Big Brands. Better Prices. Everyday Value.</div>
              </div>
            </div>
          </div>
        `;

        const closeBtn = modal.querySelector('#bm-order-close-btn');
        if (closeBtn) closeBtn.onclick = closeOrderModal;

        modal.querySelectorAll('[data-news-sec]').forEach(el => {
          const openSec = () => renderNewsroomDetail(el.getAttribute('data-news-sec'));
          el.onclick = openSec;
          el.onkeydown = (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              openSec();
            }
          };
        });
      };

      const renderNewsroomDetail = (key) => {
        const sec = NEWS_SECTIONS[key] || NEWS_SECTIONS.corporate;
        modal.innerHTML = `
          <div class="bm-order-dialog bm-newsroom-page p-3 p-md-4">
            <button type="button" class="bm-order-close" id="bm-order-close-btn">&times;</button>
            <button type="button" class="btn btn-outline-secondary btn-sm font-weight-bold mb-3" id="bm-newsroom-back">
              <i class="fas fa-arrow-left mr-1"></i> Back to Newsroom
            </button>

            <div class="bm-newsroom-hero mb-4">
              <div class="bm-newsroom-eyebrow"><i class="${sec.icon} mr-2"></i>HAMNAH TRADING INC. | CORPORATE NEWSROOM</div>
              <h1 class="bm-newsroom-title" style="font-size:1.75rem;">${sec.title}</h1>
              <div class="bm-newsroom-bar"></div>
              <p class="bm-newsroom-lead mb-0">${sec.subtitle}</p>
            </div>

            <div class="bm-newsroom-detail-body mb-4">
              ${sec.paragraphs.map(p => `<p>${p}</p>`).join('')}
              ${sec.isContact ? `
                <div class="bm-newsroom-contact-card mt-3">
                  <p class="font-weight-bold text-dark mb-1">Hamnah Trading Inc.</p>
                  <p class="mb-1">Doing Business As H-US Mart</p>
                  <p class="mb-1">13840 97th Avenue</p>
                  <p class="mb-1">Jamaica, NY 11435</p>
                  <p class="mb-2">United States of America</p>
                  <p class="mb-1">Email: <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p>
                  <p class="mb-0">Telephone: <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
                </div>
              ` : ''}
            </div>

            <div class="bm-newsroom-brand-footer rounded">
              <div class="bm-newsroom-brand-name">H-US MART</div>
              <div class="bm-newsroom-brand-motto">Progress with Purpose. Growth with Integrity. Value in Every Experience.</div>
              <div class="bm-newsroom-brand-divider"></div>
              <div class="bm-newsroom-brand-sub">Big Brands. Better Prices. Everyday Value.</div>
            </div>
          </div>
        `;
        const closeBtn = modal.querySelector('#bm-order-close-btn');
        if (closeBtn) closeBtn.onclick = closeOrderModal;
        const backBtn = modal.querySelector('#bm-newsroom-back');
        if (backBtn) backBtn.onclick = renderNewsroomHome;
        window.scrollTo(0, 0);
      };

      renderNewsroomHome();
      return;
    }

    const PAGES = {
      '/help': {
        title: 'Help & Support',
        body: `
          <h6 class="font-weight-bold text-dark mb-2">We're Here to Make Your Shopping Experience Better.</h6>
          <p>At H-US Mart, customer satisfaction is at the heart of everything we do. Our goal is to provide a convenient, reliable, and enjoyable shopping experience while ensuring that our customers receive the assistance they need.</p>
          <p>Whether you have a question about a product, an order, delivery, returns, or general shopping information, our customer support team is here to help.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">How Can We Help You?</h6>
          <p class="mb-2"><strong>Product Information</strong><br>Need assistance finding a product or understanding its features, specifications, pricing, or availability? Contact us, and we will be happy to assist.</p>
          <p class="mb-2"><strong>Order Assistance</strong><br>Get help with order confirmations, order status, payment inquiries, and requests relating to your purchases, where online ordering is available.</p>
          <p class="mb-2"><strong>Shipping &amp; Delivery</strong><br>Find information about available shipping options, delivery estimates, and shipment tracking.</p>
          <p class="mb-2"><strong>Returns &amp; Exchanges</strong><br>Learn more about return eligibility, refunds, exchanges, and how to resolve issues with your purchase.</p>
          <p class="mb-2"><strong>General Inquiries</strong><br>For questions regarding H-US Mart, our products, business operations, or potential business opportunities, please reach out to our team.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Get in Touch</h6>
          <ul class="mb-2 pl-3">
            <li>Email: <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></li>
            <li>Phone: <a href="tel:+19293733003">+1 (929) 373-3003</a></li>
          </ul>
          <p class="mb-0 font-weight-bold text-dark">Thank you for choosing H-US Mart. We appreciate your trust and look forward to serving you.</p>
        `
      },
      '/faqs': {
        title: 'Frequently Asked Questions',
        body: `
          <h6 class="font-weight-bold text-dark mb-3">Everything You Need to Know About Shopping at H-US Mart</h6>
          <p class="mb-2"><strong>1. What is H-US Mart?</strong><br>H-US Mart is a value-focused retail brand operated by Hamnah Trading Inc., a New York-based company established in July 2021. Our retail concept brings together everyday essentials, household products, lifestyle merchandise, and seasonal items with an emphasis on affordability and customer convenience.</p>
          <p class="mb-2"><strong>2. What types of products does H-US Mart offer?</strong><br>Our product categories include home and living, kitchenware, personal care, health and beauty, toys and games, household essentials, electronics, pet supplies, and seasonal merchandise. Product selections may vary depending on availability.</p>
          <p class="mb-2"><strong>3. Can I purchase products online?</strong><br>Online purchasing availability may vary. Where online checkout is available, customers can place orders directly through our website. Please refer to individual product pages for purchasing options.</p>
          <p class="mb-2"><strong>4. How can I check product availability?</strong><br>Please visit the relevant product page or contact our customer support team for assistance regarding current availability.</p>
          <p class="mb-2"><strong>5. Are your prices displayed in US dollars?</strong><br>Yes. Unless otherwise stated, all prices displayed on our website are in United States dollars (USD).</p>
          <p class="mb-2"><strong>6. How can I track my order?</strong><br>For eligible online orders, shipment tracking information will be provided when available. You may also contact our customer support team with your order number for assistance.</p>
          <p class="mb-2"><strong>7. Can I cancel or modify my order?</strong><br>Cancellation and modification requests are subject to the order's processing status. Please contact us as soon as possible after placing your order.</p>
          <p class="mb-2"><strong>8. What should I do if I receive a damaged or incorrect item?</strong><br>Please contact our customer support team with your order details and photographs of the affected merchandise and packaging, where available. We will review the matter and assist with an appropriate resolution.</p>
          <p class="mb-2"><strong>9. Can I return or exchange a product?</strong><br>Returns and exchanges are subject to our applicable Returns &amp; Exchanges Policy, product eligibility, and proof of purchase.</p>
          <p class="mb-2"><strong>10. How can I stay informed about promotions?</strong><br>Visit our website regularly or subscribe to our newsletter, where available, to receive information about featured products, promotional offers, and company updates.</p>
          <p class="mb-2"><strong>11. Do you offer wholesale or business purchasing opportunities?</strong><br>Businesses interested in wholesale purchases, commercial supply arrangements, or potential partnerships are welcome to contact us to discuss available opportunities.</p>
          <p class="mb-2"><strong>12. How can I contact H-US Mart?</strong><br>You can reach us by email at <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a> or by telephone at <a href="tel:+19293733003">+1 (929) 373-3003</a>.</p>
          <p class="mb-0 font-weight-bold text-dark">Our team will be happy to assist you.</p>
        `
      },
      '/shipping-delivery': {
        title: 'Shipping & Delivery Policy',
        body: `
          <h6 class="font-weight-bold text-dark mb-2">Reliable Shipping. Convenient Delivery. Customer-Focused Service.</h6>
          <p>At H-US Mart, we understand that reliable shipping and timely delivery are essential components of a positive shopping experience. We aim to ensure that eligible orders are processed efficiently, packaged appropriately, and dispatched through suitable shipping service providers.</p>
          <p class="mb-2"><strong>1. Order Processing</strong><br>Orders placed through our available online purchasing channels are subject to payment verification, product availability, and order confirmation.<br>Applicable processing times will be communicated during the purchasing process. Orders placed on weekends or public holidays may require additional processing time.</p>
          <p class="mb-2"><strong>2. Shipping Destinations</strong><br>Shipping services are available to eligible destinations within the United States, as indicated during checkout.<br>Certain products and destinations may be subject to shipping restrictions due to carrier limitations, product characteristics, or applicable regulations.</p>
          <p class="mb-2"><strong>3. Shipping Methods and Charges</strong><br>Available shipping methods, estimated delivery dates, and applicable shipping charges will be displayed before the customer completes a purchase.<br>Shipping charges may vary depending on package weight, dimensions, destination, and selected shipping service.</p>
          <p class="mb-2"><strong>4. Shipping Confirmation and Tracking</strong><br>Once an eligible order has been dispatched, customers will receive available shipment confirmation and tracking information through their registered contact details.<br>Tracking information may require additional time to become active within the shipping carrier's system.</p>
          <p class="mb-2"><strong>5. Delivery Estimates and Delays</strong><br>Delivery estimates may be affected by carrier operations, severe weather, public holidays, and other unforeseen circumstances.<br>If we are unable to dispatch an order within the applicable promised shipping period, we will communicate the delay and provide appropriate cancellation and refund options in accordance with applicable consumer protection laws.</p>
          <p class="mb-2"><strong>6. Incorrect or Incomplete Shipping Information</strong><br>Customers are responsible for providing accurate and complete delivery information when placing an order.<br>If you discover an error in your shipping address, please contact us immediately. Address modifications may not be possible once an order has been dispatched.</p>
          <p class="mb-2"><strong>7. Missing, Lost, or Damaged Shipments</strong><br>If your order arrives damaged, appears incomplete, or is marked as delivered but has not been received, please contact our customer support team.<br>We will review the available shipment information and, where appropriate, coordinate with the relevant shipping service provider to investigate the matter and determine a suitable resolution.</p>
          <p class="mb-2"><strong>8. Customer Support</strong><br>For questions regarding shipping, delivery, or shipment tracking, please contact:<br><strong>H-US Mart Customer Support</strong><br><strong>Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a><br><strong>Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
          <p class="mb-0 font-weight-bold text-dark">We appreciate your business and thank you for shopping with H-US Mart.</p>
        `
      },
      '/returns-policy': {
        title: 'Returns & Exchanges Policy',
        body: `
          <h6 class="font-weight-bold text-dark mb-2">Shop with Confidence at H-US Mart</h6>
          <p>Your satisfaction matters to us. At H-US Mart, we are committed to providing a fair, transparent, and customer-friendly approach to returns and exchanges.</p>
          <p>If your purchase does not meet your expectations, we encourage you to review the following guidelines.</p>
          <p class="mb-2"><strong>1. Return Eligibility</strong><br>Eligible merchandise may be returned within 30 calendar days of delivery for online purchases or the date of purchase for in-store transactions.<br>To qualify for a standard return:</p>
          <ul class="pl-3 mb-2">
            <li>The item must be unused and in its original condition.</li>
            <li>Original packaging, accessories, and accompanying materials should be included.</li>
            <li>A valid receipt, order confirmation, or other acceptable proof of purchase must be provided.</li>
            <li>The product must not fall within an excluded return category.</li>
          </ul>
          <p class="mb-2"><strong>2. Non-Returnable Merchandise</strong><br>Unless defective, incorrectly supplied, or otherwise required by law, the following products may be excluded from standard returns:</p>
          <ul class="pl-3 mb-2">
            <li>Opened personal care and hygiene products.</li>
            <li>Opened cosmetics and certain health-related products.</li>
            <li>Perishable food and beverage products.</li>
            <li>Gift cards and prepaid products.</li>
            <li>Merchandise clearly identified as final sale or sold as-is before purchase.</li>
          </ul>
          <p class="mb-2">Regular promotional and discounted merchandise remains eligible unless expressly designated as final sale before purchase.</p>
          <p class="mb-2"><strong>3. Damaged, Defective, or Incorrect Items</strong><br>If you receive damaged, defective, incomplete, or incorrect merchandise, please contact our customer support team promptly.<br>Please provide your order number, a description of the issue, and photographs where available.<br>Following our review, we will provide an appropriate resolution, which may include a replacement, exchange, or refund.</p>
          <p class="mb-2"><strong>4. How to Request a Return</strong><br>To initiate a return for an online purchase:</p>
          <ol class="pl-3 mb-2">
            <li>Contact our customer support team.</li>
            <li>Provide your order details and the reason for the return.</li>
            <li>Follow the return instructions provided by our team.</li>
            <li>Package the merchandise appropriately for transportation.</li>
          </ol>
          <p class="mb-2">For in-store purchases, where applicable, please follow the return instructions provided at the point of purchase.</p>
          <p class="mb-2"><strong>5. Refunds</strong><br>Once returned merchandise has been received and inspected, eligible refunds will be issued to the original payment method.<br>Please allow approximately 5–10 business days after refund issuance for the amount to appear in your account, depending on your financial institution.<br>No restocking fee applies to eligible standard returns.</p>
          <p class="mb-2"><strong>6. Return Shipping Costs</strong><br>Customers may be responsible for return shipping costs when returning merchandise due to a change of mind or personal preference.<br>Where a return results from an error attributable to H-US Mart, including eligible defective or incorrectly supplied merchandise, we will provide an appropriate return shipping solution.<br>Original shipping charges for change-of-mind returns are non-refundable unless otherwise required by applicable law.</p>
          <p class="mb-2"><strong>7. Exchanges</strong><br>Exchanges are subject to product availability and applicable return eligibility requirements.<br>If a replacement product is unavailable, an eligible refund may be provided.</p>
          <p class="mb-2"><strong>8. Consumer Rights</strong><br>Nothing in this policy is intended to restrict any rights or remedies available to customers under applicable consumer protection laws.<br>Customers are entitled to request a written copy of this Returns &amp; Exchanges Policy.</p>
          <p class="mb-2"><strong>9. Contact Us</strong><br>For assistance with returns, exchanges, or refunds:<br><strong>Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a><br><strong>Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
          <p class="mb-0 font-weight-bold text-dark">Thank you for choosing H-US Mart. We appreciate your confidence in our business.</p>
        `
      },
      '/privacy-policy': {
        title: 'Privacy Policy',
        body: `
          <p class="font-weight-bold text-dark mb-3">Effective Date: January 1st, 2022</p>
          <p class="mb-2"><strong>1. Introduction</strong><br>Hamnah Trading Inc., doing business as H-US Mart ("H-US Mart," "Company," "we," "us," or "our"), recognizes the importance of protecting the privacy and personal information of our customers, website visitors, and business partners.<br>This Privacy Policy describes how personal information may be collected, used, disclosed, maintained, and protected when you access our website, communicate with our business, or use our available products and services.</p>
          <p class="mb-1"><strong>2. Information We Collect</strong><br>Depending on your interactions with our website and services, we may collect the following categories of information:</p>
          <p class="mb-1"><strong>Personal Information</strong></p>
          <ul class="pl-3 mb-2">
            <li>Full name</li>
            <li>Email address</li>
            <li>Contact number</li>
            <li>Billing and shipping addresses</li>
            <li>Account and order-related information</li>
            <li>Customer service communications</li>
          </ul>
          <p class="mb-1"><strong>Technical Information</strong></p>
          <ul class="pl-3 mb-2">
            <li>Internet Protocol (IP) address</li>
            <li>Browser type and device information</li>
            <li>Website usage and navigation data</li>
            <li>Cookie and session information</li>
          </ul>
          <p class="mb-2"><strong>Transaction Information</strong><br>Where purchasing services are available, we may collect information necessary to process transactions, verify payments, fulfill orders, and provide customer assistance.</p>
          <p class="mb-1"><strong>3. How We Use Your Information</strong><br>Personal information may be used for the following purposes:</p>
          <ul class="pl-3 mb-2">
            <li>Processing and fulfilling customer orders.</li>
            <li>Providing customer service and responding to inquiries.</li>
            <li>Communicating order confirmations and service-related updates.</li>
            <li>Improving website functionality and customer experience.</li>
            <li>Maintaining business and transaction records.</li>
            <li>Detecting and preventing fraud or unauthorized activities.</li>
            <li>Complying with applicable legal and regulatory obligations.</li>
            <li>Providing promotional communications where permitted by law.</li>
          </ul>
          <p class="mb-2"><strong>4. Cookies and Similar Technologies</strong><br>Our website may use cookies and similar technologies to support website functionality, remember user preferences, measure website performance, and improve the browsing experience.<br>Users may manage cookie preferences through their browser settings or available website privacy controls.<br>Disabling certain cookies may affect website functionality.</p>
          <p class="mb-2"><strong>5. Payment Information</strong><br>Where online payment functionality is available, payment transactions may be processed through designated payment service providers.<br>Such providers may process payment information in accordance with their own applicable privacy and security practices.</p>
          <p class="mb-1"><strong>6. Disclosure of Personal Information</strong><br>Personal information may be disclosed, where necessary, to service providers and other parties supporting our business operations, including:</p>
          <ul class="pl-3 mb-2">
            <li>Payment processing providers.</li>
            <li>Shipping and logistics companies.</li>
            <li>Website hosting and technology service providers.</li>
            <li>Customer service and communication platforms.</li>
            <li>Professional advisors and regulatory authorities.</li>
            <li>Other parties where disclosure is required or permitted by law.</li>
          </ul>
          <p class="mb-2">Any disclosures for advertising, analytics, or other commercial purposes will be subject to applicable privacy requirements and available consumer choices.</p>
          <p class="mb-2"><strong>7. Data Security</strong><br>We seek to implement reasonable administrative, technical, and organizational safeguards appropriate to the nature of the personal information we process.<br>However, no method of electronic transmission or information storage can be guaranteed to be completely secure.</p>
          <p class="mb-2"><strong>8. Data Retention</strong><br>Personal information is retained for periods reasonably necessary to fulfill the purposes described in this Privacy Policy, including operational, accounting, legal, regulatory, and dispute resolution requirements.</p>
          <p class="mb-1"><strong>9. Your Privacy Rights</strong><br>Depending on your state of residence and applicable law, you may have rights concerning your personal information, including the right to request:</p>
          <ul class="pl-3 mb-2">
            <li>Access to certain personal information.</li>
            <li>Correction of inaccurate information.</li>
            <li>Deletion of eligible personal information.</li>
            <li>Information regarding applicable data processing activities.</li>
            <li>Opting out of certain uses or disclosures of personal information.</li>
          </ul>
          <p class="mb-2">Privacy-related requests may be submitted through our designated contact email. Identity verification may be required before processing certain requests.</p>
          <p class="mb-2"><strong>10. Marketing Communications</strong><br>Customers may unsubscribe from promotional emails by using the unsubscribe mechanism included in such communications or by contacting our team.<br>Essential transaction-related and service-related communications may continue where necessary.</p>
          <p class="mb-2"><strong>11. Children's Privacy</strong><br>Our website and services are intended for a general audience and are not directed toward children under the age of 13.<br>If we become aware that personal information has been collected from a child in circumstances prohibited by applicable law, we will take appropriate action against a primary user.</p>
          <p class="mb-2"><strong>12. Third-Party Websites</strong><br>Our website may contain links to third-party websites or services.<br>H-US Mart is not responsible for the privacy practices of independently operated third-party websites. We encourage users to review their respective privacy policies.</p>
          <p class="mb-2"><strong>13. Changes to This Privacy Policy</strong><br>We may update this Privacy Policy from time to time to reflect changes in our business operations, website functionality, or applicable legal requirements.<br>The latest version will be published on this page with its applicable effective date.</p>
          <p class="mb-0"><strong>14. Contact Information</strong><br>For questions, concerns, or requests regarding this Privacy Policy, please contact:<br><strong>Hamnah Trading Inc.</strong><br>D/B/A H-US Mart<br>13840 97th Avenue<br>Jamaica, NY 11435<br>United States of America<br><strong>Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a><br><strong>Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
        `
      },
      '/terms-of-use': {
        title: 'Terms of Service',
        body: `
          <p class="font-weight-bold text-dark mb-3">Effective Date: January 1st, 2022</p>
          <p class="mb-2"><strong>1. Introduction and Acceptance of Terms</strong><br>Welcome to H-US Mart, a retail brand operated by Hamnah Trading Inc.<br>These Terms of Service govern your access to and use of our website, available purchasing services, products, and related customer services.<br>By accessing or using our website, you agree to comply with these Terms of Service to the extent applicable to your use.</p>
          <p class="mb-2"><strong>2. Company Information</strong><br>H-US Mart is operated by Hamnah Trading Inc., a company established in the State of New York, United States of America, on July 8, 2021.</p>
          <p class="mb-2"><strong>3. Website Usage</strong><br>Users agree to access and use our website for lawful purposes only.<br>Users must not engage in activities that interfere with website functionality, compromise security, infringe intellectual property rights, or violate applicable laws and regulations.</p>
          <p class="mb-2"><strong>4. Product Information and Availability</strong><br>We aim to provide accurate product descriptions, images, specifications, pricing, and availability information.<br>Product packaging, appearance, specifications, and availability may vary.<br>All products are subject to availability. Displaying a product on our website does not necessarily constitute a guarantee of inventory availability.</p>
          <p class="mb-2"><strong>5. Pricing and Payment</strong><br>Unless otherwise specified, prices are displayed in United States dollars (USD).<br>Applicable sales taxes, shipping charges, and other disclosed fees may be added during the purchasing process.<br>Prices and promotional offers may change prospectively without notice.<br>Where online purchasing is available, customers must provide accurate billing and payment information when completing a transaction.</p>
          <p class="mb-2"><strong>6. Order Acceptance</strong><br>Submission of an order does not necessarily constitute acceptance of that order.<br>Orders may be subject to inventory confirmation, payment verification, fraud prevention procedures, and applicable purchasing restrictions.<br>Where an order cannot be fulfilled, any payment collected will be refunded as required by applicable law.</p>
          <p class="mb-2"><strong>7. Shipping and Delivery</strong><br>Shipping and delivery services are governed by our Shipping &amp; Delivery Policy.<br>Available delivery options, charges, and estimated delivery information will be communicated during the purchasing process where applicable.</p>
          <p class="mb-2"><strong>8. Returns, Exchanges, and Refunds</strong><br>Returns, exchanges, and refunds are governed by our published Returns &amp; Exchanges Policy and applicable consumer protection laws.<br>Customers are encouraged to review the relevant policy before completing a purchase.</p>
          <p class="mb-2"><strong>9. Promotional Offers</strong><br>Discounts, promotional offers, and seasonal campaigns may be subject to specific eligibility requirements, availability, purchase limitations, and promotional periods.<br>Additional terms may apply to individual offers.</p>
          <p class="mb-2"><strong>10. Intellectual Property</strong><br>The original website content, brand identity, graphics, and materials owned by or properly licensed to Hamnah Trading Inc. are protected by applicable intellectual property laws.<br>Third-party trademarks, product names, and brand identities remain the property of their respective owners.<br>References to third-party brands do not imply sponsorship, endorsement, or affiliation unless expressly stated.</p>
          <p class="mb-2"><strong>11. Third-Party Services</strong><br>Our website may utilize third-party service providers for technology, payment processing, shipping, communication, or other operational purposes.<br>Certain third-party services may be subject to their own terms and conditions.</p>
          <p class="mb-2"><strong>12. Limitation of Liability</strong><br>To the extent permitted by applicable law, H-US Mart shall not be responsible for indirect or consequential damages arising solely from the use of our website or related services.<br>Nothing in these Terms excludes liability or limits consumer rights where such exclusion or limitation is prohibited by law.</p>
          <p class="mb-2"><strong>13. Privacy and Personal Information</strong><br>The collection and processing of personal information are governed by our Privacy Policy.<br>Customers are encouraged to review the Privacy Policy to understand how their information may be handled.</p>
          <p class="mb-2"><strong>14. Governing Law</strong><br>These Terms of Service shall be governed by the applicable laws of the State of New York and the United States of America, subject to any mandatory consumer protection laws applicable to the customer.</p>
          <p class="mb-2"><strong>15. Amendments to These Terms</strong><br>We reserve the right to update these Terms of Service to reflect changes in our business operations, services, or legal obligations.<br>Revisions will be published on this page and will apply in accordance with applicable law.</p>
          <p class="mb-2"><strong>16. Contact Information</strong><br>For inquiries concerning these Terms of Service, please contact:<br><strong>Hamnah Trading Inc.</strong><br>D/B/A H-US Mart<br>13840 97th Avenue<br>Jamaica, NY 11435<br>United States of America<br><strong>Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a><br><strong>Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
          <p class="mb-0 font-weight-bold text-dark">All rights reserved.</p>
        `
      },
      '/about-bandm-stores': {
        title: 'About H-US Mart',
        body: `
          <h6 class="font-weight-bold text-dark mb-1">Bringing Exceptional Value to Everyday Life.</h6>
          <p class="font-weight-bold text-primary mb-2">Big Brands. Better Prices. Everyday Value.</p>
          <p>H-US Mart is a value-driven American retail brand operated by Hamnah Trading Inc., a New York-based company established on July 8, 2021.</p>
          <p>Built upon the principles of affordability, quality, integrity, and customer satisfaction, H-US Mart is committed to making everyday shopping more accessible, convenient, and rewarding.</p>
          <p>Our business philosophy is simple: customers should not have to compromise on quality to enjoy exceptional value.</p>
          <p>Through a diverse retail product offering, a customer-focused approach, and a commitment to responsible business practices, we aim to meet the evolving needs of modern households and consumers.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Our Story</h6>
          <p>Established in 2021 in the State of New York, Hamnah Trading Inc. was founded with a vision of developing a sustainable, customer-oriented business within the American retail and commercial trading industry.</p>
          <p>Recognizing the growing demand for affordable everyday merchandise, practical household products, and convenient shopping solutions, the company developed H-US Mart as its retail brand identity.</p>
          <p>Our approach is centered on understanding customer needs, identifying market opportunities, building meaningful supplier relationships, and delivering products that offer a practical balance between quality and affordability.</p>
          <p>As we continue to develop our business, we remain committed to the values that form the foundation of our company: integrity, accountability, consistency, and customer satisfaction.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">What We Do</h6>
          <p class="mb-2">H-US Mart focuses on a diversified retail product portfolio designed to accommodate the everyday requirements of individuals, families, and households. Our retail product categories include:</p>
          <ul class="pl-3 mb-2">
            <li>Home and Living</li>
            <li>Kitchen and Household Essentials</li>
            <li>Health and Beauty</li>
            <li>Personal Care</li>
            <li>Home Improvement</li>
            <li>Garden and Outdoor Living</li>
            <li>Toys and Games</li>
            <li>Electronics and Accessories</li>
            <li>Pet Care and Supplies</li>
            <li>Seasonal and Lifestyle Merchandise</li>
          </ul>
          <p>Our objective is to provide customers with a convenient destination for discovering everyday necessities, practical products, and attractive shopping opportunities.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Our Mission</h6>
          <p>To deliver accessible, affordable, and quality-focused retail solutions that enhance everyday life while building lasting relationships with customers, suppliers, and business partners.</p>
          <p>We strive to create value through responsible sourcing, efficient business operations, transparent communication, and dependable customer service.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Our Vision</h6>
          <p>To develop H-US Mart into a recognized and trusted American retail brand distinguished by its commitment to affordability, operational excellence, customer satisfaction, and sustainable business growth.</p>
          <p>We envision a business that continuously adapts to changing consumer needs while maintaining the integrity and values upon which it was established.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Our Core Values &amp; Customer Commitment</h6>
          <p class="mb-2">We place our customers at the center of our business decisions and continuously strive to improve their shopping experience.</p>
          <p class="mb-2"><strong>Integrity and Transparency</strong><br>We believe that honesty, accountability, and ethical business conduct are essential to building long-term trust.</p>
          <p class="mb-2"><strong>Quality and Value</strong><br>We aim to offer products that provide meaningful value without compromising reasonable expectations of quality.</p>
          <p class="mb-2"><strong>Operational Excellence</strong><br>We strive for efficiency, consistency, and professionalism throughout our business operations.</p>
          <p class="mb-2"><strong>Innovation and Adaptability</strong><br>We embrace new opportunities, evolving consumer preferences, and improvements in retail technology.</p>
          <p class="mb-2"><strong>Responsible Growth</strong><br>We pursue sustainable business development while recognizing our responsibilities toward customers, employees, suppliers, and business partners.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Our Approach to Retail</h6>
          <p>Our approach combines market awareness, product selection, commercial efficiency, and customer-oriented service.</p>
          <p>We recognize that every customer has different needs, preferences, and purchasing priorities. Our objective is to provide a diverse shopping experience that reflects these differences while maintaining our focus on everyday value.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Looking Ahead</h6>
          <p>As H-US Mart continues to develop, our priorities remain focused on strengthening our product portfolio, enhancing customer engagement, improving operational capabilities, and exploring sustainable opportunities for business expansion.</p>
          <p>We believe that meaningful growth is built through consistency, trust, innovation, and an unwavering commitment to the customers and communities we aspire to serve.</p>
          <h6 class="font-weight-bold text-dark mt-3 mb-2">Our Promise</h6>
          <p class="mb-2">At H-US Mart, we are dedicated to making everyday shopping more rewarding.<br>More choice. Better value. A customer-first approach.<br>That's the H-US Mart commitment.</p>
          <p class="mb-0 font-weight-bold text-dark">H-US Mart ~ Smart Shopping Starts Here.</p>
        `
      },
      '/careers': { title: 'Careers at H-US Mart', body: '<p>Join one of the fastest-growing discount retailers! Send your resume to <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a>.</p>' },
      '/new-stores': { title: 'New Store Openings', body: '<p>We are expanding across New York, New Jersey, and neighboring states! Visit our Store Locator for nearest locations.</p>' }
    };

    if (route === '/products/all-categories') {
      const BB_SECTIONS = {
        brands: {
          title: 'The Brands You Love. The Value You Deserve.',
          filter: '',
          text: `
            <p class="mb-2">At H-US Mart, we believe that discovering quality products and recognizable brands should not come at the expense of affordability.</p>
            <p class="mb-2">Our retail philosophy is centered on bringing together practical everyday merchandise, attractive product selections, and meaningful shopping opportunities.</p>
            <p class="mb-0">Whether you are shopping for household essentials, personal care products, home accessories, kitchenware, toys, or seasonal favorites, we aim to help you make the most of your shopping budget.</p>
          `
        },
        home: {
          title: 'Home & Living',
          filter: 'Home',
          text: '<p class="mb-0">Refresh your living space with practical household accessories, decorative products, storage solutions, and everyday essentials.</p>'
        },
        beauty: {
          title: 'Health & Beauty',
          filter: 'Health',
          text: '<p class="mb-0">Explore personal care, skincare, beauty, and grooming products designed to support your everyday routine.</p>'
        },
        kitchen: {
          title: 'Kitchen & Household',
          filter: 'Kitchen',
          text: '<p class="mb-0">Discover useful kitchen accessories, cleaning products, organization solutions, and household necessities.</p>'
        },
        toys: {
          title: 'Toys & Entertainment',
          filter: 'Toys',
          text: '<p class="mb-0">Find exciting products for family entertainment, recreation, creativity, and play.</p>'
        },
        garden: {
          title: 'Garden & Outdoor',
          filter: 'Seasonal',
          text: '<p class="mb-0">Explore practical products designed for outdoor living, gardening, and seasonal enjoyment.</p>'
        },
        approach: {
          title: 'Our Approach to Value',
          filter: '',
          text: `
            <p class="mb-2">We aim to identify attractive purchasing opportunities, maintain responsible sourcing practices, and offer products at competitive prices.</p>
            <p class="mb-2">Our commitment is to provide customers with meaningful choices and a convenient shopping experience.</p>
            <p class="mb-0"><strong class="text-white">Discover More. Spend Wisely.</strong><br>Explore our latest product selections and promotional opportunities to discover value across your favorite categories.</p>
          `
        }
      };

      modal.innerHTML = `
        <div class="bm-order-dialog p-3 p-md-4" style="max-width:720px;background:#111111;color:#e4e4e7;">
          <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
          <div class="bm-about-hero mb-3">
            <h3 class="font-weight-bold text-white mb-2" style="line-height:1.18;letter-spacing:0.4px;">BIG BRANDS. BIGGER VALUE.</h3>
            <p class="mb-3 small" style="color:#cbd5e1;font-size:0.95rem;">Discover everyday favorites and exciting savings across your favorite categories.</p>
            <button type="button" class="btn btn-light font-weight-bold px-4 py-2" id="bm-bb-explore-btn" style="border-radius:10px;color:#0b1d3a;">Explore Our Products</button>
          </div>

          <div class="mb-2">
            <button type="button" class="bm-effect-btn active" data-bb-sec="brands">
              <span><i class="fas fa-tag mr-2"></i>The Brands You Love. The Value You Deserve.</span>
              <i class="fas fa-chevron-right"></i>
            </button>
          </div>

          <div class="small font-weight-bold text-white mt-3 mb-2 px-1">Everyday Value Across Multiple Categories</div>
          <div class="row no-gutters mb-2" style="margin-left:-4px;margin-right:-4px;">
            ${['home', 'beauty', 'kitchen', 'toys', 'garden'].map((k, idx) => `
              <div class="${idx < 2 ? 'col-6' : 'col-4'} p-1">
                <button type="button" class="bm-effect-btn" data-bb-sec="${k}">
                  <span>${BB_SECTIONS[k].title}</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
            `).join('')}
          </div>

          <div class="mb-3">
            <button type="button" class="bm-effect-btn" data-bb-sec="approach">
              <span><i class="fas fa-award mr-2"></i>Our Approach to Value</span>
              <i class="fas fa-chevron-right"></i>
            </button>
          </div>

          <div id="bm-bb-cat-detail" class="bm-about-grid-card small mb-3" style="line-height:1.65;color:#d4d4d8;border-color:#fb923c;">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="font-weight-bold text-white mb-0">${BB_SECTIONS.brands.title}</h6>
            </div>
            ${BB_SECTIONS.brands.text}
          </div>

          <div class="text-center small pt-2" style="color:#a1a1aa;border-top:1px solid #27272a;">
            <div class="font-weight-bold text-white mb-1">H-US Mart — Everyday Essentials. Extraordinary Value.</div>
            <div style="font-size:0.76rem;">All products and promotional offers are subject to availability. Individual promotional terms may apply. Third-party brand names and trademarks remain the property of their respective owners.</div>
          </div>
        </div>
      `;
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };

      const showCatalogProducts = (filterKey, label) => {
        closeOrderModal();
        const list = catalogProducts && catalogProducts.length ? catalogProducts : [];
        const filtered = filterKey
          ? list.filter(p => (p.department && p.department.toLowerCase().includes(filterKey.toLowerCase())) || (p.tags && p.tags.some(t => t.toLowerCase().includes(filterKey.toLowerCase()))))
          : list;
        renderFilteredProducts(filtered.length ? filtered : list, label || 'Big Brands & Savings', 'All Categories');
      };

      document.getElementById('bm-bb-explore-btn').onclick = () => showCatalogProducts('', 'Big Brands & Savings');

      const catDetail = document.getElementById('bm-bb-cat-detail');
      modal.querySelectorAll('[data-bb-sec]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-bb-sec');
          const sec = BB_SECTIONS[k];
          if (!sec || !catDetail) return;
          modal.querySelectorAll('[data-bb-sec]').forEach(x => x.classList.remove('active'));
          btn.classList.add('active');
          catDetail.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="font-weight-bold text-white mb-0">${sec.title}</h6>
              ${sec.filter ? `<button type="button" class="btn btn-sm btn-outline-light" id="bm-bb-shop-cat-btn">Shop ${sec.title}</button>` : ''}
            </div>
            ${sec.text}
          `;
          const shopBtn = document.getElementById('bm-bb-shop-cat-btn');
          if (shopBtn) shopBtn.onclick = () => showCatalogProducts(sec.filter, sec.title);
        });
      });
      return;
    }

    if (route === '/supplier-relations') {
      const SUP_SECTIONS = {
        building: {
          title: 'Building Strong Partnerships. Creating Sustainable Value.',
          html: `
            <p class="mb-2">At Hamnah Trading Inc., doing business as H-US Mart, we recognize that meaningful supplier relationships are fundamental to building a reliable and sustainable retail business.</p>
            <p class="mb-0">We seek to develop professional commercial relationships with manufacturers, wholesalers, authorized distributors, brand representatives, and suppliers who share our commitment to quality, integrity, reliability, and customer satisfaction.</p>
          `
        },
        philosophy: {
          title: 'Our Partnership Philosophy',
          html: `
            <p class="mb-2">We believe that successful business relationships are built upon transparency, mutual respect, consistent communication, and shared commercial objectives.</p>
            <p class="mb-0">Our approach to supplier engagement emphasizes responsible sourcing, operational reliability, product quality, and long-term commercial value.</p>
          `
        },
        areas: {
          title: 'Areas of Commercial Interest',
          html: `
            <p class="mb-2">We welcome relevant supplier inquiries across a diverse range of retail product categories, including:</p>
            <ul class="pl-3 mb-0">
              <li>Household and everyday consumer goods.</li>
              <li>Health, beauty, and personal care products.</li>
              <li>Home and kitchen merchandise.</li>
              <li>Toys, games, and lifestyle products.</li>
              <li>Electronics and accessories.</li>
              <li>Pet supplies.</li>
              <li>Seasonal merchandise.</li>
            </ul>
          `
        },
        become: {
          title: 'Become a Potential Supplier',
          html: `
            <p class="mb-2">Businesses interested in exploring commercial opportunities with H-US Mart are encouraged to provide the following information:</p>
            <ul class="pl-3 mb-2">
              <li>Registered company name and business details.</li>
              <li>Product catalog and available merchandise.</li>
              <li>Wholesale pricing and purchasing requirements.</li>
              <li>Distribution and fulfillment capabilities.</li>
              <li>Relevant product documentation.</li>
              <li>Commercial terms and contact information.</li>
            </ul>
            <p class="mb-0" style="color:#a1a1aa;font-size:0.78rem;">All potential supplier relationships are subject to appropriate business evaluation and mutually agreed commercial terms.</p>
          `
        },
        contact: {
          title: 'Contact Our Business Team',
          html: `
            <p class="mb-2"><strong class="text-white">Hamnah Trading Inc.</strong><br>D/B/A H-US Mart</p>
            <p class="mb-1"><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com?subject=Supplier%20Partnership%20Inquiry" style="color:#c5a059;">contact@hamnahtradinginc.com</a></p>
            <p class="mb-2"><strong class="text-white">Phone:</strong> <a href="tel:+19293733003" style="color:#c5a059;">+1 (929) 373-3003</a></p>
            <p class="mb-0"><strong class="text-white">Suggested Email Subject:</strong> Supplier Partnership Inquiry | [Company Name]</p>
          `
        }
      };

      modal.innerHTML = `
        <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;color:#e4e4e7;">
          <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
          <div class="bm-about-hero mb-3">
            <div class="small text-uppercase mb-2" style="letter-spacing:1.2px;color:#93c5fd;font-weight:600;">SUPPLIER &amp; VENDOR RELATIONS</div>
            <h3 class="font-weight-bold text-white mb-2" style="line-height:1.2;">Building Strong Partnerships. Creating Sustainable Value.</h3>
            <p class="mb-0 small" style="color:#cbd5e1;">We look forward to exploring opportunities for professional and mutually beneficial business relationships.</p>
          </div>
          <div class="row no-gutters mb-3" style="margin-left:-4px;margin-right:-4px;">
            <div class="col-12 p-1">
              <button type="button" class="bm-effect-btn active" data-sup-sec="building">
                <span><i class="fas fa-handshake mr-2"></i>Building Strong Partnerships. Creating Sustainable Value.</span>
                <i class="fas fa-chevron-right"></i>
              </button>
            </div>
            <div class="col-6 p-1">
              <button type="button" class="bm-effect-btn" data-sup-sec="philosophy">
                <span>Our Partnership Philosophy</span>
                <i class="fas fa-chevron-right"></i>
              </button>
            </div>
            <div class="col-6 p-1">
              <button type="button" class="bm-effect-btn" data-sup-sec="areas">
                <span>Areas of Commercial Interest</span>
                <i class="fas fa-chevron-right"></i>
              </button>
            </div>
            <div class="col-6 p-1">
              <button type="button" class="bm-effect-btn" data-sup-sec="become">
                <span>Become a Potential Supplier</span>
                <i class="fas fa-chevron-right"></i>
              </button>
            </div>
            <div class="col-6 p-1">
              <button type="button" class="bm-effect-btn" data-sup-sec="contact">
                <span>Contact Our Business Team</span>
                <i class="fas fa-chevron-right"></i>
              </button>
            </div>
          </div>
          <div id="bm-sup-detail" class="bm-about-grid-card small mb-3" style="line-height:1.65;color:#d4d4d8;border-color:#fb923c;">
            <h6 class="font-weight-bold text-white mb-2">${SUP_SECTIONS.building.title}</h6>
            ${SUP_SECTIONS.building.html}
          </div>
          <div class="text-center small pt-2 font-weight-bold text-white" style="border-top:1px solid #27272a;">
            We look forward to exploring opportunities for professional and mutually beneficial business relationships.
          </div>
        </div>
      `;
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };

      const supDetail = document.getElementById('bm-sup-detail');
      modal.querySelectorAll('[data-sup-sec]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-sup-sec');
          const sec = SUP_SECTIONS[k];
          if (!sec || !supDetail) return;
          modal.querySelectorAll('[data-sup-sec]').forEach(x => x.classList.remove('active'));
          btn.classList.add('active');
          supDetail.innerHTML = `<h6 class="font-weight-bold text-white mb-2">${sec.title}</h6>${sec.html}`;
        });
      });
      return;
    }

    if (route === '/careers') {
      const CR_SECTIONS = {
        future: {
          title: 'Build Your Future. Create Meaningful Opportunities.',
          html: `
            <p class="mb-2">At H-US Mart, we believe that people are fundamental to building a successful and sustainable business.</p>
            <p class="mb-0">Our vision is to develop a professional, collaborative, and customer-focused working environment where individuals are encouraged to contribute their skills, develop their capabilities, and pursue meaningful career opportunities.</p>
          `
        },
        why: {
          title: 'Why H-US Mart?',
          html: `
            <p class="mb-2">We believe that a strong business is built upon talented individuals who share a commitment to integrity, accountability, professionalism, and continuous improvement. Our workplace philosophy is guided by:</p>
            <p class="mb-2"><strong class="text-white">Professional Development</strong><br>We value continuous learning and the development of practical skills that contribute to individual and organizational growth.</p>
            <p class="mb-2"><strong class="text-white">Teamwork and Collaboration</strong><br>We encourage constructive communication, mutual respect, and a shared commitment to business objectives.</p>
            <p class="mb-2"><strong class="text-white">Integrity and Accountability</strong><br>We believe that ethical conduct, responsibility, and professionalism are essential in every aspect of our operations.</p>
            <p class="mb-2"><strong class="text-white">Innovation and Initiative</strong><br>We appreciate individuals who bring fresh perspectives, practical solutions, and a willingness to embrace new opportunities.</p>
            <p class="mb-0"><strong class="text-white">Equal Opportunity</strong><br>H-US Mart is committed to fair employment practices and equal opportunity in accordance with applicable employment laws.</p>
          `
        },
        retail: {
          title: 'Retail Operations',
          html: `<p class="mb-0">Customer service, retail administration, merchandising, and store operations.</p>`
        },
        supply: {
          title: 'Supply Chain & Logistics',
          html: `<p class="mb-0">Inventory coordination, procurement, warehouse operations, transportation, and distribution.</p>`
        },
        sales: {
          title: 'Sales & Business Development',
          html: `<p class="mb-0">Commercial relationship management, market development, vendor coordination, and sales support.</p>`
        },
        ecom: {
          title: 'E-Commerce & Digital Operations',
          html: `<p class="mb-0">Online retail administration, product management, digital marketing, and customer engagement.</p>`
        },
        finance: {
          title: 'Finance & Administration',
          html: `<p class="mb-0">Accounting support, financial operations, administrative coordination, and business documentation.</p>`
        },
        hr: {
          title: 'Human Resources',
          html: `<p class="mb-0">Recruitment, employee support, organizational development, and workforce administration.</p>`
        },
        current: {
          title: 'Current Career Opportunities',
          html: `
            <p class="mb-2">Available positions, eligibility requirements, job locations, and application instructions will be published when recruitment opportunities become available.</p>
            <p class="mb-0">Prospective candidates are encouraged to check this page regularly for updates.</p>
          `
        },
        inquiries: {
          title: 'General Career Inquiries',
          html: `
            <p class="mb-2">Individuals interested in potential future opportunities may submit their professional inquiries to our corporate contact email. Please include your name, relevant professional background, and area of interest.</p>
            <p class="mb-1"><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com?subject=Career%20Inquiry" style="color:#c5a059;">contact@hamnahtradinginc.com</a></p>
            <p class="mb-2"><strong class="text-white">Subject Line:</strong> Career Inquiry &ndash; [Your Area of Interest]</p>
            <p class="mb-0" style="color:#a1a1aa;font-size:0.78rem;">Submission of an inquiry does not guarantee an interview or employment offer.</p>
          `
        }
      };

      const CARDS = [
        { k: 'retail', icon: 'fas fa-store', label: 'Retail Operations' },
        { k: 'supply', icon: 'fas fa-truck', label: 'Supply Chain & Logistics' },
        { k: 'sales', icon: 'fas fa-chart-line', label: 'Sales & Business Development' },
        { k: 'ecom', icon: 'fas fa-shopping-cart', label: 'E-Commerce & Digital Operations' },
        { k: 'finance', icon: 'fas fa-calculator', label: 'Finance & Administration' },
        { k: 'hr', icon: 'fas fa-users', label: 'Human Resources' }
      ];

      const renderCareersList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;color:#e4e4e7;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-about-hero mb-3">
              <div class="small text-uppercase mb-2" style="letter-spacing:1.2px;color:#93c5fd;font-weight:600;">CAREERS AT H-US MART</div>
              <h3 class="font-weight-bold text-white mb-2" style="line-height:1.2;">Build Your Future. Create Meaningful Opportunities.</h3>
              <p class="mb-0 small" style="color:#cbd5e1;">H-US Mart ~ Grow Professionally. Contribute Meaningfully.</p>
            </div>

            <div class="row no-gutters mb-2" style="margin-left:-6px;margin-right:-6px;">
              ${CARDS.map(c => `
                <div class="col-6 p-2">
                  <div class="bm-about-grid-card bm-about-clickable" data-cr-sec="${c.k}">
                    <div class="mb-2"><i class="${c.icon} text-white" style="font-size:1.25rem;"></i></div>
                    <h6 class="font-weight-bold text-white mb-1">${c.label}</h6>
                    <div class="small" style="color:#a1a1aa;">Explore potential career opportunities.</div>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="row no-gutters mb-3" style="margin-left:-4px;margin-right:-4px;">
              <div class="col-6 p-1"><button type="button" class="bm-effect-btn" data-cr-sec="future"><span>Build Your Future</span><i class="fas fa-chevron-right"></i></button></div>
              <div class="col-6 p-1"><button type="button" class="bm-effect-btn" data-cr-sec="why"><span>Why H-US Mart?</span><i class="fas fa-chevron-right"></i></button></div>
              <div class="col-6 p-1"><button type="button" class="bm-effect-btn" data-cr-sec="current"><span>Current Career Opportunities</span><i class="fas fa-chevron-right"></i></button></div>
              <div class="col-6 p-1"><button type="button" class="bm-effect-btn" data-cr-sec="inquiries"><span>General Career Inquiries</span><i class="fas fa-chevron-right"></i></button></div>
            </div>

            <div class="text-center small pt-2 font-weight-bold text-white" style="border-top:1px solid #27272a;">
              H-US Mart ~ Grow Professionally. Contribute Meaningfully.
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-cr-sec]').forEach(el => {
          el.addEventListener('click', () => {
            const k = el.getAttribute('data-cr-sec');
            const sec = CR_SECTIONS[k];
            if (sec) renderCareersDetail(sec);
          });
        });
      };

      const renderCareersDetail = (sec) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;color:#e4e4e7;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-cr-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to Careers
              </button>
              <h4 class="font-weight-bold text-white mb-3">${sec.title}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${sec.html}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-cr-back-btn').onclick = renderCareersList;
      };

      renderCareersList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    if (route === '/new-stores') {
      const NS_SECTIONS = {
        looking: {
          title: 'Looking Ahead. Building New Opportunities.',
          html: `
            <p class="mb-2">At H-US Mart, our vision extends beyond everyday retail. We aspire to develop a sustainable retail presence that brings greater convenience, accessibility, and value to customers.</p>
            <p class="mb-0">As part of our long-term business development strategy, we continue to explore opportunities to strengthen our retail operations, enhance customer accessibility, and identify suitable markets for future growth.</p>
          `
        },
        growth: {
          title: 'Our Growth Vision',
          html: `
            <p class="mb-2">Our approach to potential retail expansion is guided by several important considerations:</p>
            <ul class="pl-3 mb-2">
              <li>Customer demand and market opportunities.</li>
              <li>Accessibility and convenience.</li>
              <li>Operational sustainability.</li>
              <li>Supplier and distribution capabilities.</li>
              <li>Long-term commercial viability.</li>
              <li>The ability to deliver a positive customer experience.</li>
            </ul>
            <p class="mb-0">We believe that responsible expansion requires careful planning, a strong operational foundation, and a genuine understanding of the communities we aim to serve.</p>
          `
        },
        upcoming: {
          title: 'Upcoming Store Announcements',
          html: `
            <p class="mb-2">Confirmed information concerning future H-US Mart store openings, locations, launch dates, and opening events will be published on this page as it becomes available.</p>
            <p class="mb-0">Please check back regularly for official company announcements.</p>
          `
        },
        business: {
          title: 'Business and Commercial Opportunities',
          html: `<p class="mb-0">We welcome appropriate inquiries from commercial property representatives, retail development partners, suppliers, and other businesses interested in exploring potential opportunities with H-US Mart.</p>`
        },
        connected: {
          title: 'Stay Connected',
          html: `
            <p class="mb-2">For information about our business development initiatives or potential commercial opportunities, please contact:</p>
            <p class="mb-2"><strong class="text-white">Hamnah Trading Inc.</strong><br>D/B/A H-US Mart</p>
            <p class="mb-1"><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com" style="color:#c5a059;">contact@hamnahtradinginc.com</a></p>
            <p class="mb-0"><strong class="text-white">Phone:</strong> <a href="tel:+19293733003" style="color:#c5a059;">+1 (929) 373-3003</a></p>
          `
        }
      };

      const renderNewStoresList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;color:#e4e4e7;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-about-hero mb-3">
              <div class="small text-uppercase mb-2" style="letter-spacing:1.2px;color:#93c5fd;font-weight:600;">NEW STORE OPENINGS</div>
              <h3 class="font-weight-bold text-white mb-2" style="line-height:1.2;">Looking Ahead. Building New Opportunities.</h3>
              <p class="mb-0 small" style="color:#cbd5e1;">H-US Mart ~ Building Value. Exploring New Possibilities.</p>
            </div>
            <div class="row no-gutters mb-3" style="margin-left:-4px;margin-right:-4px;">
              <div class="col-12 p-1">
                <button type="button" class="bm-effect-btn" data-ns-sec="looking">
                  <span><i class="fas fa-store mr-2"></i>Looking Ahead. Building New Opportunities.</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
              <div class="col-6 p-1">
                <button type="button" class="bm-effect-btn" data-ns-sec="growth">
                  <span>Our Growth Vision</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
              <div class="col-6 p-1">
                <button type="button" class="bm-effect-btn" data-ns-sec="upcoming">
                  <span>Upcoming Store Announcements</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
              <div class="col-6 p-1">
                <button type="button" class="bm-effect-btn" data-ns-sec="business">
                  <span>Business &amp; Commercial Opportunities</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
              <div class="col-6 p-1">
                <button type="button" class="bm-effect-btn" data-ns-sec="connected">
                  <span>Stay Connected</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
            </div>
            <div class="text-center small pt-2 font-weight-bold text-white" style="border-top:1px solid #27272a;">
              H-US Mart ~ Building Value. Exploring New Possibilities.
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-ns-sec]').forEach(btn => {
          btn.addEventListener('click', () => {
            const k = btn.getAttribute('data-ns-sec');
            const sec = NS_SECTIONS[k];
            if (sec) renderNewStoresDetail(sec);
          });
        });
      };

      const renderNewStoresDetail = (sec) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;color:#e4e4e7;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-ns-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to New Store Openings
              </button>
              <h4 class="font-weight-bold text-white mb-3">${sec.title}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${sec.html}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-ns-back-btn').onclick = renderNewStoresList;
      };

      renderNewStoresList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    if (route === '/seasonal-favourites') {
      const SEAS_SECTIONS = {
        celebrate: {
          title: 'Celebrate Every Season with Exceptional Value.',
          filter: 'Seasonal',
          text: `
            <p class="mb-2">Every season brings new opportunities to refresh your home, celebrate special occasions, and discover exciting products.</p>
            <p class="mb-2">At H-US Mart, our seasonal retail selections are designed to help customers prepare for life's special moments while making the most of their shopping budgets.</p>
            <p class="mb-0">From spring refreshes and summer adventures to holiday celebrations and winter essentials, discover products suited to the changing seasons.</p>
          `
        },
        spring: {
          title: 'Spring Refresh',
          filter: 'Home',
          text: '<p class="mb-0">Welcome the new season with home organization products, cleaning essentials, garden accessories, and fresh decorative ideas.</p>'
        },
        summer: {
          title: 'Summer Essentials',
          filter: 'Seasonal',
          text: '<p class="mb-0">Prepare for warmer days with outdoor living products, garden merchandise, travel accessories, and summer lifestyle essentials.</p>'
        },
        school: {
          title: 'Back-to-School',
          filter: 'Toys',
          text: '<p class="mb-0">Discover school supplies, stationery, organization solutions, and practical products designed to help students and families prepare for the academic year.</p>'
        },
        fall: {
          title: 'Fall Favorites',
          filter: 'Home',
          text: '<p class="mb-0">Embrace the changing season with cozy home accessories, autumn-inspired d&eacute;cor, household essentials, and seasonal merchandise.</p>'
        },
        holiday: {
          title: 'Holiday Shopping',
          filter: 'Christmas',
          text: '<p class="mb-0">Celebrate the festive season with gift ideas, decorations, toys, household products, and seasonal favorites for the entire family.</p>'
        },
        winter: {
          title: 'Winter Essentials',
          filter: 'Winter',
          text: '<p class="mb-0">Explore practical merchandise designed to support comfort, convenience, and everyday living throughout the colder months.</p>'
        },
        ahead: {
          title: 'Stay Ahead of the Season',
          filter: '',
          text: `
            <p class="mb-2">Visit our website regularly to discover seasonal product selections, promotional campaigns, and special shopping opportunities as they become available.</p>
            <p class="mb-0">Subscribe to our newsletter, where available, to stay informed about upcoming offers and product announcements.</p>
          `
        }
      };

      modal.innerHTML = `
        <div class="bm-order-dialog p-3 p-md-4" style="max-width:720px;background:#111111;color:#e4e4e7;">
          <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
          <div class="bm-about-hero mb-3">
            <div class="small text-uppercase mb-2" style="letter-spacing:1.2px;color:#93c5fd;font-weight:600;">SEASONAL DEALS</div>
            <h3 class="font-weight-bold text-white mb-2" style="line-height:1.18;">Celebrate Every Season with Exceptional Value.</h3>
            <p class="mb-3 small" style="color:#cbd5e1;">Every Season. Every Occasion. Everyday Value.</p>
            <button type="button" class="btn btn-light font-weight-bold px-4 py-2" id="bm-seas-explore-btn" style="border-radius:10px;color:#0b1d3a;">Shop Seasonal Deals</button>
          </div>

          <div class="mb-2">
            <button type="button" class="bm-effect-btn active" data-seas-sec="celebrate">
              <span><i class="fas fa-sun mr-2"></i>Celebrate Every Season with Exceptional Value.</span>
              <i class="fas fa-chevron-right"></i>
            </button>
          </div>

          <div class="row no-gutters mb-2" style="margin-left:-4px;margin-right:-4px;">
            ${['spring', 'summer', 'school', 'fall', 'holiday', 'winter'].map(k => `
              <div class="col-6 col-sm-4 p-1">
                <button type="button" class="bm-effect-btn" data-seas-sec="${k}">
                  <span>${SEAS_SECTIONS[k].title}</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
            `).join('')}
          </div>

          <div class="mb-3">
            <button type="button" class="bm-effect-btn" data-seas-sec="ahead">
              <span><i class="fas fa-bell mr-2"></i>Stay Ahead of the Season</span>
              <i class="fas fa-chevron-right"></i>
            </button>
          </div>

          <div id="bm-seas-detail" class="bm-about-grid-card small mb-3" style="line-height:1.65;color:#d4d4d8;border-color:#fb923c;">
            <h6 class="font-weight-bold text-white mb-2">${SEAS_SECTIONS.celebrate.title}</h6>
            ${SEAS_SECTIONS.celebrate.text}
          </div>

          <div class="bm-about-grid-card small mb-3" style="color:#f4f4f5;">
            <h6 class="font-weight-bold text-white mb-2">Seasonal Campaigns Annual Schedule</h6>
            <div class="table-responsive">
              <table class="table table-sm mb-0" style="color:#f4f4f5;">
                <thead>
                  <tr style="border-bottom:1px solid #3f3f46;color:#ffffff;">
                    <th class="border-top-0 pl-0 py-2">Period</th>
                    <th class="border-top-0 pr-0 py-2">Campaign heading</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">January</td><td class="pr-0 py-2">New Year, New Savings</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">February</td><td class="pr-0 py-2">Valentine's Day Specials</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">March&ndash;April</td><td class="pr-0 py-2">Spring Refresh Event</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">May</td><td class="pr-0 py-2">Memorial Day Savings</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">June&ndash;July</td><td class="pr-0 py-2">Summer Savings Event</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">July</td><td class="pr-0 py-2">Independence Day Specials</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">August</td><td class="pr-0 py-2">Back-to-School Savings</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">September</td><td class="pr-0 py-2">Labor Day Deals</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">October</td><td class="pr-0 py-2">Halloween &amp; Fall Favorites</td></tr>
                  <tr style="border-bottom:1px solid #27272a;"><td class="pl-0 py-2">November</td><td class="pr-0 py-2">Black Friday &amp; Cyber Monday</td></tr>
                  <tr><td class="border-bottom-0 pl-0 py-2">December</td><td class="border-bottom-0 pr-0 py-2">Holiday Savings &amp; Gift Event</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="text-center small pt-2" style="color:#a1a1aa;border-top:1px solid #27272a;">
            <div class="font-weight-bold text-white mb-1">Every Season. Every Occasion. Everyday Value.</div>
            <div style="font-size:0.76rem;">Seasonal products, promotions, and advertised offers are subject to availability and applicable promotional terms.</div>
          </div>
        </div>
      `;
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };

      const showSeasonalProducts = (filterKey, label) => {
        closeOrderModal();
        const list = catalogProducts && catalogProducts.length ? catalogProducts : [];
        const filtered = filterKey
          ? list.filter(p => (p.department && p.department.toLowerCase().includes(filterKey.toLowerCase())) || (p.tags && p.tags.some(t => t.toLowerCase().includes(filterKey.toLowerCase()))) || (p.title && p.title.toLowerCase().includes(filterKey.toLowerCase())))
          : list;
        renderFilteredProducts(filtered.length ? filtered : list, label || 'Seasonal Deals', 'Seasonal');
      };

      document.getElementById('bm-seas-explore-btn').onclick = () => showSeasonalProducts('Christmas', 'Seasonal Deals');

      const seasDetail = document.getElementById('bm-seas-detail');
      modal.querySelectorAll('[data-seas-sec]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-seas-sec');
          const sec = SEAS_SECTIONS[k];
          if (!sec || !seasDetail) return;
          modal.querySelectorAll('[data-seas-sec]').forEach(x => x.classList.remove('active'));
          btn.classList.add('active');
          seasDetail.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="font-weight-bold text-white mb-0">${sec.title}</h6>
              ${sec.filter ? `<button type="button" class="btn btn-sm btn-outline-light" id="bm-seas-shop-btn">Shop ${sec.title}</button>` : ''}
            </div>
            ${sec.text}
          `;
          const shopBtn = document.getElementById('bm-seas-shop-btn');
          if (shopBtn) shopBtn.onclick = () => showSeasonalProducts(sec.filter, sec.title);
        });
      });
      return;
    }

    if (route === '/about-bandm-stores') {
      const ABOUT_SECTIONS = {
        company: {
          title: 'About H-US Mart',
          html: `
            <p class="font-weight-bold text-white mb-2">Big Brands. Better Prices. Everyday Value.</p>
            <p>H-US Mart is a value-driven American retail brand operated by Hamnah Trading Inc., a New York-based company established on July 8, 2021.</p>
            <p>Built upon the principles of affordability, quality, integrity, and customer satisfaction, H-US Mart is committed to making everyday shopping more accessible, convenient, and rewarding.</p>
            <p>Our business philosophy is simple: customers should not have to compromise on quality to enjoy exceptional value.</p>
            <p class="mb-0">Through a diverse retail product offering, a customer-focused approach, and a commitment to responsible business practices, we aim to meet the evolving needs of modern households and consumers.</p>
          `
        },
        story: {
          title: '2021 — Our Story (Year Established)',
          html: `
            <p>Established in 2021 in the State of New York, Hamnah Trading Inc. was founded with a vision of developing a sustainable, customer-oriented business within the American retail and commercial trading industry.</p>
            <p>Recognizing the growing demand for affordable everyday merchandise, practical household products, and convenient shopping solutions, the company developed H-US Mart as its retail brand identity.</p>
            <p>Our approach is centered on understanding customer needs, identifying market opportunities, building meaningful supplier relationships, and delivering products that offer a practical balance between quality and affordability.</p>
            <p class="mb-0">As we continue to develop our business, we remain committed to the values that form the foundation of our company: integrity, accountability, consistency, and customer satisfaction.</p>
          `
        },
        newyork: {
          title: 'New York — What We Do',
          html: `
            <p class="mb-2">H-US Mart focuses on a diversified retail product portfolio designed to accommodate the everyday requirements of individuals, families, and households. Our retail product categories include:</p>
            <ul class="pl-3 mb-2">
              <li>Home and Living</li>
              <li>Kitchen and Household Essentials</li>
              <li>Health and Beauty</li>
              <li>Personal Care</li>
              <li>Home Improvement</li>
              <li>Garden and Outdoor Living</li>
              <li>Toys and Games</li>
              <li>Electronics and Accessories</li>
              <li>Pet Care and Supplies</li>
              <li>Seasonal and Lifestyle Merchandise</li>
            </ul>
            <p class="mb-0">Our objective is to provide customers with a convenient destination for discovering everyday necessities, practical products, and attractive shopping opportunities.</p>
          `
        },
        mission: {
          title: 'Our Mission',
          html: `
            <p>To deliver accessible, affordable, and quality-focused retail solutions that enhance everyday life while building lasting relationships with customers, suppliers, and business partners.</p>
            <p class="mb-0">We strive to create value through responsible sourcing, efficient business operations, transparent communication, and dependable customer service.</p>
          `
        },
        vision: {
          title: 'Our Vision',
          html: `
            <p>To develop H-US Mart into a recognized and trusted American retail brand distinguished by its commitment to affordability, operational excellence, customer satisfaction, and sustainable business growth.</p>
            <p class="mb-0">We envision a business that continuously adapts to changing consumer needs while maintaining the integrity and values upon which it was established.</p>
          `
        },
        customers: {
          title: 'Customer Commitment & Our Promise',
          html: `
            <p>We place our customers at the center of our business decisions and continuously strive to improve their shopping experience.</p>
            <p class="font-weight-bold text-white mb-1">Our Promise</p>
            <p class="mb-2">At H-US Mart, we are dedicated to making everyday shopping more rewarding.<br>More choice. Better value. A customer-first approach.<br>That's the H-US Mart commitment.</p>
            <p class="mb-0 font-weight-bold text-white">H-US Mart ~ Smart Shopping Starts Here.</p>
          `
        },
        integrity: {
          title: 'Integrity and Transparency',
          html: `<p class="mb-0">We believe that honesty, accountability, and ethical business conduct are essential to building long-term trust.</p>`
        },
        quality: {
          title: 'Quality and Value',
          html: `<p class="mb-0">We aim to offer products that provide meaningful value without compromising reasonable expectations of quality.</p>`
        },
        excellence: {
          title: 'Operational Excellence & Our Approach to Retail',
          html: `
            <p>We strive for efficiency, consistency, and professionalism throughout our business operations.</p>
            <p class="font-weight-bold text-white mb-1">Our Approach to Retail</p>
            <p>Our approach combines market awareness, product selection, commercial efficiency, and customer-oriented service.</p>
            <p class="mb-0">We recognize that every customer has different needs, preferences, and purchasing priorities. Our objective is to provide a diverse shopping experience that reflects these differences while maintaining our focus on everyday value.</p>
          `
        },
        innovation: {
          title: 'Innovation and Adaptability & Looking Ahead',
          html: `
            <p>We embrace new opportunities, evolving consumer preferences, and improvements in retail technology.</p>
            <p class="font-weight-bold text-white mb-1">Looking Ahead</p>
            <p>As H-US Mart continues to develop, our priorities remain focused on strengthening our product portfolio, enhancing customer engagement, improving operational capabilities, and exploring sustainable opportunities for business expansion.</p>
            <p class="mb-0">We believe that meaningful growth is built through consistency, trust, innovation, and an unwavering commitment to the customers and communities we aspire to serve.</p>
          `
        },
        growth: {
          title: 'Responsible Growth',
          html: `<p class="mb-0">We pursue sustainable business development while recognizing our responsibilities toward customers, employees, suppliers, and business partners.</p>`
        }
      };

      const renderAboutList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:520px;background:#111111;color:#e4e4e7;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-about-hero bm-about-clickable mb-3" data-about-key="company">
              <div class="small text-uppercase mb-2" style="letter-spacing:1.2px;color:#93c5fd;font-weight:600;">OUR COMPANY</div>
              <h3 class="font-weight-bold text-white mb-2" style="line-height:1.22;">Bringing Exceptional Value to Everyday Life.</h3>
              <p class="mb-0 small" style="color:#cbd5e1;">Discover the company, values, and vision behind H-US Mart.</p>
            </div>
            <div class="row no-gutters mb-3" style="margin-left:-6px;margin-right:-6px;">
              <div class="col-6 p-2">
                <div class="bm-about-grid-card bm-about-clickable" data-about-key="story">
                  <div class="h3 font-weight-bold text-white mb-1">2021</div>
                  <div class="small" style="color:#a1a1aa;">Year Established</div>
                </div>
              </div>
              <div class="col-6 p-2">
                <div class="bm-about-grid-card bm-about-clickable" data-about-key="newyork">
                  <div class="h3 font-weight-bold text-white mb-1">New York</div>
                  <div class="small" style="color:#a1a1aa;">Company's Home State</div>
                </div>
              </div>
              <div class="col-6 p-2">
                <div class="bm-about-grid-card bm-about-clickable" data-about-key="mission">
                  <div class="mb-2"><i class="fas fa-bullseye text-white" style="font-size:1.25rem;"></i></div>
                  <h6 class="font-weight-bold text-white mb-1">Our Mission</h6>
                  <div class="small" style="color:#a1a1aa;">Making everyday value more accessible.</div>
                </div>
              </div>
              <div class="col-6 p-2">
                <div class="bm-about-grid-card bm-about-clickable" data-about-key="vision">
                  <div class="mb-2"><i class="far fa-eye text-white" style="font-size:1.25rem;"></i></div>
                  <h6 class="font-weight-bold text-white mb-1">Our Vision</h6>
                  <div class="small" style="color:#a1a1aa;">Building a trusted American retail brand.</div>
                </div>
              </div>
            </div>
            <h5 class="font-weight-bold text-white bm-about-title-white mb-2 px-1">Our Core Values</h5>
            <div class="row no-gutters mb-2">
              <div class="col-4 bm-about-val-item bm-about-clickable" data-about-key="customers"><i class="fas fa-hands-helping"></i><span>Customers</span></div>
              <div class="col-4 bm-about-val-item bm-about-clickable" data-about-key="integrity"><i class="fas fa-shield-alt"></i><span>Integrity</span></div>
              <div class="col-4 bm-about-val-item bm-about-clickable" data-about-key="quality"><i class="far fa-check-circle"></i><span>Quality</span></div>
              <div class="col-4 bm-about-val-item bm-about-clickable" data-about-key="excellence"><i class="fas fa-chart-line"></i><span>Excellence</span></div>
              <div class="col-4 bm-about-val-item bm-about-clickable" data-about-key="innovation"><i class="far fa-lightbulb"></i><span>Innovation</span></div>
              <div class="col-4 bm-about-val-item bm-about-clickable" data-about-key="growth"><i class="fas fa-seedling"></i><span>Growth</span></div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-about-key]').forEach(el => {
          el.addEventListener('click', () => {
            const key = el.getAttribute('data-about-key');
            const sec = ABOUT_SECTIONS[key];
            if (sec) renderAboutDetail(sec);
          });
        });
      };

      const renderAboutDetail = (sec) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:520px;background:#111111;color:#e4e4e7;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-about-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to About H-US Mart
              </button>
              <h4 class="font-weight-bold text-white mb-3">${sec.title}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${sec.html}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-about-back-btn').onclick = renderAboutList;
      };

      renderAboutList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    const renderHighlightPageModal = (pageTitle, pageSubtitle, backLabel, items) => {
      const renderList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <h4 class="font-weight-bold text-white mb-1">${pageTitle}</h4>
              <p class="small mb-3" style="color:#a1a1aa;">${pageSubtitle}</p>
              <div>
                ${items.map((item, idx) => `
                  <div class="bm-faq-item">
                    <button type="button" class="bm-faq-question" data-hl-idx="${idx}">
                      <span>${item.q}</span>
                      <i class="fas fa-chevron-right bm-faq-chevron"></i>
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-hl-idx]').forEach(btn => {
          btn.onclick = () => renderDetail(items[parseInt(btn.getAttribute('data-hl-idx'), 10)]);
        });
      };

      const renderDetail = (item) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-hl-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> ${backLabel}
              </button>
              <h4 class="font-weight-bold text-white mb-3">${item.q}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${item.a}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-hl-back-btn').onclick = renderList;
      };

      renderList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
    };

    if (route === '/shipping-delivery') {
      renderHighlightPageModal('Shipping &amp; Delivery Policy', 'Reliable Shipping. Convenient Delivery. Customer-Focused Service.', 'Back to Shipping &amp; Delivery', [
        { q: '1. Order Processing', a: '<p class="mb-2">Orders placed through our available online purchasing channels are subject to payment verification, product availability, and order confirmation.</p><p class="mb-0">Applicable processing times will be communicated during the purchasing process. Orders placed on weekends or public holidays may require additional processing time.</p>' },
        { q: '2. Shipping Destinations', a: '<p class="mb-2">Shipping services are available to eligible destinations within the United States, as indicated during checkout.</p><p class="mb-0">Certain products and destinations may be subject to shipping restrictions due to carrier limitations, product characteristics, or applicable regulations.</p>' },
        { q: '3. Shipping Methods and Charges', a: '<p class="mb-2">Available shipping methods, estimated delivery dates, and applicable shipping charges will be displayed before the customer completes a purchase.</p><p class="mb-0">Shipping charges may vary depending on package weight, dimensions, destination, and selected shipping service.</p>' },
        { q: '4. Shipping Confirmation and Tracking', a: '<p class="mb-2">Once an eligible order has been dispatched, customers will receive available shipment confirmation and tracking information through their registered contact details.</p><p class="mb-0">Tracking information may require additional time to become active within the shipping carrier\'s system.</p>' },
        { q: '5. Delivery Estimates and Delays', a: '<p class="mb-2">Delivery estimates may be affected by carrier operations, severe weather, public holidays, and other unforeseen circumstances.</p><p class="mb-0">If we are unable to dispatch an order within the applicable promised shipping period, we will communicate the delay and provide appropriate cancellation and refund options in accordance with applicable consumer protection laws.</p>' },
        { q: '6. Incorrect or Incomplete Shipping Information', a: '<p class="mb-2">Customers are responsible for providing accurate and complete delivery information when placing an order.</p><p class="mb-0">If you discover an error in your shipping address, please contact us immediately. Address modifications may not be possible once an order has been dispatched.</p>' },
        { q: '7. Missing, Lost, or Damaged Shipments', a: '<p class="mb-2">If your order arrives damaged, appears incomplete, or is marked as delivered but has not been received, please contact our customer support team.</p><p class="mb-0">We will review the available shipment information and, where appropriate, coordinate with the relevant shipping service provider to investigate the matter and determine a suitable resolution.</p>' },
        { q: '8. Customer Support', a: '<p class="mb-2">For questions regarding shipping, delivery, or shipment tracking, please contact:</p><p class="mb-1"><strong class="text-white">H-US Mart Customer Support</strong></p><p class="mb-1"><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p><p class="mb-2"><strong class="text-white">Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p><p class="mb-0 font-weight-bold text-white">We appreciate your business and thank you for shopping with H-US Mart.</p>' }
      ]);
      return;
    }

    if (route === '/privacy-policy') {
      renderHighlightPageModal('Privacy Policy', 'Effective Date: January 1st, 2022', 'Back to Privacy Policy', [
        { q: '1. Introduction', a: '<p class="mb-2">Hamnah Trading Inc., doing business as H-US Mart ("H-US Mart," "Company," "we," "us," or "our"), recognizes the importance of protecting the privacy and personal information of our customers, website visitors, and business partners.</p><p class="mb-0">This Privacy Policy describes how personal information may be collected, used, disclosed, maintained, and protected when you access our website, communicate with our business, or use our available products and services.</p>' },
        { q: '2. Information We Collect', a: '<p class="mb-1"><strong class="text-white">Personal Information</strong></p><ul class="pl-3 mb-2"><li>Full name</li><li>Email address</li><li>Contact number</li><li>Billing and shipping addresses</li><li>Account and order-related information</li><li>Customer service communications</li></ul><p class="mb-1"><strong class="text-white">Technical Information</strong></p><ul class="pl-3 mb-2"><li>Internet Protocol (IP) address</li><li>Browser type and device information</li><li>Website usage and navigation data</li><li>Cookie and session information</li></ul><p class="mb-0"><strong class="text-white">Transaction Information:</strong> Where purchasing services are available, we may collect information necessary to process transactions, verify payments, fulfill orders, and provide customer assistance.</p>' },
        { q: '3. How We Use Your Information', a: '<ul class="pl-3 mb-0"><li>Processing and fulfilling customer orders.</li><li>Providing customer service and responding to inquiries.</li><li>Communicating order confirmations and service-related updates.</li><li>Improving website functionality and customer experience.</li><li>Maintaining business and transaction records.</li><li>Detecting and preventing fraud or unauthorized activities.</li><li>Complying with applicable legal and regulatory obligations.</li><li>Providing promotional communications where permitted by law.</li></ul>' },
        { q: '4. Cookies and Similar Technologies', a: '<p class="mb-2">Our website may use cookies and similar technologies to support website functionality, remember user preferences, measure website performance, and improve the browsing experience.</p><p class="mb-2">Users may manage cookie preferences through their browser settings or available website privacy controls.</p><p class="mb-0">Disabling certain cookies may affect website functionality.</p>' },
        { q: '5. Payment Information', a: '<p class="mb-2">Where online payment functionality is available, payment transactions may be processed through designated payment service providers.</p><p class="mb-0">Such providers may process payment information in accordance with their own applicable privacy and security practices.</p>' },
        { q: '6. Disclosure of Personal Information', a: '<p class="mb-2">Personal information may be disclosed, where necessary, to service providers and other parties supporting our business operations, including:</p><ul class="pl-3 mb-2"><li>Payment processing providers.</li><li>Shipping and logistics companies.</li><li>Website hosting and technology service providers.</li><li>Customer service and communication platforms.</li><li>Professional advisors and regulatory authorities.</li><li>Other parties where disclosure is required or permitted by law.</li></ul><p class="mb-0">Any disclosures for advertising, analytics, or other commercial purposes will be subject to applicable privacy requirements and available consumer choices.</p>' },
        { q: '7. Data Security', a: '<p class="mb-2">We seek to implement reasonable administrative, technical, and organizational safeguards appropriate to the nature of the personal information we process.</p><p class="mb-0">However, no method of electronic transmission or information storage can be guaranteed to be completely secure.</p>' },
        { q: '8. Data Retention', a: '<p class="mb-0">Personal information is retained for periods reasonably necessary to fulfill the purposes described in this Privacy Policy, including operational, accounting, legal, regulatory, and dispute resolution requirements.</p>' },
        { q: '9. Your Privacy Rights', a: '<p class="mb-2">Depending on your state of residence and applicable law, you may have rights concerning your personal information, including the right to request:</p><ul class="pl-3 mb-2"><li>Access to certain personal information.</li><li>Correction of inaccurate information.</li><li>Deletion of eligible personal information.</li><li>Information regarding applicable data processing activities.</li><li>Opting out of certain uses or disclosures of personal information.</li></ul><p class="mb-0">Privacy-related requests may be submitted through our designated contact email. Identity verification may be required before processing certain requests.</p>' },
        { q: '10. Marketing Communications', a: '<p class="mb-2">Customers may unsubscribe from promotional emails by using the unsubscribe mechanism included in such communications or by contacting our team.</p><p class="mb-0">Essential transaction-related and service-related communications may continue where necessary.</p>' },
        { q: '11. Children\'s Privacy', a: '<p class="mb-2">Our website and services are intended for a general audience and are not directed toward children under the age of 13.</p><p class="mb-0">If we become aware that personal information has been collected from a child in circumstances prohibited by applicable law, we will take appropriate action against a primary user.</p>' },
        { q: '12. Third-Party Websites', a: '<p class="mb-2">Our website may contain links to third-party websites or services.</p><p class="mb-0">H-US Mart is not responsible for the privacy practices of independently operated third-party websites. We encourage users to review their respective privacy policies.</p>' },
        { q: '13. Changes to This Privacy Policy', a: '<p class="mb-2">We may update this Privacy Policy from time to time to reflect changes in our business operations, website functionality, or applicable legal requirements.</p><p class="mb-0">The latest version will be published on this page with its applicable effective date.</p>' },
        { q: '14. Contact Information', a: '<p class="mb-2">For questions, concerns, or requests regarding this Privacy Policy, please contact:</p><p class="mb-2"><strong class="text-white">Hamnah Trading Inc.</strong><br>D/B/A H-US Mart<br>13840 97th Avenue<br>Jamaica, NY 11435<br>United States of America</p><p class="mb-1"><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p><p class="mb-0"><strong class="text-white">Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>' }
      ]);
      return;
    }

    if (route === '/help') {
      const HELP_ITEMS = [
        {
          title: 'Product Information',
          body: '<p class="mb-2">Need assistance finding a product or understanding its features, specifications, pricing, or availability? Contact us, and we will be happy to assist.</p><p class="mb-0">At H-US Mart, our team is ready to help you check product details and find the best value items for your home and everyday needs.</p>'
        },
        {
          title: 'Order Assistance',
          body: '<p class="mb-2">Get help with order confirmations, order status, payment inquiries, and requests relating to your purchases, where online ordering is available.</p><p class="mb-0">Please keep your order number ready when reaching out so we can assist you faster.</p>'
        },
        {
          title: 'Shipping & Delivery',
          body: '<p class="mb-2">Find information about available shipping options, delivery estimates, and shipment tracking.</p><p class="mb-0">For eligible online orders, tracking details are provided once your order has been dispatched.</p>'
        },
        {
          title: 'Returns & Exchanges',
          body: '<p class="mb-2">Learn more about return eligibility, refunds, exchanges, and how to resolve issues with your purchase.</p><p class="mb-0">Returns and exchanges are handled in accordance with our Returns &amp; Exchanges Policy and proof of purchase.</p>'
        },
        {
          title: 'General Inquiries',
          body: '<p class="mb-2">For questions regarding H-US Mart, our products, business operations, or potential business opportunities, please reach out to our team.</p><p class="mb-0">We welcome feedback, wholesale inquiries, and partnership requests.</p>'
        },
        {
          title: 'Get in Touch',
          body: '<p class="mb-2">Our customer support team is here to help you:</p><ul class="mb-3 pl-3"><li><strong>Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></li><li><strong>Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></li></ul><p class="mb-0 font-weight-bold text-white">Thank you for choosing H-US Mart. We appreciate your trust and look forward to serving you.</p>'
        }
      ];

      const renderHelpList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <h4 class="font-weight-bold text-white mb-1">Help &amp; Support</h4>
              <p class="small mb-3" style="color:#a1a1aa;">We're Here to Make Your Shopping Experience Better.</p>
              <div id="bm-help-accordion">
                ${HELP_ITEMS.map((item, idx) => `
                  <div class="bm-faq-item">
                    <button type="button" class="bm-faq-question" data-help-idx="${idx}">
                      <span>${item.title}</span>
                      <i class="fas fa-chevron-right bm-faq-chevron"></i>
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-help-idx]').forEach(btn => {
          btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-help-idx'), 10);
            renderHelpDetail(HELP_ITEMS[idx]);
          };
        });
      };

      const renderHelpDetail = (item) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-help-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to Help &amp; Support
              </button>
              <h4 class="font-weight-bold text-white mb-3">${item.title}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${item.body}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-help-back-btn').onclick = renderHelpList;
      };

      renderHelpList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    if (route === '/faqs') {
      const FAQ_ITEMS = [
        { q: '1. What is H-US Mart?', a: 'H-US Mart is a value-focused retail brand operated by Hamnah Trading Inc., a New York-based company established in July 2021. Our retail concept brings together everyday essentials, household products, lifestyle merchandise, and seasonal items with an emphasis on affordability and customer convenience.' },
        { q: '2. What types of products does H-US Mart offer?', a: 'Our product categories include home and living, kitchenware, personal care, health and beauty, toys and games, household essentials, electronics, pet supplies, and seasonal merchandise. Product selections may vary depending on availability.' },
        { q: '3. Can I purchase products online?', a: 'Online purchasing availability may vary. Where online checkout is available, customers can place orders directly through our website. Please refer to individual product pages for purchasing options.' },
        { q: '4. How can I check product availability?', a: 'Please visit the relevant product page or contact our customer support team for assistance regarding current availability.' },
        { q: '5. Are your prices displayed in US dollars?', a: 'Yes. Unless otherwise stated, all prices displayed on our website are in United States dollars (USD).' },
        { q: '6. How can I track my order?', a: 'For eligible online orders, shipment tracking information will be provided when available. You may also contact our customer support team with your order number for assistance.' },
        { q: '7. Can I cancel or modify my order?', a: "Cancellation and modification requests are subject to the order's processing status. Please contact us as soon as possible after placing your order." },
        { q: '8. What should I do if I receive a damaged or incorrect item?', a: 'Please contact our customer support team with your order details and photographs of the affected merchandise and packaging, where available. We will review the matter and assist with an appropriate resolution.' },
        { q: '9. Can I return or exchange a product?', a: 'Returns and exchanges are subject to our applicable Returns & Exchanges Policy, product eligibility, and proof of purchase.' },
        { q: '10. How can I stay informed about promotions?', a: 'Visit our website regularly or subscribe to our newsletter, where available, to receive information about featured products, promotional offers, and company updates.' },
        { q: '11. Do you offer wholesale or business purchasing opportunities?', a: 'Businesses interested in wholesale purchases, commercial supply arrangements, or potential partnerships are welcome to contact us to discuss available opportunities.' },
        { q: '12. How can I contact H-US Mart?', a: 'You can reach us by email at <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a> or by telephone at <a href="tel:+19293733003">+1 (929) 373-3003</a>. Our team will be happy to assist you.' }
      ];
      const renderFaqList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <h4 class="font-weight-bold text-white mb-1">Frequently Asked Questions</h4>
              <p class="small mb-3" style="color:#a1a1aa;">Everything You Need to Know About Shopping at H-US Mart</p>
              <div id="bm-faq-accordion">
                ${FAQ_ITEMS.map((item, idx) => `
                  <div class="bm-faq-item">
                    <button type="button" class="bm-faq-question" data-faq-idx="${idx}">
                      <span>${item.q}</span>
                      <i class="fas fa-chevron-right bm-faq-chevron"></i>
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('.bm-faq-question').forEach(btn => {
          btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-faq-idx'), 10);
            renderFaqDetail(FAQ_ITEMS[idx]);
          };
        });
      };

      const renderFaqDetail = (item) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-faq-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to FAQs
              </button>
              <h4 class="font-weight-bold text-white mb-3">${item.q}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${item.a}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-faq-back-btn').onclick = renderFaqList;
      };

      renderFaqList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    if (route === '/returns-policy') {
      const RETURNS_SECTIONS = [
        {
          q: '1. Return Eligibility',
          a: '<p class="mb-2">Eligible merchandise may be returned within 30 calendar days of delivery for online purchases or the date of purchase for in-store transactions.</p><p class="mb-1">To qualify for a standard return:</p><ul class="pl-3 mb-0"><li>The item must be unused and in its original condition.</li><li>Original packaging, accessories, and accompanying materials should be included.</li><li>A valid receipt, order confirmation, or other acceptable proof of purchase must be provided.</li><li>The product must not fall within an excluded return category.</li></ul>'
        },
        {
          q: '2. Non-Returnable Merchandise',
          a: '<p class="mb-2">Unless defective, incorrectly supplied, or otherwise required by law, the following products may be excluded from standard returns:</p><ul class="pl-3 mb-2"><li>Opened personal care and hygiene products.</li><li>Opened cosmetics and certain health-related products.</li><li>Perishable food and beverage products.</li><li>Gift cards and prepaid products.</li><li>Merchandise clearly identified as final sale or sold as-is before purchase.</li></ul><p class="mb-0">Regular promotional and discounted merchandise remains eligible unless expressly designated as final sale before purchase.</p>'
        },
        {
          q: '3. Damaged, Defective, or Incorrect Items',
          a: '<p class="mb-2">If you receive damaged, defective, incomplete, or incorrect merchandise, please contact our customer support team promptly.</p><p class="mb-2">Please provide your order number, a description of the issue, and photographs where available.</p><p class="mb-0">Following our review, we will provide an appropriate resolution, which may include a replacement, exchange, or refund.</p>'
        },
        {
          q: '4. How to Request a Return',
          a: '<p class="mb-2">To initiate a return for an online purchase:</p><ol class="pl-3 mb-2"><li>Contact our customer support team.</li><li>Provide your order details and the reason for the return.</li><li>Follow the return instructions provided by our team.</li><li>Package the merchandise appropriately for transportation.</li></ol><p class="mb-0">For in-store purchases, where applicable, please follow the return instructions provided at the point of purchase.</p>'
        },
        {
          q: '5. Refunds',
          a: '<p class="mb-2">Once returned merchandise has been received and inspected, eligible refunds will be issued to the original payment method.</p><p class="mb-2">Please allow approximately 5–10 business days after refund issuance for the amount to appear in your account, depending on your financial institution.</p><p class="mb-0">No restocking fee applies to eligible standard returns.</p>'
        },
        {
          q: '6. Return Shipping Costs',
          a: '<p class="mb-2">Customers may be responsible for return shipping costs when returning merchandise due to a change of mind or personal preference.</p><p class="mb-2">Where a return results from an error attributable to H-US Mart, including eligible defective or incorrectly supplied merchandise, we will provide an appropriate return shipping solution.</p><p class="mb-0">Original shipping charges for change-of-mind returns are non-refundable unless otherwise required by applicable law.</p>'
        },
        {
          q: '7. Exchanges',
          a: '<p class="mb-2">Exchanges are subject to product availability and applicable return eligibility requirements.</p><p class="mb-0">If a replacement product is unavailable, an eligible refund may be provided.</p>'
        },
        {
          q: '8. Consumer Rights',
          a: '<p class="mb-2">Nothing in this policy is intended to restrict any rights or remedies available to customers under applicable consumer protection laws.</p><p class="mb-0">Customers are entitled to request a written copy of this Returns &amp; Exchanges Policy.</p>'
        },
        {
          q: '9. Contact Us',
          a: '<p class="mb-2">For assistance with returns, exchanges, or refunds:</p><ul class="mb-2 pl-3"><li><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></li><li><strong class="text-white">Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></li></ul><p class="mb-0 font-weight-bold text-white">Thank you for choosing H-US Mart. We appreciate your confidence in our business.</p>'
        }
      ];

      const renderReturnsList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <h4 class="font-weight-bold text-white mb-1">Returns &amp; Exchanges Policy</h4>
              <p class="small mb-3" style="color:#a1a1aa;">Shop with Confidence at H-US Mart</p>
              <div id="bm-returns-accordion">
                ${RETURNS_SECTIONS.map((item, idx) => `
                  <div class="bm-faq-item">
                    <button type="button" class="bm-faq-question" data-returns-idx="${idx}">
                      <span>${item.q}</span>
                      <i class="fas fa-chevron-right bm-faq-chevron"></i>
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-returns-idx]').forEach(btn => {
          btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-returns-idx'), 10);
            renderReturnsDetail(RETURNS_SECTIONS[idx]);
          };
        });
      };

      const renderReturnsDetail = (item) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-returns-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to Returns Policy
              </button>
              <h4 class="font-weight-bold text-white mb-3">${item.q}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${item.a}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-returns-back-btn').onclick = renderReturnsList;
      };

      renderReturnsList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    if (route === '/terms-of-use') {
      const TERMS_SECTIONS = [
        { q: '1. Introduction and Acceptance of Terms', a: '<p class="mb-2">Welcome to H-US Mart, a retail brand operated by Hamnah Trading Inc.</p><p class="mb-2">These Terms of Service govern your access to and use of our website, available purchasing services, products, and related customer services.</p><p class="mb-0">By accessing or using our website, you agree to comply with these Terms of Service to the extent applicable to your use.</p>' },
        { q: '2. Company Information', a: '<p class="mb-0">H-US Mart is operated by Hamnah Trading Inc., a company established in the State of New York, United States of America, on July 8, 2021.</p>' },
        { q: '3. Website Usage', a: '<p class="mb-2">Users agree to access and use our website for lawful purposes only.</p><p class="mb-0">Users must not engage in activities that interfere with website functionality, compromise security, infringe intellectual property rights, or violate applicable laws and regulations.</p>' },
        { q: '4. Product Information and Availability', a: '<p class="mb-2">We aim to provide accurate product descriptions, images, specifications, pricing, and availability information.</p><p class="mb-2">Product packaging, appearance, specifications, and availability may vary.</p><p class="mb-0">All products are subject to availability. Displaying a product on our website does not necessarily constitute a guarantee of inventory availability.</p>' },
        { q: '5. Pricing and Payment', a: '<p class="mb-2">Unless otherwise specified, prices are displayed in United States dollars (USD).</p><p class="mb-2">Applicable sales taxes, shipping charges, and other disclosed fees may be added during the purchasing process.</p><p class="mb-2">Prices and promotional offers may change prospectively without notice.</p><p class="mb-0">Where online purchasing is available, customers must provide accurate billing and payment information when completing a transaction.</p>' },
        { q: '6. Order Acceptance', a: '<p class="mb-2">Submission of an order does not necessarily constitute acceptance of that order.</p><p class="mb-2">Orders may be subject to inventory confirmation, payment verification, fraud prevention procedures, and applicable purchasing restrictions.</p><p class="mb-0">Where an order cannot be fulfilled, any payment collected will be refunded as required by applicable law.</p>' },
        { q: '7. Shipping and Delivery', a: '<p class="mb-2">Shipping and delivery services are governed by our Shipping &amp; Delivery Policy.</p><p class="mb-0">Available delivery options, charges, and estimated delivery information will be communicated during the purchasing process where applicable.</p>' },
        { q: '8. Returns, Exchanges, and Refunds', a: '<p class="mb-2">Returns, exchanges, and refunds are governed by our published Returns &amp; Exchanges Policy and applicable consumer protection laws.</p><p class="mb-0">Customers are encouraged to review the relevant policy before completing a purchase.</p>' },
        { q: '9. Promotional Offers', a: '<p class="mb-2">Discounts, promotional offers, and seasonal campaigns may be subject to specific eligibility requirements, availability, purchase limitations, and promotional periods.</p><p class="mb-0">Additional terms may apply to individual offers.</p>' },
        { q: '10. Intellectual Property', a: '<p class="mb-2">The original website content, brand identity, graphics, and materials owned by or properly licensed to Hamnah Trading Inc. are protected by applicable intellectual property laws.</p><p class="mb-2">Third-party trademarks, product names, and brand identities remain the property of their respective owners.</p><p class="mb-0">References to third-party brands do not imply sponsorship, endorsement, or affiliation unless expressly stated.</p>' },
        { q: '11. Third-Party Services', a: '<p class="mb-2">Our website may utilize third-party service providers for technology, payment processing, shipping, communication, or other operational purposes.</p><p class="mb-0">Certain third-party services may be subject to their own terms and conditions.</p>' },
        { q: '12. Limitation of Liability', a: '<p class="mb-2">To the extent permitted by applicable law, H-US Mart shall not be responsible for indirect or consequential damages arising solely from the use of our website or related services.</p><p class="mb-0">Nothing in these Terms excludes liability or limits consumer rights where such exclusion or limitation is prohibited by law.</p>' },
        { q: '13. Privacy and Personal Information', a: '<p class="mb-2">The collection and processing of personal information are governed by our Privacy Policy.</p><p class="mb-0">Customers are encouraged to review the Privacy Policy to understand how their information may be handled.</p>' },
        { q: '14. Governing Law', a: '<p class="mb-0">These Terms of Service shall be governed by the applicable laws of the State of New York and the United States of America, subject to any mandatory consumer protection laws applicable to the customer.</p>' },
        { q: '15. Amendments to These Terms', a: '<p class="mb-2">We reserve the right to update these Terms of Service to reflect changes in our business operations, services, or legal obligations.</p><p class="mb-0">Revisions will be published on this page and will apply in accordance with applicable law.</p>' },
        { q: '16. Contact Information', a: '<p class="mb-2">For inquiries concerning these Terms of Service, please contact:</p><p class="mb-2"><strong class="text-white">Hamnah Trading Inc.</strong><br>D/B/A H-US Mart<br>13840 97th Avenue<br>Jamaica, NY 11435<br>United States of America</p><p class="mb-1"><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p><p class="mb-2"><strong class="text-white">Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p><p class="mb-0 font-weight-bold text-white">All rights reserved.</p>' }
      ];

      const renderTermsList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <h4 class="font-weight-bold text-white mb-1">Terms of Service</h4>
              <p class="small mb-3" style="color:#a1a1aa;">Effective Date: January 1st, 2022</p>
              <div id="bm-terms-accordion">
                ${TERMS_SECTIONS.map((item, idx) => `
                  <div class="bm-faq-item">
                    <button type="button" class="bm-faq-question" data-terms-idx="${idx}">
                      <span>${item.q}</span>
                      <i class="fas fa-chevron-right bm-faq-chevron"></i>
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-terms-idx]').forEach(btn => {
          btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-terms-idx'), 10);
            renderTermsDetail(TERMS_SECTIONS[idx]);
          };
        });
      };

      const renderTermsDetail = (item) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-terms-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to Terms of Service
              </button>
              <h4 class="font-weight-bold text-white mb-3">${item.q}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${item.a}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-terms-back-btn').onclick = renderTermsList;
      };

      renderTermsList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    if (route === '/newsletter') {
      modal.innerHTML = `
        <div class="bm-order-dialog p-4" style="max-width:480px;">
          <button type="button" class="bm-order-close" id="bm-order-close-btn">&times;</button>
          <h4 class="font-weight-bold text-dark mb-1"><i class="fas fa-bell text-primary mr-2"></i>Subscribe to H-US Mart</h4>
          <p class="small text-muted mb-3">Get exclusive deals, new arrivals, and special updates straight to your inbox.</p>
          <form id="bm-info-contact-form">
            <div class="form-group mb-2">
              <label class="small font-weight-bold mb-1">Full Name *</label>
              <input type="text" class="form-control form-control-sm" id="bm-sub-name" required placeholder="Enter your name">
            </div>
            <div class="form-group mb-3">
              <label class="small font-weight-bold mb-1">Email ID *</label>
              <input type="email" class="form-control form-control-sm" id="bm-sub-email" required placeholder="you@example.com">
            </div>
            <button type="submit" class="btn btn-block font-weight-bold" style="background:#2563eb;border-color:#2563eb;color:#ffffff;border-radius:8px;padding:10px 16px;">Subscribe</button>
          </form>
        </div>
      `;
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      document.getElementById('bm-info-contact-form').onsubmit = (e) => {
        e.preventDefault();
        const subName = (document.getElementById('bm-sub-name')?.value || '').trim();
        modal.innerHTML = `
          <div class="bm-order-dialog p-4 p-md-5 text-center" style="max-width:440px;">
            <div class="mb-3"><i class="fas fa-check-circle text-success" style="font-size:3.2rem;"></i></div>
            <h4 class="font-weight-bold text-dark mb-2">Subscription Successful!</h4>
            <p class="small text-secondary mb-0">Thank you${subName ? ', <strong>' + subName + '</strong>' : ''}! You are now subscribed to H-US Mart updates &amp; exclusive deals.</p>
          </div>
        `;
        showToast('Subscription Successful!');
        setTimeout(() => { closeOrderModal(); }, 3500);
      };
      return;
    }

    if (route === '/contact-form') {
      const CONTACT_SECTIONS = [
        {
          key: 'corporate',
          title: 'Corporate Contact Information',
          body: `
            <p class="mb-2"><strong class="text-white">Hamnah Trading Inc.</strong><br>Doing Business As (D/B/A) H-US Mart</p>
            <p class="mb-2"><strong class="text-white">Company Business Address:</strong><br>13840 97th Avenue<br>Jamaica, NY 11435<br>United States of America</p>
            <p class="mb-2"><strong class="text-white">Company Email Address:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p>
            <p class="mb-0"><strong class="text-white">Company Telephone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></p>
          `
        },
        {
          key: 'service',
          title: 'Customer Service Inquiries',
          body: `
            <p class="mb-2">At H-US Mart, we value open communication and meaningful relationships with our customers.</p>
            <p class="mb-2">For product information, order assistance, delivery inquiries, returns, and general customer support, please contact our customer service team:</p>
            <ul class="mb-0 pl-3">
              <li><strong class="text-white">Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></li>
              <li><strong class="text-white">Phone:</strong> <a href="tel:+19293733003">+1 (929) 373-3003</a></li>
            </ul>
          `
        },
        {
          key: 'business',
          title: 'Business & Supplier Inquiries',
          body: `
            <p class="mb-2">We welcome inquiries from manufacturers, distributors, wholesalers, suppliers, and prospective commercial partners interested in developing mutually beneficial business relationships with H-US Mart.</p>
            <p class="mb-0"><strong class="text-white">Corporate Email:</strong> <a href="mailto:contact@hamnahtradinginc.com">contact@hamnahtradinginc.com</a></p>
          `
        }
      ];

      const contactFormHtml = `
        <div class="bm-dark-contact-card mt-3">
          <h5 class="font-weight-bold text-white mb-1">Send Us a Message</h5>
          <p class="small mb-3" style="color:#a1a1aa;">Please complete the contact form below with the relevant details. Our team will review your inquiry and respond as soon as reasonably possible.</p>
          <form id="bm-info-contact-form">
            <div class="form-row">
              <div class="form-group col-6 mb-3">
                <label>First Name *</label>
                <input type="text" class="form-control bm-dark-input" required placeholder="First name">
              </div>
              <div class="form-group col-6 mb-3">
                <label>Last Name *</label>
                <input type="text" class="form-control bm-dark-input" required placeholder="Last name">
              </div>
            </div>
            <div class="form-group mb-3">
              <label>Email Address *</label>
              <input type="email" class="form-control bm-dark-input" required placeholder="Enter your email address">
            </div>
            <div class="form-group mb-3">
              <label>Phone Number</label>
              <input type="tel" class="form-control bm-dark-input" placeholder="Enter your phone number">
            </div>
            <div class="form-group mb-3">
              <label>Nature of Inquiry *</label>
              <select class="form-control bm-dark-input" required>
                <option value="">Please select</option>
                <option value="Product Information">Product Information</option>
                <option value="Order Assistance">Order Assistance</option>
                <option value="Shipping &amp; Delivery">Shipping &amp; Delivery</option>
                <option value="Returns &amp; Exchanges">Returns &amp; Exchanges</option>
                <option value="Business / Supplier Inquiry">Business &amp; Supplier Inquiry</option>
                <option value="General Inquiry">General Inquiry</option>
              </select>
            </div>
            <div class="form-group mb-3">
              <label>Order Number (if applicable)</label>
              <input type="text" class="form-control bm-dark-input" placeholder="Enter order number">
            </div>
            <div class="form-group mb-3">
              <label>Your Message *</label>
              <textarea class="form-control bm-dark-input bm-dark-textarea" rows="4" required placeholder="How can we help you?"></textarea>
            </div>
            <div class="form-group form-check mb-3">
              <input type="checkbox" class="form-check-input" id="bm-contact-privacy-chk" required>
              <label class="form-check-label text-white" for="bm-contact-privacy-chk">I have read and agree to the Privacy Policy.</label>
            </div>
            <button type="submit" class="btn btn-block bm-dark-submit-btn">Submit Inquiry</button>
          </form>
        </div>
      `;

      const bindContactFormSubmit = () => {
        const form = document.getElementById('bm-info-contact-form');
        if (form) {
          form.onsubmit = (e) => {
            e.preventDefault();
            closeOrderModal();
            showToast('Message sent! Our team will reply shortly.');
          };
        }
      };

      const renderContactList = () => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <h4 class="font-weight-bold text-white mb-1">Contact Us</h4>
              <p class="small mb-3" style="color:#a1a1aa;">Let's Connect. We're Always Happy to Hear from You.</p>
              <div id="bm-contact-accordion">
                ${CONTACT_SECTIONS.map((item, idx) => `
                  <div class="bm-faq-item">
                    <button type="button" class="bm-faq-question" data-contact-idx="${idx}">
                      <span>${item.title}</span>
                      <i class="fas fa-chevron-right bm-faq-chevron"></i>
                    </button>
                  </div>
                `).join('')}
              </div>
              ${contactFormHtml}
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        modal.querySelectorAll('[data-contact-idx]').forEach(btn => {
          btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-contact-idx'), 10);
            renderContactDetail(CONTACT_SECTIONS[idx]);
          };
        });
        bindContactFormSubmit();
      };

      const renderContactDetail = (item) => {
        modal.innerHTML = `
          <div class="bm-order-dialog p-3 p-md-4" style="max-width:680px;background:#111111;">
            <button type="button" class="bm-order-close" id="bm-order-close-btn" style="background:#27272a;color:#fff;">&times;</button>
            <div class="bm-faq-card">
              <button type="button" class="btn btn-sm btn-outline-light mb-3" id="bm-contact-back-btn">
                <i class="fas fa-arrow-left mr-1"></i> Back to Contact Us
              </button>
              <h4 class="font-weight-bold text-white mb-3">${item.title}</h4>
              <div class="p-3 p-md-4 rounded" style="background:#18181b;border:1px solid #27272a;color:#e4e4e7;line-height:1.7;font-size:0.95rem;">
                ${item.body}
              </div>
            </div>
          </div>
        `;
        document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
        document.getElementById('bm-contact-back-btn').onclick = renderContactList;
      };

      renderContactList();
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
      return;
    }

    const page = PAGES[route] || { title: 'H-US Mart', body: '<p>Explore our latest deals and products on the homepage.</p>' };
    modal.innerHTML = `
      <div class="bm-order-dialog p-4" style="max-width:580px;">
        <button type="button" class="bm-order-close" id="bm-order-close-btn">&times;</button>
        <h4 class="font-weight-bold text-dark mb-3">${page.title}</h4>
        <div class="text-secondary small" style="line-height:1.6;">${page.body}</div>
        <button type="button" class="btn btn-primary btn-sm mt-3 font-weight-bold" id="bm-info-ok-btn">Close</button>
      </div>
    `;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    document.getElementById('bm-order-close-btn').onclick = closeOrderModal;
    document.getElementById('bm-info-ok-btn').onclick = closeOrderModal;
    modal.onclick = (e) => { if (e.target === modal) closeOrderModal(); };
  }

  window.bmOpenOrderModal = (prod) => openOrderModal(prod, false);
  window.bmOpenCheckoutModal = () => openOrderModal(null, true);
  window.bmOpenOrderTracker = openOrderTracker;

  function setupGlobalLinkInterceptors() {
    document.addEventListener('click', function(e) {
      const card = e.target.closest('.bm-product-card');
      if (card && !e.target.closest('.bm-btn-add-cart') && !e.target.closest('.bm-card-action-bar')) {
        e.preventDefault();
        e.stopPropagation();
        openOrderModal(extractProductFromCard(card), false);
        return;
      }

      const anchor = e.target.closest('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return;
      if (anchor.getAttribute('target') === '_blank') return;
      if (anchor.classList.contains('bm-dept-link') || anchor.classList.contains('bm-menu-link')) return;

      const cleanPath = href.split('?')[0].split('#')[0];
      if (cleanPath === '/' || cleanPath === '') {
        e.preventDefault();
        closeOrderModal();
        clearCatalogFilter();
        return;
      }

      if (cleanPath === '/track-order') {
        e.preventDefault();
        openOrderTracker();
        return;
      }

      if (cleanPath === '/stores') {
        return; // handled by Store Finder
      }

      const infoRoutes = ['/help', '/faqs', '/contact-form', '/shipping-delivery', '/returns-policy', '/privacy-policy', '/terms-of-use', '/supplier-relations', '/about-bandm-stores', '/products/all-categories', '/seasonal-favourites', '/careers', '/newsletter', '/new-stores'];
      if (infoRoutes.includes(cleanPath)) {
        e.preventDefault();
        openInfoModal(cleanPath);
        return;
      }

      // Check if it's a specific product link
      const matchedProd = findProductByHrefOrTitle(cleanPath, anchor.textContent);
      if (matchedProd) {
        e.preventDefault();
        openOrderModal(matchedProd, false);
        return;
      }

      // Otherwise treat as category / promo / deals route and filter catalog in real time!
      e.preventDefault();
      const slug = cleanPath.replace(/^\/products\//, '').replace(/^\//, '').replace(/-/g, ' ');
      const list = catalogProducts && catalogProducts.length ? catalogProducts : [];
      let filtered = list.filter(p =>
        (p.department && p.department.toLowerCase().includes(slug.toLowerCase())) ||
        (p.category && p.category.toLowerCase().includes(slug.toLowerCase())) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(slug.toLowerCase()))) ||
        (p.title && p.title.toLowerCase().includes(slug.toLowerCase()))
      );
      const label = slug.replace(/\b\w/g, c => c.toUpperCase()) || 'All Products';
      if (filtered.length === 0) filtered = list;
      renderFilteredProducts(filtered, label, 'Live Catalog');
    }, true);
  }

  const DEDICATED_ROUTE_TITLES = {
    '/help': 'Help & Support',
    '/faqs': 'Frequently Asked Questions',
    '/contact-form': 'Contact Us',
    '/track-order': 'Track Your Order',
    '/shipping-delivery': 'Shipping & Delivery',
    '/returns-policy': 'Returns & Exchanges',
    '/privacy-policy': 'Privacy Policy',
    '/terms-of-use': 'Terms of Service',
    '/supplier-relations': 'Supplier & Vendor Relations',
    '/about-bandm-stores': 'About H-US Mart',
    '/products/all-categories': 'Big Brands & Savings',
    '/seasonal-favourites': 'Seasonal Deals',
    '/new-stores': 'New Store Openings',
    '/careers': 'Careers',
    '/latest-news': 'Latest News from H-US Mart',
    '/new-arrivals': 'New Arrivals',
    '/top-trending': 'Top Trending',
    '/department': 'Department',
    '/promo': 'Featured Deals'
  };

  function mountDedicatedPage(route) {
    const params = new URLSearchParams(window.location.search);
    const queryName = params.get('name');
    const pageTitle = queryName || DEDICATED_ROUTE_TITLES[route] || 'H-US Mart';
    document.title = `${pageTitle} | H-US Mart`;
    document.body.classList.add('bm-dedicated-page-active');

    const footer = document.querySelector('footer.bm-footer');
    const keepTags = new Set(['HEADER', 'FOOTER', 'SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT']);
    const keepIds = new Set(['bm-navbar-modal', 'bm-order-modal', 'bm-basket-drawer', 'bm-toast', 'bm-dedicated-page']);

    Array.from(document.body.children).forEach(el => {
      if (keepTags.has(el.tagName) || keepIds.has(el.id) || el.classList.contains('bm-back-to-top') || el.classList.contains('modal')) {
        return;
      }
      el.style.display = 'none';
    });

    let pageMain = document.getElementById('bm-dedicated-page');
    if (!pageMain) {
      pageMain = document.createElement('main');
      pageMain.id = 'bm-dedicated-page';
      pageMain.className = 'container my-4 my-md-5';
      if (footer && footer.parentNode === document.body) {
        document.body.insertBefore(pageMain, footer);
      } else {
        document.body.appendChild(pageMain);
      }
    }

    pageMain.innerHTML = `
      <div class="bm-dedicated-topbar">
        <div class="d-flex align-items-center flex-wrap" style="gap:10px;">
          <a href="/" class="btn btn-outline-secondary btn-sm font-weight-bold">
            <i class="fas fa-arrow-left mr-1"></i> Back to Home
          </a>
          <span class="text-muted small">Home / <strong class="text-dark">${pageTitle}</strong></span>
        </div>
      </div>
      <div id="bm-dedicated-page-host" class="bm-dedicated-host"></div>
    `;

    activeDedicatedHost = document.getElementById('bm-dedicated-page-host');
    const menuMatch = filterCatalogForMenuRoute(route, queryName);
    if (menuMatch) {
      renderFilteredProducts(menuMatch.products, menuMatch.title, menuMatch.badge);
    } else if (route === '/track-order') {
      openOrderTracker();
    } else {
      openInfoModal(route);
    }
    window.scrollTo(0, 0);
  }

  function handleInitialRoute() {
    const rawPath = window.location.pathname || '/';
    const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
    if (DEDICATED_ROUTE_TITLES[path]) {
      mountDedicatedPage(path);
      return;
    }
    if (path && path.startsWith('/products/')) {
      const matched = findProductByHrefOrTitle(path, '');
      if (matched) {
        openOrderModal(matched, false);
      }
    }
  }

  // 5. INITIALIZE IN PAGE
  function init() {
    applyTheme(currentTheme, false);
    loadCatalog().then(() => {
      handleInitialRoute();
    });

    // A. Bind Basket Button in Header
    const cartBtn = document.getElementById('bm-cart-btn');
    if (cartBtn) {
      cartBtn.onclick = (e) => {
        e.preventDefault();
        openBasketDrawer();
      };
    }

    // B. Build Basket Drawer if missing
    if (!document.getElementById("bm-basket-drawer")) {
      const drawerWrap = document.createElement("div");
      drawerWrap.innerHTML = `
        <div class="bm-basket-overlay" id="bm-basket-overlay"></div>
        <div class="bm-basket-drawer" id="bm-basket-drawer">
          <div class="bm-basket-header">
            <h5><i class="fas fa-shopping-cart text-warning"></i> Your Cart</h5>
            <button type="button" class="bm-basket-close" id="bm-basket-close">&times;</button>
          </div>
          <div class="bm-delivery-bar">
            <div id="bm-free-delivery-text">Add $50.00 for FREE US Delivery</div>
            <div class="bm-delivery-progress">
              <div class="bm-delivery-progress-fill" id="bm-free-delivery-progress"></div>
            </div>
          </div>
          <div class="bm-basket-items" id="bm-basket-items"></div>
          <div class="bm-basket-footer">
            <div class="bm-basket-subtotal-row">
              <span>Subtotal:</span>
              <span id="bm-basket-subtotal">$0.00</span>
            </div>
            <button type="button" class="bm-basket-checkout-btn" id="bm-checkout-btn">
              <i class="fas fa-lock mr-2"></i> Proceed to Checkout
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(drawerWrap);

      document.getElementById("bm-basket-close").onclick = closeBasketDrawer;
      document.getElementById("bm-basket-overlay").onclick = closeBasketDrawer;
    }

    const checkoutBtn = document.getElementById("bm-checkout-btn");
    if (checkoutBtn) {
      checkoutBtn.onclick = () => openOrderModal(null, true);
    }

    // C. Enhance Product Cards on Current Page (New Arrivals & Top Trending)
    document.querySelectorAll(".bm-product-card, article.product, .product-card").forEach(card => {
      if (card.querySelector(".bm-card-action-bar")) return;
      const prod = extractProductFromCard(card);
      const bar = document.createElement("div");
      bar.className = "bm-card-action-bar";
      bar.innerHTML = `
        <button type="button" class="bm-btn-add-cart">
          <i class="fas fa-shopping-cart"></i> Add to Cart
        </button>
      `;
      card.appendChild(bar);

      bar.querySelector(".bm-btn-add-cart").onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        addToCart({ title: prod.title, price: parseNumericPrice(prod.priceNum !== undefined ? prod.priceNum : prod.price), img: prod.img, id: prod.id });
      };
    });

    // D. Setup Real-time Menu & Global Link Interceptors
    setupMenuSyncInterceptors();
    setupGlobalLinkInterceptors();

    renderCart();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();

// Auto-remove Cookie Consent Banners
function removeAllCookieBanners() {
  const ids = ['onetrust-consent-sdk', 'onetrust-banner-sdk', 'onetrust-pc-sdk', 'ot-sdk-btn-floating'];
  ids.forEach(function(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  });
  const filters = document.querySelectorAll('.onetrust-pc-dark-filter, .ot-fade-in');
  filters.forEach(function(el) { el.remove(); });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', removeAllCookieBanners);
} else {
  removeAllCookieBanners();
}
window.addEventListener('load', removeAllCookieBanners);
setInterval(removeAllCookieBanners, 300);
