# Maison Élan

A complete premium fashion storefront and admin studio: static HTML + Tailwind + vanilla ES modules on the front, Supabase (Postgres, Auth, Storage, RLS) and Razorpay on the back.

- **Storefront** — home, new drop, women, men, accessories, about, product, search, wishlist, cart, checkout, order confirmation, order tracking, account and order history.
- **Admin studio** at `/admin/login.html` — dashboard with 14-day revenue chart, product CRUD with multi-image upload and variants, order management with tracking and cancellation, customers, categories, inventory and store settings.
- **Payments** — orders and amounts are computed server-side in an Edge Function; Razorpay signatures are verified in a second function and again by a signed webhook. No secret key ever reaches the browser.

---

## 1. Run the front end

```bash
npm install
npm run build      # Tailwind → assets/css/app.css (required before the site looks right)
npm run dev        # serves the folder on http://localhost:4173
```

`npm run watch` rebuilds the CSS while you edit.

Rerun `npm run build` after adding Tailwind classes, because the compiled stylesheet only contains classes it finds in the HTML and JS.

### Without a backend

If Supabase credentials are blank, the site runs in **preview mode**: it reads the bundled demo catalogue, shows a small "Preview mode" banner, and disables checkout. This is deliberate — there is no fake payment success and no pretend persistence. Add credentials to leave preview mode.

---

## 2. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run these files in order:

   | Order | File | Purpose |
   |---|---|---|
   | 1 | `supabase/schema.sql` | Tables, indexes, triggers, order numbering |
   | 2 | `supabase/policy.sql` | Row Level Security for every table |
   | 3 | `supabase/storage.sql` | Public `product-images` bucket + admin-only writes |
   | 4 | `supabase/seed.sql` | 16 categories, 18 products, variants, `ELAN10` coupon |

   Each file is safe to re-run (`if not exists` / `drop … if exists`).

3. Copy the project URL and **anon** key into `assets/js/env.js`:

   ```js
   export const ENV = {
     SUPABASE_URL: 'https://xxxx.supabase.co',
     SUPABASE_ANON_KEY: 'eyJhbGciOi…',
     RAZORPAY_KEY_ID: 'rzp_test_…',
     SITE_URL: 'https://maisonelan.com',
   };
   ```

4. **Make the first admin.** Create the user in **Authentication → Users → Add user** (email + password, "Auto confirm"), then run:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

   The `handle_new_user` trigger creates the profile row on signup; `role` cannot be changed by the customer API (`update (role)` is revoked).

5. Sign in at `http://localhost:4173/admin/login.html`.

> **Guest checkout is not supported.** Orders belong to an account so that "track my order" can be protected by RLS. Visitors are asked to sign in before paying.

---

## 3. Razorpay

Get keys from **Razorpay Dashboard → Settings → API Keys** (use test mode first).

### Public key

Put the **Key ID** in `assets/js/env.js` as `RAZORPAY_KEY_ID`. Checkout is only enabled when it and Supabase are both set.

### Server secrets

```bash
supabase login
supabase link --project-ref <your-project-ref>

supabase secrets set \
  RAZORPAY_KEY_ID=rzp_test_xxx \
  RAZORPAY_KEY_SECRET=xxx \
  RAZORPAY_WEBHOOK_SECRET=xxx \
  SUPABASE_SERVICE_ROLE_KEY=xxx \
  SITE_URL=https://your-site.example
```

`SUPABASE_URL` is injected automatically. Optionally add `RESEND_API_KEY` and `ORDER_EMAIL_FROM` if you plan to extend the functions with email.

Never put the key secret or service role key in `assets/js/env.js`, any HTML file, or git. `.env` is already ignored.

### Deploy the functions

```bash
supabase functions deploy razorpay-create-order
supabase functions deploy razorpay-verify
supabase functions deploy razorpay-webhook --no-verify-jwt
```

`supabase/config.toml` already sets `verify_jwt = false` for the webhook, because Razorpay authenticates with its own signature.

### Webhook

**Razorpay Dashboard → Settings → Webhooks → Add**

