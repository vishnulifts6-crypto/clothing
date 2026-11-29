// ============================================================================
// razorpay-create-order
// ---------------------------------------------------------------------------
// Runs with the service role. It never trusts prices, totals or stock sent by
// the browser: every figure below is recomputed from Postgres.
//
// Request  (Authorization: Bearer <user access token>)
//   { items: [{ variant_id, quantity }], shipping_address: {...}, notes?: string }
// Response
//   { order_id, order_number, razorpay_order_id, amount, currency, key_id,
//     subtotal, shipping_fee, total }
// ============================================================================

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const fail = (message, status = 400) => json({ error: message }, status);

const money = (value) => Math.round(Number(value) * 100) / 100;

function requireEnv(name) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing required secret: ${name}`);
  return value;
}

function validateAddress(input) {
  const address = input ?? {};
  const required = ["full_name", "phone", "line1", "city", "state", "postal_code"];
  const clean = {};
  for (const key of required) {
    const value = typeof address[key] === "string" ? address[key].trim() : "";
    if (!value) throw new Error(`Delivery address is missing "${key.replace(/_/g, " ")}".`);
    clean[key] = value;
  }
  clean.line2 = typeof address.line2 === "string" ? address.line2.trim() : "";
  clean.country = typeof address.country === "string" && address.country.trim()
    ? address.country.trim()
    : "India";
  if (!/^\d{5,6}$/.test(clean.postal_code.replace(/\s/g, ""))) {
    throw new Error("Enter a valid 6-digit postal code.");
  }
  if (clean.phone.replace(/\D/g, "").length < 10) {
    throw new Error("Enter a valid phone number.");
  }
  return clean;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Method not allowed.", 405);

  try {
    const supabaseUrl = requireEnv("SUPABASE_URL");
    const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
    const keyId = requireEnv("RAZORPAY_KEY_ID");
    const keySecret = requireEnv("RAZORPAY_KEY_SECRET");

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return fail("Sign in to place an order.", 401);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return fail("Your session has expired. Sign in again.", 401);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return fail("Invalid request body.");

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (!rawItems.length) return fail("Your bag is empty.");
    if (rawItems.length > 50) return fail("Too many items in one order.");

    // Merge duplicate variant lines (same variant at most once per order).
    const quantities = new Map();
    for (const item of rawItems) {
      const variantId = typeof item?.variant_id === "string" ? item.variant_id.trim() : "";
      const quantity = Number.parseInt(item?.quantity, 10);
      if (!variantId) return fail("An item in your bag is unavailable. Remove it and try again.");
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 20) {
        return fail("Quantities must be between 1 and 20.");
      }
      quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
    }
    for (const [variantId, quantity] of quantities) {
      if (quantity > 20) return fail("Quantities must be between 1 and 20.");
      quantities.set(variantId, quantity);
    }

    const variantIds = [...quantities.keys()];

    const { data: variants, error: variantError } = await admin
      .from("product_variants")
      .select("id, product_id, size, color, stock, products (id, name, slug, price, is_active)")
      .in("id", variantIds);

    if (variantError) throw variantError;

    const variantMap = new Map((variants ?? []).map((row) => [row.id, row]));

    // Resolve images per product in one round trip.
    const productIds = [...new Set((variants ?? []).map((row) => row.product_id))];
    const { data: images } = await admin
      .from("product_images")
      .select("product_id, url, sort_order")
      .in("product_id", productIds)
      .order("sort_order", { ascending: true });

    const firstImage = new Map();
    for (const image of images ?? []) {
      if (!firstImage.has(image.product_id)) firstImage.set(image.product_id, image.url);
    }

    const lines = [];
    let subtotal = 0;

    for (const [variantId, quantity] of quantities) {
      const variant = variantMap.get(variantId);
      if (!variant) return fail("An item in your bag is no longer available.", 409);

      const product = Array.isArray(variant.products) ? variant.products[0] : variant.products;
      if (!product || !product.is_active) {
        return fail(`"${product?.name ?? "An item"}" is no longer available.`, 409);
      }
      if (Number(variant.stock) < quantity) {
        return fail(`Only ${variant.stock} left of "${product.name}" in ${variant.size}.`, 409);
      }

      const unitPrice = money(product.price);
      subtotal += unitPrice * quantity;
      lines.push({
        product_id: product.id,
        variant_id: variant.id,
        name: product.name,
        slug: product.slug,
        size: variant.size,
        color: variant.color,
        unit_price: unitPrice,
        quantity,
        image_url: firstImage.get(product.id) ?? null,
      });
    }

    subtotal = money(subtotal);

    // Shipping rules live in store_settings, the same row the storefront reads.
    const { data: settings } = await admin
      .from("store_settings")
      .select("shipping_fee, free_shipping_threshold, currency")
      .eq("id", 1)
      .maybeSingle();

    const shippingFee = money(settings?.shipping_fee ?? 149);
    const freeThreshold = money(settings?.free_shipping_threshold ?? 4999);
    const shipping = subtotal >= freeThreshold ? 0 : shippingFee;
    const total = money(subtotal + shipping);
    const currency = settings?.currency || "INR";

    if (total <= 0) return fail("Order total must be greater than zero.");

    const address = validateAddress(body.shipping_address);
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : null;

    // --- Razorpay: create the order with server-side amounts -----------------
    const receipt = `elan_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
    const auth = btoa(`${keyId}:${keySecret}`);
    const rzpResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(total * 100),
        currency,
        receipt,
        notes: {
          customer_id: user.id,
          customer_email: user.email ?? "",
          receipt,
        },
      }),
    });

    const rzpOrder = await rzpResponse.json().catch(() => ({}));
    if (!rzpResponse.ok || !rzpOrder?.id) {
      console.error("[razorpay-create-order] order creation failed", rzpResponse.status, rzpOrder);
      return fail(
        rzpOrder?.error?.description || "Could not start the payment. Please try again.",
        502,
      );
    }

    // --- Persist the order ---------------------------------------------------
    const { data: order, error: orderError } = await admin
      .from("orders")
      .insert({
        user_id: user.id,
        status: "placed",
        payment_status: "pending",
        subtotal,
        shipping_fee: shipping,
        discount: 0,
        total,
        currency,
        shipping_address: address,
        notes,
        razorpay_order_id: rzpOrder.id,
      })
      .select("id, order_number")
      .single();

    if (orderError) {
      console.error("[razorpay-create-order] order insert failed", orderError);
      return fail("Could not save your order. Please try again.", 500);
    }

    const { error: itemsError } = await admin
      .from("order_items")
      .insert(lines.map((line) => ({ ...line, order_id: order.id })));

    if (itemsError) {
      console.error("[razorpay-create-order] order items failed", itemsError);
      await admin.from("orders").delete().eq("id", order.id);
      return fail("Could not save your order. Please try again.", 500);
    }

    const { error: paymentError } = await admin.from("payments").insert({
      order_id: order.id,
      provider: "razorpay",
      razorpay_order_id: rzpOrder.id,
      amount: total,
      currency,
      status: "created",
    });

    if (paymentError) {
      console.error("[razorpay-create-order] payment row failed", paymentError);
      // The order still exists and the webhook can reconcile it.
    }

    return json({
      order_id: order.id,
      order_number: order.order_number,
      razorpay_order_id: rzpOrder.id,
      amount: Math.round(total * 100),
      currency,
      key_id: keyId,
      subtotal,
      shipping_fee: shipping,
      total,
    });
  } catch (error) {
    console.error("[razorpay-create-order]", error);
    const message = error instanceof Error ? error.message : "Unexpected error.";
    const status = message.startsWith("Missing required secret") ? 500 : 400;
    return fail(
      status === 500 ? "Payments are not configured on the server yet." : message,
      status,
    );
  }
});
