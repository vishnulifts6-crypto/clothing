import { ENV } from '../env.js';

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

export const CONFIG = {
  storeName: 'Maison Élan',
  tagline: 'Quiet luxury, considered for every day.',
  supportEmail: 'care@maisonelan.com',
  supportPhone: '+91 22 4000 1200',
  address: '14 Kala Ghoda, Fort, Mumbai 400001, Maharashtra, India',
  currency: 'INR',
  locale: 'en-IN',
  /** Flat shipping fee in INR, waived above the threshold. Mirrors store_settings in Supabase. */
  shippingFee: 149,
  freeShippingThreshold: 4999,
  returnWindowDays: 30,

  supabaseUrl: clean(ENV.SUPABASE_URL),
  supabaseAnonKey: clean(ENV.SUPABASE_ANON_KEY),
  razorpayKeyId: clean(ENV.RAZORPAY_KEY_ID),
  siteUrl: clean(ENV.SITE_URL) || (typeof location !== 'undefined' ? location.origin : ''),
};

/** True when a real Supabase project has been wired up. */
export const isBackendConfigured = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);

/** Razorpay Checkout can only be opened when the public key id is present. */
export const isPaymentConfigured = Boolean(CONFIG.razorpayKeyId) && isBackendConfigured;

export const DEPARTMENTS = [
  { slug: 'new', name: 'New In', href: 'new.html' },
  { slug: 'women', name: 'Women', href: 'women.html' },
  { slug: 'men', name: 'Men', href: 'men.html' },
  { slug: 'accessories', name: 'Accessories', href: 'accessories.html' },
];
