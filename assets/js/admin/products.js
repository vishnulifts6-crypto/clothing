import { money, escapeHtml, formatDate } from '../lib/format.js';
import { toast } from '../ui/toast.js';

let client;
let products = [];

function statusPill(product) {
  if (!product.is_active) {
    return '<span class="inline-flex border border-line bg-sand px-2 py-0.5 text-[9px] uppercase tracking-widest2 text-graphite">Draft</span>';
  }
  if (Number(product.stock) <= 0) {
    return '<span class="inline-flex border border-rose-200 bg-rose-50 px-2 py-0.5 text-[9px] uppercase tracking-widest2 text-rose-700">Out of stock</span>';
  }
  return '<span class="inline-flex border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] uppercase tracking-widest2 text-emerald-800">Published</span>';
}

function matches(product, { query, department, status }) {
  if (department && product.department !== department) return false;
  if (status === 'active' && !product.is_active) return false;
  if (status === 'draft' && product.is_active) return false;
  if (status === 'low' && Number(product.stock) > 5) return false;
  if (query) {
    const haystack = `${product.name} ${product.slug}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  return true;
}

function render() {
  const mount = document.getElementById('admin-content');
  const countEl = document.getElementById('product-count');
  const query = document.getElementById('product-search').value.trim().toLowerCase();
  const department = document.getElementById('product-department').value;
  const status = document.getElementById('product-status').value;

  const visible = products.filter((product) => matches(product, { query, department, status }));
  if (countEl) countEl.textContent = `${visible.length} of ${products.length} products`;

  if (!visible.length) {
    mount.innerHTML = `<p class="p-10 text-center text-sm text-muted">${
      products.length ? 'No products match these filters.' : 'No products yet. Create your first product.'
    }</p>`;
    return;
  }

  mount.innerHTML = `
    <table class="w-full min-w-[820px]">
      <thead class="bg-sand/40">
        <tr>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Product</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Department</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Price</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Stock</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Status</th>
          <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Actions</th>
        </tr>
      </thead>
      <tbody>
        ${visible
          .map((product) => {
            const image = [...(product.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
            return `
          <tr class="border-t border-line align-middle hover:bg-white/60">
            <td class="table-cell">
              <div class="flex items-center gap-3">
                <div class="h-14 w-11 shrink-0 overflow-hidden bg-sand">
                  ${image ? `<img src="${escapeHtml(image.url)}" alt="" class="h-full w-full object-cover" loading="lazy">` : ''}
                </div>
                <div class="min-w-0">
                  <a href="product-form.html?id=${product.id}" class="block truncate font-medium hover:underline">${escapeHtml(product.name)}</a>
                  <p class="mt-0.5 text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(product.slug)}</p>
                </div>
              </div>
            </td>
            <td class="table-cell capitalize text-graphite">${escapeHtml(product.department)}</td>
            <td class="table-cell tabular-nums">${money(product.price)}</td>
            <td class="table-cell tabular-nums ${Number(product.stock) <= 5 ? 'text-amber-700' : ''}">${product.stock}</td>
            <td class="table-cell">${statusPill(product)}</td>
            <td class="table-cell text-right">
              <a href="product-form.html?id=${product.id}" class="btn-quiet">Edit</a>
              <button type="button" data-delete="${product.id}" class="btn-quiet ml-4 text-rose-700">Delete</button>
            </td>
          </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
}

async function remove(id) {
  const product = products.find((p) => p.id === id);
  if (!product) return;
  if (!confirm(`Delete "${product.name}"? Its images and variants are removed too. This cannot be undone.`)) return;

  const { error } = await client.from('products').delete().eq('id', id);
  if (error) {
    toast(error.message, 'error');
    return;
  }
  products = products.filter((p) => p.id !== id);
  toast('Product deleted.');
  render();
}

export async function init(session) {
  client = session.client;
  const mount = document.getElementById('admin-content');
  const errorEl = document.getElementById('product-error');

  const { data, error } = await client
    .from('products')
    .select('id, name, slug, price, stock, department, is_active, created_at, product_images (url, sort_order)')
    .order('created_at', { ascending: false });

  if (error) {
    mount.innerHTML = '';
    errorEl.hidden = false;
    errorEl.textContent = error.message;
    return;
  }

  products = data ?? [];
  render();

  ['product-search', 'product-department', 'product-status'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', render);
    document.getElementById(id)?.addEventListener('change', render);
  });

  mount.addEventListener('click', (event) => {
    const button = event.target.closest('[data-delete]');
    if (button) remove(button.dataset.delete);
  });
}
