# Payments Integration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Stripe subscription payments (Free/Pro) so cloud sync and screenshots become paid features, making the project self-sustaining.

**Architecture:** Extension calls Supabase Edge Functions to create Stripe Checkout sessions. Stripe webhooks update the `tier` column in `profiles`. The extension reads tier on session restore and enforces limits client-side. No Realtime tier propagation — tier refreshes on every tab open via `restoreSession`.

**Tech Stack:** Stripe (hosted checkout), Supabase Edge Functions (Deno), Supabase Postgres (existing), TypeScript, React, Zustand

---

## File Structure

### New files
- `supabase/migrations/005_stripe.sql` — Stripe columns + RLS lockdown
- `supabase/functions/billing/index.ts` — Checkout session + billing portal creation
- `supabase/functions/stripe-webhook/index.ts` — Webhook handler
- `apps/extension/components/upgrade-prompt.tsx` — Reusable upgrade CTA component
- `apps/extension/lib/billing.ts` — Client-side billing helpers (openUpgradeTab, openBillingPortal, refreshTier)

### Modified files
- `packages/shared/src/constants.ts` — Add FREE_TIER_MAX_ITEMS
- `packages/shared/src/store.ts` — Add userTier, item limit gate, ActionResult type
- `packages/shared/src/storage.ts` — Add optional getUserTier() to StorageAdapter
- `packages/storage-supabase/src/adapter.ts` — Implement getUserTier()
- `packages/storage-supabase/src/mappers.ts` — Add tier to ProfileRow + rowToUserPreferences
- `apps/extension/lib/auth.ts` — Read tier on signIn/restoreSession/signOut
- `apps/extension/entrypoints/background.ts` — Tier-aware screenshot limit
- `apps/extension/components/popup-form.tsx` — Handle item limit, show upgrade prompt
- `apps/extension/components/settings-view.tsx` — Add Plan & Billing section
- `apps/extension/components/newtab-layout.tsx` — Pass userTier + billing props
- `apps/extension/entrypoints/newtab/main.tsx` — Read userTier, pass to layout

---

## Task 1: Database Migration — Stripe Columns + RLS Fix

**Files:**
- Create: `launchpad/supabase/migrations/005_stripe.sql`

This is the P0 security fix (RLS allows client to write `tier` today) combined with adding Stripe columns.

- [ ] **Step 1: Create migration file**

```sql
-- Migration: Stripe payment integration
-- Run via Supabase Dashboard > SQL Editor

-- ===========================================
-- Add Stripe columns to profiles
-- ===========================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS subscription_period_end TIMESTAMPTZ;

-- ===========================================
-- Fix RLS: prevent client from writing tier/stripe columns
-- The existing "Users can update own profile" policy allows
-- unrestricted UPDATE — a client could set tier='paid' directly.
-- Replace with a column-restricted policy.
-- ===========================================
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can update own non-billing profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND tier IS NOT DISTINCT FROM (SELECT tier FROM public.profiles WHERE id = auth.uid())
    AND stripe_customer_id IS NOT DISTINCT FROM (SELECT stripe_customer_id FROM public.profiles WHERE id = auth.uid())
    AND stripe_subscription_id IS NOT DISTINCT FROM (SELECT stripe_subscription_id FROM public.profiles WHERE id = auth.uid())
    AND subscription_period_end IS NOT DISTINCT FROM (SELECT subscription_period_end FROM public.profiles WHERE id = auth.uid())
  );
```

- [ ] **Step 2: Verify migration locally**

