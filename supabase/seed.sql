-- ============================================================================
-- Maison Élan — seed data
-- Run after schema.sql and policy.sql. Image paths point at the photography
-- shipped in assets/img/. Replace with Supabase Storage URLs in production.
-- ============================================================================

insert into public.categories (slug, name, department, description, image_url, sort_order) values
  ('women-coats',    'Coats & jackets', 'women',       'Double-faced wool and structured outerwear.', 'assets/img/product-coat.jpg', 1),
  ('women-tops',     'Tops',            'women',       'Fine knits and silk blouses.',               'assets/img/product-knit.jpg', 2),
  ('women-shirts',   'Shirts',          'women',       'Crisp cotton and linen shirting.',           'assets/img/product-shirt.jpg', 3),
  ('women-dresses',  'Dresses',         'women',       'Bias-cut silk and fluid silhouettes.',        'assets/img/product-dress.jpg', 4),
  ('women-trousers', 'Trousers',        'women',       'Wide-leg tailoring in wool and linen.',      'assets/img/product-trouser.jpg', 5),
  ('women-jeans',    'Jeans',           'women',       'Rigid and stretch denim, cut long.',         'assets/img/product-jeans.jpg', 6),
  ('women-jackets',  'Jackets & coats', 'women',       'Lightweight layers for transitional weather.', 'assets/img/product-jacket.jpg', 7),
  ('men-t-shirts',   'T-shirts',        'men',         'Heavyweight cotton jersey.',                 'assets/img/product-tee.jpg', 1),
  ('men-shirts',     'Shirts',          'men',         'Relaxed shirting in natural fibres.',        'assets/img/product-shirt.jpg', 2),
  ('men-trousers',   'Trousers',        'men',         'Pleated and straight-leg tailoring.',        'assets/img/product-trouser.jpg', 3),
  ('men-jeans',      'Jeans',           'men',         'Japanese selvedge and soft washed denim.',   'assets/img/product-jeans.jpg', 4),
  ('men-jackets',    'Jackets & coats', 'men',         'Unstructured jackets and overcoats.',        'assets/img/product-jacket.jpg', 5),
  ('bags',           'Bags',            'accessories', 'Vegetable-tanned leather totes and clutches.', 'assets/img/product-bag.jpg', 1),
  ('belts',          'Belts',           'accessories', 'Solid brass hardware, hand-finished leather.', 'assets/img/product-belt.jpg', 2),
  ('caps',           'Caps',            'accessories', 'Wool and cotton caps, made in small runs.',  'assets/img/product-cap.jpg', 3),
  ('wallets',        'Wallets',         'accessories', 'Slim card cases and billfolds.',             'assets/img/product-wallet.jpg', 4)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
insert into public.products
  (slug, name, description, details, care, price, compare_at_price, department, category_id, is_new, is_featured, is_active)
select
  v.slug, v.name, v.description, v.details, v.care, v.price, v.compare_at_price, v.department,
  (select id from public.categories where slug = v.category_slug),
  v.is_new, v.is_featured, true
