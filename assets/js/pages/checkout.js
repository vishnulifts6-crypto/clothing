import { cart } from '../lib/cart.js';
import { CONFIG, isBackendConfigured, isPaymentConfigured } from '../lib/config.js';
import { fetchStoreSettings } from '../lib/store.js';
import { getSupabase, getSession, getProfile, callFunction } from '../lib/supabase.js';
import { money, escapeHtml, param } from '../lib/format.js';
import { pictureTag } from '../lib/images.js';
import { toast } from '../ui/toast.js';

const RAZORPAY_SDK = 'https://checkout.razorpay.com/v1/checkout.js';

let settings = {};
let submitting = false;
let session = null;
let razorpayScript = null;

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (razorpayScript) return razorpayScript;
  razorpayScript = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = RAZORPAY_SDK;
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Payment library unavailable.')));
    script.onerror = () => {
      razorpayScript = null;
      reject(new Error('Could not load the payment library. Check your connection.'));
    };
    document.head.appendChild(script);
  });
  return razorpayScript;
}

function summaryMarkup() {
  const items = cart.items();
  const summary = cart.summary(settings);
  return `
    <ul class="divide-y divide-line border-y border-line">
      ${items
        .map(
          (item) => `
        <li class="flex gap-4 py-4">
          <div class="w-16 shrink-0 overflow-hidden bg-sand">
            ${pictureTag(item.image, { alt: item.name, className: 'aspect-[3/4] w-full object-cover', sizes: '64px' })}
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[12px]">${escapeHtml(item.name)}</p>
            <p class="mt-1 text-[10px] uppercase tracking-widest2 text-muted">
              ${item.color ? escapeHtml(item.color) : ''}${item.color && item.size ? ' · ' : ''}${item.size ? escapeHtml(item.size) : ''} · Qty ${item.quantity}
            </p>
          </div>
          <p class="shrink-0 text-[12px]">${money(item.price * item.quantity)}</p>
        </li>`
        )
        .join('')}
    </ul>
    <div class="mt-5 space-y-3 text-[13px]">
      <div class="flex justify-between"><span class="text-graphite">Subtotal</span><span>${summary.subtotalLabel}</span></div>
      <div class="flex justify-between"><span class="text-graphite">Shipping</span><span>${summary.shippingLabel}</span></div>
      <div class="flex justify-between border-t border-line pt-3"><span class="text-[11px] uppercase tracking-widest2">Total</span><span class="text-[15px]">${summary.totalLabel}</span></div>
    </div>`;
}

function renderSummary() {
  const mount = document.getElementById('checkout-summary');
  const empty = document.getElementById('checkout-empty');
  const form = document.getElementById('checkout-form');
  if (!cart.items().length) {
    if (empty) empty.hidden = false;
    if (form) form.hidden = true;
    if (mount) mount.innerHTML = '';
    return;
  }
  if (mount) mount.innerHTML = summaryMarkup();
  const totalEl = document.querySelector('[data-payable-total]');
  if (totalEl) totalEl.textContent = money(cart.total(settings));
}

function setStatus(message, tone = 'muted') {
  const el = document.getElementById('checkout-status');
  if (!el) return;
  el.hidden = !message;
  el.className =
    tone === 'error'
      ? 'border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] leading-relaxed text-rose-800'
      : 'border border-line bg-sand/50 px-4 py-3 text-[12px] leading-relaxed text-graphite';
  el.innerHTML = message || '';
}

function readForm() {
  const form = document.getElementById('checkout-form');
  const data = new FormData(form);
  const value = (key) => String(data.get(key) || '').trim();
  return {
    full_name: value('full_name'),
    email: value('email'),
    phone: value('phone'),
    line1: value('line1'),
    line2: value('line2'),
    city: value('city'),
    state: value('state'),
    postal_code: value('postal_code'),
    country: value('country') || 'India',
    notes: value('notes'),
  };
}

function validate(values) {
  if (values.full_name.length < 2) return 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) return 'Please enter a valid email address.';
  if (!/^[+\d][\d\s-]{8,15}$/.test(values.phone)) return 'Please enter a valid phone number with country code.';
  if (values.line1.length < 4) return 'Please enter your street address.';
  if (!values.city) return 'Please enter your city.';
  if (!values.state) return 'Please enter your state.';
  if (!/^\d{5,6}$/.test(values.postal_code)) return 'Please enter a valid 6-digit PIN code.';
  return null;
}

function buildPayload(values) {
  return {
    items: cart
      .items()
      .filter((item) => item.variantId)
      .map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
    shipping_address: {
      full_name: values.full_name,
      email: values.email,
      phone: values.phone,
      line1: values.line1,
      line2: values.line2 || null,
      city: values.city,
      state: values.state,
      postal_code: values.postal_code,
      country: values.country,
    },
    notes: values.notes || null,
  };
}

