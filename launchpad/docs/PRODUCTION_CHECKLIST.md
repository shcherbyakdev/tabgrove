# Production Shipping Checklist

Everything that must happen before the Free/Pro payments system can take real money.

---

## 1. Stripe Setup (Required)

### 1.1 Create Stripe products

In the Stripe Dashboard (Live mode, not Test):

- Create **one product**: "Launchpad Pro"
- Add **two recurring prices**:
  - Monthly: **$3.00 / month**, interval = `month`
  - Yearly: **$28.00 / year**, interval = `year`
- Note the price IDs (`price_...`) — you'll need them in 1.3

### 1.2 Configure the Stripe Customer Portal

Dashboard → Settings → Billing → Customer portal:
- Enable
- Allow customers to **cancel subscriptions** (immediately or at period end — your call)
- Allow switching between monthly and yearly
- Leave payment-method updates enabled
- Save

### 1.3 Register the webhook

Dashboard → Developers → Webhooks → Add endpoint:
- URL: `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/functions/v1/stripe-webhook`
- Events to listen for (v1 minimum):
  - `checkout.session.completed`
  - `customer.subscription.deleted`
- Note the webhook signing secret (`whsec_...`)

> **Post-launch TODO**: Add `invoice.payment_failed` and `customer.subscription.updated` handling so lapsed subscriptions downgrade automatically. Currently `tier='paid'` stays sticky until explicit cancellation.

### 1.4 (Optional) Founding Member coupon

Dashboard → Products → Coupons:
- Create `FOUNDING` — 33% off, forever, max redemptions = 100, applies to the yearly price
- `allow_promotion_codes: true` is already set on the checkout session, so customers can enter the code at checkout

---

## 2. Supabase Production Project

### 2.1 Create/prepare the hosted project

If not already created: `supabase.com` → New project. Note the project URL, anon key, and service role key.

### 2.2 Run migrations in order

```bash
supabase db push
```

This applies `migrations/001..005,007,008,009` in order. Verify in SQL editor:
```sql
SELECT * FROM supabase_migrations.schema_migrations ORDER BY version;
```
You should see `001, 002, 003, 004, 005, 007, 008, 009`. **You must NOT see `006`** — that's the dev-only mock.

> Run `bash scripts/check-dev-migrations.sh` before each deploy. It fails the
> build if `supabase/dev-migrations/*.sql` is present in a production context
> (CI with `SUPABASE_PROJECT_ID`, or `DEPLOY_ENV=production`).

### 2.3 Verify the dev mock is NOT deployed

```sql
-- Should return NO rows (the guard marker must not exist in prod)
SELECT * FROM public.__dev_mode_enabled;

-- Should also error: "function public.dev_mock_upgrade(text) does not exist"
-- because 006 was in supabase/dev-migrations/, not supabase/migrations/
SELECT public.dev_mock_upgrade('paid');
```

If either returns anything other than the expected error, **stop** — the dev migration leaked to prod and needs manual removal.

### 2.4 Disable project auto-pause

Hosted Supabase free-tier projects pause after 1 week of inactivity. Dashboard → Project Settings → General → turn off auto-pause before launch. Otherwise your first real user hits a 30–60 s cold start.

### 2.5 Add Supabase Edge Function secrets

```bash
supabase secrets set STRIPE_SECRET_KEY=sk_live_...
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
supabase secrets set STRIPE_MONTHLY_PRICE_ID=price_...
supabase secrets set STRIPE_YEARLY_PRICE_ID=price_...
supabase secrets set BILLING_SUCCESS_URL=https://launchpad.app/payment/success
supabase secrets set BILLING_CANCEL_URL=https://launchpad.app/payment/cancel
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically by the platform.

### 2.6 Deploy Edge Functions

```bash
supabase functions deploy billing
supabase functions deploy stripe-webhook
```

**Important**: the webhook endpoint must accept requests without JWT auth (Stripe doesn't send one):
```bash
supabase functions deploy stripe-webhook --no-verify-jwt
```

Test with the Stripe CLI:
```bash
stripe trigger checkout.session.completed
stripe trigger customer.subscription.deleted
```
and confirm the `profiles.tier` flips in your DB.

---

## 3. Build Landing/Success/Cancel Pages

Currently `BILLING_SUCCESS_URL` and `BILLING_CANCEL_URL` default to `https://launchpad.app/payment/{success,cancel}` — those pages do not exist yet.

Minimum requirement:
- **Success page**: "You're now a Pro member. Return to your extension." Auto-close or instruct user to close the tab. A couple of seconds of static HTML.
- **Cancel page**: "Checkout cancelled. You can try again from your extension." Same.

Host on Vercel/Netlify/Cloudflare Pages — all free. The Next.js `apps/web/` directory in the monorepo is a placeholder; wiring it up is a 30-minute task.

If you don't host a domain yet, you can point the URLs at the extension's options page (`chrome-extension://<id>/options.html?payment=success`) — but extension IDs differ between dev and prod, so a hosted page is more robust.

---

## 4. Extension `.env.production` for the build

Create `apps/extension/.env.production`:

```
VITE_SUPABASE_URL=https://<YOUR_REF>.supabase.co
VITE_SUPABASE_ANON_KEY=<YOUR_PROD_ANON_KEY>
VITE_GOOGLE_CLIENT_ID=<YOUR_PROD_GOOGLE_CLIENT_ID>
# Must be unset or explicitly false in production
VITE_DEV_MOCK_PAYMENTS=false
```

Build: `pnpm build`. Verify the output bundle does not contain the local Supabase URL (`grep '127.0.0.1' apps/extension/.output/**/*.js` should be empty).

---

## 5. Chrome Web Store

### 5.1 Update listing before submitting

