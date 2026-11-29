/**
 * Sample catalogue used ONLY when Supabase has not been configured yet, so the
 * storefront can be reviewed locally. The UI surfaces a preview banner in this
 * mode and checkout is disabled — nothing here talks to a payment gateway.
 */
const IMG = {
  hero: 'assets/img/hero-campaign.jpg',
  men: 'assets/img/editorial-men.jpg',
  women: 'assets/img/editorial-women.jpg',
  accessories: 'assets/img/editorial-accessories.jpg',
  coat: 'assets/img/product-coat.jpg',
  shirt: 'assets/img/product-shirt.jpg',
  trouser: 'assets/img/product-trouser.jpg',
  dress: 'assets/img/product-dress.jpg',
  bag: 'assets/img/product-bag.jpg',
  knit: 'assets/img/product-knit.jpg',
  jacket: 'assets/img/product-jacket.jpg',
  jeans: 'assets/img/product-jeans.jpg',
  tee: 'assets/img/product-tee.jpg',
  cap: 'assets/img/product-cap.jpg',
  wallet: 'assets/img/product-wallet.jpg',
  belt: 'assets/img/product-belt.jpg',
};

const SIZES = {
  apparel: ['XS', 'S', 'M', 'L', 'XL'],
  denim: ['28', '30', '32', '34', '36'],
  one: ['One Size'],
};

const COLORS = {
  sand: ['Sand', '#C9B79C'],
  ivory: ['Ivory', '#EFE9DE'],
  charcoal: ['Charcoal', '#2F2D2A'],
  camel: ['Camel', '#A98467'],
  stone: ['Stone', '#BCB5A8'],
  ink: ['Ink', '#1B1A18'],
  ecru: ['Ecru', '#E2D8C7'],
  cognac: ['Cognac', '#8C5B3A'],
  olive: ['Olive', '#6B6A4E'],
};

let sequence = 0;

function stockFor(ci, si) {
  const value = ((ci + 2) * 3 + si * 2) % 15;
  return value < 3 ? 0 : value;
}

function buildProduct(input) {
  sequence += 1;
  const sizeSet = SIZES[input.sizeSet || 'apparel'];
  const colors = input.colors || ['sand'];
  const variants = colors.flatMap((key, ci) =>
    sizeSet.map((size) => ({
      size,
      color: COLORS[key][0],
      color_hex: COLORS[key][1],
      stock: stockFor(ci, SIZES[input.sizeSet || 'apparel'].indexOf(size)),
    }))
  );
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

  return {
    id: `demo-${sequence}`,
    slug: input.slug,
    name: input.name,
    price: input.price,
    compare_at_price: input.compareAt ?? null,
    description: input.description,
    details: input.details || '',
    care: input.care || 'Dry clean only. Store folded on a padded hanger away from direct sunlight.',
    department: input.department,
    category_slug: input.category,
    category_name: input.categoryName,
    is_new: Boolean(input.isNew),
    is_featured: Boolean(input.featured),
    is_active: true,
    stock: totalStock,
    created_at: input.createdAt || new Date(Date.now() - sequence * 86400000).toISOString(),
    images: input.images.map((url, index) => ({
      url,
      alt: `${input.name} — ${input.department} collection${index > 0 ? ' detail' : ''}`,
      sort_order: index,
    })),
    variants,
  };
}

export const DEMO_CATEGORIES = [
  { slug: 'women-tops', name: 'Tops', department: 'women', description: 'Fluid knits and quiet essentials.', image_url: IMG.knit },
  { slug: 'women-shirts', name: 'Shirts', department: 'women', description: 'Crisp poplin and washed silk.', image_url: IMG.shirt },
  { slug: 'women-dresses', name: 'Dresses', department: 'women', description: 'Bias-cut silk and sculpted linen.', image_url: IMG.dress },
  { slug: 'women-trousers', name: 'Trousers', department: 'women', description: 'Pleated wool tailoring.', image_url: IMG.trouser },
  { slug: 'women-jeans', name: 'Jeans', department: 'women', description: 'Relaxed denim in natural washes.', image_url: IMG.jeans },
  { slug: 'women-jackets', name: 'Jackets', department: 'women', description: 'Coats and outerwear built to last.', image_url: IMG.coat },
  { slug: 'men-t-shirts', name: 'T-Shirts', department: 'men', description: 'Heavyweight cotton and fine merino.', image_url: IMG.tee },
  { slug: 'men-shirts', name: 'Shirts', department: 'men', description: 'Linen, poplin and brushed cotton.', image_url: IMG.shirt },
  { slug: 'men-trousers', name: 'Trousers', department: 'men', description: 'Soft tailoring, considered drape.', image_url: IMG.trouser },
  { slug: 'men-jeans', name: 'Jeans', department: 'men', description: 'Selvedge denim, honest construction.', image_url: IMG.jeans },
  { slug: 'men-jackets', name: 'Jackets', department: 'men', description: 'Wool overcoats and chore jackets.', image_url: IMG.jacket },
  { slug: 'bags', name: 'Bags', department: 'accessories', description: 'Structured leather and canvas.', image_url: IMG.bag },
  { slug: 'belts', name: 'Belts', department: 'accessories', description: 'Hand-braided leather.', image_url: IMG.belt },
  { slug: 'caps', name: 'Caps', department: 'accessories', description: 'Brushed wool and cotton twill.', image_url: IMG.cap },
  { slug: 'wallets', name: 'Wallets', department: 'accessories', description: 'Slim, vegetable-tanned leather.', image_url: IMG.wallet },
];

