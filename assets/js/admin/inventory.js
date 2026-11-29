import { escapeHtml } from '../lib/format.js';
import { toast } from '../ui/toast.js';

let client;
let variants = [];

const byId = (id) => document.getElementById(id);

function productOf(variant) {
  return Array.isArray(variant.products) ? variant.products[0] : variant.products;
}

function render() {
  const mount = byId('admin-content');
  const countEl = byId('inventory-count');
  const query = byId('inventory-search').value.trim().toLowerCase();
  const lowOnly = byId('inventory-low').checked;

  const visible = variants.filter((variant) => {
    const product = productOf(variant);
    if (lowOnly && Number(variant.stock) > 5) return false;
    if (!query) return true;
    return `${product?.name ?? ''} ${product?.slug ?? ''} ${variant.sku ?? ''} ${variant.size} ${variant.color}`
      .toLowerCase()
      .includes(query);
  });

  if (countEl) countEl.textContent = `${visible.length} variants · ${visible.reduce((sum, v) => sum + Number(v.stock), 0)} units`;

  if (!visible.length) {
    mount.innerHTML = `<p class="p-10 text-center text-sm text-muted">No variants match.</p>`;
    return;
  }

  mount.innerHTML = `
    <table class="w-full min-w-[760px]">
      <thead class="bg-sand/40">
        <tr>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Product</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Variant</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">SKU</th>
          <th class="table-cell text-center text-[10px] uppercase tracking-widest2 text-muted">Stock</th>
          <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Save</th>
        </tr>
      </thead>
      <tbody>
        ${visible
          .map((variant) => {
            const product = productOf(variant);
            const low = Number(variant.stock) <= 5;
            return `
          <tr class="border-t border-line" data-row="${variant.id}">
            <td class="table-cell">
              <p class="font-medium">${escapeHtml(product?.name ?? 'Deleted product')}</p>
              <p class="text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(product?.department ?? '')}${product?.is_active === false ? ' · draft' : ''}</p>
            </td>
            <td class="table-cell text-graphite">
              <span class="inline-flex items-center gap-2">
                <span class="inline-block h-3 w-3 border border-line" style="background:${escapeHtml(variant.color_hex || '#C9B79C')}"></span>
                ${escapeHtml(variant.size)} · ${escapeHtml(variant.color)}
              </span>
            </td>
            <td class="table-cell text-graphite">${escapeHtml(variant.sku || '—')}</td>
            <td class="table-cell text-center">
              <input class="admin-input mx-auto w-24 text-center tabular-nums ${low ? 'border-amber-300 bg-amber-50' : ''}"
                     type="number" min="0" step="1" value="${variant.stock}" data-stock="${variant.id}" aria-label="Stock for ${escapeHtml(product?.name ?? 'variant')}">
            </td>
            <td class="table-cell text-right">
              <button type="button" class="btn-quiet" data-save="${variant.id}">Update</button>
            </td>
          </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
}

async function saveStock(id) {
  const input = document.querySelector(`[data-stock="${id}"]`);
  const variant = variants.find((row) => row.id === id);
  if (!input || !variant) return;

  const value = Number.parseInt(input.value, 10);
  if (!Number.isFinite(value) || value < 0) {
    toast('Stock must be zero or more.', 'error');
    return;
  }

  const { error } = await client.from('product_variants').update({ stock: value }).eq('id', id);
  if (error) {
    toast(error.message, 'error');
    return;
  }

  variant.stock = value;
  toast('Stock updated.');
  render();
}

export async function init(session) {
  client = session.client;

  const { data, error } = await client
    .from('product_variants')
    .select('id, size, color, color_hex, sku, stock, products (name, slug, department, is_active)')
    .order('stock', { ascending: true })
    .limit(1000);

  if (error) {
    byId('inventory-error').hidden = false;
    byId('inventory-error').textContent = error.message;
    byId('admin-content').innerHTML = '';
    return;
  }

  variants = data ?? [];
  render();

  byId('inventory-search').addEventListener('input', render);
  byId('inventory-low').addEventListener('change', render);

  byId('admin-content').addEventListener('click', (event) => {
    const button = event.target.closest('[data-save]');
    if (button) saveStock(button.dataset.save);
  });

  byId('admin-content').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.matches('[data-stock]')) {
      event.preventDefault();
      saveStock(event.target.dataset.stock);
    }
  });
}
