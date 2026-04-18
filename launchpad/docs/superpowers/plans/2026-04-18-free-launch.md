# Free-Only Launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the extension to the Chrome Web Store as a free product with optional Google sign-in for Supabase cloud sync. No paid tier, no Stripe, no billing.

**Architecture:** Keep the existing tier infrastructure intact (`profiles.tier` column, `userTier` state) but raise all free-tier limits and hide payment UI. This preserves the ability to reintroduce Pro later with minimal changes. Item limits differentiate by auth status (local: 100, signed-in: 500) rather than payment tier.

**Tech Stack:** TypeScript, React 18, Zustand, WXT, Supabase (Postgres + Auth), Tailwind CSS 4

---

### Task 1: Raise limits in shared constants

**Files:**
- Modify: `packages/shared/src/constants.ts`
- Modify: `packages/shared/src/screenshot.ts`

- [ ] **Step 1: Update item limit constants**

In `packages/shared/src/constants.ts`, replace the single `FREE_TIER_MAX_ITEMS` with two auth-aware constants:

```ts
// Old:
export const FREE_TIER_MAX_ITEMS = 30

// New:
export const LOCAL_MAX_ITEMS = 100   // chrome.storage.sync safe (100KB / ~500 bytes per item, 50% headroom)
export const SYNCED_MAX_ITEMS = 500  // Supabase — generous for free, leaves room for Pro later
```

- [ ] **Step 2: Update screenshot limit constants**

In `packages/shared/src/screenshot.ts`, replace the tiered limits with auth-aware limits:

```ts
// Old:
export const SCREENSHOT_FREE_TIER_LIMIT = 10
export const SCREENSHOT_PAID_TIER_LIMIT = 500

// New:
export const LOCAL_SCREENSHOT_LIMIT = 10    // chrome.storage.local cap for non-signed-in users
export const SYNCED_SCREENSHOT_LIMIT = 30   // Supabase storage — ~6MB/user at 200KB avg
```

- [ ] **Step 3: Fix all import references**

Search the codebase for every import of `FREE_TIER_MAX_ITEMS`, `SCREENSHOT_FREE_TIER_LIMIT`, and `SCREENSHOT_PAID_TIER_LIMIT`. Update each to use the new constant names. Key files:

- `packages/shared/src/store.ts` — imports `FREE_TIER_MAX_ITEMS`
- `apps/extension/entrypoints/background.ts` — imports screenshot tier limits
- `apps/extension/components/settings-view.tsx` — references "30 items" in UI text
- `apps/extension/components/upgrade-prompt.tsx` — references "30 items" and "500 screenshots" in UI text (this file is deleted in Task 3, but fix imports first to keep builds green)

Run: `pnpm typecheck` — must pass.

- [ ] **Step 4: Commit**

```
feat(shared): raise free-tier limits for free-only launch

LOCAL_MAX_ITEMS=100 (chrome.storage.sync safe),
SYNCED_MAX_ITEMS=500 (Supabase signed-in users),
LOCAL_SCREENSHOT_LIMIT=10, SYNCED_SCREENSHOT_LIMIT=30.
```

---

### Task 2: Update store logic — auth-based limits

**Files:**
- Modify: `packages/shared/src/store.ts`

- [ ] **Step 1: Update addItem limit check**

In `packages/shared/src/store.ts`, find the `addItem` method (around line 155). Replace the tier-based limit with an auth-based limit:

```ts
// Old (line 157-160):
const tier = get().userTier
const limit = tier === "paid" ? Infinity : FREE_TIER_MAX_ITEMS
if (get().items.length >= limit) {
  return { ok: false, reason: "item_limit" }
}

// New:
const limit = get().authStatus === "signed_in" ? SYNCED_MAX_ITEMS : LOCAL_MAX_ITEMS
if (get().items.length >= limit) {
  return { ok: false, reason: "item_limit" }
}
```

Update the import at the top of the file — replace `FREE_TIER_MAX_ITEMS` with `LOCAL_MAX_ITEMS, SYNCED_MAX_ITEMS`.

- [ ] **Step 2: Run typecheck**

Run: `pnpm typecheck`
Expected: PASS (no other file references the old tier check pattern in the store)

- [ ] **Step 3: Run tests**

Run: `pnpm test`
If there are tests covering `addItem` with tier logic, update them to test auth-based limits instead:
- Items at count 99 + `authStatus: "signed_out"` → should succeed
- Items at count 100 + `authStatus: "signed_out"` → should return `item_limit`
- Items at count 499 + `authStatus: "signed_in"` → should succeed
- Items at count 500 + `authStatus: "signed_in"` → should return `item_limit`

- [ ] **Step 4: Commit**

```
refactor(store): gate item limits on auth status instead of tier

Signed-in users (Supabase) get 500 items; local-only users get 100.
Preserves tier field for future Pro reintroduction.
```

