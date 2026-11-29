/**
 * Public runtime configuration.
 *
 * Only values that are safe to ship to the browser belong here:
 *  - SUPABASE_URL          your project URL (Project Settings → API)
 *  - SUPABASE_ANON_KEY     the *anon / publishable* key (safe to expose; RLS protects data)
 *  - RAZORPAY_KEY_ID       the public Razorpay Key ID (checkout.js uses it)
 *  - SITE_URL              canonical origin used for SEO tags, e.g. https://maisonelan.com
 *
 * NEVER put the Supabase service_role key or the Razorpay Key Secret in this file.
 * Those live only in Supabase Edge Function secrets (see .env.example / README.md).
 */
export const ENV = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  RAZORPAY_KEY_ID: '',
  SITE_URL: '',
};
