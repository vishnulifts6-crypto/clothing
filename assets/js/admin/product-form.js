import { money, escapeHtml } from '../lib/format.js';
import { toast } from '../ui/toast.js';

const BUCKET = 'product-images';

let client;
let productId = null;
let images = [];
let variants = [];

const byId = (id) => document.getElementById(id);

function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function variantRow(variant = {}) {
  return `
    <tr class="border-t border-line" data-variant-row data-id="${variant.id ?? ''}">
      <td class="table-cell"><input class="admin-input" data-field="size" value="${escapeHtml(variant.size ?? '')}" placeholder="M" aria-label="Size"></td>
      <td class="table-cell"><input class="admin-input" data-field="color" value="${escapeHtml(variant.color ?? '')}" placeholder="Natural" aria-label="Colour"></td>
      <td class="table-cell"><input class="admin-input w-20" data-field="color_hex" type="color" value="${escapeHtml(variant.color_hex ?? '#C9B79C')}" aria-label="Colour swatch"></td>
      <td class="table-cell"><input class="admin-input" data-field="sku" value="${escapeHtml(variant.sku ?? '')}" placeholder="EL-COAT-M" aria-label="SKU"></td>
      <td class="table-cell"><input class="admin-input w-24" data-field="stock" type="number" min="0" step="1" value="${Number(variant.stock ?? 0)}" aria-label="Stock"></td>
      <td class="table-cell text-right"><button type="button" class="btn-quiet text-rose-700" data-remove-variant>Remove</button></td>
    </tr>`;
}

function renderVariants() {
  const body = byId('variant-rows');
  if (!body) return;
  body.innerHTML = variants.length
    ? variants.map(variantRow).join('')
    : `<tr><td colspan="6" class="table-cell py-6 text-center text-[12px] text-muted">No variants yet. Add one so the product can be purchased.</td></tr>`;
}

function readVariants() {
  return [...document.querySelectorAll('[data-variant-row]')].map((row) => ({
    id: row.dataset.id || null,
    size: row.querySelector('[data-field="size"]').value.trim() || 'One Size',
    color: row.querySelector('[data-field="color"]').value.trim() || 'Natural',
    color_hex: row.querySelector('[data-field="color_hex"]').value || '#C9B79C',
    sku: row.querySelector('[data-field="sku"]').value.trim() || null,
    stock: Math.max(0, Number.parseInt(row.querySelector('[data-field="stock"]').value, 10) || 0),
  }));
}

function renderImages() {
  const mount = byId('image-grid');
  if (!mount) return;
  if (!productId) {
    mount.innerHTML = `<p class="text-[12px] text-muted">Save the product once, then upload images here.</p>`;
    return;
  }
  mount.innerHTML = images.length
    ? images
        .map(
          (image) => `
      <figure class="group relative overflow-hidden border border-line bg-sand">
        <img src="${escapeHtml(image.url)}" alt="" class="aspect-[3/4] w-full object-cover" loading="lazy">
        <div class="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-bone/95 px-2 py-1.5">
          <span class="text-[9px] uppercase tracking-widest2 text-muted">#${image.sort_order}</span>
          <button type="button" class="text-[9px] uppercase tracking-widest2 text-rose-700 hover:underline" data-remove-image="${image.id}">Remove</button>
        </div>
      </figure>`,
        )
        .join('')
    : `<p class="text-[12px] text-muted">No images yet. Upload at least one — the first is used on cards.</p>`;
}

async function loadCategories() {
  const { data } = await client.from('categories').select('id, name, department').order('sort_order');
  const select = byId('product-category');
  if (!select) return;
  select.innerHTML =
    '<option value="">Uncategorised</option>' +
    (data ?? [])
      .map((category) => `<option value="${category.id}">${escapeHtml(category.name)} · ${escapeHtml(category.department)}</option>`)
      .join('');
}

