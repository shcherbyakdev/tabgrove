// Pin to exact versions. Floating majors (`stripe@14`, `@supabase/supabase-js@2`)
// let esm.sh resolve to the latest patch and silently introduce supply-chain
// changes between deploys. Bump these deliberately.
import Stripe from "https://esm.sh/stripe@17.5.0?target=deno"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.46.1"

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  apiVersion: "2024-12-18.acacia",
})
const MONTHLY_PRICE_ID = Deno.env.get("STRIPE_MONTHLY_PRICE_ID")!
const YEARLY_PRICE_ID = Deno.env.get("STRIPE_YEARLY_PRICE_ID")!
// TODO(launch): do not deploy until tabgrove.app resolves — unresolved redirects silently swallow successful Stripe sessions.
const SUCCESS_URL =
  Deno.env.get("BILLING_SUCCESS_URL") ??
  "https://tabgrove.app/payment/success"
const CANCEL_URL =
  Deno.env.get("BILLING_CANCEL_URL") ??
  "https://tabgrove.app/payment/cancel"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  // Verify JWT
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: {
        headers: { Authorization: req.headers.get("Authorization")! },
      },
    },
  )
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  // Parse body — return clean 400 on invalid JSON instead of an unhandled 500
  let body: { action?: string; interval?: string }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }
  const { action, interval } = body

  // Service role client for DB writes
  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )

  if (action === "checkout") {
    // Look up existing subscription status to prevent duplicate checkouts
    const { data: profile } = await adminClient
      .from("profiles")
      .select("stripe_customer_id, stripe_subscription_id, tier")
      .eq("id", user.id)
      .single()

    // If user already has an active subscription, don't create a second one
    if (profile?.stripe_subscription_id) {
      try {
        const existingSub = await stripe.subscriptions.retrieve(
          profile.stripe_subscription_id as string,
        )
        if (["active", "trialing", "past_due"].includes(existingSub.status)) {
          // Redirect to portal instead of creating a duplicate
          const portalSession = await stripe.billingPortal.sessions.create({
            customer: profile.stripe_customer_id as string,
          })
          return new Response(JSON.stringify({ url: portalSession.url }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          })
        }
      } catch (err) {
        console.error("[billing] Failed to retrieve existing subscription:", err)
        // Fall through and create a new checkout session
      }
    }

    let customerId = profile?.stripe_customer_id as string | null

    if (!customerId) {
      // Idempotency key prevents duplicate customers on concurrent requests
      // (e.g., rapid double-click on upgrade button)
      const customer = await stripe.customers.create(
        {
          email: user.email,
          metadata: { supabase_user_id: user.id },
        },
        { idempotencyKey: `customer:${user.id}` },
      )
      customerId = customer.id

      await adminClient
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", user.id)
    }

    const priceId = interval === "yearly" ? YEARLY_PRICE_ID : MONTHLY_PRICE_ID

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: SUCCESS_URL,
      cancel_url: CANCEL_URL,
      metadata: { supabase_user_id: user.id },
      allow_promotion_codes: true,
    })

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  if (action === "portal") {
    const { data: profile } = await adminClient
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .single()

    const customerId = profile?.stripe_customer_id as string | null
    if (!customerId) {
      return new Response(
        JSON.stringify({ error: "No subscription found" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      )
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
    })

    return new Response(JSON.stringify({ url: portalSession.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  return new Response(JSON.stringify({ error: "Unknown action" }), {
    status: 400,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })
})
