import { money, escapeHtml, formatDate, statusTone, orderStatusLabel, paymentStatusLabel } from '../lib/format.js';

const DAY = 86400000;

function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function statCard(label, value, note) {
  return `
    <div class="admin-card">
      <p class="text-[10px] uppercase tracking-widest2 text-muted">${label}</p>
      <p class="mt-3 font-display text-3xl leading-none">${value}</p>
      ${note ? `<p class="mt-2 text-[11px] text-muted">${note}</p>` : ''}
    </div>`;
}

function chartMarkup(orders) {
  const days = [];
  for (let i = 13; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * DAY);
    days.push({ key: dayKey(date), label: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), value: 0 });
  }
  const byKey = new Map(days.map((d) => [d.key, d]));
  for (const order of orders) {
    const bucket = byKey.get(dayKey(order.created_at));
    if (bucket && order.payment_status === 'paid') bucket.value += Number(order.total);
  }

  const max = Math.max(...days.map((d) => d.value), 1);
  const width = 700;
  const height = 200;
  const pad = 8;
  const barWidth = width / days.length;
  const bars = days
    .map((day, index) => {
      const barHeight = Math.max(2, (day.value / max) * (height - 30));
      const x = index * barWidth + pad / 2;
      const y = height - 20 - barHeight;
      return `<g>
        <rect x="${x}" y="${y}" width="${barWidth - pad}" height="${barHeight}" fill="${day.value ? '#1B1A18' : '#EAE3D8'}"></rect>
        <title>${day.label}: ${money(day.value)}</title>
      </g>`;
    })
    .join('');

  const labels = days
    .map((day, index) =>
      index % 3 === 0
        ? `<text x="${index * barWidth + barWidth / 2}" y="${height - 4}" text-anchor="middle" font-size="9" fill="#8A847A" letter-spacing="1">${day.label.toUpperCase()}</text>`
        : '',
    )
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="h-52 w-full" role="img" aria-label="Paid revenue for the last 14 days">
      ${bars}
      ${labels}
    </svg>`;
}

export async function init({ client }) {
  const mount = document.getElementById('admin-content');
  const since = new Date(Date.now() - 29 * DAY).toISOString();

  const [ordersResult, productResult, customerResult, lowStockResult] = await Promise.all([
    client
      .from('orders')
      .select('id, order_number, status, payment_status, total, created_at, user_id, order_items(count)')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(500),
    client.from('products').select('id, is_active, stock'),
    client.from('profiles').select('id, role').eq('role', 'customer'),
    client
      .from('product_variants')
      .select('id, size, color, stock, products (name, slug)')
      .lte('stock', 5)
      .order('stock', { ascending: true })
      .limit(6),
  ]);

  const error = ordersResult.error || productResult.error || customerResult.error;
  if (error) {
    mount.innerHTML = `<div class="border border-rose-200 bg-rose-50 px-5 py-8 text-sm text-rose-700">${escapeHtml(error.message)}</div>`;
    return;
  }

  const orders = ordersResult.data ?? [];
  const paid = orders.filter((o) => o.payment_status === 'paid');
  const revenue = paid.reduce((sum, o) => sum + Number(o.total), 0);
  const aov = paid.length ? revenue / paid.length : 0;
  const products = productResult.data ?? [];
  const activeProducts = products.filter((p) => p.is_active).length;
  const lowStock = (lowStockResult.data ?? []).filter((v) => Number(v.stock) <= 5);

  const recent = orders.slice(0, 7);
  const recentRows = recent.length
    ? recent
        .map(
          (order) => `
        <tr class="border-t border-line hover:bg-white/60">
          <td class="table-cell"><a href="order.html?id=${order.id}" class="link-underline">${escapeHtml(order.order_number)}</a></td>
          <td class="table-cell text-graphite">${formatDate(order.created_at)}</td>
          <td class="table-cell">
            <span class="inline-flex border px-2 py-0.5 text-[9px] uppercase tracking-widest2 ${statusTone(order.status)}">${escapeHtml(orderStatusLabel(order.status))}</span>
          </td>
          <td class="table-cell">
            <span class="inline-flex border px-2 py-0.5 text-[9px] uppercase tracking-widest2 ${statusTone(order.payment_status)}">${escapeHtml(paymentStatusLabel(order.payment_status))}</span>
          </td>
          <td class="table-cell text-right tabular-nums">${money(order.total)}</td>
        </tr>`,
        )
        .join('')
    : `<tr><td colspan="5" class="table-cell py-10 text-center text-muted">No orders in the last 30 days yet.</td></tr>`;

  const lowStockRows = lowStock.length
    ? lowStock
        .map((variant) => {
          const product = Array.isArray(variant.products) ? variant.products[0] : variant.products;
          return `<li class="flex items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
            <div class="min-w-0">
              <p class="truncate text-[12px]">${escapeHtml(product?.name ?? 'Untitled')}</p>
              <p class="mt-0.5 text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(variant.size)} · ${escapeHtml(variant.color)}</p>
            </div>
            <span class="shrink-0 text-[11px] font-medium ${Number(variant.stock) === 0 ? 'text-rose-700' : 'text-amber-700'}">${variant.stock} left</span>
          </li>`;
        })
        .join('')
    : '<li class="py-6 text-center text-[12px] text-muted">Every variant has healthy stock.</li>';

  mount.innerHTML = `
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      ${statCard('Revenue · 30 days', money(revenue), `${paid.length} paid order${paid.length === 1 ? '' : 's'}`)}
      ${statCard('Orders · 30 days', orders.length, `${orders.filter((o) => o.status === 'placed' || o.status === 'confirmed').length} awaiting action`)}
      ${statCard('Average order', money(aov), 'Paid orders only')}
      ${statCard('Customers', customerResult.data?.length ?? 0, `${activeProducts} active products`)}
    </div>

    <div class="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
      <section class="admin-card">
        <div class="flex items-baseline justify-between">
          <h3 class="font-display text-xl">Paid revenue</h3>
          <p class="text-[10px] uppercase tracking-widest2 text-muted">Last 14 days</p>
        </div>
        <div class="mt-4">${chartMarkup(orders)}</div>
      </section>

      <section class="admin-card">
        <div class="flex items-baseline justify-between">
          <h3 class="font-display text-xl">Low stock</h3>
          <a href="inventory.html" class="btn-quiet">Manage</a>
        </div>
        <ul class="mt-4">${lowStockRows}</ul>
      </section>
    </div>

    <section class="mt-6">
      <div class="mb-3 flex items-baseline justify-between">
        <h3 class="font-display text-2xl">Recent orders</h3>
        <a href="orders.html" class="btn-quiet">All orders</a>
      </div>
      <div class="overflow-x-auto border border-line bg-white/50">
        <table class="w-full min-w-[620px]">
          <thead class="bg-sand/40">
            <tr>
              <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Order</th>
              <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Date</th>
              <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Status</th>
              <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Payment</th>
              <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Total</th>
            </tr>
          </thead>
          <tbody>${recentRows}</tbody>
        </table>
      </div>
    </section>`;
}