async function loadProduct() {
  const { data, error } = await client
    .from('products')
    .select('*, product_images (id, url, sort_order), product_variants (id, size, color, color_hex, sku, stock)')
    .eq('id', productId)
    .maybeSingle();

  if (error || !data) {
    document.getElementById('admin-content').innerHTML = `<div class="border border-rose-200 bg-rose-50 px-5 py-8 text-sm text-rose-700">${
      escapeHtml(error?.message || 'Product not found.')
    }</div>`;
    return;
  }

  byId('product-name').value = data.name ?? '';
  byId('product-slug').value = data.slug ?? '';
  byId('product-price').value = data.price ?? '';
  byId('product-compare').value = data.compare_at_price ?? '';
  byId('product-department').value = data.department ?? 'women';
  byId('product-category').value = data.category_id ?? '';
  byId('product-description').value = data.description ?? '';
  byId('product-details').value = data.details ?? '';
  byId('product-care').value = data.care ?? '';
  byId('product-new').checked = Boolean(data.is_new);
  byId('product-featured').checked = Boolean(data.is_featured);
  byId('product-active').checked = Boolean(data.is_active);

  images = (data.product_images ?? []).sort((a, b) => a.sort_order - b.sort_order);
  variants = (data.product_variants ?? []).sort((a, b) =>
    `${a.color}${a.size}`.localeCompare(`${b.color}${b.size}`),
  );

  const view = byId('view-product');
  view.href = `../product.html?slug=${encodeURIComponent(data.slug)}`;
  view.hidden = false;

  renderImages();
  renderVariants();
  byId('product-meta').textContent = `Last updated ${new Date(data.updated_at).toLocaleString('en-IN')}`;
}

function formMarkup() {
  return `
    <form id="product-form" class="grid gap-6 xl:grid-cols-[1fr_360px]" novalidate>
      <div class="space-y-6">
        <section class="admin-card space-y-4">
          <h3 class="font-display text-xl">Details</h3>
          <div>
            <label class="field-label" for="product-name">Name</label>
            <input class="admin-input" id="product-name" required placeholder="Wool overcoat">
          </div>
          <div>
            <label class="field-label" for="product-slug">Slug</label>
            <input class="admin-input" id="product-slug" required placeholder="wool-overcoat" pattern="[a-z0-9-]+">
            <p class="mt-1 text-[10px] text-muted">Used in product.html?slug=… Leave blank to generate from the name.</p>
          </div>
          <div>
            <label class="field-label" for="product-description">Description</label>
            <textarea class="admin-input" id="product-description" rows="4" placeholder="A double-faced wool coat, cut slightly away from the body…"></textarea>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="field-label" for="product-details">Fabric & fit</label>
              <textarea class="admin-input" id="product-details" rows="4" placeholder="90% wool, 10% cashmere. Relaxed fit."></textarea>
            </div>
            <div>
              <label class="field-label" for="product-care">Care</label>
              <textarea class="admin-input" id="product-care" rows="4" placeholder="Dry clean only. Store on a wide hanger."></textarea>
            </div>
          </div>
        </section>

        <section class="admin-card">
          <div class="flex items-center justify-between">
            <h3 class="font-display text-xl">Variants & stock</h3>
            <button type="button" id="add-variant" class="btn-quiet">+ Add variant</button>
          </div>
          <p class="mt-1 text-[11px] text-muted">Size × colour combinations. Product stock is the sum of variant stock.</p>
          <div class="mt-3 overflow-x-auto">
            <table class="w-full min-w-[600px]">
              <thead class="bg-sand/40">
                <tr>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Size</th>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Colour</th>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Swatch</th>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">SKU</th>
                  <th class="table-cell text-[10px] uppercase tracking-widest2 text-muted">Stock</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="variant-rows"></tbody>
            </table>
          </div>
        </section>
      </div>

      <div class="space-y-6">
        <section class="admin-card space-y-4">
          <h3 class="font-display text-xl">Organisation</h3>
          <div>
            <label class="field-label" for="product-department">Department</label>
            <select class="admin-input" id="product-department">
              <option value="women">Women</option>
              <option value="men">Men</option>
              <option value="accessories">Accessories</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="product-category">Category</label>
            <select class="admin-input" id="product-category"><option value="">Loading…</option></select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="field-label" for="product-price">Price (₹)</label>
              <input class="admin-input" id="product-price" type="number" min="0" step="1" required>
            </div>
            <div>
              <label class="field-label" for="product-compare">Compare at (₹)</label>
              <input class="admin-input" id="product-compare" type="number" min="0" step="1">
            </div>
          </div>
          <div class="space-y-2 border-t border-line pt-4 text-[12px]">
            <label class="flex items-center gap-2"><input type="checkbox" id="product-new" class="h-4 w-4 accent-ink"> Mark as new in</label>
            <label class="flex items-center gap-2"><input type="checkbox" id="product-featured" class="h-4 w-4 accent-ink"> Feature on the home page</label>
            <label class="flex items-center gap-2"><input type="checkbox" id="product-active" checked class="h-4 w-4 accent-ink"> Published</label>
          </div>
          <p id="product-meta" class="border-t border-line pt-3 text-[10px] uppercase tracking-widest2 text-muted"></p>
        </section>

        <section class="admin-card">
          <h3 class="font-display text-xl">Images</h3>
          <div id="image-grid" class="mt-3 grid grid-cols-3 gap-2"></div>
          <div class="mt-4 space-y-3">
            <input type="file" id="image-input" accept="image/jpeg,image/png,image/webp,image/avif" multiple class="block w-full text-[11px] file:mr-3 file:border file:border-ink file:bg-ink file:px-3 file:py-2 file:text-[10px] file:uppercase file:tracking-widest2 file:text-bone">
            <div class="flex gap-2">
              <input class="admin-input" id="image-url" type="url" placeholder="…or paste an image URL">
              <button type="button" id="add-image-url" class="btn-outline px-4 py-2">Add</button>
            </div>
            <p id="image-status" class="text-[11px] text-muted"></p>
          </div>
        </section>
      </div>

      <p id="product-form-status" hidden class="xl:col-span-2 text-[12px]"></p>
    </form>`;
}

