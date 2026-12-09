/**
 * data.js
 * Product catalogue, categories and reviews used by the store.
 * Kept as plain JS (not JSON + fetch) so the site also works when
 * index.html is opened directly from disk (file://).
 */

const SIZES = [5, 6, 7, 8, 9, 10, 11, 12];

const CATEGORIES = [
  { id: 'running', image: 'assets/images/categories/running.jpg',    name: 'Running',    tagline: 'Light, fast, responsive',   tint: '#ffe3db', colours: { upper: '#ff5a36', sole: '#ffffff', accent: '#1d1d1f', laces: '#ffffff' } },
  { id: 'lifestyle', image: 'assets/images/categories/lifestyle.jpg',  name: 'Lifestyle',  tagline: 'Everyday street style',     tint: '#efe9dd', colours: { upper: '#f5f1e8', sole: '#e9dcc4', accent: '#2b2b2b', laces: '#f5f1e8' } },
  { id: 'basketball', image: 'assets/images/categories/basketball.jpg', name: 'Basketball', tagline: 'Built for the court',       tint: '#dde4ff', colours: { upper: '#2948ff', sole: '#ffffff', accent: '#ffcc00', laces: '#ffffff' } },
  { id: 'hiking', image: 'assets/images/categories/hiking.jpg',     name: 'Hiking',     tagline: 'Grip for any terrain',      tint: '#e2ead9', colours: { upper: '#4f6b3a', sole: '#2d2d2d', accent: '#d9a441', laces: '#d9a441' } }
];

const PRODUCTS = [
  {
    id: 'aeroglide', name: 'AeroGlide Runner', category: 'running',
    image: 'assets/images/products/aeroglide.jpg',
    price: 89.99, oldPrice: 119.99, rating: 4.7, reviews: 214, badge: 'Sale',
    description: 'A featherweight daily trainer with a springy foam midsole and a breathable knit upper.',
    soldOut: [12],
    colourways: [
      { name: 'Blaze',    colours: { upper: '#ff5a36', sole: '#ffffff', accent: '#1d1d1f', laces: '#ffffff' } },
      { name: 'Midnight', colours: { upper: '#1f2a44', sole: '#f4f4f4', accent: '#3ddc97', laces: '#3ddc97' } },
      { name: 'Arctic',   colours: { upper: '#e8eef5', sole: '#ffffff', accent: '#4a7dff', laces: '#4a7dff' } }
    ]
  },
  {
    id: 'cloudstep', name: 'Cloudstep Lite', category: 'running',
    image: 'assets/images/products/cloudstep.jpg',
    price: 74.99, rating: 4.5, reviews: 162, badge: 'New',
    description: 'Soft cushioning for easy miles and recovery days, with a roomy toe box.',
    soldOut: [],
    colourways: [
      { name: 'Lime',  colours: { upper: '#c6f432', sole: '#222222', accent: '#222222', laces: '#222222' } },
      { name: 'Slate', colours: { upper: '#5b6573', sole: '#ffffff', accent: '#ff5a36', laces: '#ffffff' } }
    ]
  },
  {
    id: 'metro', name: 'Metro Classic', category: 'lifestyle',
    image: 'assets/images/products/metro.jpg',
    price: 64.99, rating: 4.8, reviews: 389, badge: 'Bestseller',
    description: 'A clean, timeless low-top in premium canvas, made to go with everything.',
    soldOut: [5],
    colourways: [
      { name: 'Chalk', colours: { upper: '#f5f1e8', sole: '#e9dcc4', accent: '#2b2b2b', laces: '#f5f1e8' } },
      { name: 'Ink',   colours: { upper: '#202124', sole: '#f5f1e8', accent: '#c9a227', laces: '#f5f1e8' } },
      { name: 'Clay',  colours: { upper: '#c26a4a', sole: '#f5f1e8', accent: '#3b2a20', laces: '#f5f1e8' } }
    ]
  },
  {
    id: 'retrocourt', name: 'Retro Court 86', category: 'lifestyle',
    image: 'assets/images/products/retrocourt.jpg',
    price: 79.99, oldPrice: 94.99, rating: 4.6, reviews: 97, badge: 'Sale',
    description: 'Eighties tennis styling with a vintage-look gum sole and a leather upper.',
    soldOut: [],
    colourways: [
      { name: 'White / Green', colours: { upper: '#ffffff', sole: '#f0e6d2', accent: '#1e7a46', laces: '#ffffff' } },
      { name: 'White / Navy',  colours: { upper: '#ffffff', sole: '#f0e6d2', accent: '#1f3a93', laces: '#ffffff' } }
    ]
  },
  {
    id: 'skyrise', name: 'SkyRise Pro', category: 'basketball',
    image: 'assets/images/products/skyrise.jpg',
    price: 129.99, rating: 4.9, reviews: 141, badge: 'New',
    description: 'Explosive court feel with ankle support and a responsive forefoot unit.',
    soldOut: [6, 7],
    colourways: [
      { name: 'Royal',   colours: { upper: '#2948ff', sole: '#ffffff', accent: '#ffcc00', laces: '#ffffff' } },
      { name: 'Crimson', colours: { upper: '#c8102e', sole: '#111111', accent: '#ffffff', laces: '#111111' } }
    ]
  },
  {
    id: 'courtline', name: 'Courtline Elite', category: 'basketball',
    image: 'assets/images/products/courtline.jpg',
    price: 109.99, rating: 4.4, reviews: 76,
    description: 'A grippy herringbone outsole and a lockdown fit for quick cuts.',
    soldOut: [],
    colourways: [
      { name: 'Blackout', colours: { upper: '#121212', sole: '#ff5a36', accent: '#ff5a36', laces: '#121212' } },
      { name: 'Ice',      colours: { upper: '#dff3ff', sole: '#ffffff', accent: '#00a3e0', laces: '#ffffff' } }
    ]
  },
  {
    id: 'ridgeback', name: 'Ridgeback Trail', category: 'hiking',
    image: 'assets/images/products/ridgeback.jpg',
    price: 119.99, rating: 4.7, reviews: 188, badge: 'Waterproof',
    description: 'A sealed waterproof membrane and deep lugs for muddy, technical trails.',
    soldOut: [11],
    colourways: [
      { name: 'Moss', colours: { upper: '#4f6b3a', sole: '#2d2d2d', accent: '#d9a441', laces: '#d9a441' } },
      { name: 'Sand', colours: { upper: '#c8b38a', sole: '#3a3a3a', accent: '#7a4b2a', laces: '#7a4b2a' } }
    ]
  },
  {
    id: 'summit', name: 'Summit Trek', category: 'hiking',
    image: 'assets/images/products/summit.jpg',
    price: 139.99, oldPrice: 159.99, rating: 4.8, reviews: 102, badge: 'Sale',
    description: 'A rugged hiker with a rock plate, toe bumper and all-day cushioning.',
    soldOut: [],
    colourways: [
      { name: 'Granite', colours: { upper: '#5c636e', sole: '#1c1c1c', accent: '#ff7a00', laces: '#ff7a00' } },
      { name: 'Forest',  colours: { upper: '#24452f', sole: '#1c1c1c', accent: '#e5e5e5', laces: '#e5e5e5' } }
    ]
  }
];

