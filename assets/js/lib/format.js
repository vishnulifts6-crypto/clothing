import { CONFIG } from './config.js';

const moneyFormatter = new Intl.NumberFormat(CONFIG.locale, {
  style: 'currency',
  currency: CONFIG.currency,
  maximumFractionDigits: 0,
});

/** 12900 → "₹12,900" */
export function money(value) {
  const amount = Number(value);
  return moneyFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatDateTime(value) {
  return formatDate(value, { hour: '2-digit', minute: '2-digit' });
}

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function discountPercent(price, compareAt) {
  if (!compareAt || Number(compareAt) <= Number(price)) return 0;
  return Math.round((1 - Number(price) / Number(compareAt)) * 100);
}

export function debounce(fn, wait = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export const ORDER_STATUSES = [
  { value: 'placed', label: 'Order placed' },
  { value: 'confirmed', label: 'Payment confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'out_for_delivery', label: 'Out for delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function orderStatusLabel(status) {
  return ORDER_STATUSES.find((s) => s.value === status)?.label || status || '—';
}

export function orderStatusIndex(status) {
  const index = ORDER_STATUSES.findIndex((s) => s.value === status);
  return index;
}

export function paymentStatusLabel(status) {
  const map = {
    pending: 'Pending',
    paid: 'Paid',
    failed: 'Failed',
    refunded: 'Refunded',
    cancelled: 'Cancelled',
  };
  return map[status] || status || '—';
}

export function statusTone(status) {
  switch (status) {
    case 'paid':
    case 'delivered':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'pending':
    case 'placed':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'failed':
    case 'cancelled':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'shipped':
    case 'out_for_delivery':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'processing':
    case 'confirmed':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    default:
      return 'bg-sand text-graphite border-line';
  }
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

/** 24k8x9q2 style short human id, used for order numbers in demo mode. */
export function shortId(length = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  for (let i = 0; i < length; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}
