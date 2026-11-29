import { isBackendConfigured } from '../lib/config.js';
import { getSupabase } from '../lib/supabase.js';
import { money, escapeHtml, param, statusTone, paymentStatusLabel, formatDate } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { icon } from '../ui/icons.js';

function itemsMarkup(items) {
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

async function load(orderId) {
  const mount = document.getElementById('confirmation-body');
  if (!mount) return;
  try {
    const client = await getSupabase();
    const { data, error } = await client
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('id', orderId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('That order could not be found on this account.');

    const paid = data.payment_status === 'paid';
    const tone = statusTone(data.payment_status);
    const heading = document.querySelector('[data-confirmation-heading]');
    if (heading) heading.textContent = paid ? 'Thank you for your order' : 'Order received';

    mount.innerHTML = `
      <div class="mx-auto max-w-2xl">
        <div class="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p class="eyebrow">Order number</p>
            <p class="mt-1 font-display text-2xl">${escapeHtml(data.order_number)}</p>
            <p class="mt-1 text-[11px] text-muted">${formatDate(data.created_at)}</p>
          </div>
          <span class="inline-flex border px-3 py-1.5 text-[9px] uppercase tracking-widest2 ${tone}">${escapeHtml(paymentStatusLabel(data.payment_status))}</span>
        </div>

        <div class="mt-6 ${paid ? 'border border-line bg-sand/40' : 'border border-amber-200 bg-amber-50'} px-5 py-4 text-[12px] leading-relaxed text-graphite">
          ${paid
            ? `Your payment of <strong>${money(data.total)}</strong> was confirmed by Razorpay. We will email tracking details once your parcel leaves the studio.`
            : `Your order is saved but the payment has not been confirmed yet. It will update automatically as soon as Razorpay confirms this payment.`}
        </div>

        <div class="mt-8">
          <p class="eyebrow mb-2">Your pieces</p>
          ${itemsMarkup(data.items || [])}
        </div>

        <div class="mt-5 space-y-2 border-t border-line pt-4 text-[12px]">
          <div class="flex justify-between"><span class="text-graphite">Subtotal</span><span>${money(data.subtotal)}</span></div>
          <div class="flex justify-between"><span class="text-graphite">Shipping</span><span>${Number(data.shipping_fee) ? money(data.shipping_fee) : 'Complimentary'}</span></div>
          ${Number(data.discount) ? `<div class="flex justify-between"><span class="text-graphite">Discount</span><span>− ${money(data.discount)}</span></div>` : ''}
          <div class="flex justify-between border-t border-line pt-2"><span class="text-[11px] uppercase tracking-widest2">Total paid</span><span class="text-[15px]">${money(data.total)}</span></div>
        </div>

        <div class="mt-8">
          <p class="eyebrow mb-2">Delivering to</p>
          <p class="text-[12px] leading-relaxed text-graphite">
            ${escapeHtml(data.shipping_address?.full_name || '')}<br>
            ${escapeHtml(data.shipping_address?.line1 || '')}${data.shipping_address?.line2 ? `<br>${escapeHtml(data.shipping_address.line2)}` : ''}<br>
            ${escapeHtml(data.shipping_address?.city || '')}, ${escapeHtml(data.shipping_address?.state || '')} ${escapeHtml(data.shipping_address?.postal_code || '')}
          </p>
        </div>

        <div class="mt-9 flex flex-wrap gap-3">
          <a href="track.html?order=${encodeURIComponent(data.order_number)}" class="btn-solid">Track this order</a>
          <a href="new.html" class="btn-outline">Continue shopping</a>
        </div>
      </div>`;
    mount.hidden = false;
    document.getElementById('confirmation-loading')?.remove();
  } catch (error) {
    mount.hidden = false;
    mount.innerHTML = `
      <div class="mx-auto max-w-xl border border-line px-6 py-14 text-center">
        <span class="mb-4 inline-block text-muted">${icon('package', { size: 28, strokeWidth: 1 })}</span>
        <h2 class="display-md text-2xl">We could not load this order</h2>
        <p class="mt-3 text-sm leading-relaxed text-muted">${escapeHtml(error.message || 'Please check your account.')}</p>
        <a href="account.html" class="btn-outline mt-6">Go to my account</a>
      </div>`;
    document.getElementById('confirmation-loading')?.remove();
  }
}

export async function init() {
  const setup = document.getElementById('confirmation-setup');
  if (!isBackendConfigured) {
    if (setup) setup.hidden = false;
    document.getElementById('confirmation-loading')?.remove();
    return;
  }
  const orderId = param('order');
  if (!orderId) {
    document.getElementById('confirmation-loading')?.remove();
    const mount = document.getElementById('confirmation-body');
    if (mount) {
      mount.hidden = false;
      mount.innerHTML = '<p class="text-center text-sm text-muted">No order reference was provided.</p>';
    }
    return;
  }
  await load(orderId);
}
