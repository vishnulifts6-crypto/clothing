import { fetchProductBySlug, fetchRelatedProducts } from '../lib/store.js';
import { cart } from '../lib/cart.js';
import { wishlist } from '../lib/wishlist.js';
import { escapeHtml, money, discountPercent, param } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { productCard } from '../ui/product-card.js';

const selection = { color: '', size: '', quantity: 1, imageIndex: 0 };
let product = null;

function setMeta(attribute, key, value) {
  if (!value) return;
  let tag = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', value);
}

function setLink(rel, href) {
  if (!href) return;
  let tag = document.head.querySelector(`link[rel="${rel}"]`);
  if (!tag) {
    tag = document.createElement('link');
    tag.setAttribute('rel', rel);
    document.head.appendChild(tag);
  }
  tag.setAttribute('href', href);
}

function updateDocumentMeta() {
  if (!product) return;
  const description = product.description.replace(/\s+/g, ' ').slice(0, 158);
  document.title = `${product.name} — Maison Élan`;
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', `${product.name} — Maison Élan`);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:type', 'product');
  setMeta('property', 'og:image', product.images?.[0]?.url || '');
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', `${product.name} — Maison Élan`);
  setMeta('name', 'twitter:description', description);
  setLink('canonical', `${location.origin}${location.pathname}?slug=${product.slug}`);

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.map((image) => (image.url.startsWith('http') ? image.url : `${location.origin}/${image.url}`)),
    brand: { '@type': 'Brand', name: 'Maison Élan' },
    sku: product.slug.toUpperCase(),
    category: product.category_name,
    offers: {
      '@type': 'Offer',
      url: `${location.origin}${location.pathname}?slug=${product.slug}`,
      priceCurrency: 'INR',
      price: Number(product.price).toFixed(2),
      availability: product.variants.some((v) => v.stock > 0)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'Maison Élan' },
    },
  };
  let script = document.getElementById('product-jsonld');
  if (!script) {
    script = document.createElement('script');
    script.id = 'product-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(ld);

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${location.origin}/index.html` },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.department.charAt(0).toUpperCase() + product.department.slice(1),
        item: `${location.origin}/${product.department}.html`,
      },
      { '@type': 'ListItem', position: 3, name: product.category_name, item: `${location.origin}/${product.department}.html?category=${product.category_slug}` },
      { '@type': 'ListItem', position: 4, name: product.name },
    ],
  };
  let breadcrumbScript = document.getElementById('breadcrumb-jsonld');
  if (!breadcrumbScript) {
    breadcrumbScript = document.createElement('script');
    breadcrumbScript.id = 'breadcrumb-jsonld';
    breadcrumbScript.type = 'application/ld+json';
    document.head.appendChild(breadcrumbScript);
  }
  breadcrumbScript.textContent = JSON.stringify(breadcrumbLd);
}

function breadcrumbs() {
  return `<nav aria-label="Breadcrumb" class="text-[10px] uppercase tracking-widest2 text-muted">
    <ol class="flex flex-wrap items-center gap-2">
      <li><a href="index.html" class="hover:text-ink">Home</a></li>
      <li aria-hidden="true">/</li>
      <li><a href="${product.department}.html" class="capitalize hover:text-ink">${escapeHtml(product.department)}</a></li>
      <li aria-hidden="true">/</li>
      <li><a href="${product.department}.html?category=${product.category_slug}" class="hover:text-ink">${escapeHtml(product.category_name)}</a></li>
      <li aria-hidden="true">/</li>
      <li class="text-graphite" aria-current="page">${escapeHtml(product.name)}</li>
    </ol>
  </nav>`;
}

function galleryMarkup() {
  const images = product.images;
  return `
    <div class="grid gap-0 lg:sticky lg:top-28">
      <div class="relative overflow-hidden bg-sand">
        <div id="gallery-main" class="aspect-[4/5]">
          ${pictureTag(images[selection.imageIndex]?.url, {
            alt: images[selection.imageIndex]?.alt || product.name,
            className: 'h-full w-full object-cover',
            sizes: '(min-width: 1024px) 50vw, 100vw',
            eager: true,
          })}
        </div>
        ${images.length > 1
          ? `<div class="absolute inset-x-0 bottom-0 flex items-center justify-between p-4">
              <button type="button" data-gallery-prev class="grid h-10 w-10 place-items-center rounded-full bg-bone/85 text-ink backdrop-blur transition-colors hover:bg-ink hover:text-bone" aria-label="Previous image">${icon('chevron-left', { size: 18 })}</button>
              <span class="bg-bone/80 px-3 py-1.5 text-[10px] tracking-widest2 backdrop-blur">${selection.imageIndex + 1} / ${images.length}</span>
              <button type="button" data-gallery-next class="grid h-10 w-10 place-items-center rounded-full bg-bone/85 text-ink backdrop-blur transition-colors hover:bg-ink hover:text-bone" aria-label="Next image">${icon('chevron-right', { size: 18 })}</button>
            </div>`
          : ''}
      </div>
      ${images.length > 1
        ? `<div class="mt-3 grid grid-cols-4 gap-3">
            ${images
              .map(
                (image, index) => `<button type="button" data-gallery-thumb="${index}" class="overflow-hidden bg-sand ${index === selection.imageIndex ? 'ring-1 ring-ink ring-offset-2 ring-offset-bone' : 'opacity-75 hover:opacity-100'}" aria-label="View image ${index + 1}">
                  ${pictureTag(image.url, { alt: image.alt || product.name, className: 'aspect-[4/5] w-full object-cover', sizes: '120px' })}
                </button>`
              )
              .join('')}
          </div>`
        : ''}
    </div>`;
}

function uniqueColors() {
  const map = new Map();
  product.variants.forEach((variant) => {
    if (!map.has(variant.color)) {
      map.set(variant.color, { color: variant.color, hex: variant.color_hex, stock: 0 });
    }
    map.get(variant.color).stock += variant.stock;
  });
  return [...map.values()];
}

function sizesForColor() {
  const sizes = new Map();
  product.variants
    .filter((variant) => variant.color === selection.color)
    .forEach((variant) => sizes.set(variant.size, (sizes.get(variant.size) || 0) + variant.stock));
  return [...sizes.entries()].map(([size, stock]) => ({ size, stock }));
}

function currentVariant() {
  return product.variants.find((v) => v.color === selection.color && v.size === selection.size) || null;
}

function stockMessage() {
  const variant = currentVariant();
  if (!variant) return '';
  if (variant.stock <= 0) return '<span class="text-[11px] uppercase tracking-widest2 text-rose-700">Sold out</span>';
  if (variant.stock <= 5) return `<span class="text-[11px] uppercase tracking-widest2 text-clay">Only ${variant.stock} left</span>`;
  return '<span class="text-[11px] uppercase tracking-widest2 text-emerald-700">In stock</span>';
}

function variantMarkup() {
  const colors = uniqueColors();
  const sizes = sizesForColor();
  return `
    <div class="mt-7">
      <div class="flex items-center justify-between">
        <p class="eyebrow">Colour</p>
        <p class="text-[11px] text-graphite">${escapeHtml(selection.color)}</p>
      </div>
      <div class="mt-3 flex flex-wrap gap-2.5">
        ${colors
          .map(
            (color) => `<button type="button" data-color="${escapeHtml(color.color)}" class="flex items-center gap-2 border px-2.5 py-2 text-[11px] tracking-wide transition-colors ${
              selection.color === color.color ? 'border-ink' : 'border-line hover:border-ink/50'
            }" aria-pressed="${selection.color === color.color}">
              <span class="h-4 w-4 rounded-full border border-ink/10" style="background:${escapeHtml(color.hex || '#ccc')}"></span>
              ${escapeHtml(color.color)}
            </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="mt-7">
      <div class="flex items-center justify-between">
        <p class="eyebrow">Size</p>
        <details class="relative">
          <summary class="cursor-pointer list-none text-[10px] uppercase tracking-widest2 text-muted underline underline-offset-4 hover:text-ink">Size guide</summary>
          <div class="absolute right-0 top-6 z-20 w-60 border border-line bg-bone p-4 text-[11px] leading-relaxed text-graphite shadow-xl">
            Cut with a relaxed, modern line. If you are between sizes, take the smaller size for outerwear and the larger size for knitwear.
          </div>
        </details>
      </div>
      <div class="mt-3 flex flex-wrap gap-2">
        ${sizes
          .map(
            ({ size, stock }) => `<button type="button" data-size="${escapeHtml(size)}" ${stock <= 0 ? 'disabled' : ''} class="min-w-[48px] border px-3 py-2.5 text-[11px] tracking-widest2 transition-colors ${
              selection.size === size ? 'border-ink bg-ink text-bone' : stock <= 0 ? 'cursor-not-allowed border-line/60 text-muted/50 line-through' : 'border-line text-graphite hover:border-ink'
            }" aria-pressed="${selection.size === size}">${escapeHtml(size)}</button>`
          )
          .join('')}
      </div>
      <div class="mt-3 h-4">${stockMessage()}</div>
    </div>

    <div class="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center">
      <div class="flex w-fit items-center border border-line">
        <button type="button" data-qty-dec class="grid h-11 w-11 place-items-center hover:text-ink" aria-label="Decrease quantity">${icon('minus', { size: 14 })}</button>
        <span class="w-10 text-center text-[13px]" data-qty-value>${selection.quantity}</span>
        <button type="button" data-qty-inc class="grid h-11 w-11 place-items-center hover:text-ink" aria-label="Increase quantity">${icon('plus', { size: 14 })}</button>
      </div>
      <div class="flex flex-1 flex-col gap-3 sm:flex-row">
        <button type="button" data-add-to-cart class="btn-solid flex-1">Add to bag</button>
        <button type="button" data-buy-now class="btn-outline flex-1">Buy now</button>
      </div>
    </div>

    <button type="button" data-wishlist-toggle
      data-product-id="${escapeHtml(String(product.id))}"
      data-product-slug="${escapeHtml(product.slug)}"
      data-product-name="${escapeHtml(product.name)}"
      data-product-price="${product.price}"
      data-product-image="${escapeHtml(product.images?.[0]?.url || '')}"
      class="mt-5 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest2 text-graphite hover:text-ink">
      ${icon('heart', { size: 14, className: wishlist.has(product.id) ? 'fill-current' : '' })}
      ${wishlist.has(product.id) ? 'Saved to wishlist' : 'Save to wishlist'}
    </button>`;
}

function infoMarkup() {
  const compare = Number(product.compare_at_price) || 0;
  const off = discountPercent(product.price, compare);
  return `
    <div class="lg:pl-4">
      ${breadcrumbs()}
      <p class="eyebrow mt-8">${escapeHtml(product.category_name)} · ${product.is_new ? 'New season' : 'Collection'}</p>
      <h1 class="display-lg mt-3">${escapeHtml(product.name)}</h1>
      <div class="mt-4 flex items-center gap-3">
        <p class="text-[15px]">${money(product.price)}</p>
        ${compare > Number(product.price) ? `<p class="text-[13px] text-muted line-through">${money(compare)}</p><p class="text-[11px] uppercase tracking-widest2 text-clay">${off}% off</p>` : ''}
      </div>
      <p class="mt-6 max-w-lg text-[13px] leading-[1.9] text-graphite/90">${escapeHtml(product.description)}</p>

      <div data-variant-region>${variantMarkup()}</div>

      <div class="mt-9 grid gap-3 border-y border-line py-5 sm:grid-cols-3">
        <div class="flex items-center gap-2.5 text-[11px] text-graphite">${icon('truck', { size: 16, className: 'text-clay' })} Free shipping over ₹4,999</div>
        <div class="flex items-center gap-2.5 text-[11px] text-graphite">${icon('rotate-ccw', { size: 16, className: 'text-clay' })} 30-day returns</div>
        <div class="flex items-center gap-2.5 text-[11px] text-graphite">${icon('lock', { size: 16, className: 'text-clay' })} Secure Razorpay payment</div>
      </div>

      <div class="mt-8 divide-y divide-line border-y border-line">
        <details class="group py-4" open>
          <summary class="flex cursor-pointer list-none items-center justify-between text-[11px] uppercase tracking-widest2">
            Product information ${icon('chevron-down', { size: 14, className: 'transition-transform group-open:rotate-180' })}
          </summary>
          <div class="mt-3 space-y-3 text-[12.5px] leading-relaxed text-graphite/85">
            <p>${escapeHtml(product.details || product.description)}</p>
            <p><span class="text-muted">Composition &amp; care:</span> ${escapeHtml(product.care || 'Dry clean only.')}</p>
          </div>
        </details>
        <details class="group py-4">
          <summary class="flex cursor-pointer list-none items-center justify-between text-[11px] uppercase tracking-widest2">
            Shipping &amp; returns ${icon('chevron-down', { size: 14, className: 'transition-transform group-open:rotate-180' })}
          </summary>
          <div class="mt-3 space-y-2 text-[12.5px] leading-relaxed text-graphite/85">
            <p>Dispatched from our Mumbai studio within 2 business days. Express delivery in 1–3 working days across India; complimentary above ₹4,999.</p>
            <p>Returns accepted within 30 days of delivery in original, unworn condition. Start a return from your account or write to care@maisonelan.com.</p>
          </div>
        </details>
        <details class="group py-4">
          <summary class="flex cursor-pointer list-none items-center justify-between text-[11px] uppercase tracking-widest2">
            Fit &amp; sizing ${icon('chevron-down', { size: 14, className: 'transition-transform group-open:rotate-180' })}
          </summary>
          <div class="mt-3 text-[12.5px] leading-relaxed text-graphite/85">
            <p>Model is 178 cm and wears a size S. The piece is designed with a relaxed, modern line — take your usual size for an easy fit.</p>
          </div>
        </details>
      </div>
    </div>`;
}

function renderVariants() {
  const region = document.querySelector('[data-variant-region]');
  if (region) region.innerHTML = variantMarkup();
}

function bindGallery() {
  document.addEventListener('click', (event) => {
    const thumb = event.target.closest('[data-gallery-thumb]');
    if (thumb) {
      selection.imageIndex = Number(thumb.dataset.galleryThumb);
      const main = document.getElementById('gallery-main');
      const image = product.images[selection.imageIndex];
      if (main) {
        main.innerHTML = pictureTag(image.url, {
          alt: image.alt || product.name,
          className: 'h-full w-full object-cover',
          sizes: '(min-width: 1024px) 50vw, 100vw',
          eager: true,
        });
      }
      document.querySelectorAll('[data-gallery-thumb]').forEach((button, index) => {
        button.classList.toggle('ring-1', index === selection.imageIndex);
        button.classList.toggle('ring-ink', index === selection.imageIndex);
        button.classList.toggle('ring-offset-2', index === selection.imageIndex);
        button.classList.toggle('ring-offset-bone', index === selection.imageIndex);
        button.classList.toggle('opacity-75', index !== selection.imageIndex);
      });
      return;
    }
    if (event.target.closest('[data-gallery-prev]') || event.target.closest('[data-gallery-next]')) {
      const direction = event.target.closest('[data-gallery-prev]') ? -1 : 1;
      selection.imageIndex = (selection.imageIndex + direction + product.images.length) % product.images.length;
      const main = document.getElementById('gallery-main');
      const image = product.images[selection.imageIndex];
      if (main) {
        main.innerHTML = pictureTag(image.url, {
          alt: image.alt || product.name,
          className: 'h-full w-full object-cover',
          sizes: '(min-width: 1024px) 50vw, 100vw',
          eager: true,
        });
      }
      const counter = document.querySelector('#gallery-main')?.parentElement?.querySelector('span');
      if (counter) counter.textContent = `${selection.imageIndex + 1} / ${product.images.length}`;
    }
  });
}

function bindVariantInteractions() {
  document.addEventListener('click', (event) => {
    const colorButton = event.target.closest('[data-color]');
    if (colorButton && product) {
      selection.color = colorButton.dataset.color;
      const sizes = sizesForColor();
      if (!sizes.some((s) => s.size === selection.size && s.stock > 0)) {
        selection.size = sizes.find((s) => s.stock > 0)?.size || '';
      }
      selection.quantity = 1;
      renderVariants();
      return;
    }

    const sizeButton = event.target.closest('[data-size]');
    if (sizeButton && product) {
      if (sizeButton.disabled) return;
      selection.size = sizeButton.dataset.size;
      selection.quantity = 1;
      renderVariants();
      return;
    }

    if (event.target.closest('[data-qty-inc]') && product) {
      const max = currentVariant()?.stock || 1;
      selection.quantity = Math.min(selection.quantity + 1, Math.max(1, max));
      const value = document.querySelector('[data-qty-value]');
      if (value) value.textContent = selection.quantity;
      return;
    }
    if (event.target.closest('[data-qty-dec]') && product) {
      selection.quantity = Math.max(1, selection.quantity - 1);
      const value = document.querySelector('[data-qty-value]');
      if (value) value.textContent = selection.quantity;
      return;
    }

    if (event.target.closest('[data-add-to-cart]') && product) {
      addCurrent(false);
      return;
    }
    if (event.target.closest('[data-buy-now]') && product) {
      addCurrent(true);
    }
  });
}

function addCurrent(goToCheckout) {
  if (!selection.size) {
    toast('Please select a size.', { type: 'error' });
    return;
  }
  const variant = currentVariant();
  if (!variant || variant.stock <= 0) {
    toast('That size is sold out. Choose another size.', { type: 'error' });
    return;
  }
  cart.add(product, { size: selection.size, color: selection.color, quantity: selection.quantity });
  if (goToCheckout) {
    location.href = 'checkout.html';
    return;
  }
  toast(`${product.name} added to your bag`, {
    type: 'success',
    action: { href: 'checkout.html', label: 'Checkout' },
  });
  document.querySelector('[data-open-cart]')?.click();
}

export async function init() {
  const root = document.querySelector('[data-product-root]');
  const slug = param('slug');
  const errorMount = document.getElementById('page-error');

  if (!slug) {
    if (errorMount) {
      errorMount.hidden = false;
      errorMount.innerHTML = 'No product selected. <a class="underline" href="new.html">Browse the new season</a>.';
    }
    root?.setAttribute('hidden', '');
    return;
  }

  try {
    product = await fetchProductBySlug(slug);
  } catch (error) {
    if (errorMount) {
      errorMount.hidden = false;
      errorMount.textContent = error.message;
    }
    return;
  }

  if (!product) {
    if (errorMount) {
      errorMount.hidden = false;
      errorMount.innerHTML = 'This piece is no longer available. <a class="underline" href="new.html">Discover the collection</a>.';
    }
    root?.setAttribute('hidden', '');
    return;
  }

  const colors = uniqueColors();
  selection.color = colors.find((color) => color.stock > 0)?.color || colors[0]?.color || '';
  selection.size = sizesForColor().find((s) => s.stock > 0)?.size || '';
  selection.quantity = 1;

  if (root) {
    root.innerHTML = `
      <div class="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>${galleryMarkup()}</div>
        <div>${infoMarkup()}</div>
      </div>`;
  }

  updateDocumentMeta();
  bindGallery();
  bindVariantInteractions();

  try {
    const related = await fetchRelatedProducts(product, 4);
    const section = document.getElementById('related-section');
    const grid = document.getElementById('related-grid');
    if (section && grid && related.length) {
      grid.innerHTML = related.map((item) => productCard(item)).join('');
      section.hidden = false;
    }
  } catch (error) {
    console.warn('[product] related failed', error.message);
  }
}
