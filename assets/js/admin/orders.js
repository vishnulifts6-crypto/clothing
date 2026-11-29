import { money, escapeHtml, formatDateTime, statusTone, orderStatusLabel, paymentStatusLabel } from '../lib/format.js';

let orders = [];

function customerName(order) {
  return order.shipping_address?.full_name || '—';
}

function render() {
  const mount = document.getElementById('admin-content');
  const countEl = document.getElementById('order-count');
  const query = document.getElementById('order-search').value.trim().toLowerCase();
  const status = document.getElementById('order-status').value;
  const payment = document.getElementById('payment-status').value;

  const visible = orders.filter((order) => {
    if (status && order.status !== status) return false;
    if (payment && order.payment_status !== payment) return false;
    if (query) {
      const haystack = `${order.order_number} ${customerName(order)} ${order.shipping_address?.phone ?? ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  if (countEl) countEl.textContent = `${visible.length} of ${orders.length} orders`;

  if (!visible.length) {
    mount.innerHTML = `<p class="p-10 text-center text-sm text-muted">${
      orders.length ? 'No orders match these filters.' : 'No orders yet. They appear here after a verified Razorpay payment.'
    }</p>`;
    return;
  }

  mount.innerHTML = `
    <table class="w-full min-w-[860px]">
      <thead class="bg-sand/40">
        <tr>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Order</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Customer</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Placed</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Items</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Status</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Payment</th>
          <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Total</th>
        </tr>
      </thead>
      <tbody>
        ${visible
          .map(
            (order) => `
          <tr class="border-t border-line hover:bg-white/60">
            <td class="table-cell">
              <a href="order.html?id=${order.id}" class="link-underline font-medium">${escapeHtml(order.order_number)}</a>
            </td>
            <td class="table-cell">
              <p>${escapeHtml(customerName(order))}</p>
              <p class="text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(order.shipping_address?.city ?? '')}</p>
            </td>
            <td class="table-cell text-graphite">${formatDateTime(order.created_at)}</td>
            <td class="table-cell tabular-nums">${order.order_items?.[0]?.count ?? 0}</td>
            <td class="table-cell">
              <span class="inline-flex border px-2 py-0.5 text-[9px] uppercase tracking-widest2 ${statusTone(order.status)}">${escapeHtml(orderStatusLabel(order.status))}</span>
            </td>
            <td class="table-cell">
              <span class="inline-flex border px-2 py-0.5 text-[9px] uppercase tracking-widest2 ${statusTone(order.payment_status)}">${escapeHtml(paymentStatusLabel(order.payment_status))}</span>
            </td>
            <td class="table-cell text-right tabular-nums">${money(order.total)}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

export async function init({ client }) {
  const mount = document.getElementById('admin-content');
  const errorEl = document.getElementById('order-error');

  const { data, error } = await client
    .from('orders')
    .select('id, order_number, status, payment_status, total, created_at, shipping_address, order_items(count)')
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) {
    mount.innerHTML = '';
    errorEl.hidden = false;
    errorEl.textContent = error.message;
    return;
  }

  orders = data ?? [];
  render();

  ['order-search', 'order-status', 'payment-status'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', render);
    document.getElementById(id)?.addEventListener('change', render);
  });
}