- URL: `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
- Secret: the same string as `RAZORPAY_WEBHOOK_SECRET`
- Events: `payment.captured`, `payment.failed`, `order.paid`

### How a purchase flows

1. `checkout.html` sends variant ids and quantities to `razorpay-create-order`.
2. That function authenticates the user, re-reads every price, stock level and shipping rule from Postgres, creates the Razorpay order, then writes `orders`, `order_items` and a `payments` row with status `created`. The browser never supplies an amount.
3. Razorpay Checkout opens with the server's amount.
4. `razorpay-verify` checks the HMAC-SHA256 signature (`order_id|payment_id`), re-reads the payment from the Razorpay API, confirms the captured amount matches the order, marks the payment `captured`, flips the order to `paid`/`confirmed`, decrements variant stock once and clears the customer's bag.
5. `razorpay-webhook` independently verifies `X-Razorpay-Signature` and applies the same guarded update, so a closed tab or a dropped redirect still reconciles.

Test with Razorpay test cards and UPI success/failure. A failed payment leaves the order `pending`/`failed`; nothing is marked paid locally.

---

## 4. Admin studio

| Page | What it does |
|---|---|
| `admin/index.html` | Revenue (30 days), orders, AOV, customers, 14-day paid revenue chart, low stock, recent orders |
| `admin/products.html` | Search/filter, publish state, edit, delete |
| `admin/product-form.html` | Details, department/category, price, flags, image upload to Supabase Storage, variant matrix with stock |
| `admin/orders.html` | Filter by order/payment status, search by number or customer |
| `admin/order.html` | Line items, totals, payment ids, status, carrier and tracking number, cancel with stock restoration |
| `admin/customers.html` | Profiles with order count and paid spend |
| `admin/categories.html` | Create/edit/delete categories with product counts |
| `admin/inventory.html` | Inline per-variant stock editing, low-stock filter |
| `admin/settings.html` | Store identity, announcement, shipping fee, free-shipping threshold, tax |

Cancelling an order restores variant stock and stamps `cancelled_at`; refunds themselves are issued in the Razorpay dashboard.

Product images go to the public `product-images` bucket, 5 MB limit, JPEG/PNG/WebP/AVIF. Admin-only writes are enforced by storage policies, not by the UI.

---

## 5. Structure

```
.
├── *.html                     storefront pages
├── admin/                     admin studio (login + 8 pages)
├── assets/
│   ├── css/input.css          Tailwind source and design system
│   ├── css/app.css            compiled output (npm run build)
│   ├── img/                   generated campaign and product photography
│   └── js/
│       ├── env.js             public runtime config (edit this)
│       ├── main.js            storefront boot
│       ├── lib/               config, supabase, store, cart, wishlist, format
│       ├── pages/             one module per storefront page
│       ├── ui/                chrome, product card, toast, animations, icons
│       └── admin/             guard, shell, one module per admin page
├── supabase/
│   ├── schema.sql
│   ├── policy.sql
│   ├── storage.sql
│   ├── seed.sql
│   ├── config.toml
│   └── functions/
│       ├── razorpay-create-order/
│       ├── razorpay-verify/
│       └── razorpay-webhook/
├── robots.txt
├── sitemap.xml
├── manifest.webmanifest
└── .env.example
```

## 6. Data and security model

- Every table has RLS enabled. Customers read only their own addresses, cart, orders, order items and payments.
- `orders`, `order_items` and `payments` have **no customer write policy** — only the service role (Edge Functions) writes them, so totals cannot be forged from the browser.
- `public.is_admin()` is `SECURITY DEFINER` so admin policies do not recurse through `profiles`.
- The `role` column is not writable by authenticated users.
- Prices, shipping and stock are re-derived on the server for every payment.

## 7. SEO

Unique titles, descriptions, canonicals, Open Graph and Twitter tags on every page; Product + Breadcrumb JSON-LD on product pages; Organization + WebSite JSON-LD on home; `sitemap.xml`, `robots.txt` and a web manifest. Canonical URLs use `https://maisonelan.com` — change them with your domain (`SITE_URL` is used by the JS layer).

## 8. Not included

- Guest checkout (by design; orders require an account).
- Automated refunds, shipment label purchase or carrier API integration.
- Transactional email — the functions accept `RESEND_API_KEY` but do not send mail yet; order confirmation is shown in-app.
- Server-rendered SEO: the pages are static, so product meta tags come from the HTML shell and are not per-product at crawl time. For per-product social previews, add a prerender step or move to an SSR framework.

## 9. Known preview limitations

With no Supabase project and no Razorpay keys, you can browse the full catalogue, filters, product pages, wishlist and cart, but sign-in, checkout, order tracking and the admin studio all require real credentials. Those paths are implemented but cannot be demonstrated locally without them.
