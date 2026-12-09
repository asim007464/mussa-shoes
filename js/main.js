/**
 * main.js
 * Wires up the landing page: theme, navigation, hero customiser,
 * product catalogue (filter / sort / search), quick view, cart drawer,
 * countdown, testimonial slider, newsletter and scroll animations.
 */

(() => {
  'use strict';

  /* ---------- Helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
  const formatPrice = n => money.format(n);
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const findProduct = id => PRODUCTS.find(p => p.id === id);
  const categoryName = id => (CATEGORIES.find(c => c.id === id) || {}).name || id;
  // Real product photo; alt text describes the shoe for screen readers
  const photoHTML = (src, alt, cls = 'photo') =>
    `<img class="${cls}" src="${src}" alt="${escapeHTML(alt)}" loading="lazy" decoding="async">`;

  function starsHTML(rating) {
    const full = Math.round(rating);
    return `<span class="stars" aria-label="Rated ${rating} out of 5">` +
      `<span aria-hidden="true">${'★'.repeat(full)}<span class="stars__off">${'★'.repeat(5 - full)}</span></span></span>`;
  }

  function toast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.textContent = message;
    $('#toasts').appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    setTimeout(() => {
      el.classList.remove('is-visible');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 600); // fallback if no transition runs
    }, 2800);
  }

  /** Briefly pulses an element, e.g. a badge when its count changes. */
  function bump(el) {
    el.classList.remove('bump');
    void el.offsetWidth; // restart the animation
    el.classList.add('bump');
  }

  /* ---------- Shared UI state ---------- */
  const state = {
    category: 'all',   // 'all' | category id | 'wishlist'
    sort: 'featured',
    query: '',
    colourway: {},     // productId -> selected colourway index
    quickView: { productId: null, size: null, qty: 1 }
  };

  /* =========================================================
     Theme
     ========================================================= */
  function initTheme() {
    const btn = $('#themeToggle');
    const saved = storage.get('stridelab-theme', null);
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (systemDark ? 'dark' : 'light'));

    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      storage.set('stridelab-theme', next);
    });

    function applyTheme(theme) {
      document.documentElement.dataset.theme = theme;
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }

  /* =========================================================
     Header and navigation
     ========================================================= */
  function initHeader() {
    const header = $('#header');
    const nav = $('#nav');
    const toggle = $('#menuToggle');

    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const setMenu = open => {
      nav.classList.toggle('is-open', open);
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
    $$('.nav__link').forEach(link => link.addEventListener('click', () => setMenu(false)));

    // Highlight the nav link for the section currently on screen
    const links = $$('.nav__link');
    const sections = links.map(l => $(l.getAttribute('href'))).filter(Boolean);
    const spy = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => spy.observe(s));
  }

  /* =========================================================
     Hero: rotating word, stat counters, 3D tilt, customiser
     ========================================================= */
  function initRotatingWord() {
    const el = $('#rotatingWord');
    const words = ['comfort', 'speed', 'style', 'adventure'];
    let i = 0;
    if (prefersReducedMotion) return;
    setInterval(() => {
      el.classList.add('is-out');
      setTimeout(() => {
        i = (i + 1) % words.length;
        el.textContent = words[i];
        el.classList.remove('is-out');
      }, 300);
    }, 2600);
  }

  function initCounters() {
    const counters = $$('[data-count]');
    const animate = el => {
      const target = parseFloat(el.dataset.count);
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      if (prefersReducedMotion) { el.textContent = target.toFixed(decimals); return; }
      const duration = 1400;
      const start = performance.now();
      const tick = now => {
        const t = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
        el.textContent = (target * eased).toFixed(decimals);
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { animate(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(c => io.observe(c));
  }

  function initTilt() {
    const area = $('.hero__visual');
    const stage = $('#shoeStage');
    if (prefersReducedMotion || !window.matchMedia('(pointer: fine)').matches) return;

    let frame = null;
    area.addEventListener('pointermove', e => {
      const rect = area.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        stage.style.transform = `perspective(900px) rotateY(${x * 18}deg) rotateX(${-y * 12}deg)`;
      });
    });
    area.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      stage.style.transform = '';
    });
  }

  function initCustomiser() {
    const custom = { upper: '#ff5a36', accent: '#121212', sole: '#ffffff', laces: '#ffffff' };
    let activePart = 'upper';

    const shoeHost = $('#heroShoe');
    shoeHost.innerHTML = createShoeSVG(custom, { label: 'Your custom sneaker' });
    const svg = $('svg', shoeHost);
    const swatchHost = $('#swatches');
    const blob = $('#heroBlob');
    const sizeSelect = $('#customSize');

    SIZES.forEach(s => sizeSelect.insertAdjacentHTML('beforeend', `<option value="${s}">UK ${s}</option>`));
    $('#customPrice').textContent = formatPrice(CUSTOM_PRICE);

    function renderSwatches() {
      swatchHost.innerHTML = CUSTOM_PALETTE.map(c => {
        const selected = custom[activePart].toLowerCase() === c.hex.toLowerCase();
        return `<button type="button" class="swatch${selected ? ' is-selected' : ''}" role="radio"
          aria-checked="${selected}" aria-label="${c.name}" title="${c.name}"
          style="--swatch:${c.hex}" data-hex="${c.hex}"></button>`;
      }).join('');
    }

    function update() {
      recolourShoe(svg, custom);
      blob.style.setProperty('--blob', custom.upper);
      renderSwatches();
    }

    $$('.customiser__tabs .tab').forEach(tab => {
      tab.addEventListener('click', () => {
        activePart = tab.dataset.part;
        $$('.customiser__tabs .tab').forEach(t => {
          const on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', String(on));
        });
        renderSwatches();
      });
    });

    swatchHost.addEventListener('click', e => {
      const btn = e.target.closest('.swatch');
      if (!btn) return;
      custom[activePart] = btn.dataset.hex;
      update();
    });

    // Arrow keys move between swatches (radio-group keyboard pattern)
    swatchHost.addEventListener('keydown', e => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const buttons = $$('.swatch', swatchHost);
      const idx = buttons.indexOf(document.activeElement);
      const dir = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
      const next = buttons[(idx + dir + buttons.length) % buttons.length];
      next.focus();
      next.click();
      $$('.swatch', swatchHost)[buttons.indexOf(next)].focus();
    });

    $('#randomise').addEventListener('click', () => {
      const pick = () => CUSTOM_PALETTE[Math.floor(Math.random() * CUSTOM_PALETTE.length)].hex;
      let upper = pick(), accent = pick();
      while (accent === upper) accent = pick(); // keep the accent visible against the upper
      Object.assign(custom, { upper, accent, sole: pick(), laces: pick() });
      update();
    });

    $('#addCustom').addEventListener('click', () => {
      const size = sizeSelect.value;
      if (!size) {
        sizeSelect.focus();
        sizeSelect.classList.add('is-invalid');
        toast('Please choose a size first', 'error');
        return;
      }
      sizeSelect.classList.remove('is-invalid');
      Cart.add({
        id: 'custom', name: 'StrideLab Custom', price: CUSTOM_PRICE,
        size: Number(size), colours: { ...custom }, colourName: 'Your design'
      });
      toast('Your custom pair was added to your bag');
    });
    sizeSelect.addEventListener('change', () => sizeSelect.classList.remove('is-invalid'));

    update();
  }

  /* =========================================================
     Categories
     ========================================================= */
  function renderCategories() {
    $('#categoryGrid').innerHTML = CATEGORIES.map(cat => {
      const count = PRODUCTS.filter(p => p.category === cat.id).length;
      return `
        <button type="button" class="category reveal" data-category="${cat.id}" style="--tint:${cat.tint}">
          <span class="category__img">${photoHTML(cat.image, '')}</span>
          <span class="category__count">${count} styles</span>
          <span class="category__text">
            <strong>${cat.name}</strong>
            <span>${cat.tagline}</span>
            <small>Shop now</small>
          </span>
          <span class="category__arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </span>
        </button>`;
    }).join('');

    $('#categoryGrid').addEventListener('click', e => {
      const card = e.target.closest('[data-category]');
      if (card) goToShop(card.dataset.category);
    });
  }

  function goToShop(category) {
    state.category = category;
    renderChips();
    renderProducts();
    $('#shop').scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }

  /* =========================================================
     Product catalogue
     ========================================================= */
  function renderChips() {
    const options = [{ id: 'all', name: 'All' }, ...CATEGORIES, { id: 'wishlist', name: '♥ Wishlist' }];
    $('#filterChips').innerHTML = options.map(o => `
      <button type="button" class="chip${state.category === o.id ? ' is-active' : ''}"
        aria-pressed="${state.category === o.id}" data-filter="${o.id}">${o.name}</button>`).join('');
  }

  function getVisibleProducts() {
    const q = state.query.trim().toLowerCase();
    const list = PRODUCTS.filter(p => {
      if (state.category === 'wishlist' && !Wishlist.has(p.id)) return false;
      if (!['all', 'wishlist'].includes(state.category) && p.category !== state.category) return false;
      if (!q) return true;
      const haystack = [p.name, p.category, p.description, ...p.colourways.map(c => c.name)].join(' ').toLowerCase();
      return q.split(/\s+/).every(term => haystack.includes(term));
    });

    const sorters = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
      name: (a, b) => a.name.localeCompare(b.name)
    };
    return sorters[state.sort] ? [...list].sort(sorters[state.sort]) : list;
  }

  function productCardHTML(p) {
    const cwIndex = state.colourway[p.id] || 0;
    const wished = Wishlist.has(p.id);
    const badgeClass = p.badge === 'Sale' ? 'badge-tag--sale' : '';
    return `
      <article class="product-card" data-id="${p.id}">
        <div class="product-card__media">
          ${p.badge ? `<span class="badge-tag ${badgeClass}">${p.badge}</span>` : ''}
          <button type="button" class="wish-btn${wished ? ' is-active' : ''}" data-action="wish"
            aria-pressed="${wished}" aria-label="${wished ? 'Remove from' : 'Add to'} wishlist: ${p.name}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.3 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.7 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z"/></svg>
          </button>
          <button type="button" class="product-card__img" data-action="view" aria-label="Quick view ${p.name}">
            ${photoHTML(p.image, p.name)}
          </button>
        </div>
        <div class="product-card__body">
          <div class="product-card__meta">
            <span>${categoryName(p.category)}</span>
            <span class="dots" role="group" aria-label="Colourways">
              ${p.colourways.map((c, i) => `
                <button type="button" class="dot${i === cwIndex ? ' is-active' : ''}" data-action="colourway" data-index="${i}"
                  style="--dot:${c.colours.upper}" aria-label="${c.name}" aria-pressed="${i === cwIndex}"></button>`).join('')}
            </span>
          </div>
          <h3 class="product-card__name"><a href="product.html?id=${p.id}">${p.name}</a></h3>
          <div class="rating">${starsHTML(p.rating)}<span class="rating__count">(${p.reviews})</span></div>
          <div class="product-card__foot">
            <div class="price-row">
              <strong>${formatPrice(p.price)}</strong>
              ${p.oldPrice ? `<s>${formatPrice(p.oldPrice)}</s>` : ''}
            </div>
            <button type="button" class="btn btn--dark btn--sm" data-action="view">Choose size</button>
          </div>
        </div>
      </article>`;
  }

  function renderProducts() {
    const list = getVisibleProducts();
    const grid = $('#productGrid');
    grid.innerHTML = list.map(productCardHTML).join('');
    $('#emptyState').hidden = list.length > 0;
    $('#emptyState p').textContent = state.category === 'wishlist' && !state.query
      ? 'Your wishlist is empty. Tap the heart on any shoe to save it.'
      : 'No shoes match your search.';
    $('#resultCount').textContent = `Showing ${list.length} of ${PRODUCTS.length} shoes`;
  }

  function initCatalogue() {
    // Inner pages link here with ?q=search or ?category=running|wishlist
    const params = new URLSearchParams(location.search);
    const validCategories = ['all', 'wishlist', ...CATEGORIES.map(c => c.id)];
    if (validCategories.includes(params.get('category'))) state.category = params.get('category');
    if (params.get('q')) {
      state.query = params.get('q').slice(0, 60);
      $('#search').value = state.query;
    }
    renderChips();
    renderProducts();

    $('#filterChips').addEventListener('click', e => {
      const chip = e.target.closest('[data-filter]');
      if (!chip) return;
      state.category = chip.dataset.filter;
      renderChips();
      renderProducts();
    });

    $('#sortSelect').addEventListener('change', e => {
      state.sort = e.target.value;
      renderProducts();
    });

    // Debounced live search from the header
    let searchTimer;
    $('#search').addEventListener('input', e => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = e.target.value;
        renderProducts();
      }, 200);
    });
    $('#search').addEventListener('keydown', e => {
      if (e.key === 'Enter') $('#shop').scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });

    $('#clearFilters').addEventListener('click', () => {
      state.category = 'all';
      state.query = '';
      $('#search').value = '';
      renderChips();
      renderProducts();
    });

    // Event delegation: one listener handles every card
    $('#productGrid').addEventListener('click', e => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const id = actionEl.closest('.product-card').dataset.id;
      const product = findProduct(id);

      switch (actionEl.dataset.action) {
        case 'wish': {
          const added = Wishlist.toggle(id);
          toast(added ? `${product.name} saved to wishlist` : `${product.name} removed from wishlist`);
          if (state.category === 'wishlist') renderProducts();
          else {
            actionEl.classList.toggle('is-active', added);
            actionEl.setAttribute('aria-pressed', String(added));
            actionEl.setAttribute('aria-label', `${added ? 'Remove from' : 'Add to'} wishlist: ${product.name}`);
          }
          break;
        }
        case 'colourway': {
          const index = Number(actionEl.dataset.index);
          state.colourway[id] = index;
          const card = actionEl.closest('.product-card');
          // Cards show a photo now; the chosen colourway carries into quick view and the bag
          toast(`${product.name}: ${product.colourways[index].name} selected`, 'info');
          $$('.dot', card).forEach((d, i) => {
            d.classList.toggle('is-active', i === index);
            d.setAttribute('aria-pressed', String(i === index));
          });
          break;
        }
        case 'view':
          openQuickView(id);
          break;
      }
    });

    $$('[data-filter-link]').forEach(link => link.addEventListener('click', e => {
      e.preventDefault();
      goToShop(link.dataset.filterLink);
    }));

    $('#wishlistBtn').addEventListener('click', () => goToShop('wishlist'));

    Wishlist.subscribe(({ count }) => {
      const badge = $('#wishCount');
      if (badge.textContent !== String(count)) bump(badge);
      badge.textContent = count;
      badge.hidden = count === 0;
    });
  }

  /* =========================================================
     Quick view modal
     ========================================================= */
  const dialog = $('#quickView');

  function openQuickView(id) {
    const p = findProduct(id);
    state.quickView = { productId: id, size: null, qty: 1 };
    $('#qvCategory').textContent = categoryName(p.category);
    $('#qvName').textContent = p.name;
    $('#qvRating').innerHTML = `${starsHTML(p.rating)}<span class="rating__count">${p.rating} · ${p.reviews} reviews</span>`;
    $('#qvPrice').innerHTML = `<strong>${formatPrice(p.price)}</strong>${p.oldPrice ? `<s>${formatPrice(p.oldPrice)}</s>` : ''}`;
    $('#qvDesc').textContent = p.description;
    $('#qvDetails').href = `product.html?id=${p.id}`;
    $('#qvQty').textContent = '1';
    $('#qvSizeError').textContent = '';
    renderQuickViewColour();
    renderQuickViewSizes();

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.body.classList.add('no-scroll');
  }

  function renderQuickViewColour() {
    const p = findProduct(state.quickView.productId);
    const index = state.colourway[p.id] || 0;
    const cw = p.colourways[index];
    if (!$('#qvVisual img') || $('#qvVisual img').getAttribute('src') !== p.image) {
      $('#qvVisual').innerHTML = photoHTML(p.image, p.name);
    }
    $('#qvColourName').textContent = cw.name;
    $('#qvColourways').innerHTML = p.colourways.map((c, i) => `
      <button type="button" class="colourway${i === index ? ' is-active' : ''}" data-index="${i}"
        aria-pressed="${i === index}" aria-label="${c.name}" title="${c.name}"
        style="--c1:${c.colours.upper};--c2:${c.colours.accent}"></button>`).join('');
  }

  function renderQuickViewSizes() {
    const p = findProduct(state.quickView.productId);
    $('#qvSizes').innerHTML = SIZES.map(s => {
      const out = p.soldOut.includes(s);
      const selected = state.quickView.size === s;
      return `<button type="button" class="size${selected ? ' is-selected' : ''}" role="radio"
        aria-checked="${selected}" data-size="${s}" ${out ? 'disabled aria-label="UK ' + s + ', sold out"' : ''}>${s}</button>`;
    }).join('');
  }

  function closeQuickView() {
    if (dialog.open) dialog.close();
    document.body.classList.remove('no-scroll');
  }

  function initQuickView() {
    $('#closeQuickView').addEventListener('click', closeQuickView);
    dialog.addEventListener('close', () => document.body.classList.remove('no-scroll'));
    // Clicking the backdrop (outside the modal box) closes it
    dialog.addEventListener('click', e => { if (e.target === dialog) closeQuickView(); });

    $('#qvColourways').addEventListener('click', e => {
      const btn = e.target.closest('.colourway');
      if (!btn) return;
      const id = state.quickView.productId;
      state.colourway[id] = Number(btn.dataset.index);
      renderQuickViewColour();
      renderProducts(); // keep the card behind the modal in sync
    });

    $('#qvSizes').addEventListener('click', e => {
      const btn = e.target.closest('.size');
      if (!btn || btn.disabled) return;
      state.quickView.size = Number(btn.dataset.size);
      $('#qvSizeError').textContent = '';
      renderQuickViewSizes();
    });

    const setQty = q => {
      state.quickView.qty = Math.max(1, Math.min(MAX_QTY, q));
      $('#qvQty').textContent = state.quickView.qty;
    };
    $('#qvMinus').addEventListener('click', () => setQty(state.quickView.qty - 1));
    $('#qvPlus').addEventListener('click', () => setQty(state.quickView.qty + 1));

    $('#qvAdd').addEventListener('click', () => {
      const { productId, size, qty } = state.quickView;
      if (!size) {
        $('#qvSizeError').textContent = 'Please select a size.';
        const first = $('#qvSizes .size:not([disabled])');
        if (first) first.focus();
        return;
      }
      const p = findProduct(productId);
      const cw = p.colourways[state.colourway[p.id] || 0];
      Cart.add({ id: p.id, name: p.name, price: p.price, size, colours: cw.colours, colourName: cw.name }, qty);
      closeQuickView();
      toast(`${p.name} (UK ${size}) added to your bag`);
    });
  }

  /* =========================================================
     Cart drawer
     ========================================================= */
  function initCart() {
    const drawer = $('#cartDrawer');
    const overlay = $('#overlay');
    const cartBtn = $('#cartBtn');
    let lastFocus = null;

    const open = () => {
      lastFocus = document.activeElement;
      overlay.hidden = false;
      requestAnimationFrame(() => {
        overlay.classList.add('is-visible');
        drawer.classList.add('is-open');
      });
      drawer.setAttribute('aria-hidden', 'false');
      cartBtn.setAttribute('aria-expanded', 'true');
      document.body.classList.add('no-scroll');
      drawer.focus();
    };
    const close = () => {
      overlay.classList.remove('is-visible');
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      cartBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('no-scroll');
      setTimeout(() => { overlay.hidden = true; }, 300);
      if (lastFocus) lastFocus.focus();
    };

    cartBtn.addEventListener('click', open);
    $('#closeCart').addEventListener('click', close);
    overlay.addEventListener('click', close);
    $('#startShopping').addEventListener('click', close);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) close();
    });

    $('#checkoutBtn').addEventListener('click', () => { location.href = 'checkout.html'; });

    $('#cartItems').addEventListener('click', e => {
      const btn = e.target.closest('[data-cart]');
      if (!btn) return;
      const key = btn.closest('[data-key]').dataset.key;
      const item = Cart.getState().items.find(i => i.key === key);
      if (!item) return;
      if (btn.dataset.cart === 'inc') Cart.setQty(key, item.qty + 1);
      if (btn.dataset.cart === 'dec') Cart.setQty(key, item.qty - 1);
      if (btn.dataset.cart === 'remove') {
        Cart.remove(key);
        toast(`${item.name} removed`, 'info');
      }
    });

    Cart.subscribe(({ items, count, subtotal }) => {
      const badge = $('#cartCount');
      if (badge.textContent !== String(count)) bump(badge);
      badge.textContent = count;
      badge.hidden = count === 0;
      $('#drawerCount').textContent = count ? `(${count})` : '';
      $('#cartSubtotal').textContent = formatPrice(subtotal);
      $('#cartEmpty').hidden = items.length > 0;
      $('.drawer__foot').hidden = items.length === 0;
      $('#checkoutBtn').disabled = items.length === 0;

      const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
      $('#shippingMsg').innerHTML = remaining > 0
        ? `Spend <strong>${formatPrice(remaining)}</strong> more for free delivery`
        : 'You have unlocked <strong>free delivery</strong>';
      $('#shippingFill').style.width = `${Math.min(subtotal / FREE_SHIPPING_THRESHOLD, 1) * 100}%`;

      $('#cartItems').innerHTML = items.map(item => `
        <li class="cart-item" data-key="${escapeHTML(item.key)}">
          <div class="cart-item__img">${findProduct(item.id)
            ? photoHTML(findProduct(item.id).image, item.name)
            : createShoeSVG(item.colours, { label: item.name })}</div>
          <div class="cart-item__info">
            <strong>${escapeHTML(item.name)}</strong>
            <span>${escapeHTML(item.colourName || '')} · UK ${item.size}</span>
            <div class="qty qty--sm">
              <button type="button" data-cart="dec" aria-label="Decrease quantity of ${escapeHTML(item.name)}">−</button>
              <span>${item.qty}</span>
              <button type="button" data-cart="inc" aria-label="Increase quantity of ${escapeHTML(item.name)}" ${item.qty >= MAX_QTY ? 'disabled' : ''}>+</button>
            </div>
          </div>
          <div class="cart-item__side">
            <strong>${formatPrice(item.price * item.qty)}</strong>
            <button type="button" class="link-btn" data-cart="remove">Remove</button>
          </div>
        </li>`).join('');
    });
  }

  /* =========================================================
     Deal countdown
     ========================================================= */
  function initDeal() {
    const summit = findProduct('summit');
    $('#dealShoe').innerHTML = photoHTML(summit.image, 'Summit Trek hiking boots');
    $('#dealBtn').addEventListener('click', () => openQuickView('summit'));

    // The deal ends at midnight at the end of this coming Sunday
    const nextSundayMidnight = () => {
      const d = new Date();
      d.setHours(24, 0, 0, 0);
      while (d.getDay() !== 1) d.setDate(d.getDate() + 1); // Monday 00:00 = end of Sunday
      return d;
    };
    let target = nextSundayMidnight();
    const units = {
      days: $('[data-unit="days"]'), hours: $('[data-unit="hours"]'),
      minutes: $('[data-unit="minutes"]'), seconds: $('[data-unit="seconds"]')
    };
    const pad = n => String(n).padStart(2, '0');

    const tick = () => {
      let diff = target - Date.now();
      if (diff <= 0) { target = nextSundayMidnight(); diff = target - Date.now(); }
      const s = Math.floor(diff / 1000);
      units.days.textContent = pad(Math.floor(s / 86400));
      units.hours.textContent = pad(Math.floor((s % 86400) / 3600));
      units.minutes.textContent = pad(Math.floor((s % 3600) / 60));
      units.seconds.textContent = pad(s % 60);
    };
    tick();
    setInterval(tick, 1000);
  }

  /* =========================================================
     Testimonial slider
     ========================================================= */
  function initSlider() {
    const track = $('#sliderTrack');
    const dots = $('#sliderDots');
    let index = 0;
    let timer = null;

    track.innerHTML = TESTIMONIALS.map((t, i) => `
      <figure class="testimonial" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${TESTIMONIALS.length}">
        ${starsHTML(t.rating)}
        <blockquote>&ldquo;${t.text}&rdquo;</blockquote>
        <figcaption>
          <span class="avatar" aria-hidden="true">${t.name.charAt(0)}</span>
          <span><strong>${t.name}</strong><small>${t.role}</small></span>
        </figcaption>
      </figure>`).join('');
    dots.innerHTML = TESTIMONIALS.map((_, i) =>
      `<button type="button" class="slider__dot" data-index="${i}" aria-label="Show review ${i + 1}"></button>`).join('');

    const go = i => {
      index = (i + TESTIMONIALS.length) % TESTIMONIALS.length;
      track.style.transform = `translateX(-${index * 100}%)`;
      $$('.testimonial', track).forEach((slide, n) => slide.setAttribute('aria-hidden', String(n !== index)));
      $$('.slider__dot', dots).forEach((d, n) => {
        d.classList.toggle('is-active', n === index);
        d.setAttribute('aria-current', n === index ? 'true' : 'false');
      });
    };
    const start = () => { if (!prefersReducedMotion) { stop(); timer = setInterval(() => go(index + 1), 6000); } };
    const stop = () => clearInterval(timer);

    $('#prevSlide').addEventListener('click', () => { go(index - 1); start(); });
    $('#nextSlide').addEventListener('click', () => { go(index + 1); start(); });
    dots.addEventListener('click', e => {
      const d = e.target.closest('.slider__dot');
      if (d) { go(Number(d.dataset.index)); start(); }
    });

    // Swipe support on touch screens
    let startX = null;
    track.addEventListener('pointerdown', e => { startX = e.clientX; });
    track.addEventListener('pointerup', e => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 50) { go(index + (dx < 0 ? 1 : -1)); start(); }
      startX = null;
    });

    const slider = $('#slider');
    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', start);

    go(0);
    start();
  }

  /* =========================================================
     Newsletter
     ========================================================= */
  function initNewsletter() {
    const form = $('#newsletterForm');
    const input = $('#email');
    const msg = $('#formMsg');
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    form.addEventListener('submit', e => {
      e.preventDefault();
      const value = input.value.trim();
      const valid = EMAIL_RE.test(value);
      input.classList.toggle('is-invalid', !valid);
      input.setAttribute('aria-invalid', String(!valid));
      msg.className = `form-msg ${valid ? 'is-success' : 'is-error'}`;
      msg.textContent = valid
        ? 'Thanks for subscribing! Your 10% code is STRIDE10.'
        : 'Please enter a valid email address.';
      if (valid) form.reset();
    });
  }

  /* =========================================================
     Scroll reveal
     ========================================================= */
  function initReveal() {
    const items = $$('.reveal');
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    items.forEach(el => io.observe(el));
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initHeader();
    initRotatingWord();
    initCounters();
    initTilt();
    initCustomiser();
    renderCategories();
    initCatalogue();
    initQuickView();
    initCart();
    initDeal();
    initSlider();
    initNewsletter();
    initReveal(); // last, so dynamically rendered .reveal elements are included
    $('#year').textContent = new Date().getFullYear();
  });
})();