async function openPayment(values) {
  const body = buildPayload(values);
  if (!body.items.length) throw new Error('Your bag contains items that are no longer available. Please re-add them from the product page.');

  const created = await callFunction('razorpay-create-order', body);
  if (!created?.razorpay_order_id || !created?.order_id) {
    throw new Error('The payment order could not be created. Please try again.');
  }

  const Razorpay = await loadRazorpay();
  const summary = cart.summary(settings);

  await new Promise((resolve, reject) => {
    const rzp = new Razorpay({
      key: created.key_id || CONFIG.razorpayKeyId,
      amount: created.amount,
      currency: created.currency || CONFIG.currency,
      name: CONFIG.storeName,
      description: `Order ${created.order_number || ''}`.trim(),
      order_id: created.razorpay_order_id,
      prefill: { name: values.full_name, email: values.email, contact: values.phone },
      notes: { order_id: created.order_id },
      theme: { color: '#1B1A18', backdrop_color: '#F7F4EF' },
      modal: {
        ondismiss: () =>
          reject(new Error('Payment was cancelled. Your order is saved as pending and no money was captured.')),
      },
      handler: async (response) => {
        try {
          setStatus('Verifying your payment with Razorpay…');
          await callFunction('razorpay-verify', {
            order_id: created.order_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          cart.clear();
          location.href = `order-confirmation.html?order=${encodeURIComponent(created.order_id)}`;
          resolve();
        } catch (error) {
          reject(error);
        }
      },
    });

    rzp.on('payment.failed', (response) => {
      const reason = response?.error?.description || 'The payment did not go through.';
      reject(new Error(`${reason} No money has been captured — you can retry.`));
    });

    setStatus(`Amount payable <strong>${summary.totalLabel}</strong>. Opening the secure Razorpay window…`);
    rzp.open();
  });
}

async function submit(event) {
  event.preventDefault();
  if (submitting) return;

  const values = readForm();
  const problem = validate(values);
  if (problem) {
    setStatus(problem, 'error');
    toast(problem, { type: 'error' });
    return;
  }

  if (!isBackendConfigured) {
    setStatus('Checkout needs a configured Supabase project. This build is in preview mode, so no payment can be taken.', 'error');
    return;
  }
  if (!isPaymentConfigured) {
    setStatus('Razorpay is not configured yet. Add <code>RAZORPAY_KEY_ID</code> to assets/js/env.js and deploy the payment Edge Functions.', 'error');
    return;
  }
  if (!session) {
    setStatus('Please <a class="underline" href="account.html">sign in</a> to complete your order.', 'error');
    return;
  }

  submitting = true;
  const button = document.getElementById('place-order');
  if (button) {
    button.dataset.label = button.textContent;
    button.textContent = 'Preparing payment…';
    button.disabled = true;
  }

  try {
    await openPayment(values);
  } catch (error) {
    setStatus(error.message || 'Payment could not be completed.', 'error');
    toast(error.message || 'Payment could not be completed.', { type: 'error', duration: 6000 });
  } finally {
    submitting = false;
    if (button) {
      button.disabled = false;
      button.textContent = button.dataset.label || 'Pay securely';
    }
  }
}

async function prefill() {
  session = await getSession();
  const banner = document.getElementById('checkout-auth');
  if (!session) {
    if (banner) {
      banner.hidden = false;
      banner.innerHTML = 'Please <a href="account.html" class="underline underline-offset-4">sign in</a> to place your order — orders are tied to your account so tracking stays private.';
    }
    return;
  }
  const form = document.getElementById('checkout-form');
  if (!form) return;
  if (form.elements.email && !form.elements.email.value) form.elements.email.value = session.user.email || '';
  const profile = await getProfile(session.user.id);
  if (profile?.full_name && form.elements.full_name && !form.elements.full_name.value) form.elements.full_name.value = profile.full_name;
  if (profile?.phone && form.elements.phone && !form.elements.phone.value) form.elements.phone.value = profile.phone;

  try {
    const client = await getSupabase();
    const { data } = await client
      .from('addresses')
      .select('full_name, phone, line1, line2, city, state, postal_code')
      .eq('user_id', session.user.id)
      .order('is_default', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      Object.entries(data).forEach(([key, value]) => {
        if (value && form.elements[key] && !form.elements[key].value) form.elements[key].value = value;
      });
    }
  } catch {
    /* address prefill is a convenience only */
  }
}

export async function init() {
  if (param('cancelled')) toast('Payment cancelled — your bag is unchanged.', { type: 'info' });

  const setup = document.getElementById('checkout-setup');
  if (setup && (!isBackendConfigured || !isPaymentConfigured)) setup.hidden = false;

  try {
    settings = (await fetchStoreSettings()) || {};
  } catch {
    settings = {};
  }

  renderSummary();
  cart.onChange(renderSummary);
  document.getElementById('checkout-form')?.addEventListener('submit', submit);
  await prefill();
}