---

### Task 3: Add Supabase migration — raise server-side limit

**Files:**
- Create: `supabase/migrations/010_free_launch_limits.sql`

- [ ] **Step 1: Write the migration**

The current `enforce_free_tier_item_limit()` trigger (from migrations 007+009) hardcodes `item_count >= 30`. Replace it with 500 to match the new `SYNCED_MAX_ITEMS`:

```sql
-- Migration: Raise server-side item limit for free-only launch
--
-- The free-tier item limit moves from 30 to 500. Signed-in users get
-- Supabase sync with 500 items; local-only users are capped at 100
-- client-side by chrome.storage.sync capacity.
--
-- The trigger still checks profiles.tier so when Pro is reintroduced,
-- paid users bypass the limit automatically.

CREATE OR REPLACE FUNCTION public.enforce_free_tier_item_limit()
RETURNS TRIGGER AS $$
DECLARE
  current_tier TEXT;
  item_count INT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text));

  SELECT tier INTO current_tier
    FROM public.profiles
    WHERE id = NEW.user_id;

  IF current_tier IS NULL THEN
    RAISE EXCEPTION 'Profile not found for user %', NEW.user_id;
  END IF;

  IF current_tier = 'paid' THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO item_count
    FROM public.items
    WHERE user_id = NEW.user_id;

  IF item_count >= 500 THEN
    RAISE EXCEPTION 'item_limit_reached'
      USING HINT = 'Free plan allows up to 500 items.',
            ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
```

- [ ] **Step 2: Test locally**

```bash
pnpm supabase:reset   # applies all migrations from scratch
```

Then verify in Supabase Studio SQL editor:

```sql
-- Should show the updated function source with "500"
SELECT prosrc FROM pg_proc WHERE proname = 'enforce_free_tier_item_limit';
```

- [ ] **Step 3: Commit**

```
feat(db): raise server-side item limit from 30 to 500

Free-only launch — all signed-in users get 500 items.
Trigger still checks profiles.tier for future Pro reintroduction.
```

---

### Task 4: Hide Pro/upgrade UI in extension

**Files:**
- Modify: `apps/extension/components/home-top-bar.tsx`
- Modify: `apps/extension/components/sidebar.tsx`
- Modify: `apps/extension/components/popup-form.tsx`
- Modify: `apps/extension/components/settings-view.tsx`
- Modify: `apps/extension/components/sign-in-cta.tsx`
- Modify: `apps/extension/components/newtab-layout.tsx`

**Approach:** Comment out or remove Pro-related UI blocks. Do NOT delete files that might be re-enabled for Pro later — just remove the rendered JSX. Leave the component files in place so git diff is clear about what was removed.

- [ ] **Step 1: home-top-bar.tsx — remove "Go Pro" button and Pro badge**

Find the block around lines 25-37 that renders "Go Pro" when `signed_in && userTier === "free"` and the Pro badge when `userTier === "paid"`. Remove both blocks. Keep the rest of the top bar intact.

- [ ] **Step 2: sidebar.tsx — remove "Upgrade to Pro" button**

Find the block around lines 101-109 that renders "Upgrade to Pro" in the sidebar. Remove the block.

- [ ] **Step 3: popup-form.tsx — remove upgrade prompt and Go Pro button**

Remove:
- `showUpgrade` state and its setter (~line 95)
- The `item_limit` → `setShowUpgrade` handler (~line 270-274). Replace with a simple toast/message: "Item limit reached (100 for local, 500 with sign-in)."
- The Pro badge / "Go Pro" button block (~lines 323-339)
- Both `<UpgradePrompt>` renders (~lines 441, 454-458)

The `addItem` still returns `{ ok: false, reason: "item_limit" }` — just handle it with an inline message instead of the upgrade modal.

- [ ] **Step 4: settings-view.tsx — remove Plan & Billing section**

Remove the entire plan section (~lines 187-233) that shows:
- "X of 30 items used"
- "Upgrade — $28/year" / "$3/mo" buttons
- "Manage subscription" for paid users
- "Refresh subscription status" button

Replace with a simple usage indicator (optional):
```tsx
<div className="text-sm text-text-muted">
  {items.length} items saved
</div>
```

- [ ] **Step 5: sign-in-cta.tsx — remove tier-based conditional**

Remove the `userTier === "paid"` branch (~line 62). Keep the sign-in CTA itself — sign-in is still available for Supabase sync.

- [ ] **Step 6: newtab-layout.tsx — remove onUpgrade prop threading**

Remove `onUpgrade` prop from the component and all its children. Keep `userTier` if any component still reads it for non-payment purposes. If nothing reads `userTier` after the above changes, remove it from props too.

- [ ] **Step 7: Run typecheck + dev server**

