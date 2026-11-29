import { escapeHtml } from '../lib/format.js';
import { toast } from '../ui/toast.js';

let client;

const byId = (id) => document.getElementById(id);

function markup(settings) {
  return `
    <form id="settings-form" class="space-y-6">
      <section class="admin-card space-y-4">
        <h3 class="font-display text-xl">Identity</h3>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="field-label" for="store-name">Store name</label>
            <input class="admin-input" id="store-name" value="${escapeHtml(settings.store_name ?? '')}" required>
          </div>
          <div>
            <label class="field-label" for="store-currency">Currency</label>
            <input class="admin-input" id="store-currency" value="${escapeHtml(settings.currency ?? 'INR')}" maxlength="3">
          </div>
          <div>
            <label class="field-label" for="support-email">Support email</label>
            <input class="admin-input" id="support-email" type="email" value="${escapeHtml(settings.support_email ?? '')}">
          </div>
          <div>
            <label class="field-label" for="support-phone">Support phone</label>
            <input class="admin-input" id="support-phone" value="${escapeHtml(settings.support_phone ?? '')}">
          </div>
        </div>
        <div>
          <label class="field-label" for="store-address">Registered address</label>
          <textarea class="admin-input" id="store-address" rows="2">${escapeHtml(settings.address ?? '')}</textarea>
        </div>
        <div>
          <label class="field-label" for="store-announcement">Announcement bar</label>
          <input class="admin-input" id="store-announcement" value="${escapeHtml(settings.announcement ?? '')}" placeholder="Complimentary shipping on orders above ₹4,999">
          <p class="mt-1 text-[10px] text-muted">Shown above the header on the storefront.</p>
        </div>
      </section>

      <section class="admin-card space-y-4">
        <h3 class="font-display text-xl">Shipping & tax</h3>
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label class="field-label" for="shipping-fee">Flat shipping fee (₹)</label>
            <input class="admin-input" id="shipping-fee" type="number" min="0" step="1" value="${Number(settings.shipping_fee ?? 0)}">
          </div>
          <div>
            <label class="field-label" for="free-threshold">Free shipping above (₹)</label>
            <input class="admin-input" id="free-threshold" type="number" min="0" step="1" value="${Number(settings.free_shipping_threshold ?? 0)}">
          </div>
          <div>
            <label class="field-label" for="tax-percent">Tax (%)</label>
            <input class="admin-input" id="tax-percent" type="number" min="0" step="0.01" value="${Number(settings.tax_percent ?? 0)}">
          </div>
        </div>
        <p class="border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
          The <code>razorpay-create-order</code> function reads these two shipping values when it builds the payment amount.
          Product prices are treated as tax-inclusive — the tax figure is recorded for accounting, not added at checkout.
        </p>
      </section>

      <div class="flex items-center gap-4">
        <button type="submit" class="btn-solid">Save settings</button>
        <p id="settings-status" hidden class="text-[12px]"></p>
      </div>
    </form>`;
}

export async function init(session) {
  client = session.client;
  const mount = byId('admin-content');

  const { data, error } = await client.from('store_settings').select('*').eq('id', 1).maybeSingle();
  if (error || !data) {
    mount.innerHTML = `<div class="admin-card text-sm text-rose-700">${escapeHtml(
      error?.message || 'No store_settings row found. Run supabase/schema.sql first.',
    )}</div>`;
    return;
  }

  mount.innerHTML = markup(data);

  byId('settings-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = byId('settings-status');
    const button = event.target.querySelector('button[type="submit"]');
    button.disabled = true;
    status.hidden = true;

    const payload = {
      store_name: byId('store-name').value.trim() || 'Maison Élan',
      currency: byId('store-currency').value.trim().toUpperCase() || 'INR',
      support_email: byId('support-email').value.trim(),
      support_phone: byId('support-phone').value.trim(),
      address: byId('store-address').value.trim(),
      announcement: byId('store-announcement').value.trim() || null,
      shipping_fee: Number(byId('shipping-fee').value) || 0,
      free_shipping_threshold: Number(byId('free-threshold').value) || 0,
      tax_percent: Number(byId('tax-percent').value) || 0,
    };

    const { error: saveError } = await client.from('store_settings').update(payload).eq('id', 1);
    button.disabled = false;
    status.hidden = false;

    if (saveError) {
      status.className = 'text-[12px] text-rose-700';
      status.textContent = saveError.message;
      return;
    }

    status.className = 'text-[12px] text-graphite';
    status.textContent = 'Saved. The storefront picks this up on the next load.';
    toast('Settings saved.');
  });
}
