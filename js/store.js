/**
 * store.js
 * The cart and wishlist state. Both are saved to localStorage, so a
 * shopper's bag survives a page reload. Storage access is wrapped in
 * try/catch so the site still works when storage is blocked
 * (for example in private browsing).
 */

const storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable: keep the state in memory only */
    }
  }
};

/** Builds a small observable store that saves itself to localStorage. */
function createPersistentStore(key, initial, deriveState) {
  let data = storage.get(key, initial);
  const listeners = new Set();

  const emit = () => {
    storage.set(key, data);
    const state = deriveState(data);
    listeners.forEach(fn => fn(state));
  };

  return {
    read: () => data,
    write(next) { data = next; emit(); },
    getState: () => deriveState(data),
    subscribe(fn) {
      listeners.add(fn);
      fn(deriveState(data));
      return () => listeners.delete(fn);
    }
  };
}

const MAX_QTY = 10;

const Cart = (() => {
  const store = createPersistentStore('stridelab-cart-v1', [], items => {
    const list = Array.isArray(items) ? items : [];
    return {
      items: list,
      count: list.reduce((sum, i) => sum + i.qty, 0),
      subtotal: list.reduce((sum, i) => sum + i.qty * i.price, 0)
    };
  });

  // The same shoe in a different size or colour is a separate line.
  const lineKey = item => `${item.id}|${item.size}|${Object.values(item.colours).join(',')}`;

  return {
    add(item, qty = 1) {
      const items = [...store.getState().items];
      const key = lineKey(item);
      const existing = items.find(i => i.key === key);
      if (existing) {
        existing.qty = Math.min(existing.qty + qty, MAX_QTY);
      } else {
        items.push({ ...item, key, qty: Math.min(qty, MAX_QTY) });
      }
      store.write(items);
    },
    setQty(key, qty) {
      if (qty <= 0) return this.remove(key);
      store.write(store.getState().items.map(i =>
        i.key === key ? { ...i, qty: Math.min(qty, MAX_QTY) } : i));
    },
    /** Changes a line's size. If that size is already in the bag the two lines merge. */
    changeSize(key, size) {
      const items = store.getState().items;
      const line = items.find(i => i.key === key);
      if (!line) return;
      const updated = { ...line, size };
      updated.key = lineKey(updated);
      const twin = items.find(i => i.key === updated.key && i.key !== key);
      const next = items
        .filter(i => i.key !== key)
        .map(i => (twin && i.key === twin.key ? { ...i, qty: Math.min(i.qty + line.qty, MAX_QTY) } : i));
      if (!twin) next.splice(items.indexOf(line), 0, updated); // keep the line in place
      store.write(next);
    },
    remove(key) {
      store.write(store.getState().items.filter(i => i.key !== key));
    },
    clear() { store.write([]); },
    getState: store.getState,
    subscribe: store.subscribe
  };
})();

const Wishlist = (() => {
  const store = createPersistentStore('stridelab-wishlist-v1', [], ids => {
    const list = Array.isArray(ids) ? ids : [];
    return { ids: list, count: list.length };
  });

  return {
    has: id => store.getState().ids.includes(id),
    toggle(id) {
      const ids = store.getState().ids;
      const next = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];
      store.write(next);
      return next.includes(id);
    },
    getState: store.getState,
    subscribe: store.subscribe
  };
})();

/**
 * Orders placed at checkout. Card details are never stored: only the
 * card brand and the last four digits are kept for the order history.
 */
const Orders = {
  KEY: 'stridelab-orders-v1',
  all() {
    const list = storage.get(this.KEY, []);
    return Array.isArray(list) ? list : [];
  },
  add(order) { storage.set(this.KEY, [order, ...this.all()]); },
  forEmail(email) {
    const e = String(email).toLowerCase();
    return this.all().filter(o => o.email.toLowerCase() === e);
  },
  find(number) {
    const n = String(number).trim().toUpperCase();
    return this.all().find(o => o.number === n);
  }
};

/**
 * Promo codes. The applied code is saved so it carries over from the
 * bag page to checkout. Codes are checked against this list only.
 */
const PROMOS = {
  STRIDE10: { label: '10% off', percent: 10 },
  STUDENT15: { label: '15% student discount', percent: 15 },
  FREESHIP: { label: 'Free delivery', freeShipping: true }
};

const Promo = (() => {
  const store = createPersistentStore('mussa-promo-v1', null, code =>
    ({ code: code && PROMOS[code] ? code : null, promo: code && PROMOS[code] ? PROMOS[code] : null }));
  return {
    apply(code) {
      const c = String(code).trim().toUpperCase();
      if (!PROMOS[c]) return false;
      store.write(c);
      return true;
    },
    clear() { store.write(null); },
    getState: store.getState,
    subscribe: store.subscribe
  };
})();

/** Prices for a bag: subtotal, promo discount and delivery. */
const SHIPPING = [
  { id: 'standard', name: 'Standard delivery', minDays: 3, maxDays: 5, price: 4.99, freeOver: FREE_SHIPPING_THRESHOLD },
  { id: 'express', name: 'Express delivery', minDays: 1, maxDays: 2, price: 9.99 },
  { id: 'nextday', name: 'Next working day', minDays: 1, maxDays: 1, price: 14.99 }
];

function calcTotals(methodId = 'standard') {
  const { items, subtotal, count } = Cart.getState();
  const { code, promo } = Promo.getState();
  const method = SHIPPING.find(s => s.id === methodId) || SHIPPING[0];
  const discount = promo && promo.percent ? Math.round(subtotal * promo.percent) / 100 : 0;
  let shipping = method.freeOver && subtotal >= method.freeOver ? 0 : method.price;
  if ((promo && promo.freeShipping) || items.length === 0) shipping = 0;
  return { items, count, subtotal, code, promo, discount, method, shipping, total: Math.max(0, subtotal - discount + shipping) };
}
