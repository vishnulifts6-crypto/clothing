// ============================================================================
// razorpay-webhook
// ---------------------------------------------------------------------------
// Razorpay → Supabase. verify_jwt = false in supabase/config.toml, so this
// endpoint authenticates with the webhook signature instead of a user JWT.
//
// Configure in Razorpay → Settings → Webhooks:
//   URL:    https://<project-ref>.supabase.co/functions/v1/razorpay-webhook
//   Secret: same value as RAZORPAY_WEBHOOK_SECRET
//   Events: payment.captured, payment.failed, order.paid
// ============================================================================

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function requireEnv(name) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing required secret: ${name}`);
  return value;
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function markPaid(admin, order, payment, paymentId) {
  const { data: updated } = await admin
    .from("orders")
    .update({
      payment_status: "paid",
      status: "confirmed",
      razorpay_payment_id: paymentId,
    })
    .eq("id", order.id)
    .neq("payment_status", "paid")
    .select("id")
    .maybeSingle();

  await admin.from("payments").upsert(
    {
      order_id: order.id,
      provider: "razorpay",
      razorpay_order_id: order.razorpay_order_id,
      razorpay_payment_id: paymentId,
      amount: order.total,
      currency: order.currency,
      status: "captured",
      method: payment?.method ?? null,
      raw: payment ?? null,
    },
    { onConflict: "razorpay_payment_id" },
  );

  // Only the request that flipped the status touches stock — webhook retries
  // and the verify function can both arrive, so this must be idempotent.
  if (!updated) return false;

  const { data: items } = await admin
    .from("order_items")
    .select("variant_id, quantity")
    .eq("order_id", order.id);

  for (const item of items ?? []) {
    if (!item.variant_id) continue;
    const { data: variant } = await admin
      .from("product_variants")
      .select("id, stock")
      .eq("id", item.variant_id)
      .maybeSingle();
    if (!variant) continue;
    const nextStock = Math.max(0, Number(variant.stock) - Number(item.quantity));
    await admin.from("product_variants").update({ stock: nextStock }).eq("id", variant.id);
  }

  await admin.from("cart_items").delete().eq("user_id", order.user_id);
  return true;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  try {
    const supabaseUrl = requireEnv("SUPABASE_URL");
    const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
    const webhookSecret = requireEnv("RAZORPAY_WEBHOOK_SECRET");

    const expected = await hmacHex(webhookSecret, rawBody);
    if (!safeEqual(expected, signature)) {
      console.warn("[razorpay-webhook] invalid signature");
      return json({ error: "Invalid signature" }, 401);
    }

    const event = JSON.parse(rawBody);
    const type = event?.event;
    const entity = event?.payload?.payment?.entity ?? event?.payload?.order?.entity ?? null;

    if (!entity) return json({ ok: true, ignored: "no entity" });

    const razorpayOrderId = entity.order_id ?? entity.id ?? null;
    if (!razorpayOrderId) return json({ ok: true, ignored: "no order id" });

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: order } = await admin
      .from("orders")
      .select("id, user_id, order_number, payment_status, total, currency, razorpay_order_id")
      .eq("razorpay_order_id", razorpayOrderId)
      .maybeSingle();

    // The webhook may arrive for a Razorpay order we never persisted.
    if (!order) return json({ ok: true, ignored: "order not found" });

    if (type === "payment.captured" || type === "order.paid") {
      const changed = await markPaid(admin, order, entity, entity.id);
      return json({ ok: true, order_number: order.order_number, applied: changed });
    }

    if (type === "payment.failed") {
      if (order.payment_status === "paid") {
        return json({ ok: true, ignored: "already paid" });
      }
      await admin
        .from("orders")
        .update({ payment_status: "failed" })
        .eq("id", order.id)
        .eq("payment_status", "pending");

      await admin.from("payments").upsert(
        {
          order_id: order.id,
          provider: "razorpay",
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: entity.id,
          amount: order.total,
          currency: order.currency,
          status: "failed",
          method: entity.method ?? null,
          error_code: entity.error_code ?? null,
          error_description: entity.error_description ?? null,
          raw: entity,
        },
        { onConflict: "razorpay_payment_id" },
      );
      return json({ ok: true });
    }

    return json({ ok: true, ignored: type });
  } catch (error) {
    console.error("[razorpay-webhook]", error);
    // 500 asks Razorpay to retry.
    return json({ error: "Webhook processing failed" }, 500);
  }
});