Run: `cd launchpad && cat supabase/migrations/005_stripe.sql`
Verify the SQL is valid and references correct table/column names.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/005_stripe.sql
git commit -m "feat(db): add stripe columns and fix RLS tier spoofing vulnerability"
```

---

## Task 2: Stripe Webhook Edge Function

**Files:**
- Create: `launchpad/supabase/functions/stripe-webhook/index.ts`

Handles Stripe webhook events. Uses service role key to update profiles. Only 2 events for v1: `checkout.session.completed` and `customer.subscription.deleted`.

- [ ] **Step 1: Create the Edge Function**

```typescript
// supabase/functions/stripe-webhook/index.ts
import Stripe from "https://esm.sh/stripe@14?target=deno"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-12-18.acacia" })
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
    console.error("[stripe-webhook] Signature verification failed:", (err as Error).message)
    return new Response("Invalid signature", { status: 400 })
  }

  console.log(JSON.stringify({ event: event.type, id: event.id }))

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session
    if (session.payment_status !== "paid") {
      console.log(JSON.stringify({ event: event.type, status: "skipped", reason: "not_paid" }))
      return new Response("OK", { status: 200 })
    }

    const userId = session.metadata?.supabase_user_id
    if (!userId) {
      console.error("[stripe-webhook] Missing supabase_user_id in metadata")
      return new Response("OK", { status: 200 })
    }

    const subscriptionId = typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id

    // Fetch subscription to get period end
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

    console.log(JSON.stringify({ event: event.type, userId, status: "tier_set_paid" }))
  }

  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object as Stripe.Subscription
    const customerId = typeof subscription.customer === "string"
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

    console.log(JSON.stringify({ event: event.type, customerId, status: "tier_set_free" }))
  }

  return new Response("OK", { status: 200 })
})
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/stripe-webhook/index.ts
git commit -m "feat(edge): add stripe webhook handler for checkout + subscription deletion"
```

---

## Task 3: Billing Edge Function

**Files:**
- Create: `launchpad/supabase/functions/billing/index.ts`

Combined function for checkout session creation and billing portal. Dispatches on `action` field in request body.

- [ ] **Step 1: Create the Edge Function**

```typescript
// supabase/functions/billing/index.ts
import Stripe from "https://esm.sh/stripe@14?target=deno"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-12-18.acacia" })
const MONTHLY_PRICE_ID = Deno.env.get("STRIPE_MONTHLY_PRICE_ID")!
const YEARLY_PRICE_ID = Deno.env.get("STRIPE_YEARLY_PRICE_ID")!
const SUCCESS_URL = Deno.env.get("BILLING_SUCCESS_URL") ?? "https://launchpad.app/payment/success"
const CANCEL_URL = Deno.env.get("BILLING_CANCEL_URL") ?? "https://launchpad.app/payment/cancel"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  // Verify JWT
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: req.headers.get("Authorization")! } } },
  )
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }

  const { action, interval } = await req.json()

  // Service role client for DB writes
  const adminClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  )

  if (action === "checkout") {
    // Look up or create Stripe customer
    const { data: profile } = await adminClient
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .single()

    let customerId = profile?.stripe_customer_id as string | null

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { supabase_user_id: user.id },
      })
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
      return new Response(JSON.stringify({ error: "No subscription found" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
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
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/billing/index.ts
git commit -m "feat(edge): add billing function for checkout + portal sessions"
```

---

## Task 4: Tier in Store + StorageAdapter

**Files:**
- Modify: `launchpad/packages/shared/src/constants.ts`
- Modify: `launchpad/packages/shared/src/storage.ts`
- Modify: `launchpad/packages/shared/src/store.ts`

- [ ] **Step 1: Add free tier item limit constant**

In `packages/shared/src/constants.ts`, add after `MAX_PINNED_SHORTCUTS`:

```typescript
export const FREE_TIER_MAX_ITEMS = 30
```

- [ ] **Step 2: Add optional getUserTier to StorageAdapter**

In `packages/shared/src/storage.ts`, add to the interface after `onChanged`:

```typescript
  // Tier (optional — only Supabase adapter implements this)
  getUserTier?(): Promise<"free" | "paid">
```

- [ ] **Step 3: Export ActionResult type and add userTier to LaunchpadState**

In `packages/shared/src/store.ts`:

Add the `ActionResult` type after the `SyncStatus` type definition:

```typescript
type ActionResult = { ok: true } | { ok: false; reason: "item_limit" }
```

Add `userTier` to the `LaunchpadState` interface (after `userAvatar?: string`):

```typescript
  userTier: "free" | "paid"
```

Change the `addItem` signature from `Promise<void>` to `Promise<ActionResult>`.

Add `userTier` to the `setAuthState` Pick type:

```typescript
  setAuthState(state: Partial<Pick<LaunchpadState, "authStatus" | "syncStatus" | "lastSyncedAt" | "userId" | "userEmail" | "userAvatar" | "userTier">>): void
```

- [ ] **Step 4: Implement userTier in store body**

In the store body (inside `createStore`), add initial value after `userAvatar`:

```typescript
    userTier: "free" as "free" | "paid",
```

Modify `hydrate()` to also fetch tier — add after the `Promise.all`:

```typescript
    async hydrate() {
      const [items, spaces, user, storageUsage] = await Promise.all([
        adapterRef.current.getItems(),
        adapterRef.current.getSpaces(),
        adapterRef.current.getUser(),
        adapterRef.current.getStorageUsage(),
      ])

      // Fetch tier if adapter supports it
      let userTier: "free" | "paid" = "free"
      if (adapterRef.current.getUserTier) {
        try {
          userTier = await adapterRef.current.getUserTier()
        } catch {
          // Default to free on error
        }
      }

      // Ensure Inbox exists — handles first-run and empty-adapter cases
      if (spaces.length === 0 || !spaces.some((s) => s.isInbox)) {
        // ... existing inbox creation code unchanged ...
      }
      set({ items, spaces, user, storageUsage, userTier })
    },
```

- [ ] **Step 5: Add item limit gate to addItem**

Replace the `addItem` method body. The key change is the limit check at the top and the return type:

```typescript
    async addItem(input): Promise<ActionResult> {
      if (locked.current) return { ok: true }
      const tier = get().userTier
      const limit = tier === "paid" ? Infinity : FREE_TIER_MAX_ITEMS
      if (get().items.length >= limit) {
        return { ok: false, reason: "item_limit" }
      }

      const now = Date.now()
      const item: Item = {
        id: crypto.randomUUID(),
        spaceId: input.spaceId,
        type: input.type,
        title: input.title,
        url: input.url,
        favicon: input.favicon,
        intent: input.intent,
        scheduledDate: input.scheduledDate,
        screenshotIds: input.screenshotIds,
        completed: false,
        sortOrder: get().items.length,
        createdAt: now,
        updatedAt: now,
      }
      const previousItems = get().items
      set({ items: [...previousItems, item] })
      await trackWrite(async () => {
        try {
          await adapterRef.current.upsertItem(item)
        } catch (err) {
          console.error("[Launchpad] Failed to save item:", err)
          set({ items: previousItems })
        }
      })
      return { ok: true }
    },
```

- [ ] **Step 6: Export ActionResult**

At the bottom of `store.ts`, add `ActionResult` to the export:

```typescript
export type { LaunchpadState, AddItemInput, AddSpaceInput, AuthStatus, SyncStatus, ActionResult }
```

Also add `FREE_TIER_MAX_ITEMS` to the shared package's `index.ts` exports if not already re-exported.

- [ ] **Step 7: Run tests**

Run: `cd launchpad && pnpm test`
Expected: Existing tests pass. The `addItem` return type change may cause type errors in tests — fix by awaiting and checking `.ok` if needed.

- [ ] **Step 8: Commit**

```bash
git add packages/shared/src/constants.ts packages/shared/src/storage.ts packages/shared/src/store.ts packages/shared/src/index.ts
git commit -m "feat(store): add userTier state, item limit gate, ActionResult type"
```

---

## Task 5: Supabase Adapter — getUserTier + Mapper Update

**Files:**
- Modify: `launchpad/packages/storage-supabase/src/mappers.ts`
- Modify: `launchpad/packages/storage-supabase/src/adapter.ts`

- [ ] **Step 1: Add tier to ProfileRow and mapper**

In `mappers.ts`, add `tier` to the `ProfileRow` interface:

```typescript
interface ProfileRow {
  id: string
  name: string | null
  theme: string
  provider: string
  tier: string
  created_at: string
  updated_at: string
}
```

No change needed to `rowToUserPreferences` — tier is not part of `UserPreferences`. It's read separately via `getUserTier()`.

- [ ] **Step 2: Implement getUserTier in adapter**

In `adapter.ts`, add after `getStorageUsage()`:

```typescript
  async getUserTier(): Promise<"free" | "paid"> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("tier")
      .eq("id", this.userId)
      .single()
    if (error || !data) return "free"
    return (data.tier === "paid" ? "paid" : "free")
  }
```

- [ ] **Step 3: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add packages/storage-supabase/src/mappers.ts packages/storage-supabase/src/adapter.ts
git commit -m "feat(supabase): implement getUserTier on adapter"
```

---

## Task 6: Auth — Tier Hydration on Sign-in / Restore / Sign-out

**Files:**
- Modify: `launchpad/apps/extension/lib/auth.ts`

- [ ] **Step 1: Add userTier to setAuthState calls**

In `signIn()`, after `state.swapAdapter(supabaseAdapter, supabaseScreenshots)` (line 131), the `setAuthState` call at line 133 already triggers `hydrate()` inside `swapAdapter`. The tier is fetched during hydrate via `getUserTier()` on the Supabase adapter. So the tier is already loaded by the time `setAuthState` runs.

No change needed in `signIn` — `swapAdapter` calls `hydrate()` which now reads tier.

In `signOut()`, add `userTier: "free"` to the `setAuthState` call:

```typescript
    state.setAuthState({
      authStatus: "signed_out",
      syncStatus: "idle",
      lastSyncedAt: undefined,
      userId: undefined,
      userEmail: undefined,
      userAvatar: undefined,
      userTier: "free",
    })
```

In `restoreSession()`, same — `swapAdapter` calls `hydrate()` which reads tier. No additional change needed.

- [ ] **Step 2: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add apps/extension/lib/auth.ts
git commit -m "feat(auth): reset userTier to free on sign-out"
```

---

## Task 7: Background Worker — Tier-Aware Screenshot Limit

**Files:**
- Modify: `launchpad/apps/extension/entrypoints/background.ts`

The three screenshot limit checks (CAPTURE_ONLY, UPLOAD_SCREENSHOT, handleRegionCapture) all use `SCREENSHOT_FREE_TIER_LIMIT` unconditionally. Fix: read the user's tier from the Supabase profiles table on each request (already has a Supabase client + session).

- [ ] **Step 1: Import paid tier limit**

At the top of `background.ts`, update the import:

```typescript
import { createLaunchpadStore, INBOX_SPACE, DEFAULT_USER, SCREENSHOT_FREE_TIER_LIMIT, SCREENSHOT_PAID_TIER_LIMIT } from "@launchpad/shared"
```

- [ ] **Step 2: Add getTierLimit helper**

Add after the imports, before `export default defineBackground`:

```typescript
/** Read user tier from Supabase and return the appropriate screenshot limit */
const getScreenshotLimit = async (
  supabase: ReturnType<typeof getSupabaseClient>,
  userId: string,
): Promise<number> => {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("tier")
      .eq("id", userId)
      .single()
    return data?.tier === "paid" ? SCREENSHOT_PAID_TIER_LIMIT : SCREENSHOT_FREE_TIER_LIMIT
  } catch {
    return SCREENSHOT_FREE_TIER_LIMIT
  }
}
```

- [ ] **Step 3: Update CAPTURE_ONLY handler**

Replace the limit check (around line 136-137):

```typescript
          const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)
          const limit = await getScreenshotLimit(supabase, session.user_id)
          const { count } = await ssStorage.getUsage()
          if (count >= limit) { sendResponse({ ok: false, error: "limit_reached" }); return }
