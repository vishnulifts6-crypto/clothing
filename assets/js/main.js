import { initChrome } from './ui/chrome.js';
import { initReveals, initHeroMotion, initImageFades } from './ui/animations.js';

const PAGE_MODULES = {
  home: () => import('./pages/home.js'),
  listing: () => import('./pages/listing.js'),
  search: () => import('./pages/listing.js'),
  product: () => import('./pages/product.js'),
  cart: () => import('./pages/cart.js'),
  checkout: () => import('./pages/checkout.js'),
  confirmation: () => import('./pages/confirmation.js'),
  track: () => import('./pages/track.js'),
  account: () => import('./pages/account.js'),
  wishlist: () => import('./pages/wishlist.js'),
};

async function boot() {
  try {
    await initChrome();
  } catch (error) {
    console.error('[chrome] failed to render', error);
  }

  initReveals();
  initImageFades();
  initHeroMotion();

  const page = document.body.dataset.page;
  const loader = PAGE_MODULES[page];
  if (!loader) return;

  try {
    const module = await loader();
    await module.init?.();
  } catch (error) {
    console.error(`[page:${page}] failed to initialise`, error);
    const mount = document.querySelector('[data-page-error]');
    if (mount) {
      mount.hidden = false;
      mount.textContent = error.message || 'Something went wrong while loading this page.';
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