from (values
  ('atelier-wool-coat', 'Atelier Wool Coat',
   'A long, double-faced wool coat with a softly structured shoulder and no visible closures. Cut to fall just below the knee.',
   'Double-faced Italian wool, unlined, hand-finished seams. Two deep welt pockets and a belt in matching cloth.',
   'Dry clean only. Brush after wear and store folded on a wide hanger.',
   18900, 23500, 'women', 'women-coats', true, true),
  ('bias-silk-dress', 'Bias Silk Dress',
   'A floor-skimming bias-cut dress in sandwashed silk, with a fine rolled hem and adjustable straps.',
   '100% sandwashed silk, cut on the bias for fluid movement. French seams throughout.',
   'Hand wash cool with pH-neutral soap. Dry flat in shade. Press on the reverse.',
   12900, null, 'women', 'women-dresses', true, true),
  ('linen-shirt-women', 'Linen Boyfriend Shirt',
   'A relaxed linen shirt with a low collar and a curved hem, borrowed from the men''s pattern and softened.',
   'Washed European linen, mother-of-pearl buttons, single patch pocket.',
   'Machine wash at 30°C. Line dry. Linen softens with every wash.',
   5400, 6800, 'women', 'women-shirts', false, true),
  ('wide-leg-trouser', 'Wide-Leg Wool Trouser',
   'A high-rise trouser with a single front pleat and a clean, floor-grazing line.',
   'Wool-blend suiting with a touch of stretch. Hook-and-bar closure, side pockets.',
   'Dry clean only. Steam to release creases between wears.',
   8900, null, 'women', 'women-trousers', false, true),
  ('cashmere-crew', 'Fine Cashmere Crew',
   'A lightweight crew neck in grade-A cashmere, knitted finely enough to layer under a coat.',
   '100% grade-A Mongolian cashmere, 12-gauge knit, hand-linked shoulders.',
   'Hand wash cool or dry clean. Fold, never hang.',
   11200, 14000, 'women', 'women-tops', false, false),
  ('silk-blouse', 'Silk Poet Blouse',
   'A soft blouse with a subtle volume at the sleeve and a covered placket.',
   '100% silk crepe de chine, mother-of-pearl buttons.',
   'Dry clean only. Cool iron on the reverse.',
   9600, null, 'women', 'women-tops', true, false),
  ('straight-jean-women', 'Rigid Straight Jean',
   'A true straight leg in rigid Japanese denim, with a high rise and a clean hem.',
   '13oz Japanese selvedge denim. Button fly. Unwashed — expect a half-size shrink.',
   'Machine wash cold, inside out, sparingly. Hang dry.',
   7800, null, 'women', 'women-jeans', false, true),
  ('quilted-liner-jacket', 'Quilted Liner Jacket',
   'A featherweight quilted jacket that layers under a coat or stands alone in the shoulder season.',
   'Recycled poly shell with a fine diamond quilt. Snap front, two welt pockets.',
   'Machine wash cold. Tumble dry low to restore loft.',
   8400, 10500, 'women', 'women-jackets', true, false),
  ('merino-crew-men', 'Merino Crew Knit',
   'A clean merino crew with a slightly full body and ribbed cuffs — the everyday layer.',
   '100% extra-fine merino wool, 14-gauge, fully fashioned.',
   'Hand wash cool. Dry flat away from direct heat.',
   7900, null, 'men', 'men-t-shirts', false, true),
  ('heavyweight-tee', 'Heavyweight Cotton Tee',
   'A 260gsm tee with a structured drape and a ribbed neck that holds its shape.',
   '100% organic cotton jersey, garment-dyed and pre-shrunk.',
   'Machine wash at 30°C with like colours. Do not bleach.',
   2400, 3200, 'men', 'men-t-shirts', true, true),
  ('oxford-shirt-men', 'Relaxed Oxford Shirt',
   'A soft-roll oxford with a generous body and a curved hem, cut for an easy fit.',
   'Washed cotton oxford cloth, single-needle stitching, corozo buttons.',
   'Machine wash at 40°C. Iron while slightly damp.',
   4900, null, 'men', 'men-shirts', false, false),
  ('pleated-trouser-men', 'Pleated Wool Trouser',
   'A single-pleat trouser with a tapered leg, finished with a turn-up.',
   'Italian wool-blend flannel, side adjusters, no belt loops.',
   'Dry clean only. Press with a damp cloth.',
   9400, null, 'men', 'men-trousers', false, true),
  ('selvedge-jean-men', 'Selvedge Straight Jean',
   'A mid-rise straight jean in raw selvedge denim, with a hidden rivet and chain-stitched hem.',
   '14oz Okayama selvedge, button fly, leather patch.',
   'Wash cold and sparingly, inside out. Hang dry.',
   8900, 11200, 'men', 'men-jeans', true, false),
  ('field-jacket', 'Cotton Field Jacket',
   'A four-pocket field jacket in dry cotton canvas, softened by a garment wash.',
   'Cotton canvas, corozo buttons, unlined body for year-round wear.',
   'Machine wash cold. Hang dry. Re-wax the collar annually.',
   12400, null, 'men', 'men-jackets', false, true),
  ('structured-tote', 'Structured Leather Tote',
   'An unlined tote in vegetable-tanned leather that will darken and soften with use.',
   'Vegetable-tanned full-grain leather, hand-burnished edges, solid brass hardware.',
   'Wipe with a dry cloth. Condition twice yearly with a neutral balm.',
   14500, 17800, 'accessories', 'bags', true, true),
  ('brass-buckle-belt', 'Brass Buckle Belt',
   'A 30mm leather belt with a solid brass buckle, cut to size in the atelier.',
   'Full-grain leather, hand-painted edges, solid brass buckle.',
   'Store rolled. Condition occasionally.',
   4200, null, 'accessories', 'belts', false, false),
  ('wool-cap', 'Wool Flannel Cap',
   'A six-panel cap in brushed wool flannel with a brass adjuster.',
   'Wool flannel outer, cotton twill lining, brass slider.',
   'Spot clean only.',
   2900, 3600, 'accessories', 'caps', true, false),
  ('slim-card-case', 'Slim Card Case',
   'A four-slot card case in vegetable-tanned leather, thin enough for any pocket.',
   'Vegetable-tanned leather, hand-stitched, four card slots and a central bill slip.',
   'Wipe clean. Avoid prolonged exposure to water.',
   3200, null, 'accessories', 'wallets', false, true)
) as v(slug, name, description, details, care, price, compare_at_price, department, category_slug, is_new, is_featured)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Images (primary + detail shot)
-- ---------------------------------------------------------------------------
insert into public.product_images (product_id, url, alt, sort_order)
select p.id, i.url, p.name || i.suffix, i.sort_order
from public.products p
join lateral (
  select
    case p.department
      when 'women' then 'assets/img/editorial-women.jpg'
      when 'men' then 'assets/img/editorial-men.jpg'
      else 'assets/img/editorial-accessories.jpg'
    end as url,
    ' — campaign view' as suffix,
    1 as sort_order
  union all
  select
    case
      when p.slug like '%coat%' or p.slug like '%jacket%' then 'assets/img/product-coat.jpg'
      when p.slug like '%dress%' then 'assets/img/product-dress.jpg'
      when p.slug like '%jean%' then 'assets/img/product-jeans.jpg'
      when p.slug like '%trouser%' then 'assets/img/product-trouser.jpg'
      when p.slug like '%shirt%' then 'assets/img/product-shirt.jpg'
      when p.slug like '%knit%' or p.slug like '%crew%' or p.slug like '%cashmere%' then 'assets/img/product-knit.jpg'
      when p.slug like '%tee%' then 'assets/img/product-tee.jpg'
      when p.slug like '%tote%' or p.slug like '%bag%' then 'assets/img/product-bag.jpg'
      when p.slug like '%belt%' then 'assets/img/product-belt.jpg'
      when p.slug like '%cap%' then 'assets/img/product-cap.jpg'
      when p.slug like '%card%' or p.slug like '%wallet%' then 'assets/img/product-wallet.jpg'
      else 'assets/img/product-coat.jpg'
    end,
    ' — detail',
    0
) as i
on true
where not exists (select 1 from public.product_images pi where pi.product_id = p.id);

-- ---------------------------------------------------------------------------
-- Variants: apparel XS–XL, denim 28–36, accessories One Size; two colourways.
-- ---------------------------------------------------------------------------
insert into public.product_variants (product_id, size, color, color_hex, stock)
select
  p.id,
  s.size,
  c.color,
  c.hex,
  case
    when (abs(hashtext(p.slug || s.size || c.color)) % 11) = 0 then 0
    else 2 + (abs(hashtext(p.slug || s.size || c.color)) % 8)
  end
from public.products p
cross join lateral (
  select unnest(
    case
      when p.department = 'accessories' then array['One Size']
      when p.slug like '%jean%' then array['28', '30', '32', '34', '36']
      else array['XS', 'S', 'M', 'L', 'XL']
    end
  ) as size
) s
cross join (values ('Sand', '#C9B79C'), ('Ink', '#1B1A18')) as c(color, hex)
where not exists (select 1 from public.product_variants pv where pv.product_id = p.id);

-- Seed a welcome coupon for the admin settings screen.
insert into public.coupons (code, description, kind, value, min_subtotal, max_uses)
values ('ELAN10', '10% off your first order', 'percent', 10, 3000, 500)
on conflict (code) do nothing;