```

- [ ] **Step 4: Update UPLOAD_SCREENSHOT handler**

Replace the limit check (around line 160-162):

```typescript
          const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)
          const limit = await getScreenshotLimit(supabase, session.user_id)
          const { count } = await ssStorage.getUsage()
          if (count >= limit) {
            sendResponse({ ok: false, error: "limit_reached" })
            return
          }
```

- [ ] **Step 5: Update handleRegionCapture**

Replace the limit check (around line 240-242):

```typescript
    const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)
    const limit = await getScreenshotLimit(supabase, session.user_id)
    const { count } = await ssStorage.getUsage()
    if (count >= limit) {
      await chrome.storage.local.set({ [PENDING_ERR_KEY]: "limit_reached" })
      chrome.action.setBadgeText({ text: `${limit}` })
      chrome.action.setBadgeBackgroundColor({ color: "#F59E0B" })
      setTimeout(() => chrome.action.setBadgeText({ text: "" }), 5000)
      return
    }
```

- [ ] **Step 6: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/extension/entrypoints/background.ts
git commit -m "fix(background): tier-aware screenshot limits — paid users get 500"
```

---

## Task 8: Client Billing Helpers

**Files:**
- Create: `launchpad/apps/extension/lib/billing.ts`

- [ ] **Step 1: Create billing.ts**

