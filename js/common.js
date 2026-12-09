/**
 * common.js
 * Shared code for the inner pages (product, bag, checkout):
 * injects the header and footer so they are written once, then wires up
 * the theme toggle, mobile menu, search, bag/wishlist badges and the
 * "Added to bag" pop-up.
 */

const Site = (() => {
  'use strict';

  /* ---------- Helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
  const formatPrice = n => money.format(n);
  const findProduct = id => PRODUCTS.find(p => p.id === id);
  const categoryName = id => (CATEGORIES.find(c => c.id === id) || {}).name || id;
  const getParam = name => new URLSearchParams(location.search).get(name);
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dateFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  const formatDate = d => dateFmt.format(new Date(d));
  const shortDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  const photoHTML = (src, alt, cls = 'photo') =>
    `<img class="${cls}" src="${src}" alt="${escapeHTML(alt)}" loading="lazy" decoding="async">`;

  /** Image for a bag line: product photo, or the drawn shoe for custom designs. */
  const itemImageHTML = item => {
    const p = findProduct(item.id);
    return p ? photoHTML(p.image, item.name) : createShoeSVG(item.colours, { label: item.name });
  };

  /** Small product card used in the scrolling shelves. */
  const shelfCardHTML = (p, extra = '') => `
    <article class="shelf-card">
      <a class="shelf-card__link" href="product.html?id=${p.id}">
        <span class="shelf-card__img">${photoHTML(p.image, '')}${p.badge ? `<span class="pdp__badge">${p.badge}</span>` : ''}</span>
        <strong>${escapeHTML(p.name)}</strong>
        <span class="shelf-card__meta">${categoryName(p.category)} shoes</span>
        <span class="shelf-card__price">${formatPrice(p.price)}${p.oldPrice ? ` <s>${formatPrice(p.oldPrice)}</s>` : ''}</span>
      </a>${extra}
    </article>`;

  /** Prev/next buttons for any horizontal shelf: <button data-shelf="trackId" data-dir="1">. */
  function initShelves(root = document) {
    $$('[data-shelf]', root).forEach(btn => btn.addEventListener('click', () => {
      const track = document.getElementById(btn.dataset.shelf);
      track.scrollBy({ left: Number(btn.dataset.dir) * track.clientWidth * 0.8, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }));
  }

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
      setTimeout(() => el.remove(), 400);
    }, 2800);
  }

  function bump(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  /** Adds working days, skipping Saturdays and Sundays. */
  function addWorkingDays(date, days) {
    const d = new Date(date);
    let added = 0;
    while (added < days) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) added++;
    }
    return d;
  }

  /** "Wed 3 Dec" or "Wed 3 Dec – Fri 5 Dec" for a delivery method. */
  function deliveryWindow(method, from = new Date()) {
    const start = addWorkingDays(from, method.minDays);
    const end = addWorkingDays(from, method.maxDays);
    return method.minDays === method.maxDays ? shortDate.format(start) : `${shortDate.format(start)} – ${shortDate.format(end)}`;
  }

  /* ---------- Shell markup ---------- */
  const ICON = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    moon: '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    sun: '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.3 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.7 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m7.5 12.5 3 3 6-6.5" stroke="#fff" fill="none"/></svg>'
  };

  const NAV = [
    { key: 'home', href: 'index.html', label: 'Home' },
    { key: 'shop', href: 'index.html#shop', label: 'Shop' },
    { key: 'deals', href: 'index.html#deals', label: 'Deals' },
    { key: 'bag', href: 'cart.html', label: 'Bag' }
  ];

  const headerHTML = active => `
    <a class="skip-link" href="#main">Skip to main content</a>
    <div class="announce" role="note">Free UK delivery on orders over ${formatPrice(FREE_SHIPPING_THRESHOLD)} &nbsp;·&nbsp; 30-day free returns</div>
    <header class="header" id="header">
      <div class="container header__inner">
        <a class="logo" href="index.html" aria-label="Mussa Shoes home">Mussa<span> Shoes</span></a>
        <nav class="nav" id="nav" aria-label="Main navigation">
          <ul>${NAV.map(n => `<li><a href="${n.href}" class="nav__link${n.key === active ? ' is-active' : ''}"${n.key === active ? ' aria-current="page"' : ''}>${n.label}</a></li>`).join('')}</ul>
        </nav>
        <div class="header__actions">
          <form class="search" id="searchForm" role="search" action="index.html">
            ${ICON.search}
            <label for="search" class="sr-only">Search shoes</label>
            <input type="search" id="search" name="q" placeholder="Search shoes…" autocomplete="off">
          </form>
          <button class="icon-btn" id="themeToggle" aria-label="Switch to dark mode">${ICON.moon}${ICON.sun}</button>
          <a class="icon-btn" href="cart.html#favourites" id="wishlistBtn" aria-label="Favourites">${ICON.heart}<span class="badge" id="wishCount" hidden>0</span></a>
          <a class="icon-btn" href="cart.html" id="cartBtn" aria-label="Bag">${ICON.bag}<span class="badge" id="cartCount" hidden>0</span></a>
          <button class="icon-btn menu-toggle" id="menuToggle" aria-label="Open menu" aria-controls="nav" aria-expanded="false"><span></span><span></span><span></span></button>
        </div>
      </div>
    </header>`;

  const footerHTML = () => `
    <footer class="footer">
      <div class="container footer__grid">
        <div>
          <a class="logo" href="index.html">Mussa<span> Shoes</span></a>
          <p class="footer__about">Performance and lifestyle shoes designed for every step. A Web Innovations student project.</p>
        </div>
        <div>
          <h3>Shop</h3>
          <ul>${CATEGORIES.map(c => `<li><a href="index.html?category=${c.id}#shop">${c.name}</a></li>`).join('')}</ul>
        </div>
        <div>
          <h3>Your order</h3>
          <ul>
            <li><a href="cart.html">Bag</a></li>
            <li><a href="cart.html#favourites">Favourites</a></li>
            <li><a href="checkout.html">Checkout</a></li>
          </ul>
        </div>
        <div>
          <h3>Help</h3>
          <ul>
            <li>Free delivery over ${formatPrice(FREE_SHIPPING_THRESHOLD)}</li>
            <li>Free 30-day returns</li>
            <li>Secure checkout</li>
          </ul>
        </div>
      </div>
      <div class="container footer__bottom"><p>&copy; <span id="year"></span> Mussa Shoes. All rights reserved.</p></div>
    </footer>`;

  // Nike-style "Added to bag" pop-up under the header
  const addedHTML = () => `
    <div class="added" id="addedPanel" role="dialog" aria-modal="false" aria-labelledby="addedTitle" hidden tabindex="-1">
      <div class="added__head">
        <h2 id="addedTitle">${ICON.check} Added to bag</h2>
        <button class="icon-btn" id="addedClose" aria-label="Close">${ICON.close}</button>
      </div>
      <div class="added__item" id="addedItem"></div>
      <div class="added__actions">
        <a class="pill-btn pill-btn--outline" href="cart.html" id="addedViewBag">View bag</a>
        <a class="pill-btn" href="checkout.html">Checkout</a>
      </div>
    </div>
    <div class="toasts" id="toasts" aria-live="polite"></div>`;

  function renderShell(active) {
    const header = $('#site-header');
    const footer = $('#site-footer');
    if (header) header.outerHTML = headerHTML(active);
    if (footer) footer.outerHTML = footerHTML();
    document.body.insertAdjacentHTML('beforeend', addedHTML());
  }

  /* ---------- Behaviour ---------- */
  function initTheme() {
    const btn = $('#themeToggle');
    const apply = theme => {
      document.documentElement.dataset.theme = theme;
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    };
    const saved = storage.get('stridelab-theme', null);
    apply(saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(next);
      storage.set('stridelab-theme', next);
    });
  }

  function initHeader() {
    const header = $('#header');
    const nav = $('#nav');
    const toggle = $('#menuToggle');
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    toggle.addEventListener('click', () => {
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });

    // Search goes to the shop on the home page, e.g. index.html?q=trail#shop
    $('#searchForm').addEventListener('submit', e => {
      e.preventDefault();
      const q = $('#search').value.trim();
      location.href = q ? `index.html?q=${encodeURIComponent(q)}#shop` : 'index.html#shop';
    });
  }

  function initBadges() {
    Cart.subscribe(({ count }) => {
      const badge = $('#cartCount');
      if (badge.textContent !== String(count)) bump(badge);
      badge.textContent = count;
      badge.hidden = count === 0;
      $('#cartBtn').setAttribute('aria-label', count ? `Bag, ${count} item${count === 1 ? '' : 's'}` : 'Bag');
    });
    Wishlist.subscribe(({ count }) => {
      const badge = $('#wishCount');
      badge.textContent = count;
      badge.hidden = count === 0;
    });
  }

  /* ---------- "Added to bag" pop-up ---------- */
  let addedTimer = null;
  function closeAdded() {
    const panel = $('#addedPanel');
    panel.classList.remove('is-open');
    clearTimeout(addedTimer);
    setTimeout(() => { panel.hidden = true; }, 250);
  }

  function showAddedToBag(item) {
    const panel = $('#addedPanel');
    const p = findProduct(item.id);
    $('#addedItem').innerHTML = `
      <div class="added__img">${itemImageHTML(item)}</div>
      <div>
        <strong>${escapeHTML(item.name)}</strong>
        <span>${escapeHTML(p ? categoryName(p.category) + ' shoes' : 'Custom design')}</span>
        <span>${escapeHTML(item.colourName || '')}</span>
        <span>Size UK ${item.size}</span>
        <strong class="added__price">${formatPrice(item.price)}</strong>
      </div>`;
    $('#addedViewBag').textContent = `View bag (${Cart.getState().count})`;
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-open'));
    panel.focus({ preventScroll: true });
    clearTimeout(addedTimer);
    addedTimer = setTimeout(closeAdded, 7000);
  }

  function initAdded() {
    const panel = $('#addedPanel');
    $('#addedClose').addEventListener('click', closeAdded);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) closeAdded(); });
    document.addEventListener('click', e => {
      if (!panel.hidden && !panel.contains(e.target) && !e.target.closest('[data-keeps-added]')) closeAdded();
    });
    // Keep it open while the shopper is reading it
    panel.addEventListener('pointerenter', () => clearTimeout(addedTimer));
    panel.addEventListener('pointerleave', () => { addedTimer = setTimeout(closeAdded, 3000); });
  }

  function init(active) {
    renderShell(active);
    initTheme();
    initHeader();
    initBadges();
    initAdded();
    initShelves();
    $('#year').textContent = new Date().getFullYear();
  }

  return {
    $, $$, formatPrice, formatDate, shortDate, findProduct, categoryName, getParam, photoHTML, itemImageHTML,
    starsHTML, shelfCardHTML, toast, bump, addWorkingDays, deliveryWindow, prefersReducedMotion, init, showAddedToBag
  };
})();
