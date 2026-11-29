import { isBackendConfigured, CONFIG } from '../lib/config.js';
import { getSupabase, getSession, getProfile, signOut } from '../lib/supabase.js';
import { hydrateCartFromServer } from '../lib/cart-server.js';
import { formatDate, escapeHtml, money, orderStatusLabel, statusTone } from '../lib/format.js';
import { toast } from '../ui/toast.js';

let session = null;
let profile = null;

const $ = (selector) => document.querySelector(selector);

function showSection(name) {
  document.querySelectorAll('[data-account-section]').forEach((section) => {
    section.hidden = section.dataset.accountSection !== name;
  });
  document.querySelectorAll('[data-account-tab]').forEach((tab) => {
    const active = tab.dataset.accountTab === name;
    tab.classList.toggle('text-ink', active);
    tab.classList.toggle('text-muted', !active);
    tab.setAttribute('aria-selected', String(active));
  });
}

function setBusy(form, busy, label) {
  const button = form?.querySelector('button[type="submit"]');
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = label || 'Please wait…';
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label || button.textContent;
    button.disabled = false;
  }
}

function renderAuth() {
  const signedIn = Boolean(session);
  document.querySelectorAll('[data-signed-in]').forEach((el) => (el.hidden = !signedIn));
  document.querySelectorAll('[data-signed-out]').forEach((el) => (el.hidden = signedIn));

  if (signedIn) {
    const email = session.user.email || '';
    const name = profile?.full_name || email.split('@')[0];
    if ($('[data-account-name]')) $('[data-account-name]').textContent = name;
    if ($('[data-account-email]')) $('[data-account-email]').textContent = email;
    if ($('[data-profile-name]')) $('[data-profile-name]').value = profile?.full_name || '';
    if ($('[data-profile-phone]')) $('[data-profile-phone]').value = profile?.phone || '';
    if ($('[data-profile-email]')) $('[data-profile-email]').value = email;
  }
  showSection(signedIn ? 'orders' : 'signin');
}

function orderRow(order) {
  const tone = statusTone(order.payment_status);
  const count = order.item_count ?? 0;
  return `
    <li class="border border-line">
      <a href="track.html?order=${encodeURIComponent(order.order_number)}" class="flex flex-wrap items-center justify-between gap-4 px-5 py-5 transition-colors hover:bg-sand/40">
        <div>
          <p class="text-[10px] uppercase tracking-widest2 text-muted">Order</p>
          <p class="mt-1 font-display text-lg">${escapeHtml(order.order_number)}</p>
          <p class="mt-1 text-[11px] text-muted">${formatDate(order.created_at)} · ${count} ${count === 1 ? 'piece' : 'pieces'}</p>
        </div>
        <div class="text-right">
          <span class="inline-flex border px-2.5 py-1 text-[9px] uppercase tracking-widest2 ${tone}">${escapeHtml(orderStatusLabel(order.status))}</span>
          <p class="mt-2 text-[13px]">${money(order.total)}</p>
        </div>
      </a>
    </li>`;
}

async function loadOrders() {
  const mount = document.getElementById('account-orders');
  if (!mount) return;
  mount.innerHTML = '<li class="h-24 skeleton"></li><li class="mt-3 h-24 skeleton"></li>';

  try {
    const client = await getSupabase();
    const { data, error } = await client
      .from('orders')
      .select('id, order_number, status, payment_status, total, created_at, items:order_items(count)')
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) throw error;

    const orders = (data || []).map((order) => ({ ...order, item_count: order.items?.[0]?.count ?? 0 }));

    mount.innerHTML = orders.length
      ? orders.map(orderRow).join('')
      : `<li class="border border-line px-6 py-14 text-center">
          <p class="font-display text-2xl">No orders yet</p>
          <p class="mx-auto mt-2 max-w-sm text-sm text-muted">When you place an order it will appear here with its tracking.</p>
          <a href="new.html" class="btn-outline mt-6">Start shopping</a>
        </li>`;
  } catch (error) {
    mount.innerHTML = `<li class="border border-line px-6 py-10 text-sm text-rose-700">Could not load your orders: ${escapeHtml(error.message)}</li>`;
  }
}

