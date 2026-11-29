import { fetchProducts, fetchCategories, fetchFacets, usingDemoData } from '../lib/store.js';
import { productCard, skeletonCard, emptyState } from '../ui/product-card.js';
import { escapeHtml, money } from '../lib/format.js';
import { icon } from '../ui/icons.js';

const params = new URLSearchParams(location.search);
const body = document.body;
const isSearchPage = body.dataset.page === 'search';
const baseDepartment = body.dataset.department || '';
const collection = body.dataset.collection || '';

const PRICE_RANGES = [
  { value: '', label: 'All prices' },
  { value: '0-3000', label: 'Under ₹3,000' },
  { value: '3000-6000', label: '₹3,000 – ₹6,000' },
  { value: '6000-10000', label: '₹6,000 – ₹10,000' },
  { value: '10000-', label: 'Above ₹10,000' },
];

const state = {
  department: baseDepartment,
  category: params.get('category') || '',
  sizes: (params.get('sizes') || '').split(',').filter(Boolean),
  colors: (params.get('colors') || '').split(',').filter(Boolean),
  price: params.get('price') || '',
  sort: params.get('sort') || 'newest',
  search: (params.get('q') || '').trim(),
  page: 1,
  perPage: 12,
  isNew: collection === 'new',
  loaded: 0,
  total: 0,
};

let facets = { sizes: [], colors: [] };
let requestToken = 0;

function priceBounds() {
  if (!state.price) return {};
  const [min, max] = state.price.split('-');
  return {
    minPrice: min ? Number(min) : undefined,
    maxPrice: max ? Number(max) : undefined,
  };
}