const TESTIMONIALS = [
  { name: 'Amira K.',  role: 'Marathon runner',   rating: 5, text: 'The AeroGlide is the lightest trainer I have owned. I took four minutes off my half-marathon PB in my first month.' },
  { name: 'Daniel O.', role: 'Weekend hiker',     rating: 5, text: 'I wore the Ridgeback through a soaking Lake District weekend and my feet stayed completely dry. Great grip on wet rock.' },
  { name: 'Priya S.',  role: 'Student',           rating: 4, text: 'I love designing my own colours. Delivery was quick and the Metro Classics go with literally everything.' },
  { name: 'Josh T.',   role: 'Amateur baller',    rating: 5, text: 'The SkyRise Pro feels locked in on every cut. The ankle support is excellent and they look great too.' }
];

/** Colours offered in the hero customiser. */
const CUSTOM_PALETTE = [
  { name: 'Blaze',     hex: '#ff5a36' },
  { name: 'Sunshine',  hex: '#ffcc00' },
  { name: 'Lime',      hex: '#c6f432' },
  { name: 'Mint',      hex: '#3ddc97' },
  { name: 'Sky',       hex: '#4a7dff' },
  { name: 'Royal',     hex: '#2948ff' },
  { name: 'Violet',    hex: '#8b5cf6' },
  { name: 'Rose',      hex: '#ff6fa8' },
  { name: 'Crimson',   hex: '#c8102e' },
  { name: 'Chalk',     hex: '#f5f1e8' },
  { name: 'White',     hex: '#ffffff' },
  { name: 'Graphite',  hex: '#3a3f47' },
  { name: 'Black',     hex: '#121212' }
];

const CUSTOM_PRICE = 99.0;
const FREE_SHIPPING_THRESHOLD = 50;