```typescript
import { getSupabaseClient } from "@launchpad/storage-supabase"
import { getStoredSession } from "./auth"
import type { LaunchpadState } from "@launchpad/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const openUpgradeTab = async (interval: "monthly" | "yearly"): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { data, error } = await supabase.functions.invoke("billing", {
    body: { action: "checkout", interval },
  })
  if (error || !data?.url) {
    console.error("[Launchpad] Failed to create checkout session:", error)
    return
  }

  chrome.tabs.create({ url: data.url })
}

export const openBillingPortal = async (): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { data, error } = await supabase.functions.invoke("billing", {
    body: { action: "portal" },
  })
  if (error || !data?.url) {
    console.error("[Launchpad] Failed to create billing portal session:", error)
    return
  }

  chrome.tabs.create({ url: data.url })
}

export const refreshTier = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })

  const { data } = await supabase
    .from("profiles")
    .select("tier")
    .eq("id", session.user_id)
    .single()

  const tier = data?.tier === "paid" ? "paid" : "free"
  store.getState().setAuthState({ userTier: tier as "free" | "paid" })
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/lib/billing.ts
git commit -m "feat(billing): add client helpers for checkout, portal, and tier refresh"
```

---

## Task 9: Upgrade Prompt Component

**Files:**
- Create: `launchpad/apps/extension/components/upgrade-prompt.tsx`

