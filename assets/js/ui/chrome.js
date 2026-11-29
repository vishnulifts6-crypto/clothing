import { CONFIG, DEPARTMENTS } from '../lib/config.js';
import { cart } from '../lib/cart.js';
import { wishlist } from '../lib/wishlist.js';
import { usingDemoData, subscribeToNewsletter } from '../lib/store.js';
import { getSession } from '../lib/supabase.js';
import { escapeHtml, money } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from './icons.js';
import { toast } from './toast.js';

const NAV_CATEGORIES = {
  women: [
    ['women-tops', 'Tops'],
    ['women-shirts', 'Shirts'],
    ['women-dresses', 'Dresses'],
    ['women-trousers', 'Trousers'],
    ['women-jeans', 'Jeans'],
    ['women-jackets', 'Jackets & coats'],
  ],
  men: [
    ['men-t-shirts', 'T-shirts'],
    ['men-shirts', 'Shirts'],
    ['men-trousers', 'Trousers'],
    ['men-jeans', 'Jeans'],
    ['men-jackets', 'Jackets & coats'],
  ],
  accessories: [
    ['bags', 'Bags'],
    ['belts', 'Belts'],
    ['caps', 'Caps'],
    ['wallets', 'Wallets'],
  ],
};

function isActive(page, slug) {
  if (page === slug) return true;
  if (slug === 'new' && page === 'search') return false;
  return false;
}

function navItem(department, page) {
  const hasMenu = NAV_CATEGORIES[department.slug];
  const chevron = hasMenu ? icon('chevron-down', { size: 12, className: 'mt-px opacity-60' }) : '';
  const active = isActive(page, department.slug);
  const panel = hasMenu
    ? `<div class="invisible absolute left-0 top-full w-60 translate-y-2 border border-line bg-bone p-6 opacity-0 shadow-[0_24px_60px_-36px_rgba(0,0,0,.5)] transition-all duration-300 ease-premium group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
        <p class="eyebrow mb-4">Shop ${escapeHtml(department.name)}</p>
        <ul class="space-y-3">
          ${NAV_CATEGORIES[department.slug]
            .map(([slug, label]) => `<li><a href="${department.slug}.html?category=${slug}" class="text-[12px] tracking-wide text-graphite transition-colors hover:text-ink">${escapeHtml(label)}</a></li>`)
            .join('')}
          <li class="pt-2"><a href="${department.slug}.html" class="link-underline text-[10px] uppercase tracking-widest2">View all</a></li>
        </ul>
      </div>`
    : '';

  return `<div class="group relative">
    <a href="${department.href}" class="nav-link flex items-center gap-1.5 ${active ? 'text-ink' : ''}">${escapeHtml(department.name)} ${chevron}</a>
    ${panel}
  </div>`;
}

