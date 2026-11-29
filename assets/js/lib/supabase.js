import { CONFIG, isBackendConfigured } from './config.js';

const SUPABASE_SDK = 'https://esm.sh/@supabase/supabase-js@2.45.4';

let clientPromise = null;

/**
 * Lazily loads the Supabase JS SDK and returns a singleton client.
 * Returns null when the project has not been configured yet (preview/demo mode).
 */
export function getSupabase() {
  if (!isBackendConfigured) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = import(/* @vite-ignore */ SUPABASE_SDK)
      .then(({ createClient }) =>
        createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: 'pkce',
          },
          global: { headers: { 'x-client-info': 'maison-elan-web' } },
        })
      )
      .catch((error) => {
        console.error('[supabase] failed to load SDK', error);
        clientPromise = null;
        throw new Error('Unable to reach Supabase. Check your network and credentials.');
      });
  }
  return clientPromise;
}

export async function getSession() {
  const client = await getSupabase();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session ?? null;
}

export async function getCurrentUser() {
  const session = await getSession();
  return session?.user ?? null;
}

export async function getProfile(userId) {
  const client = await getSupabase();
  if (!client || !userId) return null;
  const { data, error } = await client
    .from('profiles')
    .select('id, full_name, phone, role, created_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('[supabase] profile lookup failed', error.message);
    return null;
  }
  return data;
}

export async function isAdminUser() {
  const user = await getCurrentUser();
  if (!user) return false;
  const profile = await getProfile(user.id);
  return profile?.role === 'admin';
}

/** Calls a Supabase Edge Function with the current access token. */
export async function callFunction(name, body) {
  const client = await getSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { data, error } = await client.functions.invoke(name, { body });
  if (error) {
    let message = error.message || 'Request failed';
    // FunctionsHttpError exposes the response body; surface a useful message.
    try {
      const payload = await error.context?.json?.();
      if (payload?.error) message = payload.error;
    } catch {
      /* keep default message */
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function signOut() {
  const client = await getSupabase();
  if (client) await client.auth.signOut();
}