- [ ] **Step 1: Create the component**

```tsx
import { useState } from "react"
import { Sparkles } from "lucide-react"

interface UpgradePromptProps {
  reason: "item_limit" | "screenshot_limit"
  isSignedIn: boolean
  onUpgrade: (interval: "monthly" | "yearly") => void
  onSignIn: () => void
}

const MESSAGES: Record<UpgradePromptProps["reason"], { title: string; detail: string }> = {
  item_limit: {
    title: "Item limit reached",
    detail: "Free plan allows 30 items. Upgrade to Pro for unlimited items and cloud sync.",
  },
  screenshot_limit: {
    title: "Screenshot limit reached",
    detail: "Free plan allows 10 screenshots. Upgrade to Pro for 500 screenshots.",
  },
}

export const UpgradePrompt = ({ reason, isSignedIn, onUpgrade, onSignIn }: UpgradePromptProps) => {
  const [interval, setInterval] = useState<"monthly" | "yearly">("yearly")
  const { title, detail } = MESSAGES[reason]

  return (
    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles size={16} className="text-indigo-400" />
        <span className="text-sm font-semibold text-text">{title}</span>
      </div>
      <p className="text-xs text-text-secondary">{detail}</p>

      {isSignedIn ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInterval("yearly")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                interval === "yearly"
                  ? "bg-indigo-500 text-white"
                  : "bg-surface text-text-muted hover:text-text"
              }`}
            >
              $28/year ($2.33/mo)
            </button>
            <button
              type="button"
              onClick={() => setInterval("monthly")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                interval === "monthly"
                  ? "bg-indigo-500 text-white"
                  : "bg-surface text-text-muted hover:text-text"
              }`}
            >
              $3/month
            </button>
          </div>
          <button
            type="button"
            onClick={() => onUpgrade(interval)}
            className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 py-2 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
          >
            Upgrade to Pro
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 py-2 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
        >
          Sign in to upgrade
        </button>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/upgrade-prompt.tsx
git commit -m "feat(ui): add UpgradePrompt component for limit gates"
```

