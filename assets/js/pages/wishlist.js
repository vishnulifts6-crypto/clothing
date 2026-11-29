import { wishlist } from '../lib/wishlist.js';
import { escapeHtml, money } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';

function rowMarkup(item) {
  const href = `product.html?slug=${encodeURIComponent(item.slug)}`;
  return `
    <li class="flex gap-5 border-b border-line py-7">
      <a href="${href}" class="block w-24 shrink-0 overflow-hidden bg-sand sm:w-32">
        ${pictureTag(item.image, { alt: item.name, className: 'aspect-[3/4] w-full object-cover', sizes: '128px' })}
      </a>
      <div class="flex min-w-0 flex-1 flex-col justify-between">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <h2 class="truncate font-display text-lg leading-snug">
              <a href="${href}" class="link-underline">${escapeHtml(item.name)}</a>
            </h2>
            <p class="mt-1.5 text-[13px] text-graphite">${money(item.price)}</p>
          </div>
          <button type="button" class="grid h-9 w-9 shrink-0 place-items-center text-muted transition-colors hover:text-ink" data-wishlist-remove="${escapeHtml(String(item.productId))}" aria-label="Remove ${escapeHtml(item.name)} from wishlist">
            ${icon('x', { size: 16 })}
          </button>
        </div>
        <a href="${href}" class="btn-outline mt-4 w-fit">Select options</a>
      </div>
    </li>`;
}

function emptyMarkup() {
  return `
    <div class="flex flex-col items-center justify-center border border-line px-6 py-20 text-center">
      <span class="mb-5 text-muted">${icon('heart', { size: 30, strokeWidth: 1 })}</span>
      <h2 class="display-md text-2xl">Nothing saved yet</h2>
      <p class="mt-3 max-w-sm text-sm leading-relaxed text-muted">Tap the heart on any piece to keep it here while you decide.</p>
      <a href="new.html" class="btn-outline mt-7">Browse new in</a>
    </div>`;
}

function render() {
  const mount = document.getElementById('wishlist-items');
  const count = document.querySelector('[data-wishlist-count]');
  if (!mount) return;
  const items = wishlist.items();
  if (count) count.textContent = String(items.length);
  mount.innerHTML = items.length ? `<ul>${items.map(rowMarkup).join('')}</ul>` : emptyMarkup();
}

export function init() {
  render();
  wishlist.onChange(render);

  document.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-wishlist-remove]');
    if (!remove) return;
    wishlist.remove(remove.dataset.wishlistRemove);
    toast('Removed from your wishlist');
  });
}
