import { fetchNewArrivals, fetchFeaturedProducts, fetchProducts, fetchCategories } from '../lib/store.js';
import { productCard, skeletonCard, emptyState } from '../ui/product-card.js';
import { escapeHtml, money } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { initReveals } from '../ui/animations.js';

function paint(selector, products, options) {
  const grid = document.querySelector(selector);
  if (!grid) return;
  if (!products.length) {
    grid.innerHTML = emptyState({
      title: 'New pieces arriving soon',
      message: 'Our next delivery is in production. Join the letter to hear first.',
      actionLabel: 'Shop all',
      actionHref: 'new.html',
    });
    return;
  }
  grid.innerHTML = products.map((product) => productCard(product, options)).join('');
}

async function paintCategories() {
  const rail = document.getElementById('category-rail');
  if (!rail) return;
  try {
    const categories = await fetchCategories();
    const featured = categories.filter((category) => ['women-dresses', 'women-jackets', 'men-jackets', 'bags', 'women-shirts', 'men-jeans'].includes(category.slug));
    rail.innerHTML = featured
      .map(
        (category, index) => `
        <a href="${category.department}.html?category=${category.slug}" class="group relative block w-[74%] shrink-0 snap-start overflow-hidden bg-sand sm:w-[38%] lg:w-[23%]${index === 0 ? ' fade-in-up is-visible' : ' fade-in-up'}">
          <div class="aspect-[4/5] overflow-hidden">
            ${pictureTag(category.image_url, {
              alt: `${category.name} — ${category.department}`,
              className: 'h-full w-full object-cover transition-transform duration-[1400ms] ease-premium group-hover:scale-[1.05]',
              sizes: '(min-width: 1024px) 24vw, (min-width: 640px) 40vw, 76vw',
            })}
          </div>
          <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/55 to-transparent p-5 pt-16">
            <p class="text-[9px] uppercase tracking-widest2 text-bone/70">${escapeHtml(category.department)}</p>
            <p class="mt-1 font-display text-2xl text-bone">${escapeHtml(category.name)}</p>
          </div>
        </a>`
      )
      .join('');
    initReveals(rail);
  } catch (error) {
    console.warn('[home] categories failed', error);
  }
}

export async function init() {
  const skeletons = document.querySelectorAll('[data-skeleton-grid]');
  skeletons.forEach((grid) => {
    grid.innerHTML = Array.from({ length: Number(grid.dataset.skeletonGrid) || 4 })
      .map(() => skeletonCard())
      .join('');
  });

  paintCategories();

  const newGrid = document.querySelector('#new-arrivals');
  try {
    const arrivals = await fetchNewArrivals(8);
    paint('#new-arrivals', arrivals, { eager: true });
  } catch (error) {
    if (newGrid) newGrid.innerHTML = emptyState({ title: 'Unable to load new arrivals', message: error.message, actionLabel: 'Retry', actionHref: 'index.html' });
  }

  const [women, men, accessories, trending] = await Promise.allSettled([
    fetchProducts({ department: 'women', sort: 'featured', perPage: 4 }),
    fetchProducts({ department: 'men', sort: 'featured', perPage: 4 }),
    fetchProducts({ department: 'accessories', sort: 'featured', perPage: 4 }),
    fetchFeaturedProducts(4),
  ]);

  if (women.status === 'fulfilled') paint('#women-featured', women.value.items);
  if (men.status === 'fulfilled') paint('#men-featured', men.value.items);
  if (accessories.status === 'fulfilled') paint('#accessories-featured', accessories.value.items);
  if (trending.status === 'fulfilled') paint('#trending-grid', trending.value);

  // Category quick links (text row)
  const quickLinks = document.getElementById('category-quicklinks');
  if (quickLinks) {
    try {
      const categories = await fetchCategories();
      quickLinks.innerHTML = categories
        .slice(0, 10)
        .map(
          (category) =>
            `<a href="${category.department}.html?category=${category.slug}" class="link-underline text-[11px] uppercase tracking-widest2 text-graphite">${escapeHtml(category.name)}</a>`
        )
        .join('');
    } catch {
      quickLinks.innerHTML = '';
    }
  }

  // Editorial stats / free shipping value line
  const threshold = document.querySelectorAll('[data-free-shipping]');
  threshold.forEach((el) => {
    el.textContent = money(4999);
  });
}