function setStatus(message, tone = 'muted') {
  const el = byId('product-form-status');
  if (!el) return;
  el.hidden = !message;
  el.textContent = message;
  el.className =
    tone === 'error'
      ? 'xl:col-span-2 border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-700'
      : 'xl:col-span-2 border border-line bg-white/60 px-4 py-3 text-[12px] text-graphite';
}

async function saveProduct() {
  const name = byId('product-name').value.trim();
  const price = Number(byId('product-price').value);
  let slug = byId('product-slug').value.trim() || slugify(name);

  if (!name) {
    setStatus('A product name is required.', 'error');
    return;
  }
  if (!Number.isFinite(price) || price < 0) {
    setStatus('Enter a valid price.', 'error');
    return;
  }

  const compareRaw = byId('product-compare').value.trim();
  const compare = compareRaw === '' ? null : Number(compareRaw);

  const payload = {
    name,
    slug,
    price,
    compare_at_price: Number.isFinite(compare) ? compare : null,
    department: byId('product-department').value,
    category_id: byId('product-category').value || null,
    description: byId('product-description').value.trim(),
    details: byId('product-details').value.trim() || null,
    care: byId('product-care').value.trim() || null,
    is_new: byId('product-new').checked,
    is_featured: byId('product-featured').checked,
    is_active: byId('product-active').checked,
  };

  byId('save-product').disabled = true;
  setStatus('Saving…');

  let id = productId;
  if (id) {
    const { error } = await client.from('products').update(payload).eq('id', id);
    if (error) {
      setStatus(error.message, 'error');
      byId('save-product').disabled = false;
      return;
    }
  } else {
    const { data, error } = await client.from('products').insert(payload).select('id, slug').single();
    if (error) {
      setStatus(error.message, 'error');
      byId('save-product').disabled = false;
      return;
    }
    id = data.id;
    productId = id;
    byId('product-slug').value = data.slug;
    history.replaceState(null, '', `product-form.html?id=${id}`);
  }

  // --- variants ------------------------------------------------------------
  const rows = readVariants();
  const { data: existing, error: existingError } = await client
    .from('product_variants')
    .select('id')
    .eq('product_id', id);

  if (existingError) {
    setStatus(existingError.message, 'error');
    byId('save-product').disabled = false;
    return;
  }

  const keepIds = new Set(rows.filter((row) => row.id).map((row) => row.id));
  const removeIds = (existing ?? []).map((row) => row.id).filter((vid) => !keepIds.has(vid));

  if (removeIds.length) {
    const { error } = await client.from('product_variants').delete().in('id', removeIds);
    if (error) {
      setStatus(error.message, 'error');
      byId('save-product').disabled = false;
      return;
    }
  }

  for (const row of rows) {
    const record = {
      product_id: id,
      size: row.size,
      color: row.color,
      color_hex: row.color_hex,
      sku: row.sku,
      stock: row.stock,
    };
    const request = row.id
      ? client.from('product_variants').update(record).eq('id', row.id)
      : client.from('product_variants').insert(record);
    const { error } = await request;
    if (error) {
      setStatus(`Variants: ${error.message}`, 'error');
      byId('save-product').disabled = false;
      return;
    }
  }

  // Reload so triggers, ids and product stock are reflected exactly.
  if (!productId || rows.some((row) => !row.id) || removeIds.length) {
    location.replace(`product-form.html?id=${id}&saved=1`);
    return;
  }

  setStatus('Product saved.');
  toast('Product saved.');
  byId('save-product').disabled = false;
  byId('product-meta').textContent = `Last updated ${new Date().toLocaleString('en-IN')}`;
}

