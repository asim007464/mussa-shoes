# StrideLab – Shoe E-commerce Web App

A Web Innovations (CSCCORE1H001) project: an interactive shoe store built with HTML, CSS and vanilla JavaScript (ES6+). No frameworks or build tools are needed.

## Features (landing page)
- **Live sneaker customiser.** Recolour the upper, accent, sole and laces, then add your design to the bag.
- **Generated SVG artwork.** Every shoe image is drawn in code by `createShoeSVG()` (`js/shoe.js`), so the site needs no product photos.
- **Product catalogue.** Filter by category, sort, search live (debounced), and switch colourways on each card.
- **Quick view modal.** Pick a colourway, size (sold-out sizes are disabled) and quantity.
- **Cart drawer.** Change quantities and see a free-delivery progress bar. The cart is saved in `localStorage`.
- **Wishlist.** Saved in `localStorage`.
- **Light and dark theme.** Follows your system setting and remembers your choice.
- **Animated extras.** A deal countdown timer, a testimonial carousel with autoplay, swipe and dots, and a newsletter form with validation.
- **Accessible.** Skip link, ARIA roles and labels, keyboard support and `prefers-reduced-motion` support.
- **Responsive.** Works from about 320px phones up to desktop.

## Project structure
```
shoe-store/
├── index.html          Landing page
├── css/styles.css      All styles (design tokens, themes, components)
├── js/
│   ├── data.js         Products, categories, reviews, palette
│   ├── shoe.js         SVG shoe generator + recolouring
│   ├── store.js        Cart & wishlist state (observable, persisted)
│   └── main.js         Page behaviour & UI wiring
├── assets/
│   ├── images/         favicon
│   ├── fonts/
│   └── data/
└── README.md
```

## Running locally
1. Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari). It works straight from disk.
2. Or serve the folder with a local server, for example:
   - VS Code **Live Server** extension, or
   - `npx serve .` / `python -m http.server 8000`, then visit http://localhost:8000

## Deployment
The site is fully static, so you can upload the folder to any static host (GitHub Pages, Netlify, Vercel).

## Browser support
Use the latest Chrome, Edge, Firefox or Safari. The page uses `<dialog>`, CSS `color-mix()`, `IntersectionObserver` and `localStorage`.

## Credits
- Font: [Outfit](https://fonts.google.com/specimen/Outfit) (Google Fonts, OFL).
- All illustrations were generated in code for this project.