---

## Task 10: Popup Form — Handle Item Limit

**Files:**
- Modify: `launchpad/apps/extension/components/popup-form.tsx`

- [ ] **Step 1: Update PopupFormProps**

Add to `PopupFormProps` interface:

```typescript
  userTier?: "free" | "paid"
  onUpgrade?: (interval: "monthly" | "yearly") => void
```

Update `onSave` return type from `Promise<void>` to `Promise<{ ok: boolean; reason?: string }>`:

```typescript
  onSave: (input: AddItemInput) => Promise<{ ok: boolean; reason?: string }>
```

- [ ] **Step 2: Add upgrade prompt state and import**

Add import at top:

```typescript
import { UpgradePrompt } from "./upgrade-prompt"
```

Add state in the component after `uploadError`:

```typescript
  const [showUpgrade, setShowUpgrade] = useState<"item_limit" | null>(null)
```

- [ ] **Step 3: Update handleSubmit to check ActionResult**

After `await onSave(...)`, replace the direct call with:

```typescript
    const result = await onSave({
      type,
      title: title.trim(),
      spaceId,
      url: type === "link" ? tab?.url : undefined,
      favicon: type === "link" ? tab?.favIconUrl : undefined,
      intent: intent.trim() || undefined,
      scheduledDate,
      screenshotIds: uploadedIds.length > 0 ? uploadedIds : undefined,
    })

    if (!result.ok && result.reason === "item_limit") {
      setSaving(false)
      setShowUpgrade("item_limit")
      return
    }
```

- [ ] **Step 4: Add upgrade prompt to JSX**

Before the Save button, add:

```tsx
      {showUpgrade && (
        <UpgradePrompt
          reason={showUpgrade}
          isSignedIn={authStatus === "signed_in"}
          onUpgrade={(interval) => onUpgrade?.(interval)}
          onSignIn={() => onSignIn?.()}
        />
      )}
```

- [ ] **Step 5: Also add upgrade CTA to screenshot limit error**

Replace the `captureErrorLocal === "limit_reached"` block:

```tsx
      {captureErrorLocal === "limit_reached" && (
        <UpgradePrompt
          reason="screenshot_limit"
          isSignedIn={authStatus === "signed_in"}
          onUpgrade={(interval) => onUpgrade?.(interval)}
          onSignIn={() => onSignIn?.()}
        />
      )}
```

And update the general error block to exclude `limit_reached` since it's now handled by UpgradePrompt:

```tsx
      {captureErrorLocal && captureErrorLocal !== "limit_reached" && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {captureErrorLocal === "auth_required" && "Sign in required to capture screenshots."}
          {captureErrorLocal !== "auth_required" && captureErrorLocal}
        </div>
      )}
```