```bash
pnpm typecheck
pnpm dev
```

Open the extension in Chrome, verify:
- No "Go Pro" button anywhere
- No "Upgrade" buttons
- Settings page has no Plan & Billing section
- Sign-in still works (if Supabase local is running)
- Saving items works up to the limit

- [ ] **Step 8: Commit**

```
feat(extension): hide Pro/upgrade UI for free-only launch

All "Go Pro", "Upgrade to Pro", and Plan & Billing sections removed
from the UI. Sign-in and Supabase sync remain available.
Code is commented/removed, not deleted, for easy Pro reintroduction.
```

---

### Task 5: Clean up billing imports in entrypoints

**Files:**
- Modify: `apps/extension/entrypoints/newtab/main.tsx`
- Modify: `apps/extension/entrypoints/popup/main.tsx`
- Modify: `apps/extension/entrypoints/options/main.tsx`
- Modify: `apps/extension/lib/billing.ts`

- [ ] **Step 1: Remove billing imports and handlers from all three entrypoints**

In each of `newtab/main.tsx`, `popup/main.tsx`, `options/main.tsx`:
- Remove imports of `openUpgradeTab`, `openBillingPortal` from `../../lib/billing`
- Remove `handleUpgrade` function definitions
- Remove `onUpgrade={handleUpgrade}` props from rendered components
- Keep `refreshTier` import if it's used for auth state refresh; otherwise remove it too

- [ ] **Step 2: Simplify billing.ts**

`apps/extension/lib/billing.ts` — keep the file but gut the Stripe-specific functions:
- Remove `ALLOWED_BILLING_ORIGINS` constant
- Remove `openUpgradeTab()` function
- Remove `openBillingPortal()` function  
- Keep `refreshTier()` — it re-reads `profiles.tier` which is still useful for auth state
- Remove `dev_mock_upgrade` RPC call

If only `refreshTier` remains, consider inlining it into the auth flow and deleting `billing.ts` entirely.

- [ ] **Step 3: Run typecheck + build**

```bash
pnpm typecheck
pnpm --filter @tabgrove/extension build
```

Both must pass.

- [ ] **Step 4: Commit**

```
refactor(extension): remove Stripe billing code for free-only launch

openUpgradeTab, openBillingPortal, ALLOWED_BILLING_ORIGINS removed.
refreshTier retained for auth state management.
```

---

### Task 6: Update landing page — remove Pro pricing

**Files:**
- Modify: `apps/web/app/page.tsx`

- [ ] **Step 1: Replace Pricing section**

Find the `Pricing` component (~lines 669-717) which renders Free vs Pro cards side by side. Replace with a single card showing all features as free:

```tsx
const Pricing = () => (
  <section className="mx-auto max-w-3xl space-y-8">
    <motion.div initial="hidden" whileInView="visible" viewport={viewport} variants={fadeUp}>
      <SectionHeader
        eyebrow="Pricing"
        title="Free. No catch."
        blurb="Everything included. Sign in with Google for cloud sync across devices."
      />
    </motion.div>

    <motion.div
      className="mx-auto max-w-md"
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={fadeUp}
    >
      <div className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-7">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-text-muted">Free</p>
          <p className="mt-3 font-display text-4xl font-bold">
            $0<span className="ml-1 text-base font-normal text-text-muted">forever</span>
          </p>
          <p className="mt-3 text-sm text-text-secondary">Everything you need</p>
        </div>
        <ul className="space-y-2.5 text-sm">
          {[
            "Up to 500 items (with sign-in)",
            "Up to 20 spaces",
            "30 screenshots",
            "Light + dark themes",
            "⌘+Shift+S quick capture",
            "Cloud sync (sign in with Google)",
          ].map((b) => (
            <li key={b} className="flex items-start gap-2.5">
              <Check />
              <span className="text-text-secondary">{b}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  </section>
)
```

Remove the `PlanCard` component entirely — it's no longer used.

- [ ] **Step 2: Remove Pro references in feature sections**

Search `page.tsx` for "Pro" copy:
- ~line 160: "✦ Pro" pill/tag in bento features → remove or change to just the feature name
- ~line 389: similar Pro reference → remove
- ~line 558: "Pro adds cross-device sync. Sign in once." → change to "Sign in with Google for cross-device sync."

- [ ] **Step 3: Update FAQ entries**

In the `FaqTeaser` section (~lines 796-833), update:
- "Can I cancel Pro anytime?" → remove this FAQ item entirely
- "What happens when I uninstall?" → keep, but remove "If you signed in for Pro sync" → change to "If you signed in for sync"
- Any other Pro/payment references in FAQ answers

- [ ] **Step 4: Run build**

```bash
pnpm --filter @tabgrove/web build
```

- [ ] **Step 5: Commit**

