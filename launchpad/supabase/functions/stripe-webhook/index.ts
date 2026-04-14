// Pin to exact versions. See billing/index.ts for rationale.
import Stripe from "https://esm.sh/stripe@17.5.0?target=deno"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.46.1"

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  apiVersion: "2024-12-18.acacia",
})
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET")!

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
)

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 })
  }

  const body = await req.text()
  const signature = req.headers.get("stripe-signature")
  if (!signature) {
    return new Response("Missing signature", { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err) {
    console.error(
      "[stripe-webhook] Signature verification failed:",
      (err as Error).message,
    )
    return new Response("Invalid signature", { status: 400 })
  }

  console.log(JSON.stringify({ event: event.type, id: event.id }))

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session
    if (session.payment_status !== "paid") {
      console.log(
        JSON.stringify({
          event: event.type,
          status: "skipped",
          reason: "not_paid",
        }),
      )
      return new Response("OK", { status: 200 })
    }

    const userId = session.metadata?.supabase_user_id
    if (!userId) {
      console.error("[stripe-webhook] Missing supabase_user_id in metadata")
      return new Response("OK", { status: 200 })
    }

    // Cross-check the Stripe customer against the profile's existing one.
    // Attack vector: a third party creates their own Checkout Session at
    // Stripe with `metadata.supabase_user_id = <victim-uuid>` and pays for
    // it. Stripe signs the webhook (valid signature), but the session's
    // `customer` would be the attacker's Stripe customer. We refuse to
    // upgrade the victim if their profile already has a different Stripe
    // customer on file.
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", userId)
      .single()
    const existingCustomer = existingProfile?.stripe_customer_id as string | null
    const sessionCustomer = session.customer as string
    if (existingCustomer && existingCustomer !== sessionCustomer) {
      console.error(
        JSON.stringify({
          event: event.type,
          status: "rejected",
          reason: "customer_mismatch",
          userId,
        }),
      )
      // Return 200 so Stripe doesn't retry endlessly for an event we've
      // intentionally chosen not to act on.
      return new Response("OK", { status: 200 })
    }

    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription?.id

    let periodEnd: string | null = null
    if (subscriptionId) {
      const sub = await stripe.subscriptions.retrieve(subscriptionId)
      periodEnd = new Date(sub.current_period_end * 1000).toISOString()
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        tier: "paid",
        stripe_customer_id: session.customer as string,
        stripe_subscription_id: subscriptionId ?? null,
        subscription_period_end: periodEnd,
      })
      .eq("id", userId)

    if (error) {
      console.error("[stripe-webhook] Failed to update profile:", error)
      return new Response("DB error", { status: 500 })
    }

    console.log(
      JSON.stringify({ event: event.type, userId, status: "tier_set_paid" }),
    )
  }

  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object as Stripe.Subscription
    const customerId =
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer.id

    const { error } = await supabase
      .from("profiles")
      .update({
        tier: "free",
        stripe_subscription_id: null,
        subscription_period_end: null,
      })
      .eq("stripe_customer_id", customerId)

    if (error) {
      console.error("[stripe-webhook] Failed to downgrade profile:", error)
      return new Response("DB error", { status: 500 })
    }

    console.log(
      JSON.stringify({
        event: event.type,
        customerId,
        status: "tier_set_free",
      }),
    )
  }

  return new Response("OK", { status: 200 })
})
