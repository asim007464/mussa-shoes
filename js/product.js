/**
 * product.js
 * Product details page (layout inspired by big sports retailers):
 * reads ?id= from the URL, then renders a gallery with a thumbnail strip,
 * arrows, swipe and keyboard support, colour tiles, a validated size grid,
 * "Add to bag" with a pop-up, favourites, accordions, reviews with a
 * validated review form, related products and recently viewed shoes.
 */

(() => {
  'use strict';
  const { $, $$, formatPrice, formatDate, findProduct, categoryName, photoHTML, starsHTML, getParam, toast } = Site;

  /* ---------- Static content ---------- */
  const SPECS = {
    running:    { Weight: '240 g (UK 8)', 'Heel-to-toe drop': '8 mm', Upper: 'Engineered knit mesh', Midsole: 'Responsive EVA foam', Outsole: 'Blown rubber', 'Best for': 'Road running, gym' },
    lifestyle:  { Weight: '380 g (UK 8)', 'Heel-to-toe drop': '4 mm', Upper: 'Canvas / leather', Midsole: 'Cupsole', Outsole: 'Vulcanised rubber', 'Best for': 'Everyday wear' },
    basketball: { Weight: '420 g (UK 8)', 'Heel-to-toe drop': '10 mm', Upper: 'Synthetic + mesh', Midsole: 'Dual-density foam', Outsole: 'Herringbone rubber', 'Best for': 'Indoor courts' },
    hiking:     { Weight: '510 g (UK 8)', 'Heel-to-toe drop': '10 mm', Upper: 'Waterproof membrane', Midsole: 'EVA + rock plate', Outsole: '5 mm lugs', 'Best for': 'Trails, hill walking' }
  };

  const FEATURES = {
    running:    ['Springy foam returns energy with every stride', 'Breathable knit keeps feet cool', 'Reflective details for low-light runs'],
    lifestyle:  ['Padded collar for all-day comfort', 'Durable stitched construction', 'Goes with jeans, chinos or shorts'],
    basketball: ['High-traction outsole for quick cuts', 'Padded ankle collar for support', 'Cushioned forefoot for explosive jumps'],
    hiking:     ['Waterproof, breathable membrane', 'Deep lugs grip mud and wet rock', 'Toe bumper protects against knocks']
  };

  // Seed reviews so every product has something to show
  const SEED_REVIEWS = [
    { name: 'Hannah R.', rating: 5, title: 'Instantly comfortable', text: 'No breaking-in needed at all. I wore them all day on my first day and my feet felt great.', daysAgo: 4 },
    { name: 'Marcus L.', rating: 4, title: 'Great, but size up', text: 'Really well made and they look even better in person. They run slightly small so I would go half a size up.', daysAgo: 11 },
    { name: 'Sofia P.', rating: 5, title: 'My new favourites', text: 'Lightweight, supportive and I have had loads of compliments on the colour. Delivery was quick too.', daysAgo: 19 },
    { name: 'Tom W.', rating: 3, title: 'Good, not perfect', text: 'Comfortable and grippy, but the laces are a bit short. Still happy overall for the price.', daysAgo: 27 },
    { name: 'Aisha B.', rating: 5, title: 'Worth every penny', text: 'I have tried a lot of brands and these are the best fitting shoes I have bought in years.', daysAgo: 36 }
  ];

  const SIZE_CHART = [
    { uk: 5, eu: 38, us: 6, cm: 23.5 }, { uk: 6, eu: 39, us: 7, cm: 24.5 },
    { uk: 7, eu: 40.5, us: 8, cm: 25.5 }, { uk: 8, eu: 42, us: 9, cm: 26.5 },
    { uk: 9, eu: 43, us: 10, cm: 27.5 }, { uk: 10, eu: 44.5, us: 11, cm: 28.5 },
    { uk: 11, eu: 46, us: 12, cm: 29.5 }, { uk: 12, eu: 47, us: 13, cm: 30.5 }
  ];

  const REVIEWS_KEY = 'stridelab-reviews-v1';
  const RECENT_KEY = 'mussa-recent-v1';

  /* ---------- State ---------- */
  let product = null;
  const state = { colourway: 0, image: 0, reviewSort: 'newest' };

  const styleCode = () => `MS-${product.id.slice(0, 3).toUpperCase()}${String(PRODUCTS.indexOf(product) + 1).padStart(3, '0')}-${String(state.colourway + 1).padStart(2, '0')}`;

  /* =========================================================
     Gallery
     ========================================================= */
  // The studio photo, a close-up of it, and a drawing of the chosen colour
  const views = () => {
    const cw = product.colourways[state.colourway];
    return [
      { label: 'Full view', cls: 'view--full', html: photoHTML(product.image, product.name) },
      { label: 'Close-up', cls: 'view--detail', html: photoHTML(product.image, `${product.name}, close-up`) },
      { label: `${cw.name} colourway`, cls: 'view--drawing', html: createShoeSVG(cw.colours, { label: `${product.name} in ${cw.name}` }) }
    ];
  };

  function renderThumbs() {
    $('#thumbs').innerHTML = views().map((v, i) => `
      <button type="button" role="tab" class="pdp__thumb ${v.cls}" data-index="${i}"
        aria-selected="${i === state.image}" aria-label="${escapeHTML(v.label)}" tabindex="${i === state.image ? 0 : -1}">${v.html}</button>`).join('');
  }

  function showImage(index) {
    const list = views();
    state.image = (index + list.length) % list.length;
    const v = list[state.image];
    const stage = $('#stageImg');
    stage.className = `pdp__stage-img ${v.cls}`;
    stage.innerHTML = v.html;
    $('#imgCounter').textContent = `${state.image + 1} / ${list.length}`;
    $$('.pdp__thumb').forEach((t, i) => {
      t.setAttribute('aria-selected', String(i === state.image));
      t.tabIndex = i === state.image ? 0 : -1;
    });
  }

  function initGallery() {
    const thumbs = $('#thumbs');
    // Like big retail sites: hovering a thumbnail previews it, clicking selects it
    thumbs.addEventListener('mouseover', e => {
      const btn = e.target.closest('[data-index]');
      if (btn && window.matchMedia('(hover: hover)').matches) showImage(Number(btn.dataset.index));
    });
    thumbs.addEventListener('click', e => {
      const btn = e.target.closest('[data-index]');
      if (btn) showImage(Number(btn.dataset.index));
    });
    thumbs.addEventListener('keydown', e => {
      const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      showImage(state.image + dir);
      $$('.pdp__thumb')[state.image].focus();
    });

    $('#prevImg').addEventListener('click', () => showImage(state.image - 1));
    $('#nextImg').addEventListener('click', () => showImage(state.image + 1));

    // Swipe left/right on touch screens
    const stage = $('#stage');
    let startX = null;
    stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') startX = e.clientX; });
    stage.addEventListener('pointerup', e => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 40) showImage(state.image + (dx < 0 ? 1 : -1));
      startX = null;
    });

    // Hover zoom on the full photo (mouse only)
    if (window.matchMedia('(pointer: fine)').matches && !Site.prefersReducedMotion) {
      stage.addEventListener('pointermove', e => {
        const img = $('.view--full img', stage);
        if (!img || e.target.closest('.round-btn')) return;
        const r = stage.getBoundingClientRect();
        img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
        img.classList.add('is-zoomed');
      });
      stage.addEventListener('pointerleave', () => {
        const img = $('.view--full img', stage);
        if (img) img.classList.remove('is-zoomed');
      });
    }
  }

  /* =========================================================
     Name, price, colours
     ========================================================= */
  function renderHead() {
    const p = product;
    document.title = `${p.name} | Mussa Shoes`;
    $('#pName').textContent = p.name;
    $('#pSubtitle').textContent = `${categoryName(p.category)} shoes`;
    const saving = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    $('#pPrice').innerHTML = `<strong>${formatPrice(p.price)}</strong>` +
      (p.oldPrice ? `<s aria-label="Was ${formatPrice(p.oldPrice)}">${formatPrice(p.oldPrice)}</s><span class="pdp__off">${saving}% off</span>` : '');
    $('#pRating').innerHTML = `${starsHTML(p.rating)}<span>${p.rating} (${p.reviews} reviews)</span>`;
    if (p.badge) {
      $('#pBadge').textContent = p.badge;
      $('#pBadge').hidden = false;
    }
    $('#pDesc').textContent = p.description;
    $('#freeOver').textContent = formatPrice(FREE_SHIPPING_THRESHOLD);

    const std = SHIPPING[0];
    $('#deliveryEstimate').innerHTML =
      `Order now for delivery <strong>${Site.deliveryWindow(std)}</strong>. ` +
      `${p.price >= FREE_SHIPPING_THRESHOLD ? 'Free standard delivery.' : `Free standard delivery over ${formatPrice(FREE_SHIPPING_THRESHOLD)}.`}`;
  }

  function renderFacts() {
    const cw = product.colourways[state.colourway];
    $('#pFacts').innerHTML = `<li>Colour shown: ${escapeHTML(cw.name)}</li><li>Style: ${styleCode()}</li>`;
  }

  function renderColourways() {
    $('#pColourways').innerHTML = product.colourways.map((c, i) => `
      <label class="colour-tile" title="${escapeHTML(c.name)}">
        <input type="radio" name="colourway" value="${i}" ${i === state.colourway ? 'checked' : ''}>
        <span class="colour-tile__img">${createShoeSVG(c.colours, { label: c.name })}</span>
      </label>`).join('');
  }

  function initColourways() {
    $('#pColourways').addEventListener('change', e => {
      state.colourway = Number(e.target.value);
      renderFacts();
      renderThumbs();
      showImage(views().length - 1); // jump to the colourway drawing
    });
  }

  /* =========================================================
     Size grid + add to bag
     ========================================================= */
  function renderSizes() {
    $('#pSizes').innerHTML = SIZES.map(s => {
      const out = product.soldOut.includes(s);
      return `<span class="size-cell">
        <input type="radio" name="size" id="size-${s}" value="${s}" ${out ? 'disabled' : ''}>
        <label for="size-${s}">UK ${s}${out ? '<span class="sr-only"> (sold out)</span>' : ''}</label>
      </span>`;
    }).join('');
  }

  function renderWish() {
    const on = Wishlist.has(product.id);
    const btn = $('#wishToggle');
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
    $('#wishLabel').textContent = on ? 'Favourited' : 'Favourite';
  }

  function initBuy() {
    const form = $('#buyForm');
    const validator = createValidator(form, {
      size: [V.required('Please select a size.')]
    });

    form.addEventListener('change', e => {
      if (e.target.name !== 'size') return;
      $('.size-grid').classList.remove('is-invalid');
      // Low-stock message is deterministic per product + size, so it doesn't flicker on reload
      const size = Number(e.target.value);
      const left = (product.id.length * 7 + size * 3) % 9;
      const low = left > 0 && left <= 3;
      $('#stockMsg').textContent = low ? `Just a few left: only ${left} in UK ${size}` : '';
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!validator.validate()) {
        $('.size-grid').classList.add('is-invalid');
        return;
      }
      const size = Number(validator.valueOf('size'));
      const cw = product.colourways[state.colourway];
      const item = { id: product.id, name: product.name, price: product.price, size, colours: cw.colours, colourName: cw.name };
      const btn = $('#addToBag');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="sr-only">Adding</span>';
      // Short delay mimics a request to the server, like a real shop
      setTimeout(() => {
        Cart.add(item, 1);
        btn.disabled = false;
        btn.textContent = 'Add to bag';
        Site.showAddedToBag(item);
      }, 500);
    });

    $('#wishToggle').addEventListener('click', () => {
      const added = Wishlist.toggle(product.id);
      renderWish();
      toast(added ? 'Added to your favourites' : 'Removed from your favourites', added ? 'success' : 'info');
    });
  }

  /* =========================================================
     Dialogs: size guide, product details, write a review
     ========================================================= */
  function initDialogs() {
    $$('dialog').forEach(d => {
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    });

    $('#sizeTable').innerHTML = `
      <thead><tr><th scope="col">UK</th><th scope="col">EU</th><th scope="col">US</th><th scope="col">Foot (cm)</th></tr></thead>
      <tbody>${SIZE_CHART.map(r => `<tr data-uk="${r.uk}"><td>${r.uk}</td><td>${r.eu}</td><td>${r.us}</td><td>${r.cm}</td></tr>`).join('')}</tbody>`;
    $('#openSizeGuide').addEventListener('click', () => $('#sizeGuide').showModal());
    $('[data-open-size-guide]').addEventListener('click', () => $('#sizeGuide').showModal());

    $('#openDetails').addEventListener('click', () => {
      $('#detailsHead').innerHTML = `
        <span class="details-head__img">${photoHTML(product.image, '')}</span>
        <span><strong>${escapeHTML(product.name)}</strong><br>${formatPrice(product.price)}</span>`;
      $('#detailsContent').innerHTML = `
        <p>${escapeHTML(product.description)}</p>
        <h3>Benefits</h3>
        <ul class="dot-list">${FEATURES[product.category].map(f => `<li>${f}</li>`).join('')}</ul>
        <h3>Product details</h3>
        <ul class="dot-list">
          <li>Available in ${product.colourways.length} colours: ${product.colourways.map(c => escapeHTML(c.name)).join(', ')}</li>
          <li>Colour shown: ${escapeHTML(product.colourways[state.colourway].name)}</li>
          <li>Style: ${styleCode()}</li>
        </ul>`;
      $('#detailsDialog').showModal();
    });

    // Size finder: smallest size whose foot length fits
    $('#footLength').addEventListener('input', e => {
      const cm = parseFloat(e.target.value);
      const result = $('#sizeResult');
      $$('#sizeTable tr').forEach(tr => tr.classList.remove('is-match'));
      if (Number.isNaN(cm)) { result.textContent = ''; return; }
      if (cm < 20 || cm > 32) { result.textContent = 'Please enter a length between 20 and 32 cm.'; return; }
      const match = SIZE_CHART.find(r => r.cm >= cm);
      if (!match) { result.textContent = 'You are above our largest size (UK 12).'; return; }
      $(`#sizeTable tr[data-uk="${match.uk}"]`).classList.add('is-match');
      const radio = $(`#size-${match.uk}`);
      if (radio && !radio.disabled) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        result.innerHTML = `We recommend <strong>UK ${match.uk}</strong> (EU ${match.eu}). We've selected it for you.`;
      } else {
        result.innerHTML = `We recommend <strong>UK ${match.uk}</strong>, but it is sold out in this style.`;
      }
    });
  }

  /* =========================================================
     Specs + reviews
     ========================================================= */
  function renderSpecs() {
    $('#specTable').innerHTML = `<tbody>${Object.entries(SPECS[product.category])
      .map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody>`;
  }

  function myReviews() {
    const all = storage.get(REVIEWS_KEY, {});
    return Array.isArray(all[product.id]) ? all[product.id] : [];
  }

  function getReviews() {
    // Pick 3 seed reviews, offset by product so each page differs
    const offset = PRODUCTS.indexOf(product) % SEED_REVIEWS.length;
    const seeds = [0, 1, 2].map(i => SEED_REVIEWS[(offset + i) % SEED_REVIEWS.length]).map(r => ({
      ...r, date: new Date(Date.now() - r.daysAgo * 864e5).toISOString()
    }));
    return [...myReviews(), ...seeds];
  }

  function renderReviews() {
    const reviews = getReviews();
    const sorters = {
      newest: (a, b) => new Date(b.date) - new Date(a.date),
      highest: (a, b) => b.rating - a.rating,
      lowest: (a, b) => a.rating - b.rating
    };
    const list = [...reviews].sort(sorters[state.reviewSort]);
    const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;

    $('#reviewCount').textContent = `(${product.reviews + myReviews().length})`;
    $('#reviewStars').innerHTML = starsHTML(product.rating);
    $('#avgScore').textContent = avg.toFixed(1);
    $('#avgStars').innerHTML = starsHTML(Math.round(avg * 10) / 10);
    $('#avgCount').textContent = `From the ${reviews.length} most recent reviews`;
    $('#ratingBars').innerHTML = [5, 4, 3, 2, 1].map(star => {
      const count = reviews.filter(r => r.rating === star).length;
      const pct = Math.round((count / reviews.length) * 100);
      return `<li><span>${star} ★</span><span class="bar" role="img" aria-label="${count} reviews with ${star} stars"><span style="width:${pct}%"></span></span><span>${count}</span></li>`;
    }).join('');

    $('#reviewList').innerHTML = list.map(r => `
      <li class="review">
        <div class="review__head"><strong>${escapeHTML(r.title)}</strong>${starsHTML(r.rating)}</div>
        <small>${escapeHTML(r.name)} · ${formatDate(r.date)}${r.mine ? ' · <span class="pill">Your review</span>' : ''}</small>
        <p>${escapeHTML(r.text)}</p>
      </li>`).join('');
  }

  function initReviews() {
    const form = $('#reviewForm');
    const dialog = $('#reviewDialog');
    const v = createValidator(form, {
      rating: [V.required('Please choose a star rating.')],
      name: [V.required('Enter a display name.'), V.minLength(2, 'Your name must be at least 2 characters.'), V.maxLength(40), V.personName()],
      email: [V.required('Enter your email address.'), V.email()],
      title: [V.required('Give your review a title.'), V.minLength(3, 'The title must be at least 3 characters.'), V.maxLength(60)],
      text: [
        V.required('Write your review.'),
        V.minLength(20, 'Your review must be at least 20 characters so it is useful to other shoppers.'),
        V.maxLength(500, 'Your review must be 500 characters or fewer.'),
        V.custom(t => !/(https?:\/\/|www\.)/i.test(t), 'Please do not include links in your review.')
      ]
    });
    const updateCount = attachCharCounter($('#rvText'), $('#rvCount'), 500);

    $('#openReview').addEventListener('click', () => {
      $('#reviewFor').textContent = `${product.name}. Fields marked * are required.`;
      dialog.showModal();
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!v.validate()) return;
      const all = storage.get(REVIEWS_KEY, {});
      const review = {
        name: form.elements.name.value.trim(),
        rating: Number(v.valueOf('rating')),
        title: form.elements.title.value.trim(),
        text: form.elements.text.value.trim(),
        date: new Date().toISOString(),
        mine: true
      };
      all[product.id] = [review, ...myReviews()];
      storage.set(REVIEWS_KEY, all);
      form.reset();
      v.reset();
      updateCount();
      dialog.close();
      state.reviewSort = 'newest';
      $('#reviewSort').value = 'newest';
      renderReviews();
      $('#reviewsAcc').open = true;
      toast('Thanks! Your review has been posted.');
    });

    $('#reviewSort').addEventListener('change', e => {
      state.reviewSort = e.target.value;
      renderReviews();
    });

    // The star rating link under the price opens the reviews accordion
    $('#pRating').addEventListener('click', e => {
      e.preventDefault();
      const acc = $('#reviewsAcc');
      acc.open = true;
      acc.scrollIntoView({ behavior: Site.prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* =========================================================
     Shelves: related + recently viewed
     ========================================================= */
  const cardHTML = p => Site.shelfCardHTML(p);

  function renderShelves() {
    const others = PRODUCTS.filter(p => p.id !== product.id);
    const related = [
      ...others.filter(p => p.category === product.category),
      ...others.filter(p => p.category !== product.category).sort((a, b) => b.rating - a.rating)
    ];
    $('#relatedGrid').innerHTML = related.map(cardHTML).join('');

    // Recently viewed: most recent first, saved between visits
    const recent = storage.get(RECENT_KEY, []);
    const ids = (Array.isArray(recent) ? recent : []).filter(id => id !== product.id && findProduct(id));
    if (ids.length) {
      $('#recentGrid').innerHTML = ids.map(id => cardHTML(findProduct(id))).join('');
      $('#recentSection').hidden = false;
    }
    storage.set(RECENT_KEY, [product.id, ...ids].slice(0, 8));
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    Site.init('shop');
    product = findProduct(getParam('id'));
    if (!product) {
      $('#productView').hidden = true;
      $('#productNotFound').hidden = false;
      document.title = 'Product not found | Mussa Shoes';
      return;
    }
    renderHead();
    renderColourways();
    renderFacts();
    renderThumbs();
    showImage(0);
    renderSizes();
    renderWish();
    renderSpecs();
    renderReviews();
    initGallery();
    initColourways();
    initBuy();
    initDialogs();
    initReviews();
    renderShelves();
  });
})();