```
feat(web): replace Pro pricing with single free tier

Landing now shows one pricing card: "Free. No catch." with all features.
Pro/payment references removed from features and FAQ sections.
```

---

### Task 7: Update privacy policy — remove Stripe

**Files:**
- Modify: `apps/web/app/privacy/page.tsx`

- [ ] **Step 1: Remove Stripe references**

In `apps/web/app/privacy/page.tsx`:
1. "Data Tabgrove collects" section — remove "Stripe customer ID if you upgrade to Pro" (~line 48). Change to "subscription tier" only.
2. "Legal basis" section — remove "processing payments" from Contract basis (~line 67)
3. "Subprocessors" section — remove the entire Stripe `<li>` block (~lines 117-118)
4. "How long we keep your data" section — remove the Stripe billing retention clause (~line 158)

- [ ] **Step 2: Update "Last updated" date**

Change the date in the header to `2026-04-18`.

- [ ] **Step 3: Run build**

```bash
pnpm --filter @tabgrove/web build
```

Grep the output for "Stripe" — should return no matches:
```bash
grep -ri "stripe" apps/web/out/ || echo "clean"
```

- [ ] **Step 4: Commit**

```
docs(privacy): remove Stripe references for free-only launch

No payment processing = no Stripe subprocessor. Updated data
collection, legal basis, and retention sections accordingly.
```

---

### Task 8: Update support page and terms

**Files:**
- Modify: `apps/web/app/support/page.tsx`
- Modify: `apps/web/app/terms/page.tsx`

- [ ] **Step 1: Update support FAQ**

In `apps/web/app/support/page.tsx`, update the "Pro & billing" section:
- Rename section to "Sync & storage" or similar
- Remove "How do I upgrade?" FAQ (references Stripe Checkout)
- Remove "How do I cancel?" FAQ (references Stripe billing portal)
- Keep "What does Pro include?" but reframe as "What does sign-in add?" — answer: "Cloud sync across devices, 500 items instead of 100, 30 screenshots."
- Keep "What happens to my items if I downgrade?" but reframe: "What happens if I sign out?" — answer: local data stays, cloud data retained for if you sign back in

- [ ] **Step 2: Update Terms of Service**

In `apps/web/app/terms/page.tsx`:
- Section 4 (Free and Pro plans): Rewrite to describe only the free tier with sign-in optional. Remove Pro pricing ($3/mo, $28/year).
- Section 5 (Billing): Remove entirely or replace with a brief note: "Tabgrove is currently free. If a paid tier is introduced in the future, billing terms will be added here and communicated via the extension."
- Section 6 (Refunds): Remove (no payments = no refunds). Renumber remaining sections.

- [ ] **Step 3: Build + verify**

```bash
pnpm --filter @tabgrove/web build
grep -ri "stripe\|\$3\|\$28\|upgrade.*pro" apps/web/out/ || echo "clean"
```

- [ ] **Step 4: Commit**

```
docs(web): update support FAQ and terms for free-only launch

Removed billing/upgrade FAQs, reframed Pro as "sign-in sync".
Terms updated: removed billing section, simplified plan description.
```

---

### Task 9: Final build verification

**Files:** None (verification only)

- [ ] **Step 1: Full typecheck**

```bash
pnpm typecheck
```

- [ ] **Step 2: Full lint**

```bash
pnpm lint
```

- [ ] **Step 3: Extension production build**

```bash
pnpm --filter @tabgrove/extension build
```

- [ ] **Step 4: Web production build**

```bash
pnpm --filter @tabgrove/web build
```

- [ ] **Step 5: Grep for stale Pro/Stripe/upgrade references in extension bundle**

```bash
grep -ri "go.pro\|upgrade.*pro\|\\\$3\|\\\$28\|stripe\|PAID_TIER" apps/extension/.output/ || echo "clean"
```

Must print `clean`.

- [ ] **Step 6: Grep for stale references in web bundle**

```bash
grep -ri "stripe\|\\\$3/mo\|\\\$28/yr\|upgrade.*pro" apps/web/out/ || echo "clean"
```

Must print `clean`.

- [ ] **Step 7: Run tests**

```bash
pnpm test
```

Fix any test failures caused by renamed constants or removed tier logic.

- [ ] **Step 8: Commit any test fixes**

```
fix(test): update tests for free-only launch limit changes
```

---

## Post-plan: NOT in scope

These are explicitly deferred — do not implement:
- Stripe edge functions are NOT deleted, just not deployed to production
- `profiles.tier` column and `userTier` state field remain — just always `"free"` for now
- `upgrade-prompt.tsx` component can be deleted or kept dormant — implementer's choice
- Landing page `/payment/success` and `/payment/cancel` pages stay (they're static HTML, harm nothing)
- Supabase production project creation is a separate task (external dashboard, not code)
- CWS listing preparation is a separate task