- [ ] **Step 6: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: May show type errors in popup/main.tsx where `onSave` is wired — will fix in Task 12.

- [ ] **Step 7: Commit**

```bash
git add apps/extension/components/popup-form.tsx
git commit -m "feat(popup): show upgrade prompt when item or screenshot limit hit"
```

---

## Task 11: Settings View — Plan & Billing Section

**Files:**
- Modify: `launchpad/apps/extension/components/settings-view.tsx`

- [ ] **Step 1: Update props**

Add to `SettingsViewProps`:

```typescript
  userTier: "free" | "paid"
  itemCount: number
  onUpgrade: (interval: "monthly" | "yearly") => void
  onManageBilling: () => void
  onRefreshTier: () => void
```

Add import:

```typescript
import { CreditCard, RefreshCw } from "lucide-react"
```

(RefreshCw is already imported — just add CreditCard)

- [ ] **Step 2: Add Plan & Billing section after Account section**

Insert between the Account and Appearance sections:

```tsx
        {/* Plan & Billing */}
        {authStatus === "signed_in" && (
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
              <CreditCard size={14} />
              Plan & Billing
            </h2>

            {userTier === "paid" ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-400">Pro</span>
                  <span className="text-sm text-text-secondary">Your plan</span>
                </div>
                <button
                  onClick={onManageBilling}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-elevated hover:text-text-secondary"
                >
                  <CreditCard size={14} />
                  Manage subscription
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-text-muted">Free</span>
                  <span className="text-sm text-text-secondary">Your plan</span>
                </div>
                <p className="text-xs text-text-muted">
                  {itemCount} of 30 items used
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => onUpgrade("yearly")}
                    className="rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-2 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
                  >
                    Upgrade — $28/year
                  </button>
                  <button
                    onClick={() => onUpgrade("monthly")}
                    className="rounded-lg border border-border px-4 py-2 text-sm text-text-muted transition-colors hover:border-accent hover:text-text"
                  >
                    $3/mo
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={onRefreshTier}
              className="mt-3 flex items-center gap-1.5 text-xs text-text-muted hover:text-text-secondary transition-colors"
            >
              <RefreshCw size={12} />
              Refresh subscription status
            </button>
          </section>
        )}
```

- [ ] **Step 3: Commit**

```bash
git add apps/extension/components/settings-view.tsx
git commit -m "feat(settings): add Plan & Billing section with upgrade CTAs"
```

---

## Task 12: Wire Everything — Newtab Layout + Main

**Files:**
- Modify: `launchpad/apps/extension/components/newtab-layout.tsx`
- Modify: `launchpad/apps/extension/entrypoints/newtab/main.tsx`
- Modify: `launchpad/apps/extension/entrypoints/popup/main.tsx`

- [ ] **Step 1: Update NewtabLayoutProps**

Add to `NewtabLayoutProps`:

```typescript
  userTier: "free" | "paid"
  itemCount: number
  onUpgrade: (interval: "monthly" | "yearly") => void
  onManageBilling: () => void
  onRefreshTier: () => void
```

- [ ] **Step 2: Pass new props to SettingsView**

In `NewtabLayout`, destructure the new props and pass them to `SettingsView`:

```tsx
            <SettingsView
              userName={userName}
              userTheme={userTheme}
              authStatus={authStatus}
              syncStatus={syncStatus}
              lastSyncedAt={lastSyncedAt}
              userEmail={userEmail}
              userAvatar={userAvatar}
              onSignIn={onSignIn}
              onSignOut={onSignOut}
              onSetUser={onSetUser}
              userTier={userTier}
              itemCount={itemCount}
              onUpgrade={onUpgrade}
              onManageBilling={onManageBilling}
              onRefreshTier={onRefreshTier}
            />
```

- [ ] **Step 3: Update newtab/main.tsx**

Add imports:

```typescript
import { openUpgradeTab, openBillingPortal, refreshTier } from "../../lib/billing"
```

