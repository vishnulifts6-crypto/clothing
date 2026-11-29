import { getSupabase, getProfile } from '../lib/supabase.js';
import { isBackendConfigured } from '../lib/config.js';

export const LOGIN_URL = 'login.html';

/**
 * Loads the current session and profile and enforces the admin role.
 * Redirects to the login page when signed out or not an admin.
 * Returns { client, user, profile } or null (after redirecting).
 */
export async function requireAdmin({ redirect = true } = {}) {
  const client = await getSupabase();
  if (!client) {
    if (redirect) location.replace(`${LOGIN_URL}?reason=config`);
    return null;
  }

  const { data } = await client.auth.getSession();
  const user = data.session?.user ?? null;

  if (!user) {
    if (redirect) {
      const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
      location.replace(`${LOGIN_URL}?next=${next}`);
    }
    return null;
  }

  const profile = await getProfile(user.id);
  if (profile?.role !== 'admin') {
    if (redirect) location.replace(`${LOGIN_URL}?reason=denied`);
    return null;
  }

  return { client, user, profile };
}

export async function signIn(email, password) {
  const client = await getSupabase();
  if (!client) throw new Error('Supabase is not configured. Add your project URL and anon key to assets/js/env.js.');
  const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message || 'Could not sign in.');
  return data;
}

export async function signOutAdmin() {
  const client = await getSupabase();
  if (client) await client.auth.signOut();
  location.replace(LOGIN_URL);
}

export async function passwordReset(email) {
  const client = await getSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${location.origin}/account.html`,
  });
  if (error) throw new Error(error.message);
}

export { isBackendConfigured };
