// ============================================================================
// razorpay-verify
// ---------------------------------------------------------------------------
// Called by checkout.html after Razorpay Checkout reports success. Verifies the
// HMAC signature with RAZORPAY_KEY_SECRET, confirms the capture with the
// Razorpay API, then marks the order paid and reduces stock exactly once.
//
// Request  (Authorization: Bearer <user access token>)
//   { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Response { ok: true, order_number, payment_status }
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

/** Constant-time comparison so a wrong signature cannot be brute-forced by timing. */
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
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
    if (!token) return fail("Sign in to confirm your order.", 401);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return fail("Your session has expired. Sign in again.", 401);

    const body = await req.json().catch(() => null);
    const orderId = typeof body?.order_id === "string" ? body.order_id : "";
    const razorpayOrderId = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id : "";
    const razorpayPaymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
    const razorpaySignature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature : "";

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return fail("The payment response was incomplete.");
    }

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, order_number, user_id, payment_status, total, currency, razorpay_order_id")
      .eq("id", orderId)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!order) return fail("Order not found.", 404);
    if (order.user_id !== user.id) return fail("Order not found.", 404);
    if (order.razorpay_order_id !== razorpayOrderId) {
      return fail("This payment does not belong to that order.", 409);
    }

    // Already confirmed (double click / retry) — answer idempotently.
    if (order.payment_status === "paid") {
      return json({ ok: true, order_number: order.order_number, payment_status: "paid" });
    }

    // --- 1. Signature check --------------------------------------------------
    const expected = await hmacHex(keySecret, `${razorpayOrderId}|${razorpayPaymentId}`);
    if (!safeEqual(expected, razorpaySignature)) {
      console.warn("[razorpay-verify] signature mismatch", { orderId, razorpayPaymentId });
      await admin.from("payments").upsert(
        {
          order_id: order.id,
          provider: "razorpay",
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
          amount: order.total,
          currency: order.currency,
          status: "failed",
          error_code: "SIGNATURE_MISMATCH",
          error_description: "Signature verification failed.",
        },
        { onConflict: "razorpay_payment_id" },
      );
      return fail("Payment verification failed. If money was deducted, contact care.", 400);
    }

    // --- 2. Confirm the capture with Razorpay itself -------------------------
    const auth = btoa(`${keyId}:${keySecret}`);
    const paymentResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}`,
      { headers: { Authorization: `Basic ${auth}` } },
    );
    const payment = await paymentResponse.json().catch(() => ({}));

    if (!paymentResponse.ok || !payment?.id) {
      console.error("[razorpay-verify] payment lookup failed", paymentResponse.status, payment);
      return fail("Could not confirm the payment with Razorpay. Please try again.", 502);
    }

    const captured = payment.status === "captured" || payment.status === "authorized";
    if (!captured) {
      await admin.from("payments").upsert(
        {
          order_id: order.id,
          provider: "razorpay",
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
          amount: order.total,
          currency: order.currency,
          status: "failed",
          method: payment.method ?? null,
          error_code: payment.error_code ?? "NOT_CAPTURED",
          error_description: payment.error_description ?? `Payment status: ${payment.status}`,
          raw: payment,
        },
        { onConflict: "razorpay_payment_id" },
      );
      return fail("The payment was not completed. No order was confirmed.", 402);
    }

    // Amount must match what we asked for, in paise.
    const expectedPaise = Math.round(Number(order.total) * 100);
    if (Number(payment.amount) !== expectedPaise) {
      console.error("[razorpay-verify] amount mismatch", {
        expectedPaise,
        received: payment.amount,
        orderId,
      });
      return fail("The paid amount does not match the order total. Contact care.", 409);
    }

    // --- 3. Record the payment ----------------------------------------------
    const { error: paymentError } = await admin.from("payments").upsert(
      {
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
        amount: order.total,
        currency: order.currency,
        status: "captured",
        method: payment.method ?? null,
        raw: payment,
      },
      { onConflict: "razorpay_payment_id" },
    );
    if (paymentError) console.error("[razorpay-verify] payment upsert failed", paymentError);

    // --- 4. Mark the order paid (guarded so only one caller wins) -----------
    const { data: updated, error: updateError } = await admin
      .from("orders")
      .update({
        payment_status: "paid",
        status: "confirmed",
        razorpay_payment_id: razorpayPaymentId,
      })
      .eq("id", order.id)
      .eq("payment_status", "pending")
      .select("id")
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updated) {
      // Another request (or the webhook) already confirmed it.
      return json({ ok: true, order_number: order.order_number, payment_status: "paid" });
    }

    // --- 5. Reduce stock and empty the bag ---------------------------------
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

    await admin.from("cart_items").delete().eq("user_id", user.id);

    return json({ ok: true, order_number: order.order_number, payment_status: "paid" });
  } catch (error) {
    console.error("[razorpay-verify]", error);
    return fail("Could not verify the payment. Please try again or contact care.", 500);
  }
});