function headerMarkup(page) {
  return `
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[120] focus:bg-ink focus:px-4 focus:py-2 focus:text-bone">Skip to content</a>

    <div class="bg-ink text-bone">
      <div class="shell flex h-9 items-center justify-between gap-4 text-[9px] uppercase tracking-widest2 sm:text-[10px]">
        <span class="hidden sm:inline opacity-60">Est. 2018 · Mumbai</span>
        <span class="mx-auto sm:mx-0">Complimentary shipping on orders above ${money(CONFIG.freeShippingThreshold)}</span>
        <a href="track.html" class="hidden shrink-0 opacity-60 transition-opacity hover:opacity-100 sm:inline">Track order</a>
      </div>
    </div>

    <header id="site-header" class="sticky top-0 z-40 border-b border-line bg-bone/90 backdrop-blur-md">
      <div class="shell grid h-[62px] grid-cols-[1fr_auto_1fr] items-center lg:h-20">
        <div class="flex items-center gap-6">
          <button type="button" id="menu-toggle" class="grid h-10 w-10 -ml-2 place-items-center text-ink lg:hidden" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-menu">
            ${icon('menu', { size: 20 })}
          </button>
          <nav class="hidden items-center gap-7 lg:flex" aria-label="Primary">
            ${DEPARTMENTS.map((department) => navItem(department, page)).join('')}
          </nav>
        </div>

        <a href="index.html" class="justify-self-center whitespace-nowrap font-display text-[19px] tracking-[0.24em] text-ink sm:text-[23px] lg:text-[26px]" aria-label="Maison Élan — home">
          MAISON&nbsp;ÉLAN
        </a>

        <div class="flex items-center justify-end gap-1.5 sm:gap-3">
          <button type="button" data-open-search class="grid h-10 w-10 place-items-center text-ink transition-opacity hover:opacity-60" aria-label="Search">
            ${icon('search', { size: 19 })}
          </button>
          <a href="account.html" data-account-link class="hidden h-10 w-10 place-items-center text-ink transition-opacity hover:opacity-60 sm:grid" aria-label="Account">
            ${icon('user', { size: 19 })}
          </a>
          <a href="wishlist.html" class="relative grid h-10 w-10 place-items-center text-ink transition-opacity hover:opacity-60" aria-label="Wishlist">
            ${icon('heart', { size: 19 })}
            <span data-wishlist-badge class="absolute right-0.5 top-0.5 hidden h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[9px] leading-none text-bone">0</span>
          </a>
          <button type="button" data-open-cart class="relative grid h-10 w-10 place-items-center text-ink transition-opacity hover:opacity-60" aria-label="Shopping bag">
            ${icon('bag', { size: 19 })}
            <span data-cart-badge class="absolute right-0.5 top-0.5 hidden h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[9px] leading-none text-bone">0</span>
          </button>
        </div>
      </div>
    </header>

    <div id="preview-banner" class="hidden bg-sand text-graphite">
      <div class="shell flex h-9 items-center justify-between gap-3 text-[10px] tracking-wide">
        <p class="truncate"><span class="uppercase tracking-widest2">Preview mode</span> — sample catalogue shown. Add your Supabase credentials to enable accounts, orders and checkout.</p>
        <button type="button" data-dismiss-preview class="shrink-0 uppercase tracking-widest2 underline underline-offset-4">Dismiss</button>
      </div>
    </div>`;
}

