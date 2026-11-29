import { cart } from '../lib/cart.js';
import { fetchStoreSettings } from '../lib/store.js';
import { money, escapeHtml } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from '../ui/icons.js';

let settings = {};

function lineMarkup(item) {
  return `
    <li class="flex gap-5 border-b border-line py-7 sm:gap-7">
      <a href="product.html?slug=${encodeURIComponent(item.slug)}" class="block w-24 shrink-0 overflow-hidden bg-sand sm:w-32">
        ${pictureTag(item.image, { alt: item.name, className: 'aspect-[3/4] w-full object-cover', sizes: '128px' })}
      </a>
      <div class="flex min-w-0 flex-1 flex-col justify-between">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <h2 class="truncate font-display text-lg leading-snug">
              <a href="product.html?slug=${encodeURIComponent(item.slug)}" class="link-underline">${escapeHtml(item.name)}</a>
            </h2>
            <p class="mt-1.5 text-[10px] uppercase tracking-widest2 text-muted">
              ${item.color ? escapeHtml(item.color) : ''}${item.color && item.size ? ' · ' : ''}${item.size ? `Size ${escapeHtml(item.size)}` : ''}
            </p>
          </div>
          <div class="shrink-0 text-right">
            <p class="text-sm">${money(item.price * item.quantity)}</p>
            ${item.quantity > 1 ? `<p class="mt-0.5 text-[11px] text-muted">${money(item.price)} each</p>` : ''}
          </div>
        </div>

        <div class="mt-5 flex items-center justify-between gap-4">
          <div class="flex items-center border border-line">
            <button type="button" class="grid h-9 w-9 place-items-center text-graphite transition-colors hover:text-ink disabled:opacity-30" data-cart-dec="${escapeHtml(item.key)}" aria-label="Decrease quantity of ${escapeHtml(item.name)}" ${item.quantity <= 1 ? 'disabled' : ''}>
              ${icon('minus', { size: 13 })}
            </button>
            <span class="w-9 text-center text-[12px]">${item.quantity}</span>
            <button type="button" class="grid h-9 w-9 place-items-center text-graphite transition-colors hover:text-ink disabled:opacity-30" data-cart-inc="${escapeHtml(item.key)}" aria-label="Increase quantity of ${escapeHtml(item.name)}" ${item.quantity >= (item.maxQty || 10) ? 'disabled' : ''}>
              ${icon('plus', { size: 13 })}
            </button>
          </div>
          <button type="button" class="text-[10px] uppercase tracking-widest2 text-muted underline-offset-4 transition-colors hover:text-ink hover:underline" data-cart-remove="${escapeHtml(item.key)}">Remove</button>
        </div>
      </div>
    </li>`;
}

function summaryMarkup() {
  const summary = cart.summary(settings);
  return `
    <div class="space-y-3.5 text-[13px]">
      <div class="flex items-center justify-between">
        <span class="text-graphite">Subtotal</span>
        <span>${summary.subtotalLabel}</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-graphite">Shipping</span>
        <span>${summary.shippingLabel}</span>
      </div>
      <div class="flex items-center justify-between border-t border-line pt-3.5">
        <span class="text-[11px] uppercase tracking-widest2">Total</span>
        <span class="text-[15px]">${summary.totalLabel}</span>
      </div>
      <p class="text-[11px] leading-relaxed text-muted">Taxes included. Complimentary shipping above ${money(settings.free_shipping_threshold ?? 4999)}.</p>
    </div>
    <a href="checkout.html" class="btn-solid mt-6 w-full">Proceed to checkout</a>
    <a href="new.html" class="mt-4 block text-center text-[10px] uppercase tracking-widest2 text-graphite underline-offset-4 hover:underline">Continue shopping</a>`;
}

function emptyMarkup() {
  return `
    <div class="flex flex-col items-center justify-center border border-line px-6 py-20 text-center">
      <span class="mb-5 text-muted">${icon('bag', { size: 30, strokeWidth: 1 })}</span>
      <h2 class="display-md text-2xl">Your bag is empty</h2>
      <p class="mt-3 max-w-sm text-sm leading-relaxed text-muted">Pieces you add will appear here. Start with the new season.</p>
      <a href="new.html" class="btn-outline mt-7">Explore new in</a>
    </div>`;
}

function render() {
  const items = cart.items();
  const listMount = document.getElementById('cart-lines');
  const summaryMount = document.getElementById('cart-summary');
  const countEl = document.querySelector('[data-cart-page-count]');
  if (!listMount || !summaryMount) return;

  if (countEl) countEl.textContent = String(cart.count());

  if (!items.length) {
    listMount.innerHTML = emptyMarkup();
    summaryMount.innerHTML = '';
    const column = summaryMount.closest('[data-summary-column]');
    if (column) column.hidden = true;
    return;
  }

  const column = summaryMount.closest('[data-summary-column]');
  if (column) column.hidden = false;
  listMount.innerHTML = `<ul>${items.map(lineMarkup).join('')}</ul>`;
  summaryMount.innerHTML = summaryMarkup();
}

export async function init() {
  try {
    settings = (await fetchStoreSettings()) || {};
  } catch {
    settings = {};
  }
  render();
  cart.onChange(render);
}