async function uploadFiles(files) {
  if (!productId) {
    setStatus('Save the product before uploading images.', 'error');
    return;
  }
  const input = byId('image-input');
  const status = byId('image-status');
  const list = [...files];
  if (!list.length) return;

  for (const file of list) {
    if (file.size > 5 * 1024 * 1024) {
      status.textContent = `"${file.name}" is larger than 5 MB.`;
      continue;
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${productId}/${crypto.randomUUID()}.${ext}`;
    status.textContent = `Uploading ${file.name}…`;
    const { error } = await client.storage.from(BUCKET).upload(path, file, {
      cacheControl: '31536000',
      upsert: false,
      contentType: file.type,
    });
    if (error) {
      status.textContent = error.message;
      continue;
    }
    const { data } = client.storage.from(BUCKET).getPublicUrl(path);
    const sortOrder = images.length ? Math.max(...images.map((image) => image.sort_order)) + 1 : 0;
    const { data: inserted, error: insertError } = await client
      .from('product_images')
      .insert({ product_id: productId, url: data.publicUrl, alt: '', sort_order: sortOrder })
      .select('id, url, sort_order')
      .single();
    if (insertError) {
      status.textContent = insertError.message;
      continue;
    }
    images.push(inserted);
  }

  input.value = '';
  status.textContent = 'Upload complete.';
  renderImages();
}

async function addImageByUrl() {
  const input = byId('image-url');
  const url = input.value.trim();
  if (!productId) {
    setStatus('Save the product before adding images.', 'error');
    return;
  }
  if (!/^https?:\/\//.test(url)) {
    setStatus('Enter a full image URL beginning with http(s)://', 'error');
    return;
  }
  const sortOrder = images.length ? Math.max(...images.map((image) => image.sort_order)) + 1 : 0;
  const { data, error } = await client
    .from('product_images')
    .insert({ product_id: productId, url, alt: '', sort_order: sortOrder })
    .select('id, url, sort_order')
    .single();
  if (error) {
    setStatus(error.message, 'error');
    return;
  }
  images.push(data);
  input.value = '';
  renderImages();
}

async function removeImage(imageId) {
  const image = images.find((item) => item.id === imageId);
  if (!image) return;
  if (!confirm('Remove this image?')) return;

  const { error } = await client.from('product_images').delete().eq('id', imageId);
  if (error) {
    toast(error.message, 'error');
    return;
  }

  // Best-effort storage cleanup for images we uploaded ourselves.
  const marker = `/${BUCKET}/`;
  if (image.url.includes(marker)) {
    const path = decodeURIComponent(image.url.split(marker)[1]);
    await client.storage.from(BUCKET).remove([path]);
  }

  images = images.filter((item) => item.id !== imageId);
  renderImages();
}

export async function init(session) {
  client = session.client;
  productId = new URLSearchParams(location.search).get('id');
  const mount = document.getElementById('admin-content');
  mount.innerHTML = formMarkup();

  await loadCategories();
  renderVariants();
  renderImages();

  if (productId) await loadProduct();
  if (new URLSearchParams(location.search).get('saved')) setStatus('Product saved.');

  document.getElementById('product-form').addEventListener('submit', (event) => {
    event.preventDefault();
    saveProduct();
  });

  document.getElementById('product-name')?.addEventListener('input', (event) => {
    const slugField = byId('product-slug');
    if (!slugField.dataset.touched) slugField.value = slugify(event.target.value);
  });
  document.getElementById('product-slug')?.addEventListener('input', (event) => {
    event.target.dataset.touched = '1';
  });

  byId('add-variant')?.addEventListener('click', () => {
    variants = readVariants().concat({ id: null, size: '', color: '', color_hex: '#C9B79C', sku: '', stock: 0 });
    renderVariants();
  });

  byId('variant-rows')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-variant]');
    if (!button) return;
    button.closest('[data-variant-row]').remove();
    if (!document.querySelector('[data-variant-row]')) renderVariants();
  });

  byId('image-input')?.addEventListener('change', (event) => uploadFiles(event.target.files));
  byId('add-image-url')?.addEventListener('click', addImageByUrl);
  byId('image-grid')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-image]');
    if (button) removeImage(button.dataset.removeImage);
  });
}
