import {
  money,
  escapeHtml,
  formatDateTime,
  statusTone,
  orderStatusLabel,
  paymentStatusLabel,
  ORDER_STATUSES,
} from '../lib/format.js';
import { toast } from '../ui/toast.js';

let client;
let order = null;
let items = [];
let payments = [];

const byId = (id) => document.getElementById(id);

function addressMarkup(address = {}) {
  const lines = [
    address.full_name,
    address.line1,
    address.line2,
    [address.city, address.state].filter(Boolean).join(', '),
    address.postal_code,
    address.country,
    address.phone,
  ].filter(Boolean);
  return lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
}

function render() {
  const mount = byId('admin-content');
  const statusOptions = ORDER_STATUSES.map(
    (status) =>
      `<option value="${status.value}" ${status.value === order.status ? 'selected' : ''}>${escapeHtml(status.label)}</option>`,
  ).join('');

  mount.innerHTML = `
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="text-[10px] uppercase tracking-widest2 text-muted">${formatDateTime(order.created_at)}</p>
        <h2 class="mt-1 font-display text-3xl">${escapeHtml(order.order_number)}</h2>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <span class="inline-flex border px-2.5 py-1 text-[9px] uppercase tracking-widest2 ${statusTone(order.status)}">${escapeHtml(orderStatusLabel(order.status))}</span>
          <span class="inline-flex border px-2.5 py-1 text-[9px] uppercase tracking-widest2 ${statusTone(order.payment_status)}">${escapeHtml(paymentStatusLabel(order.payment_status))}</span>
          ${order.cancelled_at ? '<span class="chip">Cancelled</span>' : ''}
        </div>
      </div>
      <div class="text-right">
        <p class="text-[10px] uppercase tracking-widest2 text-muted">Order total</p>
        <p class="font-display text-3xl">${money(order.total)}</p>
      </div>
    </div>

    <div class="mt-8 grid gap-6 xl:grid-cols-[1fr_360px]">
      <div class="space-y-6">
        <section class="admin-card">
          <h3 class="font-display text-xl">Items</h3>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full min-w-[520px]">
              <thead class="bg-sand/40">
                <tr>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Item</th>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Variant</th>
                  <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Unit</th>
                  <th class="table-cell text-center text-[10px] uppercase tracking-widest2 text-muted">Qty</th>
                  <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Total</th>
                </tr>
              </thead>
              <tbody>
                ${items
                  .map(
                    (item) => `
                  <tr class="border-t border-line">
                    <td class="table-cell">
                      <div class="flex items-center gap-3">
                        <div class="h-16 w-12 shrink-0 overflow-hidden bg-sand">
                          ${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="" class="h-full w-full object-cover">` : ''}
                        </div>
                        <div>
                          <p class="font-medium">${escapeHtml(item.name)}</p>
                          ${item.slug ? `<a href="../product.html?slug=${encodeURIComponent(item.slug)}" target="_blank" rel="noopener" class="text-[10px] uppercase tracking-widest2 text-muted hover:text-ink">View product</a>` : ''}
                        </div>
                      </div>
                    </td>
                    <td class="table-cell text-graphite">${escapeHtml([item.size, item.color].filter(Boolean).join(' · ') || '—')}</td>
                    <td class="table-cell text-right tabular-nums">${money(item.unit_price)}</td>
                    <td class="table-cell text-center tabular-nums">${item.quantity}</td>
                    <td class="table-cell text-right tabular-nums">${money(Number(item.unit_price) * Number(item.quantity))}</td>
                  </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <dl class="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
            <div class="flex justify-between"><dt class="text-graphite">Subtotal</dt><dd>${money(order.subtotal)}</dd></div>
            <div class="flex justify-between"><dt class="text-graphite">Shipping</dt><dd>${Number(order.shipping_fee) === 0 ? 'Complimentary' : money(order.shipping_fee)}</dd></div>
            ${Number(order.discount) ? `<div class="flex justify-between"><dt class="text-graphite">Discount${order.coupon_code ? ` (${escapeHtml(order.coupon_code)})` : ''}</dt><dd>−${money(order.discount)}</dd></div>` : ''}
            <div class="flex justify-between border-t border-line pt-3 text-[15px]"><dt>Total</dt><dd>${money(order.total)}</dd></div>
          </dl>
        </section>

        <section class="admin-card">
          <h3 class="font-display text-xl">Payment</h3>
          <dl class="mt-3 grid gap-3 text-[12px] sm:grid-cols-2">
            <div><dt class="text-[10px] uppercase tracking-widest2 text-muted">Razorpay order</dt><dd class="mt-1 break-all">${escapeHtml(order.razorpay_order_id || '—')}</dd></div>
            <div><dt class="text-[10px] uppercase tracking-widest2 text-muted">Razorpay payment</dt><dd class="mt-1 break-all">${escapeHtml(order.razorpay_payment_id || '—')}</dd></div>
            <div><dt class="text-[10px] uppercase tracking-widest2 text-muted">Method</dt><dd class="mt-1">${escapeHtml(payments[0]?.method || '—')}</dd></div>
            <div><dt class="text-[10px] uppercase tracking-widest2 text-muted">Currency</dt><dd class="mt-1">${escapeHtml(order.currency)}</dd></div>
          </dl>
          ${
            payments.length
              ? `<ul class="mt-4 divide-y divide-line border-t border-line text-[11px]">
                  ${payments
                    .map(
                      (payment) => `<li class="flex items-center justify-between gap-3 py-2">
                        <span class="capitalize">${escapeHtml(payment.status)}</span>
                        <span class="text-muted">${escapeHtml(payment.razorpay_payment_id || '')}</span>
                        <span>${money(payment.amount)}</span>
                      </li>`,
                    )
                    .join('')}
                </ul>`
              : '<p class="mt-4 text-[12px] text-muted">No payment rows yet.</p>'
          }
        </section>
      </div>

      <div class="space-y-6">
        <section class="admin-card">
          <h3 class="font-display text-xl">Fulfilment</h3>
          <form id="fulfilment-form" class="mt-4 space-y-4">
            <div>
              <label class="field-label" for="order-status-field">Order status</label>
              <select class="admin-input" id="order-status-field">${statusOptions}</select>
            </div>
            <div>
              <label class="field-label" for="order-carrier">Carrier</label>
              <input class="admin-input" id="order-carrier" value="${escapeHtml(order.carrier ?? '')}" placeholder="Blue Dart">
            </div>
            <div>
              <label class="field-label" for="order-tracking">Tracking number</label>
              <input class="admin-input" id="order-tracking" value="${escapeHtml(order.tracking_number ?? '')}" placeholder="AWB / docket">
            </div>
            <button type="submit" class="btn-solid w-full">Update order</button>
          </form>
          <p id="fulfilment-status" hidden class="mt-3 text-[12px]"></p>
        </section>

        <section class="admin-card">
          <h3 class="font-display text-xl">Customer</h3>
          <div class="mt-3 space-y-1 text-[12px] leading-relaxed text-graphite">${addressMarkup(order.shipping_address)}</div>
          ${order.notes ? `<p class="mt-4 border-t border-line pt-3 text-[12px]"><span class="text-[10px] uppercase tracking-widest2 text-muted">Note</span><br>${escapeHtml(order.notes)}</p>` : ''}
        </section>

        ${
          order.status !== 'cancelled'
            ? `<section class="admin-card">
                <h3 class="font-display text-xl">Cancel</h3>
                <p class="mt-2 text-[12px] text-muted">Restores variant stock and closes the order. Refunds are handled in the Razorpay dashboard.</p>
                <button type="button" id="cancel-order" class="btn-outline mt-4 w-full border-rose-300 text-rose-700 hover:bg-rose-700 hover:text-bone">Cancel order</button>
              </section>`
            : ''
        }
      </div>
    </div>`;
}

async function updateOrder(event) {
  event.preventDefault();
  const statusEl = byId('order-status-field');
  const statusMessage = byId('fulfilment-status');
  statusMessage.hidden = true;

  const patch = {
    status: statusEl.value,
    carrier: byId('order-carrier').value.trim() || null,
    tracking_number: byId('order-tracking').value.trim() || null,
  };

  const { error } = await client.from('orders').update(patch).eq('id', order.id);
  if (error) {
    statusMessage.hidden = false;
    statusMessage.className = 'mt-3 border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700';
    statusMessage.textContent = error.message;
    return;
  }

  order = { ...order, ...patch };
  toast('Order updated.');
  render();
}

async function cancelOrder() {
  if (!confirm('Cancel this order and restore stock? Refunds must be issued in Razorpay.')) return;

  const { error } = await client
    .from('orders')
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
    .eq('id', order.id);

  if (error) {
    toast(error.message, 'error');
    return;
  }

  // Stock is only decremented when a payment is captured, so only restore it
  // for paid orders, and only once (guarded by cancelled_at being empty).
  if (!order.cancelled_at && order.payment_status === 'paid') {
    for (const item of items) {
      if (!item.variant_id) continue;
      const { data: variant } = await client
        .from('product_variants')
        .select('id, stock')
        .eq('id', item.variant_id)
        .maybeSingle();
      if (!variant) continue;
      await client
        .from('product_variants')
        .update({ stock: Number(variant.stock) + Number(item.quantity) })
        .eq('id', variant.id);
    }
  }

  location.reload();
}

export async function init(session) {
  client = session.client;
  const id = new URLSearchParams(location.search).get('id');
  const mount = byId('admin-content');

  if (!id) {
    mount.innerHTML = '<p class="text-sm text-rose-700">No order id was provided.</p>';
    return;
  }

  const [orderResult, itemsResult, paymentsResult] = await Promise.all([
    client.from('orders').select('*').eq('id', id).maybeSingle(),
    client
      .from('order_items')
      .select('id, product_id, variant_id, name, slug, size, color, unit_price, quantity, image_url')
      .eq('order_id', id),
    client.from('payments').select('*').eq('order_id', id).order('created_at', { ascending: false }),
  ]);

  if (orderResult.error || !orderResult.data) {
    mount.innerHTML = `<p class="text-sm text-rose-700">${escapeHtml(orderResult.error?.message || 'Order not found.')}</p>`;
    return;
  }

  order = orderResult.data;
  items = itemsResult.data ?? [];
  payments = paymentsResult.data ?? [];

  render();

  byId('fulfilment-form')?.addEventListener('submit', updateOrder);
  byId('cancel-order')?.addEventListener('click', cancelOrder);
}