async function refresh() {
  session = await getSession();
  profile = session ? await getProfile(session.user.id) : null;
  renderAuth();
  if (session) loadOrders();
}

function bindAuthForm(mode) {
  const form = document.getElementById(mode === 'signup' ? 'signup-form' : 'signin-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const client = await getSupabase();
    if (!client) return toast('Supabase is not configured yet.', { type: 'error' });

    const data = new FormData(form);
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');

    if (mode === 'signup') {
      const fullName = String(data.get('full_name') || '').trim();
      if (fullName.length < 2) return toast('Please enter your full name.', { type: 'error' });
      if (password.length < 8) return toast('Use at least 8 characters for your password.', { type: 'error' });

      setBusy(form, true, 'Creating account…');
      try {
        const { data: result, error } = await client.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, phone: String(data.get('phone') || '').trim() } },
        });
        if (error) throw error;
        if (!result.session) {
          toast('Check your inbox to confirm your email, then sign in.', { type: 'info', duration: 7000 });
          showSection('signin');
        } else {
          toast('Welcome to Maison Élan.', { type: 'success' });
          await refresh();
        }
      } catch (error) {
        toast(error.message || 'Could not create your account.', { type: 'error' });
      } finally {
        setBusy(form, false);
      }
      return;
    }

    setBusy(form, true, 'Signing in…');
    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await hydrateCartFromServer().catch(() => {});
      toast('Signed in.', { type: 'success' });
      await refresh();
    } catch (error) {
      toast(error.message || 'Sign in failed. Check your email and password.', { type: 'error' });
    } finally {
      setBusy(form, false);
    }
  });
}

function bindProfileForm() {
  const form = document.getElementById('profile-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!session) return;
    const data = new FormData(form);
    const fullName = String(data.get('full_name') || '').trim();
    if (fullName.length < 2) return toast('Please enter your full name.', { type: 'error' });

    setBusy(form, true, 'Saving…');
    try {
      const client = await getSupabase();
      const { error } = await client.from('profiles').upsert({
        id: session.user.id,
        full_name: fullName,
        phone: String(data.get('phone') || '').trim() || null,
      });
      if (error) throw error;
      profile = await getProfile(session.user.id);
      renderAuth();
      toast('Profile updated.', { type: 'success' });
    } catch (error) {
      toast(error.message || 'Could not save your profile.', { type: 'error' });
    } finally {
      setBusy(form, false);
    }
  });
}

export async function init() {
  const setupNotice = document.getElementById('account-setup-notice');
  if (!isBackendConfigured) {
    if (setupNotice) setupNotice.hidden = false;
    document.querySelectorAll('[data-auth-form]').forEach((form) => {
      form.querySelectorAll('input, button').forEach((el) => (el.disabled = true));
    });
    showSection('signin');
    return;
  }

  bindAuthForm('signin');
  bindAuthForm('signup');
  bindProfileForm();

  document.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-account-tab]');
    if (tab) {
      event.preventDefault();
      if (!session && !['signin', 'signup'].includes(tab.dataset.accountTab)) {
        return toast('Sign in to view this section.', { type: 'info' });
      }
      showSection(tab.dataset.accountTab);
      return;
    }
    if (event.target.closest('[data-sign-out]')) {
      event.preventDefault();
      await signOut();
      session = null;
      profile = null;
      toast('Signed out.');
      renderAuth();
    }
  });

  if (new URLSearchParams(location.search).get('mode') === 'signup') showSection('signup');

  try {
    await refresh();
  } catch (error) {
    toast(error.message || 'Could not reach the account service.', { type: 'error' });
    showSection('signin');
  }

  const helpEmail = document.querySelector('[data-support-email]');
  if (helpEmail) helpEmail.textContent = CONFIG.supportEmail;
}
