import { CONFIG } from './config.js';
import { money } from './format.js';

const STORAGE_KEY = 'elan_cart_v1';
const CART_EVENT = 'cart:change';

function read() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function emit() {
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: { items: read() } }));
}

function persist(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  emit();
  return items;
}

export function makeKey(productId, size, color) {
  return [productId, size || '-', color || '-'].join('::');
}

export const cart = {
  items: read,

  count() {
    return read().reduce((sum, item) => sum + item.quantity, 0);
  },

  subtotal() {
    return read().reduce((sum, item) => sum + item.price * item.quantity, 0);
  },

  shippingFee(settings = {}) {
    const subtotal = this.subtotal();
    const fee = Number(settings.shipping_fee ?? CONFIG.shippingFee);
    const threshold = Number(settings.free_shipping_threshold ?? CONFIG.freeShippingThreshold);
    if (!subtotal || subtotal >= threshold) return 0;
    return fee;
  },

  total(settings) {
    return this.subtotal() + this.shippingFee(settings);
  },

  add(product, { size, color, quantity = 1 } = {}) {
    const items = read();
    const key = makeKey(product.id, size, color);
    const existing = items.find((item) => item.key === key);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + quantity, existing.maxQty || 10);
    } else {
      const variant = product.variants?.find((v) => v.size === size && v.color === color);
      items.push({
        key,
        productId: product.id,
        variantId: variant?.id || null,
        slug: product.slug,
        name: product.name,
        price: Number(product.price),
        compareAt: product.compare_at_price ?? null,
        image: product.images?.[0]?.url || '',
        size: size || '',
        color: color || '',
        quantity: Math.min(quantity, variant?.stock || 10),
        maxQty: Math.max(1, variant?.stock || 10),
      });
    }
    return persist(items);
  },

  setQuantity(key, quantity) {
    const items = read();
    const item = items.find((entry) => entry.key === key);
    if (!item) return items;
    const next = Math.max(0, Math.min(Number(quantity) || 0, item.maxQty || 10));
    if (next === 0) {
      return persist(items.filter((entry) => entry.key !== key));
    }
    item.quantity = next;
    return persist(items);
  },

  remove(key) {
    return persist(read().filter((item) => item.key !== key));
  },

  clear() {
    return persist([]);
  },

  /** Replace local cart with server rows after sign-in (only when local is empty). */
  hydrate(rows) {
    if (read().length || !Array.isArray(rows) || !rows.length) return read();
    return persist(rows);
  },

  onChange(handler) {
    const listener = (event) => handler(event.detail.items);
    window.addEventListener(CART_EVENT, listener);
    return () => window.removeEventListener(CART_EVENT, listener);
  },

  summary(settings) {
    const subtotal = this.subtotal();
    const shipping = this.shippingFee(settings);
    return {
      count: this.count(),
      subtotal,
      shipping,
      total: subtotal + shipping,
      freeShippingRemaining: Math.max(0, (settings?.free_shipping_threshold ?? CONFIG.freeShippingThreshold) - subtotal),
      subtotalLabel: money(subtotal),
      shippingLabel: shipping === 0 ? 'Complimentary' : money(shipping),
      totalLabel: money(subtotal + shipping),
    };
  },
};
