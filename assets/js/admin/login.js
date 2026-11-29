import { getSupabase } from '../lib/supabase.js';
import { isBackendConfigured } from '../lib/config.js';
import { getProfile } from '../lib/supabase.js';
import { signIn, passwordReset } from './auth.js';

const form = document.getElementById('admin-login-form');
const status = document.getElementById('login-status');
const notice = document.getElementById('login-notice');
const submit = document.getElementById('login-submit');
const resetButton = document.getElementById('login-reset');

function setStatus(message, tone = 'muted') {
  if (!status) return;
  status.hidden = !message;
  status.textContent = message;
  status.className =
    tone === 'error'
      ? 'mt-4 border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-700'
      : 'mt-4 border border-line bg-white/60 px-4 py-3 text-[12px] text-graphite';
}

function nextUrl() {
  const raw = new URLSearchParams(location.search).get('next') || 'index.html';
  // Only allow simple same-folder page names.
  return /^[a-z0-9-]+\.html(\?.*)?$/i.test(raw) ? raw : 'index.html';
}

async function redirectIfAdmin() {
  const client = await getSupabase();
  if (!client) return false;
  const { data } = await client.auth.getSession();
  const user = data.session?.user;
  if (!user) return false;
  const profile = await getProfile(user.id);
  if (profile?.role === 'admin') {
    location.replace(nextUrl());
    return true;
  }
  await client.auth.signOut();
  setStatus('That account is not an administrator. Sign in with an admin account.', 'error');
  return true;
}

async function init() {
  if (!isBackendConfigured) {
    notice.hidden = false;
    notice.innerHTML =
      'Supabase is not configured yet. Add <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> to <code>assets/js/env.js</code> (see README) before signing in.';
    submit.disabled = true;
    return;
  }

  const reason = new URLSearchParams(location.search).get('reason');
  if (reason === 'denied') setStatus('That account is not an administrator.', 'error');
  if (reason === 'config') {
    notice.hidden = false;
    notice.textContent = 'Supabase is not configured. Add your project URL and anon key, then reload.';
    submit.disabled = true;
    return;
  }

  await redirectIfAdmin();

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) {
      setStatus('Enter your email and password.', 'error');
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Signing in…';
    setStatus('');

    try {
      await signIn(email, password);
      const client = await getSupabase();
      const { data } = await client.auth.getSession();
      const profile = await getProfile(data.session?.user?.id);
      if (profile?.role !== 'admin') {
        await client.auth.signOut();
        throw new Error('This account does not have admin access.');
      }
      location.replace(nextUrl());
    } catch (error) {
      setStatus(error.message || 'Could not sign in.', 'error');
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });

  resetButton?.addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!email) {
      setStatus('Enter your email address first, then request a reset link.', 'error');
      return;
    }
    try {
      await passwordReset(email);
      setStatus('If that email belongs to an admin, a reset link is on its way.');
    } catch (error) {
      setStatus(error.message || 'Could not send the reset email.', 'error');
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
