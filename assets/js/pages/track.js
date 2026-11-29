import { isBackendConfigured } from '../lib/config.js';
import { getSupabase } from '../lib/supabase.js';
import { money, escapeHtml, formatDate, param, orderStatusLabel, paymentStatusLabel, statusTone } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from '../ui/icons.js';

const STEPS = [
  { value: 'placed', label: 'Order placed' },
  { value: 'confirmed', label: 'Payment confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'out_for_delivery', label: 'Out for delivery' },
  { value: 'delivered', label: 'Delivered' },
];

function stepIndex(status) {
  if (status === 'cancelled') return -1;
  return STEPS.findIndex((step) => step.value === status);
}

function timelineMarkup(order) {
  if (order.status === 'cancelled') {
    return `<div class="border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">This order was cancelled. If a payment was captured it is refunded to the original method within 5–7 working days.</div>`;
  }
  const current = stepIndex(order.status);
  return `
    <ol class="relative mt-2 border-l border-line pl-6">
      ${STEPS.map((step, index) => {
        const done = index <= current;
        return `<li class="relative pb-6 last:pb-0">
          <span class="absolute -left-[31px] top-1 grid h-3 w-3 place-items-center rounded-full border ${done ? 'border-ink bg-ink' : 'border-line bg-bone'}"></span>
          <p class="text-[12px] ${done ? 'text-ink' : 'text-muted'}">${escapeHtml(step.label)}</p>
          ${index === current ? '<p class="mt-0.5 text-[10px] uppercase tracking-widest2 text-clay">Current status</p>' : ''}
        </li>`;
      }).join('')}
    </ol>`;
}

function itemsMarkup(order) {
  const items = order.items || [];
  return `
    <ul class="divide-y divide-line">
      ${items
        .map(
          (item) => `
        <li class="flex gap-4 py-4">
          <div class="w-16 shrink-0 overflow-hidden bg-sand">
            ${pictureTag(item.image_url, { alt: item.name, className: 'aspect-[3/4] w-full object-cover', sizes: '64px' })}
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[13px]">${escapeHtml(item.name)}</p>
            <p class="mt-1 text-[10px] uppercase tracking-widest2 text-muted">
              ${item.color ? escapeHtml(item.color) : ''}${item.color && item.size ? ' · ' : ''}${item.size ? escapeHtml(item.size) : ''} · Qty ${item.quantity}
            </p>
          </div>
          <p class="shrink-0 text-[13px]">${money(item.unit_price * item.quantity)}</p>
        </li>`
        )
        .join('')}
    </ul>`;
}

function addressMarkup(address = {}) {
  return `
    <p class="text-[13px] leading-relaxed text-graphite">
      ${escapeHtml(address.full_name || '')}<br>
      ${escapeHtml(address.line1 || '')}${address.line2 ? `<br>${escapeHtml(address.line2)}` : ''}<br>
      ${escapeHtml(address.city || '')}, ${escapeHtml(address.state || '')} ${escapeHtml(address.postal_code || '')}<br>
      ${escapeHtml(address.country || 'India')}<br>
      <span class="text-muted">${escapeHtml(address.phone || '')}</span>
    </p>`;
}

function render(order) {
  const mount = document.getElementById('track-result');
  if (!mount) return;

  const paymentTone = statusTone(order.payment_status);
  mount.innerHTML = `
    <div class="border border-line">
      <div class="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-6">
        <div>
          <p class="eyebrow">Order</p>
          <h2 class="mt-1 font-display text-3xl">${escapeHtml(order.order_number)}</h2>
          <p class="mt-1 text-[11px] text-muted">Placed ${formatDate(order.created_at)}</p>
        </div>
        <div class="text-right">
          <span class="inline-flex border px-2.5 py-1 text-[9px] uppercase tracking-widest2 ${paymentTone}">${escapeHtml(paymentStatusLabel(order.payment_status))}</span>
          <p class="mt-2 text-[13px]">${money(order.total)}</p>
        </div>
      </div>

      <div class="grid gap-8 px-6 py-7 md:grid-cols-2">
        <div>
          <p class="eyebrow mb-4">Progress</p>
          ${timelineMarkup(order)}
        </div>
        <div class="space-y-6">
          <div>
            <p class="eyebrow mb-3">Delivery to</p>
            ${addressMarkup(order.shipping_address || {})}
          </div>
          ${
            order.tracking_number
              ? `<div>
                  <p class="eyebrow mb-2">Tracking</p>
                  <p class="text-[13px]">${escapeHtml(order.carrier || 'Courier')} · ${escapeHtml(order.tracking_number)}</p>
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="border-t border-line px-6 py-6">
        <p class="eyebrow mb-2">Pieces</p>
        ${itemsMarkup(order)}
        <div class="mt-4 space-y-2 border-t border-line pt-4 text-[12px]">
          <div class="flex justify-between"><span class="text-graphite">Subtotal</span><span>${money(order.subtotal)}</span></div>
          <div class="flex justify-between"><span class="text-graphite">Shipping</span><span>${Number(order.shipping_fee) ? money(order.shipping_fee) : 'Complimentary'}</span></div>
          ${Number(order.discount) ? `<div class="flex justify-between"><span class="text-graphite">Discount${order.coupon_code ? ` (${escapeHtml(order.coupon_code)})` : ''}</span><span>− ${money(order.discount)}</span></div>` : ''}
          <div class="flex justify-between border-t border-line pt-2 text-[14px]"><span class="text-[11px] uppercase tracking-widest2">Total</span><span>${money(order.total)}</span></div>
        </div>
      </div>
    </div>`;
  mount.hidden = false;
}

function notFound() {
  const mount = document.getElementById('track-result');
  if (!mount) return;
  mount.hidden = false;
  mount.innerHTML = `
    <div class="border border-line px-6 py-14 text-center">
      <span class="mb-4 inline-block text-muted">${icon('package', { size: 28, strokeWidth: 1 })}</span>
      <h2 class="display-md text-2xl">We could not find that order</h2>
      <p class="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">Check the order number, and make sure you are signed in to the account that placed it. Order details are only visible to the customer who owns them.</p>
      <a href="account.html" class="btn-outline mt-6">Go to my account</a>
    </div>`;
}

async function lookup(orderNumber) {
  if (!orderNumber) return;
  const mount = document.getElementById('track-result');
  if (mount) {
    mount.hidden = false;
    mount.innerHTML = '<div class="h-56 skeleton"></div>';
  }
  try {
    const client = await getSupabase();
    const { data, error } = await client
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('order_number', orderNumber.trim().toUpperCase())
      .maybeSingle();
    if (error) throw error;
    if (!data) return notFound();
    render({ ...data, items: [...(data.items || [])].sort((a, b) => String(a.name).localeCompare(String(b.name))) });
  } catch (error) {
    if (mount) {
      mount.innerHTML = `<div class="border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">${escapeHtml(error.message || 'Could not load that order.')}</div>`;
    }
  }
}

export async function init() {
  const form = document.getElementById('track-form');
  const setup = document.getElementById('track-setup');

  if (!isBackendConfigured) {
    if (setup) setup.hidden = false;
    if (form) form.querySelectorAll('input, button').forEach((el) => (el.disabled = true));
    return;
  }

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = String(new FormData(form).get('order') || '').trim();
    if (!value) return;
    history.replaceState(null, '', `track.html?order=${encodeURIComponent(value)}`);
    lookup(value);
  });

  const initial = param('order');
  if (initial) {
    const input = form?.querySelector('input[name="order"]');
    if (input) input.value = initial;
    await lookup(initial);
  }
}