function footerMarkup() {
  const year = new Date().getFullYear();
  return `
    <section class="border-t border-line bg-sand/60">
      <div class="shell grid gap-10 py-14 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-16">
        <div>
          <p class="eyebrow">The Élan Letter</p>
          <h2 class="display-md mt-3">First access to new collections.</h2>
          <p class="mt-3 max-w-md text-sm leading-relaxed text-graphite/80">
            Collection notes, private previews and studio stories — sent occasionally, never often.
          </p>
        </div>
        <form id="newsletter-form" class="flex flex-col gap-3 sm:flex-row" novalidate>
          <label for="newsletter-email" class="sr-only">Email address</label>
          <input id="newsletter-email" name="email" type="email" autocomplete="email" required placeholder="Email address" class="field flex-1 border-ink/20 bg-transparent">
          <button type="submit" class="btn-solid">Subscribe</button>
        </form>
      </div>
    </section>

    <footer class="bg-ink text-bone">
      <div class="shell py-14">
        <div class="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.3fr_repeat(3,minmax(0,1fr))]">
          <div>
            <p class="font-display text-[24px] tracking-[0.24em]">MAISON&nbsp;ÉLAN</p>
            <p class="mt-4 max-w-xs text-[13px] leading-relaxed text-bone/60">
              Considered clothing made in small runs from natural fibres. Designed in Mumbai, made responsibly in India.
            </p>
            <a href="about.html" class="link-underline mt-6 inline-block text-[10px] uppercase tracking-widest2 text-bone/80">Our story</a>
          </div>

          <div>
            <p class="eyebrow text-bone/40">Shop</p>
            <ul class="mt-5 space-y-3 text-[12px] text-bone/75">
              <li><a class="link-underline" href="new.html">New in</a></li>
              <li><a class="link-underline" href="women.html">Women</a></li>
              <li><a class="link-underline" href="men.html">Men</a></li>
              <li><a class="link-underline" href="accessories.html">Accessories</a></li>
            </ul>
          </div>

          <div>
            <p class="eyebrow text-bone/40">Client care</p>
            <ul class="mt-5 space-y-3 text-[12px] text-bone/75">
              <li><a class="link-underline" href="track.html">Track your order</a></li>
              <li><a class="link-underline" href="about.html#shipping">Shipping &amp; returns</a></li>
              <li><a class="link-underline" href="about.html#care">Product care</a></li>
              <li><a class="link-underline" href="account.html">My account</a></li>
            </ul>
          </div>

          <div>
            <p class="eyebrow text-bone/40">Contact</p>
            <ul class="mt-5 space-y-3 text-[12px] text-bone/75">
              <li><a class="link-underline" href="mailto:${CONFIG.supportEmail}">${CONFIG.supportEmail}</a></li>
              <li><a class="link-underline" href="tel:+912240001200">${CONFIG.supportPhone}</a></li>
              <li class="text-bone/50">${CONFIG.address}</li>
            </ul>
          </div>
        </div>

        <div class="mt-12 flex flex-col gap-4 border-t border-bone/15 pt-6 text-[10px] uppercase tracking-widest2 text-bone/45 md:flex-row md:items-center md:justify-between">
          <p>© ${year} Maison Élan. All rights reserved.</p>
          <p class="flex items-center gap-2 text-bone/55">${icon('lock', { size: 13 })} Secure payments by Razorpay · UPI · Cards</p>
        </div>
      </div>
    </footer>`;
}

