import { isBackendConfigured } from './config.js';
import { getSupabase, getSession } from './supabase.js';
import { cart, makeKey } from './cart.js';

/**
 * Restores a shopper's bag from Supabase when they sign in on a new device.
 * The local bag always wins if it already has items.
 */
export async function hydrateCartFromServer() {
  if (!isBackendConfigured) return false;
  const client = await getSupabase();
  const session = await getSession();
  if (!client || !session || cart.items().length) return false;

  const { data, error } = await client
    .from('cart_items')
    .select(
      `quantity, variant_id,
       product:products (id, slug, name, price, compare_at_price, images:product_images (url)),
       variant:product_variants (id, size, color, stock)`
    )
    .eq('user_id', session.user.id);

  if (error || !data?.length) return false;

  const items = data
    .map((row) => {
      const product = Array.isArray(row.product) ? row.product[0] : row.product;
      const variant = Array.isArray(row.variant) ? row.variant[0] : row.variant;
      if (!product) return null;
      return {
        key: makeKey(product.id, variant?.size, variant?.color),
        productId: product.id,
        variantId: row.variant_id,
        slug: product.slug,
        name: product.name,
        price: Number(product.price),
        compareAt: product.compare_at_price,
        image: product.images?.[0]?.url || '',
        size: variant?.size || '',
        color: variant?.color || '',
        quantity: row.quantity,
        maxQty: Math.max(1, variant?.stock || 10),
      };
    })
    .filter(Boolean);

  return cart.hydrate(items) && items.length > 0;
}

let syncTimer = null;

/** Debounced mirror of the local bag into `cart_items` for the signed-in user. */
export function scheduleCartSync() {
  if (!isBackendConfigured) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushCart, 900);
}

async function pushCart() {
  try {
    const client = await getSupabase();
    const session = await getSession();
    if (!client || !session) return;

    const rows = cart
      .items()
      .filter((item) => item.variantId)
      .map((item) => ({
        user_id: session.user.id,
        product_id: item.productId,
        variant_id: item.variantId,
        quantity: item.quantity,
      }));

    const { error: deleteError } = await client.from('cart_items').delete().eq('user_id', session.user.id);
    if (deleteError) throw deleteError;

    if (!rows.length) return;
    const { error } = await client.from('cart_items').insert(rows);
    if (error) throw error;
  } catch (error) {
    console.warn('[cart] server sync skipped:', error.message);
  }
}
