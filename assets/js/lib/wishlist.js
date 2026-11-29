const KEY = 'elan_wishlist_v1';
const EVENT = 'wishlist:change';

function read() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persist(items) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { items } }));
  return items;
}

export const wishlist = {
  items: read,
  count: () => read().length,
  has: (productId) => read().some((item) => item.productId === productId),

  toggle(product) {
    const items = read();
    const exists = items.find((item) => item.productId === product.id);
    if (exists) {
      return { added: false, items: persist(items.filter((item) => item.productId !== product.id)) };
    }
    items.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: product.images?.[0]?.url || '',
      added_at: new Date().toISOString(),
    });
    return { added: true, items: persist(items) };
  },

  remove(productId) {
    return persist(read().filter((item) => item.productId !== productId));
  },

  clear() {
    return persist([]);
  },

  onChange(handler) {
    const listener = (event) => handler(event.detail.items);
    window.addEventListener(EVENT, listener);
    return () => window.removeEventListener(EVENT, listener);
  },
};