function overlaysMarkup() {
  return `
    <div id="mobile-menu" class="fixed inset-0 z-[80] hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div class="absolute inset-0 bg-ink/40 backdrop-blur-sm" data-close-menu></div>
      <div class="absolute inset-y-0 left-0 flex w-full max-w-sm flex-col bg-bone transition-transform duration-500 ease-premium">
        <div class="flex items-center justify-between border-b border-line px-6 py-5">
          <span class="font-display text-[17px] tracking-[0.24em]">MAISON ÉLAN</span>
          <button type="button" class="grid h-9 w-9 place-items-center" data-close-menu aria-label="Close menu">${icon('x', { size: 20 })}</button>
        </div>
        <nav class="flex-1 overflow-y-auto px-6 py-8" aria-label="Mobile">
          <ul class="space-y-6">
            <li><a href="new.html" class="font-display text-3xl">New In</a></li>
            ${['women', 'men', 'accessories']
              .map((slug) => {
                const department = DEPARTMENTS.find((d) => d.slug === slug);
                const categories = NAV_CATEGORIES[slug] || [];
                return `<li>
                  <a href="${department.href}" class="font-display text-3xl">${department.name}</a>
                  <ul class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                    ${categories.map(([catSlug, label]) => `<li><a href="${slug}.html?category=${catSlug}" class="text-[11px] uppercase tracking-widest2 text-muted">${label}</a></li>`).join('')}
                  </ul>
                </li>`;
              })
              .join('')}
            <li class="border-t border-line pt-6"><a href="about.html" class="text-[11px] uppercase tracking-widest2">Our story</a></li>
            <li><a href="track.html" class="text-[11px] uppercase tracking-widest2">Track order</a></li>
            <li><a href="account.html" class="text-[11px] uppercase tracking-widest2">Account</a></li>
          </ul>
        </nav>
      </div>
    </div>

    <div id="search-overlay" class="fixed inset-0 z-[85] hidden" role="dialog" aria-modal="true" aria-label="Search">
      <div class="absolute inset-0 bg-bone/98 backdrop-blur-md"></div>
      <div class="relative mx-auto w-full max-w-3xl px-6 pt-10 sm:pt-20">
        <div class="flex items-center justify-between">
          <p class="eyebrow">Search</p>
          <button type="button" class="grid h-10 w-10 place-items-center" data-close-search aria-label="Close search">${icon('x', { size: 22 })}</button>
        </div>
        <form action="search.html" method="get" role="search" class="mt-6">
          <div class="flex items-center gap-4 border-b border-ink pb-4">
            ${icon('search', { size: 22, className: 'text-muted' })}
            <label for="site-search" class="sr-only">Search products</label>
            <input id="site-search" name="q" type="search" placeholder="Search coats, silk, denim…" autocomplete="off" class="w-full bg-transparent font-display text-2xl placeholder:text-muted/60 focus:outline-none sm:text-3xl">
            <button type="submit" class="btn-quiet shrink-0">Search</button>
          </div>
        </form>
        <div class="mt-8">
          <p class="eyebrow">Suggestions</p>
          <div class="mt-4 flex flex-wrap gap-2">
            ${['Wool coat', 'Silk dress', 'Linen shirt', 'Denim', 'Leather'].map((term) => `<a href="search.html?q=${encodeURIComponent(term)}" class="chip">${term}</a>`).join('')}
          </div>
        </div>
        <div class="mt-10 hidden sm:block">
          <p class="eyebrow">Shop by department</p>
          <div class="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            ${DEPARTMENTS.map((d) => `<a href="${d.href}" class="font-display text-xl link-underline">${d.name}</a>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <div id="cart-drawer" class="fixed inset-0 z-[90] hidden" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div class="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" data-close-cart></div>
      <aside class="drawer-panel translate-x-full shadow-[-20px_0_80px_-30px_rgba(0,0,0,.4)]">
        <div class="flex items-center justify-between border-b border-line px-6 py-5">
          <p class="text-[11px] uppercase tracking-widest2">Shopping bag <span data-drawer-count class="text-muted">(0)</span></p>
          <button type="button" class="grid h-9 w-9 place-items-center" data-close-cart aria-label="Close bag">${icon('x', { size: 20 })}</button>
        </div>
        <div data-drawer-shipping class="px-6 pt-4"></div>
        <div data-cart-body class="flex-1 overflow-y-auto px-6 pb-6"></div>
        <div data-cart-footer class="border-t border-line px-6 py-5"></div>
      </aside>
    </div>`;
}

function renderDrawer() {
  const items = cart.items();
  const summary = cart.summary();
  const body = document.querySelector('[data-cart-body]');
  const footer = document.querySelector('[data-cart-footer]');
  const count = document.querySelector('[data-drawer-count]');
  const shipping = document.querySelector('[data-drawer-shipping]');
  if (!body || !footer) return;

  if (count) count.textContent = `(${summary.count})`;

  if (shipping) {
    if (!items.length) {
      shipping.innerHTML = '';
    } else {
      const threshold = CONFIG.freeShippingThreshold;
      const progress = Math.min(100, Math.round((summary.subtotal / threshold) * 100));
      shipping.innerHTML = `
        <p class="text-[11px] text-graphite">${summary.freeShippingRemaining > 0
          ? `You're ${money(summary.freeShippingRemaining)} away from complimentary shipping.`
          : 'Your order qualifies for complimentary shipping.'}</p>
        <div class="mt-3 h-px w-full bg-ink/10"><div class="h-px bg-ink transition-all duration-700" style="width:${progress}%"></div></div>`;
    }
  }

  if (!items.length) {
    body.innerHTML = `
      <div class="flex h-full flex-col items-center justify-center py-16 text-center">
        <span class="mb-4 text-muted">${icon('bag', { size: 28, strokeWidth: 1 })}</span>
        <p class="font-display text-2xl">Your bag is empty</p>
        <p class="mt-2 max-w-[240px] text-[13px] leading-relaxed text-muted">Discover the new season — quietly considered pieces, made to last.</p>
        <a href="new.html" class="btn-outline mt-7">Explore new in</a>
      </div>`;
    footer.innerHTML = '';
    return;
  }

  body.innerHTML = `
    <ul class="divide-y divide-line">
      ${items
        .map(
          (item) => `
        <li class="flex gap-4 py-5">
          <a href="product.html?slug=${encodeURIComponent(item.slug)}" class="block w-[76px] shrink-0 overflow-hidden bg-sand">
            ${pictureTag(item.image, { alt: item.name, className: 'aspect-[3/4] w-full object-cover', sizes: '76px' })}
          </a>
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="truncate text-[13px]">${escapeHtml(item.name)}</p>
                <p class="mt-1 text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(item.color || '')}${item.color && item.size ? ' · ' : ''}${escapeHtml(item.size || '')}</p>
              </div>
              <p class="shrink-0 text-[13px]">${money(item.price)}</p>
            </div>
            <div class="mt-3 flex items-center justify-between">
              <div class="flex items-center border border-line">
                <button type="button" class="grid h-8 w-8 place-items-center text-graphite hover:text-ink" data-cart-dec="${escapeHtml(item.key)}" aria-label="Decrease quantity">${icon('minus', { size: 13 })}</button>
                <span class="w-8 text-center text-[12px]">${item.quantity}</span>
                <button type="button" class="grid h-8 w-8 place-items-center text-graphite hover:text-ink" data-cart-inc="${escapeHtml(item.key)}" aria-label="Increase quantity">${icon('plus', { size: 13 })}</button>
              </div>
              <button type="button" class="text-[10px] uppercase tracking-widest2 text-muted hover:text-ink" data-cart-remove="${escapeHtml(item.key)}">Remove</button>
            </div>
          </div>
        </li>`
        )
        .join('')}
    </ul>`;

  footer.innerHTML = `
    <div class="flex items-center justify-between text-[12px]">
      <span class="uppercase tracking-widest2 text-muted">Subtotal</span>
      <span>${summary.subtotalLabel}</span>
    </div>
    <p class="mt-2 text-[11px] text-muted">Shipping and taxes calculated at checkout.</p>
    <a href="checkout.html" class="btn-solid mt-5 w-full">Proceed to checkout</a>
    <a href="cart.html" class="mt-3 block text-center text-[10px] uppercase tracking-widest2 text-graphite underline-offset-4 hover:underline">View bag</a>`;
}

function updateBadges() {
  const cartCount = cart.count();
  const wishCount = wishlist.count();
  document.querySelectorAll('[data-cart-badge]').forEach((badge) => {
    badge.textContent = String(cartCount);
    badge.classList.toggle('hidden', cartCount === 0);
    badge.classList.toggle('grid', cartCount > 0);
  });
  document.querySelectorAll('[data-wishlist-badge]').forEach((badge) => {
    badge.textContent = String(wishCount);
    badge.classList.toggle('hidden', wishCount === 0);
    badge.classList.toggle('grid', wishCount > 0);
  });
}

function openLayer(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  if (id === 'cart-drawer') {
    renderDrawer();
    const panel = el.querySelector('aside');
    requestAnimationFrame(() => panel?.classList.remove('translate-x-full'));
  }
  if (id === 'search-overlay') {
    setTimeout(() => el.querySelector('input')?.focus(), 80);
  }
}

function closeLayer(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (id === 'cart-drawer') {
    el.querySelector('aside')?.classList.add('translate-x-full');
    setTimeout(() => el.classList.add('hidden'), 220);
  } else {
    el.classList.add('hidden');
  }
  if (!['mobile-menu', 'search-overlay', 'cart-drawer'].some((other) => other !== id && !document.getElementById(other)?.classList.contains('hidden'))) {
    document.body.style.overflow = '';
  }
}

export async function initChrome() {
  const page = document.body.dataset.page || '';
  const headerMount = document.getElementById('site-header-slot');
  const footerMount = document.getElementById('site-footer-slot');
  if (headerMount) headerMount.innerHTML = headerMarkup(page);
  if (footerMount) footerMount.innerHTML = footerMarkup();
  document.body.insertAdjacentHTML('beforeend', overlaysMarkup());
  updateBadges();
  renderDrawer();

  if (usingDemoData && !sessionStorage.getItem('elan_preview_dismissed')) {
    document.getElementById('preview-banner')?.classList.remove('hidden');
  }

  // Signed-in state on the account link.
  try {
    const session = await getSession();
    if (session) {
      document.querySelectorAll('[data-account-link]').forEach((link) => {
        link.setAttribute('aria-label', 'My account — signed in');
        link.classList.add('relative');
        link.insertAdjacentHTML('beforeend', '<span class="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-clay"></span>');
      });
    }
  } catch {
    /* auth is non-critical for browsing */
  }

  // Delegated interactions.
  document.addEventListener('click', (event) => {
    const target = event.target.closest('button, a');
    if (!target) return;

    if (target.matches('[data-open-cart]')) return openLayer('cart-drawer');
    if (target.matches('[data-close-cart]')) return closeLayer('cart-drawer');
    if (target.matches('[data-open-search]')) return openLayer('search-overlay');
    if (target.matches('[data-close-search]')) return closeLayer('search-overlay');
    if (target.matches('#menu-toggle, [data-open-menu]')) {
      openLayer('mobile-menu');
      return document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'true');
    }
    if (target.matches('[data-close-menu]')) {
      closeLayer('mobile-menu');
      return document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false');
    }
    if (target.matches('[data-dismiss-preview]')) {
      sessionStorage.setItem('elan_preview_dismissed', '1');
      return document.getElementById('preview-banner')?.classList.add('hidden');
    }

    const inc = target.dataset.cartInc;
    if (inc) {
      const item = cart.items().find((entry) => entry.key === inc);
      if (item) cart.setQuantity(inc, item.quantity + 1);
      return;
    }
    const dec = target.dataset.cartDec;
    if (dec) {
      const item = cart.items().find((entry) => entry.key === dec);
      if (item) cart.setQuantity(dec, item.quantity - 1);
      return;
    }
    const remove = target.dataset.cartRemove;
    if (remove) {
      cart.remove(remove);
      toast('Removed from your bag');
      return;
    }

    const wishButton = target.closest('[data-wishlist-toggle]');
    if (wishButton) {
      event.preventDefault();
      const dataset = wishButton.dataset;
      const { added } = wishlist.toggle({
        id: dataset.productId,
        slug: dataset.productSlug,
        name: dataset.productName,
        price: Number(dataset.productPrice),
        images: [{ url: dataset.productImage }],
      });
      wishButton.setAttribute('aria-pressed', String(added));
      wishButton.classList.toggle('text-clay', added);
      wishButton.querySelector('svg')?.classList.toggle('fill-current', added);
      toast(added ? 'Saved to your wishlist' : 'Removed from wishlist', {
        action: added ? { href: 'wishlist.html', label: 'View' } : undefined,
      });
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    ['cart-drawer', 'search-overlay', 'mobile-menu'].forEach((id) => {
      if (!document.getElementById(id)?.classList.contains('hidden')) closeLayer(id);
    });
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('#newsletter-form');
    if (!form) return;
    event.preventDefault();
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const email = input?.value.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      toast('Please enter a valid email address.', { type: 'error' });
      input?.focus();
      return;
    }
    try {
      if (button) button.disabled = true;
      await subscribeToNewsletter(email);
      form.reset();
      toast('You are on the list. Welcome to Élan.', { type: 'success' });
    } catch (error) {
      toast(error.message || 'Subscription failed. Please try again.', { type: 'error' });
    } finally {
      if (button) button.disabled = false;
    }
  });

  cart.onChange(() => {
    updateBadges();
    renderDrawer();
  });
  wishlist.onChange(updateBadges);
}

export { renderDrawer };
