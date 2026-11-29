import { escapeHtml } from '../lib/format.js';
import { toast } from '../ui/toast.js';

let client;
let categories = [];
let counts = new Map();

const byId = (id) => document.getElementById(id);

function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function renderList() {
  const mount = byId('admin-content');
  if (!categories.length) {
    mount.innerHTML = '<p class="p-10 text-center text-sm text-muted">No categories yet. Create the first one.</p>';
    return;
  }

  mount.innerHTML = `
    <table class="w-full min-w-[620px]">
      <thead class="bg-sand/40">
        <tr>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Category</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Department</th>
          <th class="table-cell text-center text-[10px] uppercase tracking-widest2 text-muted">Products</th>
          <th class="table-cell text-center text-[10px] uppercase tracking-widest2 text-muted">Order</th>
          <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Status</th>
          <th class="table-cell text-right text-[10px] uppercase tracking-widest2 text-muted">Actions</th>
        </tr>
      </thead>
      <tbody>
        ${categories
          .map(
            (category) => `
          <tr class="border-t border-line hover:bg-white/60">
            <td class="table-cell">
              <p class="font-medium">${escapeHtml(category.name)}</p>
              <p class="text-[10px] uppercase tracking-widest2 text-muted">${escapeHtml(category.slug)}</p>
            </td>
            <td class="table-cell capitalize text-graphite">${escapeHtml(category.department)}</td>
            <td class="table-cell text-center tabular-nums">${counts.get(category.id) ?? 0}</td>
            <td class="table-cell text-center tabular-nums">${category.sort_order}</td>
            <td class="table-cell">
              <span class="inline-flex border px-2 py-0.5 text-[9px] uppercase tracking-widest2 ${
                category.is_active ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-line bg-sand text-graphite'
              }">${category.is_active ? 'Active' : 'Hidden'}</span>
            </td>
            <td class="table-cell text-right">
              <button type="button" class="btn-quiet" data-edit="${category.id}">Edit</button>
              <button type="button" class="btn-quiet ml-4 text-rose-700" data-delete="${category.id}">Delete</button>
            </td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

function setStatus(message, tone = 'muted') {
  const el = byId('category-status');
  el.hidden = !message;
  el.textContent = message;
  el.className = tone === 'error' ? 'text-[12px] text-rose-700' : 'text-[12px] text-graphite';
}

function resetForm() {
  byId('category-form').reset();
  byId('category-id').value = '';
  byId('category-active').checked = true;
  byId('category-sort').value = 0;
  byId('category-form-title').textContent = 'New category';
  setStatus('');
}

function editCategory(id) {
  const category = categories.find((row) => row.id === id);
  if (!category) return;
  byId('category-id').value = category.id;
  byId('category-name').value = category.name;
  byId('category-slug').value = category.slug;
  byId('category-department').value = category.department;
  byId('category-description').value = category.description ?? '';
  byId('category-sort').value = category.sort_order;
  byId('category-active').checked = category.is_active;
  byId('category-form-title').textContent = `Edit ${category.name}`;
  byId('category-name').focus();
}

async function load() {
  const { data, error } = await client
    .from('categories')
    .select('*')
    .order('department')
    .order('sort_order');

  if (error) {
    byId('admin-content').innerHTML = `<p class="p-6 text-sm text-rose-700">${escapeHtml(error.message)}</p>`;
    return;
  }
  categories = data ?? [];

  const { data: products } = await client.from('products').select('category_id');
  counts = new Map();
  for (const product of products ?? []) {
    if (!product.category_id) continue;
    counts.set(product.category_id, (counts.get(product.category_id) ?? 0) + 1);
  }

  renderList();
}

async function save(event) {
  event.preventDefault();
  const id = byId('category-id').value;
  const name = byId('category-name').value.trim();
  const slug = byId('category-slug').value.trim() || slugify(name);

  if (!name || !slug) {
    setStatus('Name and slug are required.', 'error');
    return;
  }

  const payload = {
    name,
    slug,
    department: byId('category-department').value,
    description: byId('category-description').value.trim() || null,
    sort_order: Number.parseInt(byId('category-sort').value, 10) || 0,
    is_active: byId('category-active').checked,
  };

  const request = id
    ? client.from('categories').update(payload).eq('id', id)
    : client.from('categories').insert(payload);

  const { error } = await request;
  if (error) {
    setStatus(error.message, 'error');
    return;
  }

  toast(id ? 'Category updated.' : 'Category created.');
  resetForm();
  await load();
}

async function remove(id) {
  const category = categories.find((row) => row.id === id);
  if (!category) return;
  const used = counts.get(id) ?? 0;
  const warning = used
    ? `"${category.name}" is used by ${used} product${used === 1 ? '' : 's'}. They will become uncategorised.`
    : `Delete "${category.name}"?`;
  if (!confirm(`${warning} Continue?`)) return;

  const { error } = await client.from('categories').delete().eq('id', id);
  if (error) {
    toast(error.message, 'error');
    return;
  }
  toast('Category deleted.');
  await load();
}

export async function init(session) {
  client = session.client;

  byId('category-form').addEventListener('submit', save);
  byId('category-reset').addEventListener('click', resetForm);
  byId('category-name').addEventListener('input', (event) => {
    const slugField = byId('category-slug');
    if (!slugField.dataset.touched) slugField.value = slugify(event.target.value);
  });
  byId('category-slug').addEventListener('input', (event) => {
    event.target.dataset.touched = '1';
  });
  byId('admin-content').addEventListener('click', (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) editCategory(edit.dataset.edit);
    const del = event.target.closest('[data-delete]');
    if (del) remove(del.dataset.delete);
  });

  await load();
}
