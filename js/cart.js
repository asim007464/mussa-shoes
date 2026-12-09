/**
 * cart.js
 * The bag page: change size and quantity, remove items or move them to
 * favourites, apply a validated promo code, and see the order total
 * (subtotal, discount and delivery) update live before checking out.
 */

(() => {
  'use strict';
  const { $, formatPrice, findProduct, categoryName, itemImageHTML, toast } = Site;

  const ICON = {
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.3 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.7 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z"/></svg>'
  };

  /* ---------- Bag items ---------- */
  function sizeOptions(item) {
    const p = findProduct(item.id);
    return SIZES.map(s => {
      const out = p && p.soldOut.includes(s) && s !== item.size;
      return `<option value="${s}" ${s === item.size ? 'selected' : ''} ${out ? 'disabled' : ''}>${s}${out ? ' (sold out)' : ''}</option>`;
    }).join('');
  }

  function renderItems(items) {
    // Remember which control had focus so keyboard users don't lose their place
    const active = document.activeElement;
    const focusKey = active && active.closest && active.closest('.bag-item') ? active.closest('.bag-item').dataset.key : null;
    const focusAction = focusKey ? active.dataset.action : null;

    $('#bagItems').innerHTML = items.map(item => {
      const p = findProduct(item.id);
      const link = p ? `product.html?id=${p.id}` : 'index.html#customise';
      const name = escapeHTML(item.name);
      return `
      <li class="bag-item" data-key="${escapeHTML(item.key)}">
        <a class="bag-item__img" href="${link}" tabindex="-1" aria-hidden="true">${itemImageHTML(item)}</a>
        <div class="bag-item__info">
          <div class="bag-item__top">
            <a class="bag-item__name" href="${link}">${name}</a>
            <strong class="bag-item__price">${formatPrice(item.price * item.qty)}</strong>
          </div>
          <span class="muted">${p ? `${categoryName(p.category)} shoes` : 'Custom design'}</span>
          <span class="muted">${escapeHTML(item.colourName || '')}</span>
          ${p ? `<label class="bag-item__size">Size
            <select data-action="size" aria-label="Size for ${name}">${sizeOptions(item)}</select>
          </label>` : `<span class="muted">Size UK ${item.size}</span>`}
          <div class="bag-item__actions">
            <div class="stepper" role="group" aria-label="Quantity of ${name}">
              <button type="button" data-action="dec" aria-label="${item.qty === 1 ? `Remove ${name}` : `Decrease quantity of ${name}`}">${item.qty === 1 ? ICON.trash : '−'}</button>
              <span aria-live="polite">${item.qty}</span>
              <button type="button" data-action="inc" aria-label="Increase quantity of ${name}" ${item.qty >= MAX_QTY ? 'disabled' : ''}>+</button>
            </div>
            ${p ? `<button type="button" class="round-btn round-btn--outline" data-action="fav" aria-label="Move ${name} to favourites" title="Move to favourites">${ICON.heart}</button>` : ''}
          </div>
          ${item.qty >= MAX_QTY ? `<small class="muted">Maximum ${MAX_QTY} per item.</small>` : ''}
        </div>
      </li>`;
    }).join('');

    if (focusAction) {
      const row = [...document.querySelectorAll('.bag-item')].find(li => li.dataset.key === focusKey);
      const target = row && (row.querySelector(`[data-action="${focusAction}"]:not(:disabled)`) || row.querySelector('[data-action]'));
      if (target) target.focus();
      else $('#bagTitle').focus();
    }
  }

  function initItems() {
    const list = $('#bagItems');
    const lineFor = el => {
      const key = el.closest('[data-key]').dataset.key;
      return Cart.getState().items.find(i => i.key === key);
    };

    list.addEventListener('click', e => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const item = lineFor(btn);
      if (!item) return;
      const action = btn.dataset.action;
      if (action === 'inc') Cart.setQty(item.key, item.qty + 1);
      if (action === 'dec') {
        Cart.setQty(item.key, item.qty - 1);
        if (item.qty === 1) toast(`${item.name} removed from your bag`, 'info');
      }
      if (action === 'fav') {
        if (!Wishlist.has(item.id)) Wishlist.toggle(item.id);
        Cart.remove(item.key);
        toast(`${item.name} moved to favourites`);
      }
    });

    list.addEventListener('change', e => {
      if (e.target.dataset.action !== 'size') return;
      const item = lineFor(e.target);
      const size = Number(e.target.value);
      if (!item || !SIZES.includes(size)) return;
      Cart.changeSize(item.key, size);
      toast(`Size changed to UK ${size}`);
    });
  }

  /* ---------- Summary ---------- */
  function renderSummary() {
    const t = calcTotals();
    const empty = t.items.length === 0;
    $('#bagEmpty').hidden = !empty;
    $('#freeBar').hidden = empty;
    $('#bagTitle').textContent = empty ? 'Bag' : `Bag (${t.count})`;
    const link = $('#checkoutLink');
    link.classList.toggle('is-disabled', empty);
    link.setAttribute('aria-disabled', String(empty));

    const remaining = FREE_SHIPPING_THRESHOLD - t.subtotal;
    $('#freeMsg').innerHTML = remaining > 0
      ? `Add <strong>${formatPrice(remaining)}</strong> more to get free standard delivery.`
      : 'You qualify for <strong>free standard delivery</strong>.';
    $('#freeFill').style.width = `${Math.min(t.subtotal / FREE_SHIPPING_THRESHOLD, 1) * 100}%`;

    $('#tSubtotal').textContent = formatPrice(t.subtotal);
    $('#tDiscountRow').hidden = t.discount === 0;
    $('#tPromoName').textContent = t.code ? `(${t.code})` : '';
    $('#tDiscount').textContent = `−${formatPrice(t.discount)}`;
    $('#tShipping').textContent = t.shipping === 0 ? 'Free' : formatPrice(t.shipping);
    $('#tTotal').textContent = formatPrice(t.total);

    const applied = $('#promoApplied');
    applied.hidden = !t.code;
    if (t.code) applied.innerHTML = `<span><strong>${t.code}</strong> applied: ${t.promo.label}</span> <button type="button" class="text-btn text-btn--underline" id="removePromo">Remove</button>`;
    $('#promoAcc').hidden = !!t.code;
  }

  function initPromo() {
    const form = $('#promoForm');
    const v = createValidator(form, {
      promo: [
        V.required('Enter a promo code.'),
        V.pattern(/^[A-Z0-9]{4,12}$/i, 'Promo codes are 4–12 letters or numbers.'),
        V.custom(code => !!PROMOS[code.trim().toUpperCase()], 'That code is not valid or has expired.')
      ]
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!v.validate()) return;
      Promo.apply(form.elements.promo.value);
      form.reset();
      v.reset();
      toast(`Promo code ${Promo.getState().code} applied`);
    });
    $('#promoApplied').addEventListener('click', e => {
      if (e.target.id !== 'removePromo') return;
      Promo.clear();
      toast('Promo code removed', 'info');
    });
    $('#checkoutLink').addEventListener('click', e => {
      if (Cart.getState().items.length === 0) {
        e.preventDefault();
        toast('Your bag is empty', 'info');
      }
    });
  }

  /* ---------- Favourites + suggestions ---------- */
  function renderFavourites({ ids }) {
    const products = ids.map(findProduct).filter(Boolean);
    $('#favEmpty').hidden = products.length > 0;
    $('#favGrid').innerHTML = products.map(p => Site.shelfCardHTML(p,
      `<button type="button" class="round-btn round-btn--outline shelf-card__fav is-active" data-unfav="${p.id}" aria-label="Remove ${escapeHTML(p.name)} from favourites">${ICON.heart}</button>`
    )).join('');
  }

  function renderSuggestions() {
    const inBag = new Set(Cart.getState().items.map(i => i.id));
    const list = [...PRODUCTS].sort((a, b) => b.rating - a.rating).filter(p => !inBag.has(p.id));
    $('#alsoGrid').innerHTML = (list.length ? list : PRODUCTS).map(p => Site.shelfCardHTML(p)).join('');
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    Site.init('bag');
    initItems();
    initPromo();
    $('#favGrid').addEventListener('click', e => {
      const btn = e.target.closest('[data-unfav]');
      if (!btn) return;
      Wishlist.toggle(btn.dataset.unfav);
      toast('Removed from your favourites', 'info');
    });
    Cart.subscribe(({ items }) => { renderItems(items); renderSummary(); });
    Promo.subscribe(renderSummary);
    Wishlist.subscribe(renderFavourites);
    renderSuggestions();
  });
})();
