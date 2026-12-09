/**
 * validation.js
 * A small, reusable form-validation library used by every form in the store.
 *
 * Usage:
 *   const v = createValidator(form, {
 *     email: [V.required('Enter your email.'), V.email()],
 *     terms: [V.checked('You must accept the terms.')]
 *   });
 *   if (v.validate()) { ...submit... }
 *
 * Each rule is { test(value, form) => boolean, message }.
 * Errors appear in an element with data-error-for="<field name>".
 * Fields are checked when they lose focus, re-checked as the user types,
 * and every field is checked on submit, with focus moved to the first error.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' .-]*$/;
const UK_POSTCODE_RE = /^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/i;

const digitsOnly = v => String(v).replace(/\D/g, '');

/** Luhn checksum, used by real card networks to catch typing mistakes. */
function luhnValid(number) {
  const digits = digitsOnly(number);
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length > 0 && sum % 10 === 0;
}

function cardType(number) {
  const n = digitsOnly(number);
  if (/^3[47]/.test(n)) return { id: 'amex', name: 'American Express', cvv: 4, lengths: [15] };
  if (/^4/.test(n)) return { id: 'visa', name: 'Visa', cvv: 3, lengths: [13, 16, 19] };
  if (/^(5[1-5]|2[2-7])/.test(n)) return { id: 'mastercard', name: 'Mastercard', cvv: 3, lengths: [16] };
  return null;
}

/** Returns which password requirements are met. */
function passwordChecks(pw) {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw)
  };
}

function ageFrom(dateString) {
  const dob = new Date(dateString);
  if (Number.isNaN(dob.getTime())) return NaN;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

/* ---------- Rule factories ---------- */
const V = {
  required: (message = 'This field is required.') =>
    ({ test: v => String(v).trim() !== '', message }),

  minLength: (n, message = `Enter at least ${n} characters.`) =>
    ({ test: v => String(v).trim().length >= n, message }),

  maxLength: (n, message = `Use ${n} characters or fewer.`) =>
    ({ test: v => String(v).trim().length <= n, message }),

  pattern: (re, message) => ({ test: v => re.test(String(v).trim()), message }),

  /** Only applies the inner rule when the field has a value. */
  optional: rule => ({ test: (v, f) => String(v).trim() === '' || rule.test(v, f), message: rule.message }),

  email: (message = 'Enter a valid email address, like name@example.com.') =>
    ({ test: v => EMAIL_RE.test(String(v).trim()), message }),

  personName: (message = 'Use letters only (spaces, hyphens and apostrophes are fine).') =>
    ({ test: v => NAME_RE.test(String(v).trim()), message }),

  ukPostcode: (message = 'Enter a valid UK postcode, like L16 9JD.') =>
    ({ test: v => UK_POSTCODE_RE.test(String(v).trim()), message }),

  ukPhone: (message = 'Enter a valid UK phone number, like 07700 900123.') =>
    ({ test: v => /^(?:\+44|0)\d{9,10}$/.test(String(v).replace(/[\s()-]/g, '')), message }),

  cardNumber: (message = 'Enter a valid card number.') => ({
    test: v => {
      const type = cardType(v);
      const len = digitsOnly(v).length;
      return !!type && type.lengths.includes(len) && luhnValid(v);
    },
    message
  }),

  /** Expiry in MM/YY that has not passed and is within 20 years. */
  cardExpiry: (message = 'Enter a valid expiry date in MM/YY format that has not passed.') => ({
    test: v => {
      const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(v).trim());
      if (!m) return false;
      const month = Number(m[1]);
      const year = 2000 + Number(m[2]);
      if (month < 1 || month > 12) return false;
      const now = new Date();
      const endOfMonth = new Date(year, month, 1); // first moment after the expiry month
      return endOfMonth > now && year <= now.getFullYear() + 20;
    },
    message
  }),

  /** CVV length depends on the card brand typed in another field. */
  cvv: (cardField, message = 'Enter the security code from your card.') => ({
    test: (v, form) => {
      const type = cardType(form.elements[cardField].value);
      const len = type ? type.cvv : 3;
      return new RegExp(`^\\d{${len}}$`).test(String(v).trim());
    },
    message
  }),

  matches: (otherField, message = 'The values do not match.') =>
    ({ test: (v, form) => v === form.elements[otherField].value, message }),

  checked: (message = 'Please tick this box to continue.') =>
    ({ test: v => v === 'on', message }),

  strongPassword: (message = 'Your password must meet all the requirements below.') =>
    ({ test: v => Object.values(passwordChecks(v)).every(Boolean), message }),

  minAge: (years, message = `You must be at least ${years} years old.`) =>
    ({ test: v => ageFrom(v) >= years, message }),

  pastDate: (message = 'Enter a real date in the past.') =>
    ({ test: v => { const d = new Date(v); return !Number.isNaN(d.getTime()) && d < new Date() && d.getFullYear() > 1900; }, message }),

  custom: (fn, message) => ({ test: fn, message })
};