- Disclose paid features in the description (required by Chrome Web Store policy for extensions with monetization)
- Update screenshots if the UI has changed materially
- Bump version in `wxt.config.ts` / `manifest.json`

### 5.2 Extension ID and Google OAuth

The extension's Chrome Web Store ID differs from your dev ID. You need:
1. A production Google OAuth client with the CWS extension ID in its authorized origins
2. `VITE_GOOGLE_CLIENT_ID` in `.env.production` set to this production client ID

### 5.3 Review timeline

Payment-related changes sometimes trigger longer review cycles (3–7 days). Don't plan the payments launch on the same day as store submission.

---

## 6. Post-Launch Day 1 Verification

After the listing goes live, verify end-to-end:

1. Fresh Chrome profile → install extension from CWS
2. Sign in with Google → `authStatus` transitions correctly
3. Hit the free-tier item limit → upgrade prompt appears
4. Click Upgrade → Stripe Checkout loads in new tab
5. Use a test card (if still in test mode) or a real card → payment completes
6. Webhook fires → `profiles.tier = 'paid'` in DB (check via Studio)
7. Return to extension → badge flips from "Go Pro" to "Pro" (may require a tab refresh in v1; see known gaps below)
8. Add a 31st item → succeeds (no limit)
9. In Settings → "Manage subscription" → opens Stripe Portal
10. Cancel subscription in portal → webhook fires → `tier = 'free'`
11. Return to extension → limits enforced again

---

## 7. Known Gaps / Post-Launch Follow-ups

Track these in Linear/GitHub Issues before launch — they are not blockers but will degrade UX if ignored:

### 7.1 ~~Tier update not automatic after Stripe checkout~~ (FIXED)
Resolved in migration 008: `profiles` table added to the Realtime publication, and `SupabaseStorageAdapter.onChanged` now subscribes to UPDATEs on `profiles` filtered by the current user. When the Stripe webhook flips `tier='paid'`, the extension's open newtab/options pages re-hydrate automatically within a few seconds. The "Refresh subscription status" button remains as a manual fallback.

### 7.2 Dunning / failed payments not handled
If a customer's card fails, Stripe retries for several days. Our webhook only handles `customer.subscription.deleted`, not `invoice.payment_failed` or `customer.subscription.updated`. A lapsed subscription will silently keep `tier='paid'` until Stripe eventually cancels it, costing us revenue. **Fix**: add handlers for both events and a grace-period banner in the UI.

### 7.3 Chrome storage fields not synced to Supabase
`SupabaseStorageAdapter.setUser` only writes `name` and `theme`. `pinnedShortcuts` and `home` preferences (view mode, etc.) stay local. Users who sign in from a second device lose those fields. **Fix**: add a `preferences JSONB` column to `profiles` and store the rest there.

### 7.4 `CLAUDE.md` says "Max 8 spaces"
The constant was raised to 20. Update the doc.

### 7.5 Analytics
No event tracking for upgrade funnel. You won't know:
- Which limit (items vs. screenshots) triggers most upgrades
- Conversion rate from prompt → checkout → payment
- Churn rate
**Fix**: add lightweight local event logging (no external SDK needed) and review weekly for the first month.

### 7.6 Email / transactional notifications
No custom SMTP configured. Supabase's default email is rate-limited (3/hour). Before scaling, configure SendGrid/Resend for auth emails AND for billing communications (receipt, card expiring, subscription cancelled).

---

## 8. Rollback Plan

If something breaks in production:

1. **Webhook returning 500s**: Stripe retries for 3 days. Fix and redeploy the function — retries will pick up.
2. **Bad migration in prod**: DO NOT try to `supabase db push` a revert. Write a compensating migration that undoes the bad change, then apply it.
3. **Billing Edge Function broken**: no user can upgrade. Not revenue-critical (existing Pro users unaffected) but fix urgently. Revert the deploy: `supabase functions deploy billing --project-ref <ref>` with the previous version's code.
4. **Mass false downgrades from webhook bug**: disable the webhook endpoint in Stripe dashboard, manually fix affected profiles via SQL, then fix and re-enable.

---

## 9. Minimum Cost Projection

| Cost | Amount |
|---|---|
| Chrome Web Store developer fee | $5 one-time |
| Domain (launchpad.app or similar) | ~$15/year |
| Landing page hosting (Vercel free tier) | $0 |
| Supabase (free tier → Pro at ~500 users) | $0 → $25/month |
| Stripe fees | 2.9% + $0.30 per txn |

**Break-even on Supabase Pro**: ~9 Pro subscribers at $3/month ($27 ≥ $25).

First-month cash cost if zero subscribers: **$0** (if you use free-tier everything and delay domain purchase).

---

## 10. Do-Not-Ship Blockers

Everything below MUST be true before flipping the Chrome Web Store release live:

- [ ] Stripe products, prices, webhook created (Section 1)
- [ ] Supabase migrations 001–005, 007, 008, 009 applied; **006 NOT applied** (Section 2.2, 2.3)
- [ ] `bash scripts/check-dev-migrations.sh` exits 0 in the deploy environment
- [ ] Supabase auto-pause disabled (Section 2.4)
- [ ] Edge Function secrets set for production (Section 2.5)
- [ ] Edge Functions deployed, webhook tested via Stripe CLI (Section 2.6)
- [ ] Success + cancel pages live at the BILLING_*_URL values
- [ ] `.env.production` built into the extension; `VITE_DEV_MOCK_PAYMENTS=false` (Section 4)
- [ ] Extension signed with production OAuth client (Section 5.2)
- [ ] Chrome Web Store listing updated with paid-feature disclosure (Section 5.1)
- [ ] End-to-end test with a real card completes (Section 6)
