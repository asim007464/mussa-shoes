/**
 * checkout.js
 * Checkout in three stacked sections: delivery → payment → review and pay.
 * Each section is validated before the shopper can move on; finished
 * sections fold into a short summary with an Edit link. The order summary
 * updates live from the bag, promo codes are validated, delivery dates
 * skip weekends, and placing an order runs an async (simulated) payment.
 */

(() => {
  'use strict';
  const { $, $$, formatPrice, formatDate, itemImageHTML, toast } = Site;

  // Test card that is always declined, to demonstrate payment error handling
  const DECLINED_TEST_CARD = '4000000000000002';

  const STEP_FIELDS = {
    1: ['firstName', 'lastName', 'address1', 'address2', 'city', 'postcode', 'country', 'email', 'phone', 'shipping'],
    2: ['cardName', 'cardNumber', 'expiry', 'cvv', 'billAddress', 'billPostcode'],
    3: ['terms']
  };

  const state = { step: 1, done: 0, placed: false };
  let validator;

  const method = () => (validator && validator.valueOf('shipping')) || 'standard';
  const totals = () => calcTotals(method());

  const normalisePostcode = v => {
    const m = String(v).trim().toUpperCase().match(/^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/);
    return m ? `${m[1]} ${m[2]}` : String(v).trim().toUpperCase();
  };

  /* ---------- Summary ---------- */
  function renderShippingOptions() {
    $('#shippingOptions').innerHTML = SHIPPING.map((s, i) => `
      <label class="option-card">
        <input type="radio" name="shipping" value="${s.id}" ${i === 0 ? 'checked' : ''}>
        <span class="option-card__body">
          <strong>${s.name}</strong>
          <small>Arrives ${Site.deliveryWindow(s)}</small>
        </span>
        <span class="option-card__price" id="price-${s.id}"></span>
      </label>`).join('');
  }

  const itemRow = item => `
    <li class="summary-item">
      <span class="summary-item__img">${itemImageHTML(item)}</span>
      <span class="summary-item__info">
        <strong>${escapeHTML(item.name)}</strong>
        <small>${escapeHTML(item.colourName || '')}</small>
        <small>Size UK ${item.size} · Qty ${item.qty}</small>
        <span>${formatPrice(item.price * item.qty)}</span>
      </span>
    </li>`;

  function renderSummary() {
    const t = totals();
    if (!state.placed) {
      const empty = t.items.length === 0;
      $('#emptyCheckout').hidden = !empty;
      $('#checkoutLayout').hidden = empty;
    }

    $('#summaryItems').innerHTML = t.items.map(itemRow).join('');
    $('#arrivesBy').textContent = `Arrives ${Site.deliveryWindow(t.method)}`;

    SHIPPING.forEach(s => {
      const free = (t.promo && t.promo.freeShipping) || (s.freeOver && t.subtotal >= s.freeOver);
      const el = $(`#price-${s.id}`);
      if (el) el.textContent = free ? 'Free' : formatPrice(s.price);
    });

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

    if (state.step === 3) renderReviewLine();
  }

  /* ---------- Sections ---------- */
  function goTo(step) {
    state.step = step;
    $$('.co-step').forEach(sec => {
      const n = Number(sec.dataset.panel);
      sec.classList.toggle('is-current', n === step);
      sec.classList.toggle('is-done', n !== step && n <= state.done);
      sec.classList.toggle('is-upcoming', n > step && n > state.done);
    });
    renderStepSummaries();
    $('#formAlert').hidden = true;
    if (step === 3) renderReviewLine();
    const heading = $(`[data-panel="${step}"] h2`);
    heading.focus({ preventScroll: true });
    heading.closest('.co-step').scrollIntoView({ behavior: Site.prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function next(step) {
    if (!validator.validate(STEP_FIELDS[state.step])) {
      showAlert('Please correct the highlighted fields before continuing.');
      return;
    }
    state.done = Math.max(state.done, state.step);
    goTo(step);
  }

  function showAlert(message) {
    const alert = $('#formAlert');
    alert.textContent = message;
    alert.hidden = false;
  }

  function addressLines() {
    const f = $('#checkoutForm').elements;
    return [
      `${f.firstName.value.trim()} ${f.lastName.value.trim()}`,
      f.address1.value.trim(), f.address2.value.trim(), f.city.value.trim(),
      normalisePostcode(f.postcode.value), f.country.value
    ].filter(Boolean);
  }

  function renderStepSummaries() {
    const f = $('#checkoutForm').elements;
    const t = totals();
    $('#summary1').innerHTML = `
      <address>${addressLines().map(escapeHTML).join('<br>')}</address>
      <p>${escapeHTML(f.email.value.trim())}<br>${escapeHTML(f.phone.value.trim())}</p>
      <p><strong>${t.method.name}</strong><br>Arrives ${Site.deliveryWindow(t.method)}</p>`;
    const type = cardType(f.cardNumber.value);
    $('#summary2').innerHTML = `<p><strong>${type ? type.name : 'Card'}</strong> ending in ${digitsOnly(f.cardNumber.value).slice(-4)}<br>Expires ${escapeHTML(f.expiry.value)}</p>`;
  }

  function renderReviewLine() {
    const t = totals();
    $('#reviewDelivery').innerHTML = `You are paying <strong>${formatPrice(t.total)}</strong> for ${t.count} item${t.count === 1 ? '' : 's'}. ` +
      `${t.method.name}: arrives <strong>${Site.deliveryWindow(t.method)}</strong>.`;
  }

  /* ---------- Validation rules ---------- */
  function buildValidator(form) {
    return createValidator(form, {
      firstName: [V.required('Enter your first name.'), V.minLength(2, 'First name must be at least 2 characters.'), V.personName()],
      lastName: [V.required('Enter your last name.'), V.minLength(2, 'Last name must be at least 2 characters.'), V.personName()],
      email: [V.required('Enter your email address.'), V.email()],
      phone: [V.required('Enter your phone number.'), V.ukPhone()],
      address1: [
        V.required('Enter the first line of your address.'),
        V.minLength(5, 'Address must be at least 5 characters.'),
        V.pattern(/[A-Za-z]/, 'Address must include a street name.')
      ],
      address2: [V.maxLength(80)],
      city: [V.required('Enter your town or city.'), V.minLength(2, 'Town or city must be at least 2 characters.'), V.personName('Town or city can only contain letters, spaces and hyphens.')],
      postcode: [V.required('Enter your postcode.'), V.ukPostcode()],
      country: [
        V.required('Select a country.'),
        V.custom(v => v === 'United Kingdom', 'Sorry, we only deliver to the United Kingdom at the moment.')
      ],
      shipping: [V.required('Choose a delivery option.')],

      cardName: [
        V.required('Enter the name shown on your card.'),
        V.personName(),
        V.custom(v => v.trim().split(/\s+/).length >= 2, 'Enter your full name as it appears on the card.')
      ],
      cardNumber: [
        V.required('Enter your card number.'),
        V.custom(v => !!cardType(v), 'We accept Visa, Mastercard and American Express.'),
        V.cardNumber('This card number is not valid. Please check it and try again.')
      ],
      expiry: [V.required('Enter the expiry date.'), V.cardExpiry()],
      cvv: [V.required('Enter the security code.'), V.cvv('cardNumber', 'Enter the 3-digit code (4 digits for American Express).')],
      billAddress: [V.required('Enter your billing address.'), V.minLength(5, 'Billing address must be at least 5 characters.')],
      billPostcode: [V.required('Enter your billing postcode.'), V.ukPostcode()],

      terms: [V.checked('You must agree to the terms to place your order.')]
    });
  }

  /* ---------- Payment and order ---------- */
  // Simulates a call to a payment provider (async, like a real API)
  const simulatePayment = cardNumber => new Promise((resolve, reject) => {
    setTimeout(() => {
      if (digitsOnly(cardNumber) === DECLINED_TEST_CARD) reject(new Error('Your card was declined. Please try a different card.'));
      else resolve({ approved: true });
    }, 1400);
  });

  const orderNumber = () => `MS-${String(Math.floor(100000 + Math.random() * 900000))}`;

  async function placeOrder() {
    const f = $('#checkoutForm').elements;
    const btn = $('#placeOrder');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Processing payment…';
    $('#formAlert').hidden = true;

    try {
      await simulatePayment(f.cardNumber.value);
      const t = totals();
      const type = cardType(f.cardNumber.value);
      const order = {
        number: orderNumber(),
        date: new Date().toISOString(),
        email: f.email.value.trim().toLowerCase(),
        name: `${f.firstName.value.trim()} ${f.lastName.value.trim()}`,
        address: addressLines(),
        items: t.items.map(({ id, name, price, size, qty, colourName, colours }) => ({ id, name, price, size, qty, colourName, colours })),
        subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, total: t.total,
        promo: t.code,
        method: t.method.name,
        estimatedDelivery: Site.addWorkingDays(new Date(), t.method.maxDays).toISOString(),
        payment: { brand: type ? type.name : 'Card', last4: digitsOnly(f.cardNumber.value).slice(-4) } // never the full number
      };
      Orders.add(order);
      state.placed = true;
      Cart.clear();
      Promo.clear();
      showConfirmation(order);
    } catch (err) {
      state.done = 1;
      goTo(2);
      showAlert(err.message);
      f.cardNumber.focus();
    } finally {
      btn.disabled = false;
      btn.textContent = 'Place order';
    }
  }

  function showConfirmation(order) {
    $('#checkoutLayout').hidden = true;
    $('#emptyCheckout').hidden = true;
    $('#checkoutTitle').hidden = true;
    $('#cNumber').textContent = order.number;
    $('#cEmail').textContent = order.email;
    $('#cDelivery').textContent = formatDate(order.estimatedDelivery);
    $('#cAddress').innerHTML = order.address.map(escapeHTML).join('<br>');
    $('#cPayment').innerHTML = `${order.payment.brand} ending in ${order.payment.last4}<br>${escapeHTML(order.method)}`;
    $('#cItems').innerHTML = order.items.map(itemRow).join('');
    $('#cTotals').innerHTML = `
      <div><dt>Subtotal</dt><dd>${formatPrice(order.subtotal)}</dd></div>
      ${order.discount ? `<div><dt>Discount (${order.promo})</dt><dd>−${formatPrice(order.discount)}</dd></div>` : ''}
      <div><dt>Delivery</dt><dd>${order.shipping === 0 ? 'Free' : formatPrice(order.shipping)}</dd></div>
      <div class="totals__grand"><dt>Total paid</dt><dd>${formatPrice(order.total)}</dd></div>`;
    const panel = $('#confirmation');
    panel.hidden = false;
    panel.focus();
    window.scrollTo({ top: 0 });
    document.title = `Order ${order.number} confirmed | Mussa Shoes`;
  }

  /* ---------- Promo codes ---------- */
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
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    Site.init('');
    const form = $('#checkoutForm');
    renderShippingOptions();
    validator = buildValidator(form);
    goTo(1);
    window.scrollTo({ top: 0 });

    // Live input formatting
    form.elements.cardNumber.addEventListener('input', e => {
      formatCardInput(e.target);
      const type = cardType(e.target.value);
      $('#cardBrand').textContent = type ? type.name : '';
      $('#cardBrand').dataset.brand = type ? type.id : '';
      form.elements.cvv.maxLength = type ? type.cvv : 3;
    });
    form.elements.expiry.addEventListener('input', e => formatExpiryInput(e.target, e));
    form.elements.cvv.addEventListener('input', e => { e.target.value = digitsOnly(e.target.value); });
    ['postcode', 'billPostcode'].forEach(name => {
      form.elements[name].addEventListener('blur', e => { e.target.value = normalisePostcode(e.target.value); });
    });

    form.elements.sameAddress.addEventListener('change', e => { $('#billingFields').hidden = e.target.checked; });
    form.addEventListener('change', e => { if (e.target.name === 'shipping') renderSummary(); });

    $$('[data-next]').forEach(b => b.addEventListener('click', () => next(Number(b.dataset.next))));
    $$('[data-back]').forEach(b => b.addEventListener('click', () => goTo(Number(b.dataset.back))));
    $('#printReceipt').addEventListener('click', () => window.print());

    // Enter in a field moves to the next section instead of submitting early
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (state.step < 3) { next(state.step + 1); return; }
      if (!validator.validate(STEP_FIELDS[3])) return;
      placeOrder();
    });

    initPromo();
    Cart.subscribe(renderSummary);
    Promo.subscribe(renderSummary);
  });
})();