/* ---------- Validator ---------- */
function createValidator(form, schema) {
  const touched = new Set();
  const names = Object.keys(schema);

  const getField = name => form.elements[name];
  const fieldList = name => {
    const f = getField(name);
    if (!f) return [];
    return (typeof RadioNodeList !== 'undefined' && f instanceof RadioNodeList) ? [...f] : [f];
  };
  const valueOf = name => {
    const els = fieldList(name);
    if (!els.length) return '';
    if (els[0].type === 'radio') return (els.find(e => e.checked) || {}).value || '';
    if (els[0].type === 'checkbox') return els[0].checked ? 'on' : '';
    return els[0].value;
  };
  const errorEl = name => form.querySelector(`[data-error-for="${name}"]`);

  // Link each field to its error message for screen readers
  names.forEach(name => {
    const err = errorEl(name);
    if (!err) return;
    err.id = err.id || `${form.id || 'form'}-${name}-error`;
    err.setAttribute('aria-live', 'polite');
    fieldList(name).forEach(el => {
      const ids = new Set((el.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
      ids.add(err.id);
      el.setAttribute('aria-describedby', [...ids].join(' '));
    });
  });

  function setState(name, message) {
    const hasValue = valueOf(name) !== '';
    fieldList(name).forEach(el => {
      el.setAttribute('aria-invalid', String(!!message));
      el.classList.toggle('is-invalid', !!message);
      el.classList.toggle('is-valid', !message && hasValue && touched.has(name));
    });
    const wrapper = fieldList(name)[0] && fieldList(name)[0].closest('.field');
    if (wrapper) wrapper.classList.toggle('has-error', !!message);
    const err = errorEl(name);
    if (err) err.textContent = message || '';
  }

  /** Validates one field; hidden or disabled fields always pass. */
  function validateField(name) {
    const els = fieldList(name);
    const inactive = !els.length || els.every(e => e.disabled) || els[0].closest('[hidden]');
    if (inactive) { setState(name, ''); return true; }
    const value = valueOf(name);
    const failed = schema[name].find(rule => !rule.test(value, form));
    setState(name, failed ? failed.message : '');
    return !failed;
  }

  /** Validates the given fields (default: all) and focuses the first error. */
  function validate(fields = names) {
    let firstInvalid = null;
    fields.forEach(name => {
      touched.add(name);
      if (!validateField(name) && !firstInvalid) firstInvalid = name;
    });
    if (firstInvalid) {
      const el = fieldList(firstInvalid).find(e => !e.disabled) || fieldList(firstInvalid)[0];
      el.focus();
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return !firstInvalid;
  }

  form.addEventListener('focusout', e => {
    const { name, type } = e.target;
    if (!schema[name] || type === 'radio' || type === 'checkbox') return;
    if (e.target.value === '' && !touched.has(name)) return; // don't nag on a quick tab-through
    touched.add(name);
    validateField(name);
  });
  form.addEventListener('input', e => {
    const { name } = e.target;
    if (schema[name] && touched.has(name)) validateField(name);
  });
  form.addEventListener('change', e => {
    const { name } = e.target;
    if (!schema[name]) return;
    touched.add(name);
    validateField(name);
  });

  return {
    validate,
    validateField,
    valueOf,
    reset() {
      touched.clear();
      names.forEach(n => setState(n, ''));
    }
  };
}

/* ---------- Input formatters (run as the user types) ---------- */
function formatCardInput(input) {
  const digits = digitsOnly(input.value).slice(0, 19);
  const type = cardType(digits);
  const groups = type && type.id === 'amex' ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const parts = [];
  let i = 0;
  for (const g of groups) {
    if (i >= digits.length) break;
    parts.push(digits.slice(i, i + g));
    i += g;
  }
  input.value = parts.join(' ');
}

function formatExpiryInput(input, event) {
  let digits = digitsOnly(input.value).slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`; // "4" -> "04"
  const deleting = event && event.inputType && event.inputType.startsWith('delete');
  input.value = digits.length >= 2 && !(deleting && digits.length === 2)
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits;
}

/** Shows a live "x / max" character counter for a textarea. */
function attachCharCounter(textarea, counter, max) {
  const update = () => {
    const len = textarea.value.length;
    counter.textContent = `${len} / ${max}`;
    counter.classList.toggle('is-over', len > max);
  };
  textarea.addEventListener('input', update);
  update();
  return update;
}
