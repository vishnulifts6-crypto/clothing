import { money, escapeHtml, formatDate } from '../lib/format.js';

let rows = [];

function render() {
  const mount = document.getElementById('admin-content');
  const countEl = document.getElementById('customer-count');
  const query = document.getElementById('customer-search').value.trim().toLowerCase();

  const visible = rows.filter((row) => {
    if (!query) return true;
    return `${row.full_name ?? ''} ${row.email ?? ''} ${row.phone ?? ''}`.toLowerCase().includes(query);
  });

  if (countEl) countEl.textContent = `${visible.length} of ${rows.length} customers`;

  if (!visible.length) {
    mount.innerHTML = `<p class="p-10 text-center text-sm text-muted">${
      rows.length ? 'No customers match that search.' : 'No customers yet. Accounts created in the storefront appear here.'
    }</p>`;
    return;
  }

  mount.innerHTML = `
    <table class="w-full min-w-[760px]">
      <thead class="bg-sand/40">
        <tr>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Customer</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Phone</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Joined</th>
          <th class="table-cell text-center text-[10px] uppercase tracking-widest2 text-muted">Orders</th>
          <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Paid spend</th>
        </tr>
      </thead>
      <tbody>
        ${visible
          .map(
            (row) => `
          <tr class="border-t border-line hover:bg-white/60">
            <td class="table-cell">
              <p class="font-medium">${escapeHtml(row.full_name || 'Unnamed customer')}</p>
              <p class="text-[11px] text-muted">${escapeHtml(row.email || '—')}</p>
            </td>
            <td class="table-cell text-graphite">${escapeHtml(row.phone || '—')}</td>
            <td class="table-cell text-graphite">${formatDate(row.created_at)}</td>
            <td class="table-cell text-center tabular-nums">${row.orderCount}</td>
            <td class="table-cell text-right tabular-nums">${money(row.spend)}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

export async function init({ client }) {
  const mount = document.getElementById('admin-content');
  const errorEl = document.getElementById('customer-error');

  const [profileResult, orderResult] = await Promise.all([
    client
      .from('profiles')
      .select('id, full_name, email, phone, role, created_at')
      .eq('role', 'customer')
      .order('created_at', { ascending: false })
      .limit(500),
    client.from('orders').select('user_id, total, payment_status').limit(2000),
  ]);

  if (profileResult.error) {
    mount.innerHTML = '';
    errorEl.hidden = false;
    errorEl.textContent = profileResult.error.message;
    return;
  }

  const stats = new Map();
  for (const order of orderResult.data ?? []) {
    const entry = stats.get(order.user_id) ?? { orderCount: 0, spend: 0 };
    entry.orderCount += 1;
    if (order.payment_status === 'paid') entry.spend += Number(order.total);
    stats.set(order.user_id, entry);
  }

  rows = (profileResult.data ?? []).map((profile) => ({
    ...profile,
    orderCount: stats.get(profile.id)?.orderCount ?? 0,
    spend: stats.get(profile.id)?.spend ?? 0,
  }));

  render();
  document.getElementById('customer-search')?.addEventListener('input', render);
}
