-- ============================================================================
-- Maison Élan — schema
-- Run this first in the Supabase SQL editor (or `supabase db reset`).
-- Requires the auth schema that Supabase provisions automatically.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  department  text not null check (department in ('women', 'men', 'accessories')),
  description text,
  image_url   text,
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.products (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  name              text not null,
  description       text not null default '',
  details           text,
  care              text,
  price             numeric(10, 2) not null check (price >= 0),
  compare_at_price  numeric(10, 2) check (compare_at_price is null or compare_at_price >= 0),
  department        text not null check (department in ('women', 'men', 'accessories')),
  category_id       uuid references public.categories (id) on delete set null,
  is_new            boolean not null default false,
  is_featured       boolean not null default false,
  is_active         boolean not null default true,
  stock             int not null default 0 check (stock >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists products_department_idx on public.products (department);
create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx on public.products (is_active);

create table if not exists public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  alt         text,
  sort_order  int not null default 0
);

create index if not exists product_images_product_idx on public.product_images (product_id, sort_order);

create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  size        text not null default 'One Size',
  color       text not null default 'Natural',
  color_hex   text default '#C9B79C',
  sku         text,
  stock       int not null default 0 check (stock >= 0),
  created_at  timestamptz not null default now(),
  unique (product_id, size, color)
);

create index if not exists product_variants_product_idx on public.product_variants (product_id);

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table if not exists public.addresses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  label         text default 'Home',
  full_name     text not null,
  phone         text,
  line1         text not null,
  line2         text,
  city          text not null,
  state         text not null,
  postal_code   text not null,
  country       text not null default 'India',
  is_default    boolean not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists addresses_user_idx on public.addresses (user_id);

create table if not exists public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  variant_id  uuid not null references public.product_variants (id) on delete cascade,
  quantity    int not null default 1 check (quantity > 0 and quantity <= 20),
  created_at  timestamptz not null default now(),
  unique (user_id, variant_id)
);

create index if not exists cart_items_user_idx on public.cart_items (user_id);

create table if not exists public.coupons (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  description   text,
  kind          text not null default 'percent' check (kind in ('percent', 'fixed')),
  value         numeric(10, 2) not null check (value > 0),
  min_subtotal  numeric(10, 2) not null default 0,
  max_uses      int,
  used_count    int not null default 0,
  starts_at     timestamptz,
  ends_at       timestamptz,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create sequence if not exists public.order_number_seq start 10001;

create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique,
  user_id           uuid not null references auth.users (id) on delete restrict,
  status            text not null default 'placed'
                    check (status in ('placed', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled')),
  payment_status    text not null default 'pending'
                    check (payment_status in ('pending', 'paid', 'failed', 'refunded', 'cancelled')),
  subtotal          numeric(10, 2) not null default 0,
  shipping_fee      numeric(10, 2) not null default 0,
  discount          numeric(10, 2) not null default 0,
  total             numeric(10, 2) not null default 0,
  currency          text not null default 'INR',
  coupon_code       text,
  shipping_address  jsonb not null default '{}'::jsonb,
  notes             text,
  tracking_number   text,
  carrier           text,
  razorpay_order_id text,
  razorpay_payment_id text,
  cancelled_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_razorpay_idx on public.orders (razorpay_order_id);

create table if not exists public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  product_id  uuid references public.products (id) on delete set null,
  variant_id  uuid references public.product_variants (id) on delete set null,
  name        text not null,
  slug        text,
  size        text,
  color       text,
  unit_price  numeric(10, 2) not null,
  quantity    int not null check (quantity > 0),
  image_url   text,
  created_at  timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete cascade,
  provider            text not null default 'razorpay',
  razorpay_order_id   text,
  razorpay_payment_id text unique,
  razorpay_signature  text,
  amount              numeric(10, 2) not null default 0,
  currency            text not null default 'INR',
  status              text not null default 'created'
                      check (status in ('created', 'authorized', 'captured', 'failed', 'refunded')),
  method              text,
  error_code          text,
  error_description   text,
  raw                 jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists payments_order_idx on public.payments (order_id);

-- ---------------------------------------------------------------------------
-- Store settings (single row) and marketing
-- ---------------------------------------------------------------------------
create table if not exists public.store_settings (
  id                      int primary key default 1 check (id = 1),
  store_name              text not null default 'Maison Élan',
  support_email           text not null default 'care@maisonelan.com',
  support_phone           text not null default '+91 22 4000 1200',
  address                 text not null default '14 Kala Ghoda, Fort, Mumbai 400001, Maharashtra, India',
  currency                text not null default 'INR',
  shipping_fee            numeric(10, 2) not null default 149,
  free_shipping_threshold numeric(10, 2) not null default 4999,
  tax_percent            numeric(5, 2) not null default 5,
  announcement            text default 'Complimentary shipping on orders above ₹4,999',
  updated_at              timestamptz not null default now()
);

insert into public.store_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.newsletter_subscribers (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique,
  user_id     uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists payments_updated_at on public.payments;
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Create a profile for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the cached product stock in step with variant stock.
create or replace function public.recalculate_product_stock()
returns trigger
language plpgsql
as $$
declare
  target uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products
     set stock = coalesce((select sum(stock) from public.product_variants where product_id = target), 0)
   where id = target;
  return null;
end;
$$;

drop trigger if exists product_variants_stock on public.product_variants;
create trigger product_variants_stock
  after insert or update or delete on public.product_variants
  for each row execute function public.recalculate_product_stock();

-- Human-readable, sequential order numbers: EL-2026-10001
create or replace function public.assign_order_number()
returns trigger
language plpgsql
as $$
begin
  if new.order_number is null or new.order_number = '' then
    new.order_number := 'EL-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.order_number_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists orders_order_number on public.orders;
create trigger orders_order_number before insert on public.orders
  for each row execute function public.assign_order_number();

-- Only one default address per customer.
create or replace function public.single_default_address()
returns trigger
language plpgsql
as $$
begin
  if new.is_default then
    update public.addresses set is_default = false
     where user_id = new.user_id and id <> new.id and is_default;
  end if;
  return new;
end;
$$;

drop trigger if exists addresses_single_default on public.addresses;
create trigger addresses_single_default before insert or update on public.addresses
  for each row execute function public.single_default_address();
