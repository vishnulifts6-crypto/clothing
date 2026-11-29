import { escapeHtml, money, discountPercent } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from './icons.js';
import { wishlist } from '../lib/wishlist.js';

export function productCard(product, { eager = false, sizes = '(min-width: 1280px) 22vw, (min-width: 768px) 33vw, 48vw' } = {}) {
  const image = product.images?.[0];
  const compare = Number(product.compare_at_price) || 0;
  const off = discountPercent(product.price, compare);
  const colors = [...new Map((product.variants || []).map((v) => [v.color, v.color_hex])).entries()].slice(0, 4);
  const soldOut = (product.variants || []).every((v) => v.stock <= 0);
  const liked = wishlist.has(product.id);
  const href = `product.html?slug=${encodeURIComponent(product.slug)}`;

  return `
    <article class="product-card group relative" data-product-card>
      <a href="${href}" class="card-media block aspect-[3/4] relative" aria-label="${escapeHtml(product.name)}">
        ${pictureTag(image?.url, {
          alt: image?.alt || product.name,
          className: 'h-full w-full object-cover',
          eager,
          sizes,
        })}
        <div class="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          ${product.is_new ? '<span class="badge">New</span>' : ''}
          ${off ? `<span class="badge">${off}% off</span>` : ''}
          ${soldOut ? '<span class="badge-dark">Sold out</span>' : ''}
        </div>
        <div class="quick-actions">
          <span class="flex flex-1 items-center justify-center gap-2 bg-bone/95 px-4 py-2.5 text-[10px] uppercase tracking-widest2 text-ink backdrop-blur transition-colors hover:bg-ink hover:text-bone">
            View piece ${icon('arrow-up-right', { size: 13 })}
          </span>
        </div>
      </a>

      <button
        type="button"
        class="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-bone/85 text-ink backdrop-blur transition-all duration-300 hover:bg-ink hover:text-bone ${liked ? 'text-clay' : ''}"
        data-wishlist-toggle
        data-product-id="${escapeHtml(String(product.id))}"
        data-product-slug="${escapeHtml(product.slug)}"
        data-product-name="${escapeHtml(product.name)}"
        data-product-price="${product.price}"
        data-product-image="${escapeHtml(image?.url || '')}"
        aria-label="${liked ? 'Remove from wishlist' : 'Save to wishlist'}"
        aria-pressed="${liked}"
      >
        ${icon('heart', { size: 16, className: liked ? 'fill-current' : '' })}
      </button>

      <div class="mt-3.5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="truncate text-[13px] font-normal tracking-wide text-ink">
            <a href="${href}" class="link-underline">${escapeHtml(product.name)}</a>
          </h3>
          <p class="mt-0.5 text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(product.category_name || product.department || '')}</p>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-[13px] text-ink">${money(product.price)}</p>
          ${compare > Number(product.price) ? `<p class="text-[11px] text-muted line-through">${money(compare)}</p>` : ''}
        </div>
      </div>

      ${colors.length ? `
        <div class="mt-2 flex items-center gap-1.5" aria-hidden="true">
          ${colors.map(([, hex]) => `<span class="h-2.5 w-2.5 rounded-full border border-ink/15" style="background:${escapeHtml(hex || '#ccc')}"></span>`).join('')}
        </div>` : ''}
    </article>
  `;
}

export function skeletonCard() {
  return `
    <div class="animate-pulse">
      <div class="skeleton aspect-[3/4] w-full"></div>
      <div class="mt-4 h-3 w-2/3 skeleton"></div>
      <div class="mt-2 h-3 w-1/3 skeleton"></div>
    </div>
  `;
}

export function emptyState({ title, message, actionLabel, actionHref, iconName = 'package' }) {
  return `
    <div class="col-span-full flex flex-col items-center justify-center border border-line bg-bone/60 px-6 py-20 text-center">
      <span class="mb-5 text-muted">${icon(iconName, { size: 30, strokeWidth: 1 })}</span>
      <h3 class="display-md text-2xl">${escapeHtml(title)}</h3>
      <p class="mt-3 max-w-sm text-sm leading-relaxed text-muted">${escapeHtml(message)}</p>
      ${actionLabel ? `<a href="${actionHref}" class="btn-outline mt-7">${escapeHtml(actionLabel)}</a>` : ''}
    </div>
  `;
}