function syncUrl() {
  const next = new URLSearchParams();
  if (state.category) next.set('category', state.category);
  if (state.sizes.length) next.set('sizes', state.sizes.join(','));
  if (state.colors.length) next.set('colors', state.colors.join(','));
  if (state.price) next.set('price', state.price);
  if (state.sort && state.sort !== 'newest') next.set('sort', state.sort);
  if (state.search) next.set('q', state.search);
  if (state.department && isSearchPage) next.set('department', state.department);
  const query = next.toString();
  history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`);
}

function filterPanelMarkup() {
  return `
    <div class="space-y-9">
      <fieldset>
        <legend class="eyebrow mb-4">Size</legend>
        <div class="flex flex-wrap gap-2">
          ${facets.sizes
            .map(
              (size) => `<button type="button" data-size="${escapeHtml(size)}" class="min-w-[42px] border px-3 py-2 text-[11px] tracking-widest2 transition-colors ${
                state.sizes.includes(size) ? 'border-ink bg-ink text-bone' : 'border-line text-graphite hover:border-ink'
              }">${escapeHtml(size)}</button>`
            )
            .join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend class="eyebrow mb-4">Colour</legend>
        <div class="flex flex-wrap gap-3">
          ${facets.colors
            .map(
              (color) => `<button type="button" data-color="${escapeHtml(color.color)}" title="${escapeHtml(color.color)}" aria-label="${escapeHtml(color.color)}" aria-pressed="${state.colors.includes(color.color)}" class="relative grid h-8 w-8 place-items-center rounded-full border transition-all ${
                state.colors.includes(color.color) ? 'border-ink ring-1 ring-ink ring-offset-2 ring-offset-bone' : 'border-line hover:border-ink/40'
              }"><span class="h-6 w-6 rounded-full" style="background:${escapeHtml(color.hex || '#ccc')}"></span></button>`
            )
            .join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend class="eyebrow mb-4">Price</legend>
        <div class="space-y-2.5">
          ${PRICE_RANGES.map(
            (range) => `<label class="flex cursor-pointer items-center gap-2.5 text-[12px] text-graphite">
              <span class="grid h-3.5 w-3.5 place-items-center rounded-full border ${state.price === range.value ? 'border-ink' : 'border-line'}">
                ${state.price === range.value ? '<span class="h-1.5 w-1.5 rounded-full bg-ink"></span>' : ''}
              </span>
              <input type="radio" name="price" value="${range.value}" class="sr-only" data-price ${state.price === range.value ? 'checked' : ''}>
              ${range.label}
            </label>`
          ).join('')}
        </div>
      </fieldset>

      <button type="button" data-clear-filters class="btn-quiet">Clear all filters</button>
    </div>`;
}

function paintFilterPanels() {
  document.querySelectorAll('[data-filter-panel]').forEach((panel) => {
    panel.innerHTML = filterPanelMarkup();
  });
}

function activeFilterChips() {
  const mount = document.getElementById('active-filters');
  if (!mount) return;
  const chips = [];
  if (state.search) chips.push({ label: `“${state.search}”`, action: 'search' });
  if (state.category) {
    const category = (facets.categories || []).find((c) => c.slug === state.category);
    chips.push({ label: category?.name || state.category, action: 'category' });
  }
  state.sizes.forEach((size) => chips.push({ label: `Size ${size}`, action: `size:${size}` }));
  state.colors.forEach((color) => chips.push({ label: color, action: `color:${color}` }));
  if (state.price) {
    chips.push({ label: PRICE_RANGES.find((r) => r.value === state.price)?.label || 'Price', action: 'price' });
  }
  mount.innerHTML = chips.length
    ? chips
        .map(
          (chip) => `<button type="button" data-remove-filter="${escapeHtml(chip.action)}" class="chip gap-2 hover:border-ink">
            ${escapeHtml(chip.label)} ${icon('x', { size: 11 })}
          </button>`
        )
        .join('') + `<button type="button" data-clear-filters class="text-[10px] uppercase tracking-widest2 text-muted underline underline-offset-4 hover:text-ink">Clear all</button>`
    : '';
}

async function renderCategories() {
  const mount = document.getElementById('category-chips');
  if (!mount) return;
  try {
    const categories = await fetchCategories(state.department || undefined);
    facets.categories = categories;
    if (!categories.length) {
      mount.innerHTML = '';
      return;
    }
    mount.innerHTML = `
      <a href="${isSearchPage ? '#product-grid' : location.pathname}${isSearchPage ? '' : ''}" data-category="" class="chip ${!state.category ? 'chip-active' : ''}">All</a>
      ${categories
        .map(
          (category) => `<a href="?category=${category.slug}" data-category="${category.slug}" class="chip ${state.category === category.slug ? 'chip-active' : ''}">${escapeHtml(category.name)}</a>`
        )
        .join('')}`;
  } catch (error) {
    mount.innerHTML = '';
    console.warn('[listing] categories failed', error.message);
  }
}

function updateHeading() {
  const count = document.getElementById('result-count');
  if (count) {
    count.textContent = state.total === 0 ? 'No pieces' : `${state.total} ${state.total === 1 ? 'piece' : 'pieces'}`;
  }
  const searchTitle = document.querySelector('[data-search-title]');
  if (searchTitle && state.search) searchTitle.textContent = `Results for “${state.search}”`;
  const searchTerm = document.querySelector('[data-search-term]');
  if (searchTerm) searchTerm.textContent = state.search;
}

async function load({ append = false } = {}) {
  const grid = document.getElementById('product-grid');
  const loadMore = document.getElementById('load-more');
  const token = ++requestToken;

  if (!append && grid) {
    grid.innerHTML = Array.from({ length: 8 }).map(() => skeletonCard()).join('');
  }

  try {
    const bounds = priceBounds();
    const result = await fetchProducts({
      department: state.department || undefined,
      category: state.category || undefined,
      sizes: state.sizes,
      colors: state.colors,
      minPrice: bounds.minPrice,
      maxPrice: bounds.maxPrice,
      search: state.search,
      sort: state.sort,
      page: state.page,
      perPage: state.perPage,
      isNew: state.isNew,
    });
    if (token !== requestToken) return;

    state.total = result.total;
    state.loaded = append ? state.loaded + result.items.length : result.items.length;
    updateHeading();
    activeFilterChips();

    if (!grid) return;
    if (!result.items.length) {
      grid.innerHTML = emptyState({
        title: state.search ? 'Nothing matched that search' : 'No pieces match these filters',
        message: state.search
          ? 'Try a different word, or browse the new season.'
          : 'Try removing a filter or exploring another category.',
        actionLabel: state.search ? 'Shop new in' : 'Clear filters',
        actionHref: state.search ? 'new.html' : location.pathname,
        iconName: 'search',
      });
      if (loadMore) loadMore.hidden = true;
      return;
    }

    const markup = result.items.map((product) => productCard(product)).join('');
    if (append) {
      grid.insertAdjacentHTML('beforeend', markup);
    } else {
      grid.innerHTML = markup;
    }

    if (loadMore) {
      loadMore.hidden = state.loaded >= result.total;
      loadMore.disabled = false;
      loadMore.textContent = `Load more (${Math.max(0, result.total - state.loaded)})`;
    }
    if (!append) {
      const firstCard = grid.querySelector('.product-card');
      firstCard?.classList.add('animate-fade-up');
    }
  } catch (error) {
    if (token !== requestToken || !grid) return;
    console.error('[listing] load failed', error);
    grid.innerHTML = emptyState({
      title: 'We could not load this collection',
      message: error.message || 'Please check your connection and try again.',
      actionLabel: 'Retry',
      actionHref: location.href,
      iconName: 'package',
    });
    if (loadMore) loadMore.hidden = true;
  }
}

function bindInteractions() {
  document.addEventListener('click', (event) => {
    const sizeButton = event.target.closest('[data-size]');
    if (sizeButton) {
      const size = sizeButton.dataset.size;
      state.sizes = state.sizes.includes(size) ? state.sizes.filter((s) => s !== size) : [...state.sizes, size];
      state.page = 1;
      paintFilterPanels();
      syncUrl();
      load();
      return;
    }

    const colorButton = event.target.closest('[data-color]');
    if (colorButton) {
      const color = colorButton.dataset.color;
      state.colors = state.colors.includes(color) ? state.colors.filter((c) => c !== color) : [...state.colors, color];
      state.page = 1;
      paintFilterPanels();
      syncUrl();
      load();
      return;
    }

    const priceInput = event.target.closest('[data-price]');
    if (priceInput) {
      state.price = priceInput.value;
      state.page = 1;
      paintFilterPanels();
      syncUrl();
      load();
      return;
    }

    const clear = event.target.closest('[data-clear-filters]');
    if (clear) {
      state.sizes = [];
      state.colors = [];
      state.price = '';
      state.category = '';
      state.page = 1;
      if (!isSearchPage) state.search = '';
      paintFilterPanels();
      syncUrl();
      renderCategories();
      load();
      return;
    }

    const removal = event.target.closest('[data-remove-filter]');
    if (removal) {
      const action = removal.dataset.removeFilter;
      if (action === 'search') state.search = '';
      else if (action === 'category') state.category = '';
      else if (action === 'price') state.price = '';
      else if (action.startsWith('size:')) state.sizes = state.sizes.filter((s) => s !== action.slice(5));
      else if (action.startsWith('color:')) state.colors = state.colors.filter((c) => c !== action.slice(6));
      state.page = 1;
      paintFilterPanels();
      syncUrl();
      renderCategories();
      load();
      return;
    }

    const categoryChip = event.target.closest('[data-category]');
    if (categoryChip) {
      event.preventDefault();
      state.category = categoryChip.dataset.category;
      state.page = 1;
      syncUrl();
      renderCategories();
      load();
      const active = state.category;
      document.querySelectorAll('[data-category]').forEach((chip) => {
        chip.classList.toggle('chip-active', chip.dataset.category === active);
      });
      return;
    }

    if (event.target.closest('[data-open-filters]')) {
      document.getElementById('filters-drawer')?.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      return;
    }
    if (event.target.closest('[data-close-filters]')) {
      document.getElementById('filters-drawer')?.classList.add('hidden');
      document.body.style.overflow = '';
    }
  });

  const sort = document.getElementById('sort-select');
  if (sort) {
    sort.value = state.sort;
    sort.addEventListener('change', () => {
      state.sort = sort.value;
      state.page = 1;
      syncUrl();
      load();
    });
  }

  const loadMore = document.getElementById('load-more');
  if (loadMore) {
    loadMore.addEventListener('click', () => {
      state.page += 1;
      loadMore.disabled = true;
      loadMore.textContent = 'Loading…';
      load({ append: true });
    });
  }

  // Search field on search page
  const searchForm = document.getElementById('listing-search');
  if (searchForm) {
    const input = searchForm.querySelector('input[name="q"]');
    if (input) input.value = state.search;
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      state.search = input.value.trim();
      state.page = 1;
      syncUrl();
      load();
    });
  }

  const departmentSelect = document.getElementById('department-select');
  if (departmentSelect) {
    departmentSelect.addEventListener('change', () => {
      state.department = departmentSelect.value;
      state.category = '';
      state.page = 1;
      syncUrl();
      renderCategories();
      load();
    });
  }
}

export async function init() {
  if (isSearchPage) {
    const headingTerm = document.querySelector('[data-search-term]');
    if (headingTerm) headingTerm.textContent = state.search;
    const searchTitle = document.querySelector('[data-search-title]');
    if (searchTitle && state.search) searchTitle.textContent = `Results for “${state.search}”`;
    const departmentSelect = document.getElementById('department-select');
    if (departmentSelect) departmentSelect.value = state.department;
  }

  try {
    facets = await fetchFacets(state.department || undefined);
  } catch (error) {
    console.warn('[listing] facets failed', error.message);
    facets = { sizes: [], colors: [] };
  }
  paintFilterPanels();
  bindInteractions();
  await renderCategories();
  await load();
}