Add store selectors:

```typescript
  const userTier = useStore(store, (s) => s.userTier)
```

Add handlers:

```typescript
  const handleUpgrade = (interval: "monthly" | "yearly") => openUpgradeTab(interval)
  const handleManageBilling = () => openBillingPortal()
  const handleRefreshTier = () => refreshTier(store)
```

Pass to `NewtabLayout`:

```tsx
          <NewtabLayout
            // ... existing props ...
            userTier={userTier}
            itemCount={items.length}
            onUpgrade={handleUpgrade}
            onManageBilling={handleManageBilling}
            onRefreshTier={handleRefreshTier}
          />
```

- [ ] **Step 4: Update popup/main.tsx**

The popup's `onSave` callback needs to handle the new `ActionResult` return type. Read `popup/main.tsx` and update the `onSave` prop passed to `PopupForm` to return the result from `store.getState().addItem(input)` instead of `void`.

Also pass `onUpgrade` and `userTier` to `PopupForm`.

- [ ] **Step 5: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS — all types should align now.

- [ ] **Step 6: Run tests**

Run: `cd launchpad && pnpm test`
Expected: PASS — fix any test failures from the `addItem` return type change.

- [ ] **Step 7: Commit**

```bash
git add apps/extension/components/newtab-layout.tsx apps/extension/entrypoints/newtab/main.tsx apps/extension/entrypoints/popup/main.tsx
git commit -m "feat: wire billing helpers through newtab layout and popup"
```

---

## Task 13: Fix Existing Tests for ActionResult

**Files:**
- Modify: `launchpad/packages/shared/tests/store.test.ts`

- [ ] **Step 1: Update test assertions**

Any test that calls `store.getState().addItem(...)` now returns `ActionResult`. Update assertions:

```typescript
  it("adds an item", async () => {
    const result = await store.getState().addItem({
      type: "task",
      title: "Test item",
      spaceId: store.getState().spaces[0].id,
    })
    expect(result).toEqual({ ok: true })
    expect(store.getState().items).toHaveLength(1)
  })
```

Add a new test for the item limit:

```typescript
  it("rejects addItem when free tier limit reached", async () => {
    // Add 30 items (FREE_TIER_MAX_ITEMS)
    for (let i = 0; i < 30; i++) {
      await store.getState().addItem({
        type: "task",
        title: `Item ${i}`,
        spaceId: store.getState().spaces[0].id,
      })
    }
    expect(store.getState().items).toHaveLength(30)

    // 31st should be rejected
    const result = await store.getState().addItem({
      type: "task",
      title: "Over limit",
      spaceId: store.getState().spaces[0].id,
    })
    expect(result).toEqual({ ok: false, reason: "item_limit" })
    expect(store.getState().items).toHaveLength(30)
  })
```

- [ ] **Step 2: Run tests**

Run: `cd launchpad && pnpm test`
Expected: All PASS

- [ ] **Step 3: Commit**

```bash
git add packages/shared/tests/store.test.ts
git commit -m "test: update store tests for ActionResult + add item limit test"
```

---

## Task 14: End-to-End Verification

- [ ] **Step 1: Run full test suite**

Run: `cd launchpad && pnpm test`
Expected: All PASS

- [ ] **Step 2: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All PASS

- [ ] **Step 3: Run lint**

Run: `cd launchpad && pnpm lint`
Expected: No errors

- [ ] **Step 4: Build**

Run: `cd launchpad && pnpm build`
Expected: Successful build

- [ ] **Step 5: Manual smoke test**

Start dev server: `cd launchpad && pnpm dev`

Verify in browser:
1. New tab page loads correctly
2. Can add items up to 30 — 31st shows upgrade prompt
3. Settings view shows Plan & Billing section when signed in
4. Screenshot capture still works for signed-in users
5. Free tier limits display correctly

- [ ] **Step 6: Final commit if any fixes needed**