export const DEMO_PRODUCTS = [
  buildProduct({
    slug: 'atelier-wool-coat', name: 'The Atelier Wool Coat', price: 12900, compareAt: 15900,
    department: 'women', category: 'women-jackets', categoryName: 'Jackets',
    description: 'Our signature double-breasted coat, cut from an Italian wool-cashmere blend with a softly structured shoulder and a full, fluid drape. Designed to be worn open over knitwear or buttoned for a cleaner line.',
    details: '80% virgin wool, 20% cashmere. Fully lined in viscose. Horn buttons. Made in India.',
    images: [IMG.coat, IMG.women], colors: ['sand', 'charcoal'], isNew: true, featured: true,
  }),
  buildProduct({
    slug: 'ivory-poplin-shirt', name: 'Ivory Poplin Shirt', price: 4290,
    department: 'women', category: 'women-shirts', categoryName: 'Shirts',
    description: 'A quietly precise shirt in crisp organic poplin, with a relaxed body, low-set collar and mother-of-pearl buttons. Tuck it, belt it, or wear it loose over tailoring.',
    details: '100% organic cotton poplin, 120 gsm. Mother-of-pearl buttons. French seams.',
    images: [IMG.shirt, IMG.women], colors: ['ivory', 'stone'], isNew: true,
  }),
  buildProduct({
    slug: 'stone-pleat-trouser', name: 'Stone Pleat Trouser', price: 5490,
    department: 'women', category: 'women-trousers', categoryName: 'Trousers',
    description: 'High-rise trousers with a single forward pleat, falling straight from the hip to a clean, floor-skimming hem. Wool-blend suiting with a dry, matte hand.',
    details: '62% wool, 34% viscose, 4% elastane. Hook-and-bar closure. Unfinished hem for tailoring.',
    images: [IMG.trouser, IMG.women], colors: ['stone', 'ink'], sizeSet: 'denim',
  }),
  buildProduct({
    slug: 'sand-silk-midi-dress', name: 'Sand Silk Midi Dress', price: 8900, compareAt: 10900,
    department: 'women', category: 'women-dresses', categoryName: 'Dresses',
    description: 'A bias-cut midi in sand-washed silk, with a fine cowl neck and a hem that moves with you. Understated, endlessly wearable, quietly luxurious.',
    details: '100% mulberry silk, 19 momme. Bias cut. French seams throughout.',
    images: [IMG.dress, IMG.women], colors: ['sand', 'ivory'], isNew: true, featured: true,
  }),
  buildProduct({
    slug: 'ecru-ribbed-knit', name: 'Ecru Ribbed Knit', price: 4850,
    department: 'women', category: 'women-tops', categoryName: 'Tops',
    description: 'A fine-gauge ribbed knit with a soft roll neck and a close, elongating fit. Spun from extra-fine merino that holds its shape season after season.',
    details: '100% extra-fine merino wool. 14-gauge knit. Fully fashioned sleeves.',
    images: [IMG.knit, IMG.women], colors: ['ecru', 'charcoal'],
  }),
  buildProduct({
    slug: 'wide-leg-denim', name: 'Wide Leg Denim', price: 5690,
    department: 'women', category: 'women-jeans', categoryName: 'Jeans',
    description: 'A high-rise, wide-leg jean in rigid Japanese denim that softens beautifully with wear. Clean five-pocket construction, no distressing.',
    details: '100% cotton Japanese denim, 12 oz. Rigid. Copper rivets.',
    images: [IMG.jeans, IMG.women], colors: ['ink'], sizeSet: 'denim',
  }),
  buildProduct({
    slug: 'cropped-trench-jacket', name: 'Cropped Trench Jacket', price: 9900,
    department: 'women', category: 'women-jackets', categoryName: 'Jackets',
    description: 'A shorter take on the trench, in shower-resistant cotton gabardine. Storm flap, belted cuffs and a softly rounded shoulder.',
    details: '100% cotton gabardine with water-repellent finish. Corozo buttons.',
    images: [IMG.jacket, IMG.women], colors: ['camel', 'stone'], isNew: true,
  }),
  buildProduct({
    slug: 'ribbed-column-top', name: 'Ribbed Column Top', price: 3290,
    department: 'women', category: 'women-tops', categoryName: 'Tops',
    description: 'A second-skin ribbed top with a square neckline and a long, clean line. Layer it under tailoring or wear it alone.',
    details: '92% TENCEL™ lyocell, 8% elastane. Square neck. Machine washable.',
    images: [IMG.knit, IMG.women], colors: ['ivory', 'olive'],
  }),
  buildProduct({
    slug: 'signature-wool-overcoat', name: 'Signature Wool Overcoat', price: 13500, compareAt: 16500,
    department: 'men', category: 'men-jackets', categoryName: 'Jackets',
    description: 'A single-breasted overcoat in dense Italian wool, cut long and lean with a notch lapel and a half-canvas front. The anchor of a considered winter wardrobe.',
    details: '90% virgin wool, 10% cashmere. Half-canvas construction. Bemberg lining.',
    images: [IMG.jacket, IMG.men], colors: ['charcoal', 'camel'], featured: true,
  }),
  buildProduct({
    slug: 'selvedge-relaxed-jean', name: 'Selvedge Relaxed Jean', price: 5900,
    department: 'men', category: 'men-jeans', categoryName: 'Jeans',
    description: 'Relaxed through the thigh with a straight leg, in unwashed selvedge denim from a Japanese mill. Breaks in to your shape and keeps it.',
    details: '100% cotton selvedge denim, 13.5 oz. Chain-stitched hems.',
    images: [IMG.jeans, IMG.men], colors: ['ink'], sizeSet: 'denim', isNew: true,
  }),
  buildProduct({
    slug: 'heavyweight-cotton-tee', name: 'Heavyweight Cotton Tee', price: 2490,
    department: 'men', category: 'men-t-shirts', categoryName: 'T-Shirts',
    description: 'A substantial 240 gsm tee with a clean, boxy cut and a ribbed neck that holds. Garment-dyed for a soft, lived-in tone.',
    details: '100% organic cotton, 240 gsm. Garment-dyed. Pre-shrunk.',
    images: [IMG.tee, IMG.men], colors: ['ecru', 'ink', 'olive'],
  }),
  buildProduct({
    slug: 'tailored-wool-trouser', name: 'Tailored Wool Trouser', price: 6490,
    department: 'men', category: 'men-trousers', categoryName: 'Trousers',
    description: 'A single-pleat trouser in tropical wool, with a tapered leg and a clean waistband. Formal enough for the office, easy enough for the weekend.',
    details: '100% tropical wool. Single forward pleat. Side adjusters.',
    images: [IMG.trouser, IMG.men], colors: ['charcoal', 'stone'], sizeSet: 'denim',
  }),
  buildProduct({
    slug: 'merino-roll-neck', name: 'Merino Roll Neck', price: 5290,
    department: 'men', category: 'men-t-shirts', categoryName: 'T-Shirts',
    description: 'A fine-gauge roll neck in extra-fine merino, with a neat collar and a streamlined body. Worn under a coat, it does all the work.',
    details: '100% extra-fine merino wool. 16-gauge knit. Fully fashioned.',
    images: [IMG.knit, IMG.men], colors: ['charcoal', 'ecru'],
  }),
  buildProduct({
    slug: 'fluid-linen-shirt', name: 'Fluid Linen Shirt', price: 4590,
    department: 'men', category: 'men-shirts', categoryName: 'Shirts',
    description: 'A relaxed linen shirt with a soft camp collar and a garment-washed finish. Cut generously so air moves through it.',
    details: '100% European flax linen. Garment-washed. Corozo buttons.',
    images: [IMG.shirt, IMG.men], colors: ['ivory', 'sand'], isNew: true,
  }),
  buildProduct({
    slug: 'tailored-cotton-shirt', name: 'Tailored Cotton Shirt', price: 3990,
    department: 'men', category: 'men-shirts', categoryName: 'Shirts',
    description: 'A sharp, everyday shirt in two-ply cotton poplin, with a semi-cutaway collar and a slim-but-not-tight body.',
    details: '100% two-ply cotton poplin. Removable collar stays. Single-needle stitching.',
    images: [IMG.shirt, IMG.men], colors: ['ivory', 'ink'],
  }),
  buildProduct({
    slug: 'pleated-wool-trouser', name: 'Pleated Wool Trouser', price: 6990,
    department: 'men', category: 'men-trousers', categoryName: 'Trousers',
    description: 'A wider, softer trouser in a brushed wool blend, with double pleats and a gently tapered hem.',
    details: '70% wool, 28% polyamide, 2% elastane. Double pleat. Belt loops.',
    images: [IMG.trouser, IMG.men], colors: ['stone', 'olive'], sizeSet: 'denim',
  }),
  buildProduct({
    slug: 'mahogany-structured-bag', name: 'Mahogany Structured Bag', price: 9750, compareAt: 11500,
    department: 'accessories', category: 'bags', categoryName: 'Bags',
    description: 'A clean-lined shoulder bag in vegetable-tanned calf leather, with a single interior compartment, suede lining and brushed hardware.',
    details: 'Vegetable-tanned calf leather. Suede lining. 28 × 19 × 8 cm. Detachable strap.',
    images: [IMG.bag, IMG.accessories], colors: ['cognac', 'ink'], sizeSet: 'one', featured: true,
  }),
  buildProduct({
    slug: 'canvas-weekender', name: 'Canvas Weekender', price: 7900,
    department: 'accessories', category: 'bags', categoryName: 'Bags',
    description: 'A generous overnight bag in heavy cotton canvas with leather handles and a full-length zip. Built for short trips and long weekends.',
    details: '18 oz cotton canvas with leather trim. Cotton twill lining. 52 × 30 × 24 cm.',
    images: [IMG.bag, IMG.accessories], colors: ['sand', 'olive'], sizeSet: 'one',
  }),
  buildProduct({
    slug: 'braided-leather-belt', name: 'Braided Leather Belt', price: 2890,
    department: 'accessories', category: 'belts', categoryName: 'Belts',
    description: 'A hand-braided leather belt with a solid brass buckle. It stretches and settles to you with wear.',
    details: 'Hand-braided vegetable-tanned leather. Solid brass buckle. 3.5 cm width.',
    images: [IMG.belt, IMG.accessories], colors: ['cognac', 'ink'], sizeSet: 'one', isNew: true,
  }),
  buildProduct({
    slug: 'brushed-wool-cap', name: 'Brushed Wool Cap', price: 1990,
    department: 'accessories', category: 'caps', categoryName: 'Caps',
    description: 'A six-panel cap in brushed wool with a soft, unstructured crown and a cotton-lined band.',
    details: '100% brushed wool. Cotton twill lining. Adjustable brass clasp.',
    images: [IMG.cap, IMG.accessories], colors: ['charcoal', 'camel'], sizeSet: 'one',
  }),
  buildProduct({
    slug: 'slim-leather-wallet', name: 'Slim Leather Wallet', price: 3490,
    department: 'accessories', category: 'wallets', categoryName: 'Wallets',
    description: 'A slim bifold in vegetable-tanned leather that patinas with use. Six card slots, two notes compartments, no bulk.',
    details: 'Vegetable-tanned calf leather. Six card slots. 11 × 9 cm.',
    images: [IMG.wallet, IMG.accessories], colors: ['cognac', 'ink'], sizeSet: 'one',
  }),
  buildProduct({
    slug: 'silk-square-scarf', name: 'Silk Square Scarf', price: 2490,
    department: 'accessories', category: 'bags', categoryName: 'Bags',
    description: 'A hand-finished silk square in our house tonal print. Wear it at the neck, on a bag, or in the hair.',
    details: '100% mulberry silk twill. Hand-rolled edges. 65 × 65 cm.',
    images: [IMG.accessories, IMG.bag], colors: ['sand', 'charcoal'], sizeSet: 'one',
  }),
];

export const DEMO_SETTINGS = {
  store_name: 'Maison Élan',
  support_email: 'care@maisonelan.com',
  shipping_fee: 149,
  free_shipping_threshold: 4999,
  tax_rate: 0,
  currency: 'INR',
  return_window_days: 30,
};

export function demoProductBySlug(slug) {
  return DEMO_PRODUCTS.find((product) => product.slug === slug) || null;
}
