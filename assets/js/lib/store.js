import { CONFIG, isBackendConfigured } from './config.js';
import { getSupabase } from './supabase.js';
import { DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_SETTINGS } from './demo-catalog.js';

/** Which data source the storefront is reading from. */
export const usingDemoData = !isBackendConfigured;

const PRODUCT_SELECT = `
  id, slug, name, price, compare_at_price, description, details, care, department,
  is_new, is_featured, is_active, stock, created_at,
  category:categories (id, slug, name, department),
  images:product_images (id, url, alt, sort_order),
  variants:product_variants (id, size, color, color_hex, stock)
`;

function normaliseProduct(row) {
  if (!row) return null;
  const images = [...(row.images || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const variants = row.variants || [];
  const category = Array.isArray(row.category) ? row.category[0] : row.category;
  return {
    ...row,
    category_slug: row.category_slug || category?.slug || '',
    category_name: row.category_name || category?.name || '',
    images: images.length ? images : [{ url: 'assets/img/product-coat.jpg', alt: row.name, sort_order: 0 }],
    variants,
    stock: row.stock ?? variants.reduce((sum, v) => sum + (v.stock || 0), 0),
  };
}

function sortDemo(items, sort) {
  const list = [...items];
  switch (sort) {
    case 'price-asc':
      return list.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return list.sort((a, b) => b.price - a.price);
    case 'newest':
      return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    case 'featured':
      return list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.price - b.price);
    default:
      return list.sort((a, b) => Number(b.is_new) - Number(a.is_new) || new Date(b.created_at) - new Date(a.created_at));
  }
}

function filterDemo(filters) {
  const {
    department, category, sizes = [], colors = [], search = '',
    minPrice, maxPrice, isNew, featured, includeOutOfStock = false,
  } = filters;
  const term = search.trim().toLowerCase();
  return DEMO_PRODUCTS.filter((product) => {
    if (department && product.department !== department) return false;
    if (category && product.category_slug !== category) return false;
    if (isNew && !product.is_new) return false;
    if (featured && !product.is_featured) return false;
    if (minPrice != null && product.price < minPrice) return false;
    if (maxPrice != null && product.price > maxPrice) return false;
    if (!includeOutOfStock && product.variants.every((v) => v.stock <= 0)) return false;
    if (sizes.length && !product.variants.some((v) => sizes.includes(v.size) && v.stock > 0)) return false;
    if (colors.length && !product.variants.some((v) => colors.includes(v.color))) return false;
    if (term) {
      const haystack = `${product.name} ${product.category_name} ${product.description}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

/**
 * Fetch a filtered, sorted, paginated product list.
 * @returns {Promise<{items: Array, total: number, page: number, perPage: number, pages: number}>}
 */
export async function fetchProducts(filters = {}) {
  const {
    department, category, sizes = [], colors = [], search = '',
    minPrice, maxPrice, isNew, featured, includeOutOfStock = false,
    sort = 'newest', page = 1, perPage = 12,
  } = filters;

  if (usingDemoData) {
    const filtered = sortDemo(filterDemo(filters), sort);
    const start = (page - 1) * perPage;
    return {
      items: filtered.slice(start, start + perPage),
      total: filtered.length,
      page,
      perPage,
      pages: Math.max(1, Math.ceil(filtered.length / perPage)),
    };
  }

  const supabase = await getSupabase();
  const withSizeFilter = sizes.length > 0;
  const select = withSizeFilter
    ? PRODUCT_SELECT.replace('variants:product_variants', 'variants:product_variants!inner')
    : PRODUCT_SELECT;

  let query = supabase
    .from('products')
    .select(select, { count: 'exact' })
    .eq('is_active', true);

  if (department) query = query.eq('department', department);
  if (category) query = query.eq('categories.slug', category);
  if (isNew) query = query.eq('is_new', true);
  if (featured) query = query.eq('is_featured', true);
  if (minPrice != null) query = query.gte('price', minPrice);
  if (maxPrice != null) query = query.lte('price', maxPrice);
  if (search.trim()) query = query.ilike('name', `%${search.trim()}%`);
  if (withSizeFilter) query = query.in('variants.size', sizes).gt('variants.stock', 0);
  if (colors.length) query = query.in('variants.color', colors);
  if (!includeOutOfStock) query = query.or('stock.gt.0,variants.stock.gt.0');

  switch (sort) {
    case 'price-asc':
      query = query.order('price', { ascending: true });
      break;
    case 'price-desc':
      query = query.order('price', { ascending: false });
      break;
    case 'featured':
      query = query.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
      break;
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false });
  }

  query = query.range((page - 1) * perPage, page * perPage - 1);

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);

  return {
    items: (data || []).map(normaliseProduct),
    total: count ?? 0,
    page,
    perPage,
    pages: Math.max(1, Math.ceil((count ?? 0) / perPage)),
  };
}

export async function fetchProductBySlug(slug) {
  if (usingDemoData) {
    return DEMO_PRODUCTS.find((product) => product.slug === slug) || null;
  }
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return normaliseProduct(data);
}

export async function fetchRelatedProducts(product, limit = 4) {
  if (!product) return [];
  if (usingDemoData) {
    return DEMO_PRODUCTS.filter(
      (item) => item.id !== product.id && (item.category_slug === product.category_slug || item.department === product.department)
    ).slice(0, limit);
  }
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .eq('department', product.department)
    .neq('id', product.id)
    .limit(limit);
  if (error) return [];
  return (data || []).map(normaliseProduct);
}

export async function fetchFeaturedProducts(limit = 4) {
  const { items } = await fetchProducts({ featured: true, sort: 'featured', perPage: limit });
  if (items.length) return items;
  const fallback = await fetchProducts({ sort: 'newest', perPage: limit });
  return fallback.items;
}

export async function fetchNewArrivals(limit = 8) {
  const { items } = await fetchProducts({ isNew: true, sort: 'newest', perPage: limit });
  if (items.length) return items;
  const fallback = await fetchProducts({ sort: 'newest', perPage: limit });
  return fallback.items;
}

export async function fetchCategories(department) {
  if (usingDemoData) {
    const list = department ? DEMO_CATEGORIES.filter((c) => c.department === department) : DEMO_CATEGORIES;
    return list.map((c) => ({
      ...c,
      product_count: DEMO_PRODUCTS.filter((p) => p.category_slug === c.slug).length,
    }));
  }
  const supabase = await getSupabase();
  let query = supabase.from('categories').select('id, slug, name, department, description, image_url, sort_order').eq('is_active', true);
  if (department) query = query.eq('department', department);
  query = query.order('sort_order', { ascending: true });
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

/** Size and colour options available for a department, used by filter sidebars. */
export async function fetchFacets(department) {
  const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', '28', '30', '32', '34', '36', 'One Size'];
  if (usingDemoData) {
    const products = DEMO_PRODUCTS.filter((p) => !department || p.department === department);
    const variants = products.flatMap((p) => p.variants);
    const colors = [...new Map(variants.map((v) => [v.color, v.color_hex])).entries()]
      .map(([color, hex]) => ({ color, hex }))
      .sort((a, b) => a.color.localeCompare(b.color));
    const sizes = [...new Set(variants.map((v) => v.size))]
      .sort((a, b) => sizeOrder.indexOf(a) - sizeOrder.indexOf(b));
    return { sizes, colors };
  }
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from('product_variants')
    .select('size, color, color_hex, product:products!inner(department, is_active)')
    .eq('products.is_active', true)
    .gt('stock', 0);
  if (error) throw new Error(error.message);
  const rows = (data || []).filter((row) => {
    const product = Array.isArray(row.product) ? row.product[0] : row.product;
    return !department || product?.department === department;
  });
  const colors = [...new Map(rows.map((r) => [r.color, r.color_hex])).entries()]
    .map(([color, hex]) => ({ color, hex }))
    .sort((a, b) => a.color.localeCompare(b.color));
  const sizes = [...new Set(rows.map((r) => r.size))].sort((a, b) => sizeOrder.indexOf(a) - sizeOrder.indexOf(b));
  return { sizes, colors };
}

export async function fetchStoreSettings() {
  if (usingDemoData) return DEMO_SETTINGS;
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).maybeSingle();
  if (error || !data) return DEMO_SETTINGS;
  return data;
}

export async function subscribeToNewsletter(email) {
  if (usingDemoData) {
    const existing = JSON.parse(localStorage.getItem('elan_newsletter') || '[]');
    if (!existing.includes(email)) existing.push(email);
    localStorage.setItem('elan_newsletter', JSON.stringify(existing));
    return { demo: true };
  }
  const supabase = await getSupabase();
  const { error } = await supabase.from('newsletter_subscribers').insert({ email });
  if (error && !/duplicate key|unique/i.test(error.message)) throw new Error(error.message);
  return { demo: false };
}
