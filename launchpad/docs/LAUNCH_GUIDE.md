# Tabgrove — Launch Guide

> Step-by-step playbook to take Tabgrove from `main` to a public Chrome Web Store listing with a live landing page, paid tier, and on-call readiness. Written for a solo founder to execute without a second set of hands.

**Companion docs:**
- [`PRODUCTION_CHECKLIST.md`](./PRODUCTION_CHECKLIST.md) — focused on pre-ship engineering gates.
- [`LOCAL_SETUP.md`](./LOCAL_SETUP.md) — local dev environment.

**How to use this guide:** Execute phases in the numbered order. Many steps have forced waits (CWS review, Stripe activation, Google OAuth verification) — use the wait time to run the parallel tracks called out in each phase.

---

## The critical path

Internalise this dependency chain before you start anything:

```
Phase 1 (domain live)
  └── Phase 6 (Google OAuth consent screen needs a live privacy URL)
      └── Phase 5.1 (First CWS submission to get extension ID)
          └── Phase 6.3 (Real OAuth Client ID needs the extension ID)
              └── Phase 3.8 (Supabase Google provider needs Client ID/Secret)
                  └── Phase 5.9 (Rebuild + second CWS submission with real ID)
                      └── Phase 10 (Launch)
```

**Consequence: you submit to CWS twice.** First submission uses a placeholder `VITE_GOOGLE_CLIENT_ID` just to get an extension ID assigned. Second submission is the real build. Plan for two CWS review waits (5–7 business days each for first submission; often faster for the second).

Everything in Phases 1, 2, 3, 4, 7, 8, and 9 can happen during the first CWS review wait.

---

## Phase 0 — Pre-flight sanity

**Outcome:** `main` is clean, production build is verified locally, no dev artifacts in the bundle.

### 0.1 Confirm `main` is clean

```bash
git checkout main
git pull origin main
git log --oneline -20
```

Read every commit. Flag anything that mentions `dev`, `mock`, `test`, `WIP`, or `debug`. One accidental dev-flag commit has killed real launches.

### 0.2 Run the full test suite

```bash
pnpm typecheck
pnpm lint
pnpm test
```

All three must exit 0. Do not proceed with any failures.

### 0.3 Run the dev-migrations guard manually

```bash
DEPLOY_ENV=production bash scripts/check-dev-migrations.sh
```

Expected: it exits 1 because `dev-migrations/006_dev_mock_payments.sql` exists — that's correct behaviour. The guard is a CI safety net; the files stay in `dev-migrations/` because `supabase db push` only reads from `migrations/`.

### 0.4 Production build and bundle audit

```bash
pnpm --filter @launchpad/extension build

# Verify no local Supabase URL leaked into the bundle
grep -r "127.0.0.1" apps/extension/.output/ || echo "clean"
grep -r "localhost" apps/extension/.output/ || echo "clean"

# Verify dev mock payments code is DCE'd
grep -r "dev_mock_upgrade\|dev_grant_pro_tier\|__dev_mode_enabled" apps/extension/.output/ || echo "clean"
```

All three greps should print `clean`.

### 0.5 Check bundle size

```bash
du -sh apps/extension/.output/chrome-mv3/
find apps/extension/.output/chrome-mv3 -name "*.js" -exec du -sh {} \; | sort -rh | head -20
```

CWS limit is 128MB — you're nowhere near it. Flag unusually large chunks (>2MB) — usually means a dependency got bundled twice.

### 0.6 Fix pre-submission code issues

Before Phase 5 these must land on `main`:

1. **Manifest version** is `"0.0.0"` in `apps/extension/package.json` (WXT reads version from `package.json`, not `wxt.config.ts`). Bump to `"1.0.0"` **at the moment of zipping for the first CWS upload** — not before. CWS rejects `0.x.x` versions.
2. **Landing page footer** hardcodes `support@launchpad.app`. Update to your real domain (Phase 1).
3. **Landing page Install CTAs** point to `mailto:` placeholder. Swap to a waitlist form until CWS goes live, then to the real CWS URL post-approval.
4. **Landing page `metadataBase`** in `apps/web/app/layout.tsx` is hardcoded to `https://launchpad.app`. Update once domain is registered (Phase 1).

> **Note on the `history` permission:** the `optional_permissions: ["history"]` entry in `wxt.config.ts` IS used — the "Show recently visited" shortcuts feature (`hooks/use-history-shortcuts.ts`) calls `chrome.history.search()`, gated behind a runtime `chrome.permissions.request()` in `components/shortcuts-row.tsx`. This is the CWS-preferred pattern (request on-demand, not at install) — leave it as-is. Justify it in the Privacy Practices form: *"Optional, requested only when the user enables 'Show recently visited' shortcuts on the new tab."*

---

## Phase 1 — Brand, domain, DNS, email

**Outcome:** A name you can legally use, a registered domain, working `support@` email, DNS records for deliverability, brand voice locked.

**Why this phase is first:** OAuth consent screen (Phase 6) needs a live privacy policy URL. CWS listing needs a real support email. Legal pages need a domain. Nothing downstream works until the brand is locked.

### 1.1 Name finalisation

**The "Launchpad" problem.** Apple has a macOS app named Launchpad. Multiple SaaS products use the name. "Launchpad" cannot be registered as a trademark in productivity software class (too generic). `launchpad.app` is almost certainly taken or premium-priced.

You are not *legally blocked* from using it, but you have zero trademark protection and you're one cease-and-desist away from a rename at the worst possible time.

**Actions:**
1. Check `launchpad.app`, `launchpad.com`, `launchpadapp.com`, `getlaunchpad.com` on Porkbun or Cloudflare Registrar right now.
2. Run a USPTO TESS search (tess2.uspto.gov) for "Launchpad" in International Class 009 (software) and Class 042 (SaaS). Look for live marks, especially from Apple or large tech companies.
3. Check EUIPO for EU marks if you want European protection.

**Backup candidates** (intentional, clarity/focus-oriented, clean domain availability):
- `Helio` / `helio.so`
- `Focal` / `focal.app`
- `Navi` / `navi.day`
- `Clearday` / `clearday.app`
- `Tabform` / `tabform.io`

**Rule:** Pick a name where (a) `.app` or `.com` is cleanly available under $20/yr, (b) no live conflicting trademark in Class 009/042, (c) no unfortunate meaning in Spanish, German, French (quick Google Translate pass).

Cost of renaming before launch: low. Cost of renaming after traction: 10x.

### 1.2 Logo design

**Deliverables (required for CWS + landing):**
- 128×128 PNG — CWS listing icon
- 48×48 / 32×32 / 16×16 PNG — extension toolbar sizes
- SVG master (for future scaling)
- Landing page: logomark (icon only) + wordmark (icon + name), both light/dark variants
- Test at 16×16 on dark-on-light AND light-on-dark — if it's not recognisable there, redesign

**Constraints:**
- No gradients (compress poorly at small sizes)
- Single-color version must be recognisable
- No stroke below 1.5px at 16px render
- Reference: Glaze.app's symbol-style mark — flat, single-weight, geometric

**How to produce it:**
- DIY in Figma (2–4 hours if you have design skills)
- Contra.com freelance ($150–400)
- Logoai.com as a starting point to refine — do not use generator output as final asset

### 1.3 Domain registration

**Where:** Cloudflare Registrar or Porkbun — both have honest pricing, free WHOIS privacy, no dark patterns. Enable auto-renew.

**Technical notes:**
- `.app` is HSTS-preloaded; HTTPS is mandatory (this is a feature — blocks accidental HTTP-serving after payment redirects).
- `.app` costs ~$14/year on Cloudflare.
- `.com` is the safe default if available.
- Avoid `.io` at the margin — historical ccTLD instability.

### 1.4 DNS provider: Cloudflare

Use Cloudflare as DNS even if you register elsewhere. Reasons:
- Free edge rate limiting (protects landing page from scrapers/bot bursts on launch day)
- Free Cloudflare Analytics (request/visitor metrics without injecting JS trackers)
- DDoS protection when launch traffic is unexpected

If you register at Cloudflare Registrar, DNS is automatic. Otherwise point nameservers to `*.cloudflare.com`.

### 1.5 Email infrastructure

**Options:**

| Option | Cost | When to use |
|---|---|---|
| **ImprovMX** — free forwarding to personal Gmail | $0 | Launch week. Ship fast, upgrade later. |
| **Google Workspace** — full mailbox | $6/mo | After first 10 paid users, when support volume grows. |
| **Fastmail** — clean middle ground | $3/mo | If you want a real mailbox without Google. |

**Recommendation for launch:** ImprovMX, forward to your personal Gmail. Use Gmail's "Send mail as" to reply as `support@yourdomain`. Upgrade to Google Workspace once you actually need it.

### 1.6 SPF / DKIM / DMARC

Essential before Supabase sends auth emails or Stripe sends receipts. Without them, email lands in spam.

Add to Cloudflare DNS:

```
# SPF (TXT, @)
v=spf1 include:<your-email-provider-spf> ~all

# DKIM (TXT, provided by email provider)
# Paste the exact record they give you

# DMARC (TXT, _dmarc) — start permissive
v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com; pct=100
```

Do **not** start with `p=reject` — you'll silently block Supabase's own emails. Start `p=none`, then tighten to `quarantine` then `reject` after 2–4 weeks of confirmed passing.

### 1.7 Brand voice and tagline lock

**Lock these now so every downstream content piece (CWS listing, PH, HN, tweets) pulls from the same source.**

Current direction:
- Tagline: "Open a tab. Know what matters today."
- Sub-tagline: "Your daily command center for links, tasks, and notes."
- Product one-liner: "Replace your new tab with a daily command center — capture links, tasks, and notes, organised by life area, visible every time you open a tab."

Tone rules:
- Clear over clever
- No jargon ("seamless", "AI-powered", "supercharge")
- Respect the reader (developers + knowledge workers)
- Short sentences

---

## Phase 2 — Legal & commercial foundations

**Outcome:** Live `/terms` page, updated privacy policy that satisfies GDPR/CCPA, refund policy, business entity stance, tax collection stance. All published before CWS submission.

### 2.1 Terms of Service

**Do you need ToS?** Yes, because you have a paid tier. Without it, you have no defined refund policy, no disclaimer of warranties, no liability cap. A single billing dispute without ToS hurts you disproportionately.

**Minimum ToS coverage for a $3/mo SaaS:**
1. What the service is
2. Account creation (Google OAuth) and user responsibilities
3. Free vs Pro tier description
4. Billing terms (when charged, how renewed, how to cancel)
5. Refund policy (see 2.3)
6. Intellectual property (you own service, user owns data)
7. Limitation of liability (cap at 12 months of fees paid)
8. Disclaimer of warranties ("as-is")
9. Governing law / jurisdiction
10. Right to amend ToS with notice

**How:** Use Termly.io or Iubenda. $0–50/yr. Read every clause and make sure it matches your actual behaviour. A lawyer-drafted ToS is overkill for $3/mo v1.

### 2.2 Privacy policy finalisation

Your current `/privacy` draft likely covers local storage + Google OAuth basics. Gaps to close:

**For GDPR:**
- **Legal basis** for each processing activity (contract for payments, consent for optional analytics, legitimate interest elsewhere)
- **Data retention** periods after account deletion (state explicitly — e.g. "deleted within 30 days")
- **Right to erasure / deletion** — documented mechanism (email support for v1 is acceptable, but commit to a timeline)
- **Data portability** — Article 20. You have no export feature; cover this by offering CSV export on request via email for v1.
- **Subprocessors list** — name Supabase, Stripe, Google (OAuth) with links to their privacy policies
- **EU data transfer mechanism** — reference Standard Contractual Clauses (both Supabase and Stripe have them)
- **Supabase DPA** — sign in Supabase dashboard
- **Stripe DPA** — execute in Stripe dashboard

**For CCPA:**
- Statement: "We do not sell personal data"
- Categories of data collected
- Right to know / right to delete

### 2.3 Refund policy

**Recommended stance for $3/mo:** Pro-rated refund for the current billing period if requested within 7 days, no questions asked. After 7 days, cancel at end of period (no refund).

**Exact language to publish:**
> "Subscriptions can be cancelled at any time from settings. Cancellation stops future billing but does not refund the current period. If you believe you were charged in error, contact support@yourdomain within 7 days and we'll make it right."

Strict no-refund policies on $3 create disproportionate goodwill damage vs. the money at stake.

### 2.4 Business structure — sole prop vs LLC

**For launch:** Sole proprietor is sufficient. You register with personal SSN (US) and personal bank account.

**Form an LLC when:** you hit $500 MRR, or during your first profitable month. $50–800 one-time cost. Gives liability protection and cleaner accounting — but at day zero it's premature.

### 2.5 Sales tax / VAT

**Enable Stripe Tax on day one.** Costs ~0.5% per transaction. Handles US sales tax, EU VAT, UK VAT, Australia GST automatically. Retrofitting tax collection to existing subscribers is painful — enable upfront.

Stripe Tax *collects and reports* — you still need to file returns in the relevant jurisdictions, but that's a year-2 problem at your volume.

---

## Phase 3 — Supabase production project

**Outcome:** Hosted Supabase project with 8 migrations applied (not 006), auto-pause off, edge function secrets set, functions deployed, RLS verified.

**Dependencies:** Phase 1 (domain known so `BILLING_SUCCESS_URL`/`CANCEL_URL` can be set). Google OAuth is filled in later, during Phase 6.

### 3.1 Create the project

Supabase dashboard → New project. Region selection:
- Primary users in NA: `us-east-1` (AWS Virginia)
- Primary users in EU: `eu-central-1` (Frankfurt) — satisfies GDPR data residency
- Mixed: `us-east-1` default

Save Project URL, anon key, service role key to a password manager immediately.

### 3.2 Link local CLI to production

```bash
supabase login
supabase link --project-ref <your-project-ref>
```

### 3.3 Apply migrations

```bash
SUPABASE_PROJECT_ID=<your-project-ref> CI=true bash scripts/check-dev-migrations.sh
supabase db push
```

Verify in Studio SQL Editor:

```sql
SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;
-- Expected: 001, 002, 003, 004, 005, 007, 008, 009 (gap at 006 is intentional)

-- Must return "relation does not exist"
SELECT * FROM public.__dev_mode_enabled;

-- Must return "function does not exist"
SELECT public.dev_mock_upgrade('paid');
```

If either dev query succeeds, **stop** — dev migrations leaked to prod.

### 3.4 Disable auto-pause

Dashboard → Project Settings → General → "Pause project" → **Off**. Free-tier projects auto-pause otherwise.

### 3.5 Verify RLS on every table

```sql
SELECT schemaname, tablename, rowsecurity
FROM pg_tables WHERE schemaname = 'public';
```

All tables must show `rowsecurity = true`. If any show `false`, **stop and fix**.

### 3.6 Set edge function secrets

```bash
supabase secrets set STRIPE_SECRET_KEY=rk_live_...          # restricted key, see 4.3
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
supabase secrets set STRIPE_MONTHLY_PRICE_ID=price_...
supabase secrets set STRIPE_YEARLY_PRICE_ID=price_...
supabase secrets set BILLING_SUCCESS_URL=https://yourdomain.com/payment/success
supabase secrets set BILLING_CANCEL_URL=https://yourdomain.com/payment/cancel
```

`SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` are auto-injected by Supabase — do not set manually.

**Critical pitfall:** `sk_live_` and `sk_test_` are different keys. Never cross-contaminate — test keys on live webhooks fail signature verification silently; live keys on test events charge real cards.

### 3.7 Deploy edge functions

```bash
supabase functions deploy billing
supabase functions deploy stripe-webhook --no-verify-jwt
```

`--no-verify-jwt` on the webhook is required because Stripe sends no auth header. Confirm both show green in Edge Functions dashboard.

### 3.8 Google OAuth provider placeholder

Dashboard → Authentication → Providers → Google → Enable.

You cannot fill Client ID / Client Secret yet — that comes from Phase 6. Note the **Callback URL** shown here (`https://<ref>.supabase.co/auth/v1/callback`); you'll paste it into Google Cloud's OAuth client Authorized Redirect URIs in Phase 6.

### 3.9 Redirect URLs

Dashboard → Authentication → URL Configuration:
- **Site URL:** `https://yourdomain.com`
- **Additional Redirect URLs:** add `https://*.chromiumapp.org/*` (Chrome extension auth flow) and `chrome-extension://<CWS_EXTENSION_ID>/*` (once you have the ID from Phase 5).

### 3.10 Custom SMTP (optional but recommended)

Supabase's default email sender is rate-limited to 3 emails/hour. For v1 (Google OAuth only, no email/password), this is fine, but setup takes 15 min:

Dashboard → Settings → Auth → SMTP → Use **Resend** (free up to 100 emails/day):
- Host: `smtp.resend.com`, Port: 587, User: `resend`, Pass: `re_...`
- Sender: `support@yourdomain`

### 3.11 Baseline backup

Dashboard → Database → Backups → Create backup. Free tier keeps 7-day daily backups. Take one manual baseline now.

Supabase Pro ($25/mo) adds Point-in-Time Recovery at second-granularity — upgrade when you cross 500 users or have real paying customers.

---

## Phase 4 — Stripe production

**Outcome:** Live-mode Stripe account active, products/prices created, webhook registered, restricted API key in use, first real test charge verified.

**Dependencies:** Phase 3 edge function URLs exist (for webhook endpoint).

### 4.1 Activate your Stripe account

Dashboard → Activate payments. Provide business details, bank account, tax info (SSN for US individual, equivalent elsewhere). **Activation takes 1–2 business days if identity verification is required — start this first, everything else in Phase 4 can happen during the wait.**

### 4.2 Create live-mode products and prices

Switch Stripe dashboard to **Live mode** (toggle top-left — confirm it reads "Live").

Dashboard → Products → Add product:
- Name: `Tabgrove Pro`
- Monthly: $3.00/month USD → note `price_id`
- Yearly: $28.00/year USD → note `price_id`

These IDs go into `STRIPE_MONTHLY_PRICE_ID` / `STRIPE_YEARLY_PRICE_ID` secrets (Phase 3.6).

### 4.3 Restricted API key

**Do not use the root `sk_live_` key.** Create a restricted key:

Dashboard → Developers → API Keys → Create restricted key:
- Name: `launchpad-edge-functions`
- Permissions:
  - Customers: Write
  - Checkout Sessions: Write
  - Subscriptions: Read
  - Billing Portal Sessions: Write

Key format: `rk_live_...`. Use this in `STRIPE_SECRET_KEY` secret.

**Pitfall:** the webhook handler calls `stripe.subscriptions.retrieve()` — confirm "Subscriptions: Read" permission or the webhook silently fails on upgrade.

### 4.4 Register webhook endpoint

Dashboard → Developers → Webhooks → Add endpoint:
- URL: `https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook`
- Events:
  - `checkout.session.completed`
  - `customer.subscription.deleted`
  - `customer.subscription.updated`
  - `invoice.payment_failed` (register now, handle in v1.1)

Copy the **Signing Secret** (`whsec_...`) shown after creation — Stripe only shows it once. Put into `STRIPE_WEBHOOK_SECRET` secret.

**After setting secrets, redeploy functions:**

```bash
supabase functions deploy billing
supabase functions deploy stripe-webhook --no-verify-jwt
```

Secrets are injected at deploy time — deploys that predate a `secrets set` call won't see the new value.

### 4.5 Customer portal configuration

Dashboard → Settings → Billing → Customer portal:
- Enable portal
- Cancellation: **at period end** (gives you one final charge + retention window)
- Plan changes: yes (monthly ↔ yearly)
- Payment method updates: yes

### 4.6 Enable Stripe Tax

Dashboard → Tax → Enable → Product tax code: "Digital service / Software". Add business address. Done.

### 4.7 Execute DPAs

- Stripe DPA — Dashboard → Settings → Data Processing Agreement → Execute
- Supabase DPA — Dashboard → Settings → Legal → Data Processing Agreement

Required for GDPR subprocessor compliance.

### 4.8 Smoke test (after Phase 5 + 6 + 7)

Don't skip this. Before launch:
1. Install production extension
2. Sign in with Google
3. Hit 30-item limit, click Upgrade
4. Checkout with **your own real card**
5. Verify `profiles.tier = 'paid'` in Studio
6. Verify realtime flips tier in the extension within ~5 sec
7. Cancel in portal → verify tier returns to `'free'`
8. **Refund yourself** via Dashboard → Customers → Refund

If any step fails, do not launch.

---

## Phase 5 — CWS developer account + first submission

**Outcome:** CWS extension ID assigned. This ID is permanent for the extension's lifetime and gates everything downstream (Google OAuth, Supabase redirect URLs).

### 5.1 Pay the $5 developer fee

`chrome.google.com/webstore/devconsole` → pay with a dedicated Google account (NOT your personal Gmail — you cannot transfer CWS ownership, and any future account issues on your personal Google account threaten the listing).

Create the business Google account first: `hello@yourdomain` via Workspace, or a dedicated Gmail.

### 5.2 Listing assets (required sizes)

| Asset | Size | Required? |
|---|---|---|
| Extension icon | 128×128 PNG | Yes |
| Small promo tile | 440×280 PNG | Yes |
| Large promo tile | 920×680 PNG | Recommended (used in featured placements) |
| Marquee | 1400×560 PNG | No (Google featuring only) |
| Screenshots | 1280×800 PNG/JPEG | 1–5 required |

**Screenshot rules** (where most extensions lose installs):
1. Today rail view with realistic-looking data across 2–3 spaces — dark theme
2. Same, light theme (demonstrates theme support — a CWS differentiator)
3. Popup capture in action
4. Library search view
5. (Optional) Settings / Pro upgrade prompt

> **Post-rebrand note:** All marketing screenshots and CWS listing images must be re-captured after the Tabgrove rebrand. Any screenshots taken under the previous name (Launchpad) show the old header glyph and product name — do not submit them to the Chrome Web Store. Re-capture once the production build with the Tabgrove branding is available.

Use Shots.so or Screely for device frames + clean backgrounds. Free Figma templates exist for CWS screenshots — search "Chrome Web Store screenshot template".

### 5.3 Listing copy

**Short description (132 chars max — shows in search results):**

Draft (107 chars):
> Replace your new tab with a daily command center. Capture links, tasks, and notes — organised by life area.

**Detailed description structure:**
1. Opening hook (2 sentences — why the product exists)
2. Feature list (bullet, feature + one-line description each)
3. **Free vs Pro (explicit disclosure — required by CWS policy for paid tiers)**
4. Privacy note ("your data stays local by default" — trust signal)
5. Closing CTA ("Install free. No account required.")

**CWS policy traps:**
- If you have a paid tier, free vs paid must be disclosed in the CWS description itself, not just on your landing page
- No superlatives ("world's best", "#1") — reviewers flag these
- "No account required" for the free tier is a positive signal; CWS reviewers look for this when you request `identity` permission

### 5.4 Single-purpose statement

CWS requires a clearly stated single purpose. Use this exact framing:

> "Replace the new tab page with a personal daily dashboard for capturing and reviewing links, tasks, and notes."

Avoid multi-purpose framing ("browser replacement", "everything tool") — raises reviewer flags.

### 5.5 Permissions justification

In the Privacy Practices form (in CWS Developer Console, separate from listing description):

- `storage` — "Save your spaces, items, and preferences locally in Chrome"
- `identity` — "Optional Google sign-in for Pro cross-device sync"
- `activeTab` — "Capture the current tab's URL/title for one-click link saving; only on explicit user action"
- `contextMenus` — "Right-click 'Save to Tabgrove' menu"
- `scripting` — "Inject the selection overlay for screenshot cropping (user-initiated)"
- `optional_permissions: ["history"]` — "Optional, requested only when the user enables 'Show recently visited' shortcuts on the new tab"

**Privacy practices form questions:**
- "Does the extension collect PII?" — Yes (email + avatar from Google OAuth for Pro)
- "Does the extension use remote code?" — No
- "Does the extension inject scripts into web pages?" — Yes (screenshot overlay, user-initiated only)

Answer accurately. Misrepresentation is grounds for suspension.

### 5.6 Privacy policy URL

The `/privacy` URL must be live and publicly accessible before you submit. Phase 7 deploys it. Do not submit without this live.

### 5.7 Build the first .zip

Bump version in `apps/extension/package.json`:

```json
"version": "1.0.0"
```

(WXT reads this and writes it to the generated manifest.)

Create `apps/extension/.env.production`:

```
VITE_SUPABASE_URL=https://<your-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<prod-anon-key>
VITE_GOOGLE_CLIENT_ID=PLACEHOLDER_WILL_UPDATE_AFTER_PHASE6.apps.googleusercontent.com
VITE_DEV_MOCK_PAYMENTS=false
```

```bash
pnpm --filter @launchpad/extension build
pnpm --filter @launchpad/extension zip
unzip -l apps/extension/.output/launchpad-*.zip | head -30   # confirm manifest.json at root
```

### 5.8 Submit as PRIVATE (critical)

In CWS Developer Console:
- New item → Upload the zip
- Fill in listing details (title, short/long description, screenshots, category: Productivity)
- Privacy Practices form: complete
- **Visibility: Private (invite-only by email) or Unlisted (direct link, not searchable)**
- Submit for review

**Why private first:** the extension ID is assigned *immediately upon upload*, before review completes. Find it in the URL: `devconsole/.../<EXTENSION_ID>/...`. This is a 32-character lowercase string. Copy it — you need it in Phase 6.

### 5.9 Review wait

Budget **5–7 business days**. Extensions with `identity` + payment flows almost always get manual review. Use the wait to:
- Build everything in Phase 6 prep (GCP project, consent screen, privacy page)
- Deploy landing page (Phase 7)
- Set up observability (Phase 8)
- Draft launch content (Phase 9)

**If rejected:** Read the rejection reason carefully. Most common: permissions overreach, insufficient privacy policy, unclear single purpose, superlative-heavy listing. Fix, resubmit — the extension ID does not change.

---

## Phase 6 — Google Cloud OAuth

**Outcome:** Production OAuth setup with correct Client ID/Secret configured in Supabase, referencing the permanent CWS extension ID.

**Dependencies:** Phase 5 (extension ID) + Phase 1 (live privacy URL).

### 6.1 Create GCP project

`console.cloud.google.com` → New project → `Tabgrove Production`. Use a dedicated project, not your personal GCP — keeps billing/IAM/quotas clean.

APIs & Services → Enable APIs → search "Google Identity" → enable.

### 6.2 OAuth consent screen

APIs & Services → OAuth consent screen → **External** → Create:
- App name: `Tabgrove` (or final brand)
- User support email: `support@yourdomain`
- App logo: your 128×128 icon
- Homepage: `https://yourdomain.com`
- **Privacy policy URL: `https://yourdomain.com/privacy` — must be live**
- Terms of service URL: `https://yourdomain.com/terms`
- Authorised domain: `yourdomain.com`
- Developer contact email: you

Scopes: **only** `openid`, `email`, `profile`. Adding more requires Google's OAuth verification process (3–7 day review, 1–3 week for "sensitive" scopes).

**Publishing status:** Leave as Testing initially (only listed test users can sign in). Flip to **Production** when ready for launch — this triggers Google's OAuth verification review. For basic scopes (`email`, `profile`, `openid`), verification is typically 1–7 business days.

### 6.3 Create TWO OAuth clients (critical nuance)

Supabase's `signInWithIdToken` flow for a Chrome extension requires two OAuth clients in the same GCP project:

**Client 1 — Chrome Extension type:**
- APIs & Services → Credentials → Create credentials → OAuth 2.0 Client ID
- Application type: **Chrome Extension**
- Name: `Tabgrove Production Extension`
- Item ID: paste the CWS extension ID from Phase 5
- Save. This Client ID goes into `VITE_GOOGLE_CLIENT_ID` in `.env.production`.

**Client 2 — Web application type:**
- Create credentials → OAuth 2.0 Client ID
- Application type: **Web application**
- Name: `Tabgrove Supabase Auth Backend`
- Authorised JavaScript origins: `chrome-extension://<CWS_EXTENSION_ID>`
- Authorised Redirect URIs: `https://<your-project-ref>.supabase.co/auth/v1/callback`
- Save. This Client ID + Client Secret go into **Supabase Auth → Providers → Google**.

**Why two:** the Chrome Extension client type doesn't issue a client secret. Supabase's backend needs one to validate the ID token server-side. Both clients must be in the same GCP project so the `aud` claim validation succeeds.

### 6.4 Configure Supabase Auth Google provider

Return to Phase 3.8 now:

Dashboard → Authentication → Providers → Google:
- Client ID: **Web application** client's ID (not Chrome Extension's)
- Client Secret: **Web application** client's secret
- Callback URL is pre-filled — do not change

Dashboard → Authentication → URL Configuration → Additional Redirect URLs — verify:
```
https://*.chromiumapp.org/*
chrome-extension://<CWS_EXTENSION_ID>/*
```

### 6.5 Rebuild extension with real Client ID

Update `apps/extension/.env.production`:

```
VITE_GOOGLE_CLIENT_ID=<chrome-extension-client-id>.apps.googleusercontent.com
```

Bump `manifest.version` in `wxt.config.ts` to `"1.0.1"`.

```bash
pnpm --filter @launchpad/extension build
pnpm --filter @launchpad/extension zip
```

### 6.6 Second CWS submission

CWS Developer Console → your listing → Package → Upload new version → Submit for review.

**Second review wait.** Often faster than the first (Google recognises the extension). Budget 2–5 business days.

**Rollback:** CWS does not allow rollback to prior versions. If the second submission regresses, you must push a third forward — see Phase 12.

---

## Phase 7 — Landing page deployment

**Outcome:** Next.js static site live at your domain, SSL working, payment success/cancel pages exist, OG preview tested.

**Dependencies:** Phase 1 (domain + DNS).

### 7.1 Hosting: Vercel

Vercel's hobby plan is sufficient (100GB bandwidth, unlimited deploys). Next.js native integration = zero-config push-to-deploy.

**Why not Netlify:** tighter build minute limits on free tier, more historical pipeline incidents.
**Cloudflare Pages is a valid alternative** if you want single-vendor DNS+hosting.

### 7.2 Connect the monorepo

Vercel dashboard → Add project → Import from GitHub:
- Framework preset: Next.js
- Root directory: `apps/web`
- Build command: `cd ../.. && pnpm --filter @launchpad/web build`
- Output directory: `apps/web/out` (static export)
- Install command: `pnpm install`

### 7.3 Custom domain + SSL

Vercel → project → Settings → Domains → Add `yourdomain.com` and `www.yourdomain.com`.

In Cloudflare:
1. Add the A/CNAME record Vercel provides
2. Start with proxy status **DNS only** (grey cloud) so Vercel can provision Let's Encrypt cert
3. Wait for green checkmark in Vercel Domains panel
4. Then switch to **Proxied** (orange cloud) with Cloudflare SSL mode "Full (strict)"

### 7.4 Payment success / cancel pages

Create `apps/web/app/payment/success/page.tsx` and `apps/web/app/payment/cancel/page.tsx`. Minimal static content — heading, one line, link home. These URLs are referenced in `BILLING_SUCCESS_URL` / `BILLING_CANCEL_URL` Supabase secrets — they MUST exist before Stripe Checkout can redirect users to them.

### 7.5 robots.txt + sitemap + OG image

```typescript
// apps/web/app/sitemap.ts (Next 14 built-in)
import { MetadataRoute } from 'next'
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://yourdomain.com', lastModified: new Date() },
    { url: 'https://yourdomain.com/privacy', lastModified: new Date() },
    { url: 'https://yourdomain.com/support', lastModified: new Date() },
    { url: 'https://yourdomain.com/terms', lastModified: new Date() },
  ]
}
```

```
# apps/web/public/robots.txt
User-agent: *
Allow: /

Sitemap: https://yourdomain.com/sitemap.xml
```

**OG image:** Add `apps/web/public/og-image.png` (1200×630). Reference in `layout.tsx` metadata:

```ts
openGraph: {
  images: [{ url: '/og-image.png', width: 1200, height: 630 }],
}
```

Also update `metadataBase: new URL("https://yourdomain.com")` in `layout.tsx` — it's currently hardcoded to `launchpad.app`.

Test at `opengraph.xyz` after deploy.

### 7.6 Pre-launch landing page state (critical)

**Right now, landing page Install CTAs are broken** — they point to `mailto:support@launchpad.app`. Before any pre-launch promotion:

1. Replace Install CTAs with **waitlist form** (Loops.so free tier, Tally, or Google Form embed)
2. Waitlist form MUST have explicit consent line ("By entering your email you agree to receive launch updates")
3. Post-CWS-approval, swap waitlist CTA for `https://chrome.google.com/webstore/detail/<EXTENSION_ID>`

Build this as a single env var flag so the swap is seconds on launch day.

---

## Phase 8 — Observability and monitoring

**Outcome:** Error monitoring, uptime checks, cost alerts all active before first public user.

### 8.1 Sentry for the extension

Free tier: 5,000 errors/month + 10,000 performance transactions. More than enough for launch.

**CSP complication:** Do NOT use Sentry's CDN loader. Use the NPM package — bundled by Vite/WXT, which makes it `'self'` code and CSP-safe.

```bash
pnpm --filter @launchpad/extension add @sentry/browser
```

```ts
// in each entrypoint's main
import * as Sentry from "@sentry/browser"
if (import.meta.env.MODE === "production") {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    release: import.meta.env.VITE_APP_VERSION,
    environment: "production",
  })
}
```

Add `VITE_SENTRY_DSN` to `.env.production`.

**Do not add Sentry to the landing page** — static marketing content, signal-to-noise is terrible.

**Edge functions:** rely on Supabase's edge function logs + structured `console.error` for v1. Deno Sentry SDK is possible but adds complexity.

### 8.2 Supabase alerts

Dashboard → Reports:
- DB CPU above 80%
- Edge function error rate above 5%

(Pro plan only — on free tier, check manually daily for 2 weeks.)

### 8.3 Stripe alerts

Dashboard → Settings → Notifications:
- Failed payments: immediate email
- Disputes: immediate email (at $3/mo, a dispute = $15 fee + refund — set this up)
- Payout failures: immediate email

### 8.4 Uptime monitoring

UptimeRobot free tier (5-min interval):
- `https://yourdomain.com`
- `https://<ref>.supabase.co/functions/v1/billing` (a 401 here = function is up)

### 8.5 Log retention

Edge function logs: 1 hour on free tier, 7 days on Pro. For launch debugging, 1 hour will bite you.

**Options:**
- Upgrade to Supabase Pro ($25/mo) for 7-day retention
- Logflare log drain (free tier) — Dashboard → Logs → Log Drains → Add → Logflare

### 8.6 Cost monitoring

Calendar reminders monthly for first 3 months:
- Supabase: storage, DB rows, edge invocations vs free tier limits
- Stripe: MRR, failed charges, disputes
- Vercel: bandwidth used (100GB free)
- Cloudflare: no cost concerns on free plan
- GCP: $0 at current usage (OAuth API is free)

---

## Phase 9 — Pre-launch content & comms

**Outcome:** Every launch channel drafted before CWS approval, so launch day is execution, not writing.

**Why this matters:** Writing under time pressure on launch day produces worse work. Do it now during the CWS review wait.

### 9.1 Product Hunt listing draft

PH can drive 500–2,000 installs on a good day. Non-obvious rules:
- **You can't post your own product directly** — a "hunter" posts on your behalf. Find one active PH user in your network, or post via your own PH account (less effective but works).
- **Launch day is Tuesday–Thursday.** Monday and Friday are low-traffic. Aim for Tuesday.
- **Posting time:** PH resets at midnight Pacific time. Post at **12:01 AM PT** for max 24-hour window.
- **Required elements:** name, tagline (≤60 chars), description, **maker's comment (most important — 200–400 words, first-person, honest story), product URL, 240×240 thumbnail, gallery images.

Draft maker's comment now. Not a press release — personal, specific. "I kept losing tabs I needed to come back to."

### 9.2 Hacker News "Show HN"

Format: `Show HN: Tabgrove – replace your new tab page with a daily command center`

Rules engineers ignore:
- **No marketing language.** "I built this because..." is the right tone.
- **Be technically specific.** Mention WXT, Zustand, local-first. HN readers reward specificity.
- **Respond to every comment within first 2 hours.** The thread dies if the author goes quiet.
- **Post 8–11 AM ET weekday.**
- **Never ask for upvotes.** HN has rules; it backfires.

### 9.3 Tweet / X thread

Structure (5–6 tweets max — engagement drops sharply after):
1. Hook + product screenshot (most important tweet)
2. The problem (1 sentence)
3. Core features (3 bullets)
4. Free vs Pro
5. CWS install link + CTA

### 9.4 Personal network DMs

Template for 20–30 people:
- 3–4 sentences max
- Clearly personal, not a blast ("Hey, I built something over the last few months and it's finally out")
- One specific ask: "Would you install it and let me know what you think?"
- Do not ask for reviews — ask them to try it. Honest reviews come from people who actually like it.

This is typically your **highest-converting channel on day 1.**

### 9.5 Beta user outreach

Identify 3–5 people who have genuinely used the extension in dev. Contact personally. Ask them to install on launch day and leave an honest CWS review if they find it useful.

Do **not** coach for 5-star reviews. Ask for honesty. CWS review-authenticity detection removes fake-looking reviews and tanks your listing.

### 9.6 Waitlist email draft

One email, sent when CWS goes live. 3 sentences + button:
> "Subject: Tabgrove is live on the Chrome Web Store
> It's live. Free to install, replaces your new tab with a daily command center.
> [Add to Chrome — it's free]"

---

## Phase 10 — Launch day

**Outcome:** CWS listing flips from private to public, all channels go live in a coordinated window.

### 10.1 Pre-flight checklist (morning of launch)

```
[ ] Supabase project responding — Studio → SELECT COUNT(*) FROM profiles;
[ ] Auto-pause still disabled
[ ] Edge functions green in Supabase dashboard
[ ] Stripe webhook endpoint shows 200s in Recent Deliveries
[ ] Landing page loads in incognito with correct OG preview
[ ] /payment/success and /payment/cancel both load
[ ] Sentry dashboard shows heartbeat from launchpad-production
[ ] UptimeRobot monitors: both UP
[ ] support@yourdomain receives test mail
[ ] Extension version in CWS matches what you uploaded
[ ] Extension ID noted; matches GCP OAuth client
```

### 10.2 Fresh-profile E2E test

Do this before flipping public:
1. New Chrome profile (Person → Add → Continue without account)
2. Install via CWS URL (still private/unlisted — direct link works)
3. Open new tab → Tabgrove loads, inbox visible
4. Sign in with Google → auth completes
5. Add 30 items → 31st hits the paywall
6. Click Upgrade → Checkout opens
7. Pay with your own card
8. Wait 5–10s → tier flips to `paid` via Realtime
9. Add more items — no limit
10. Settings → Manage Subscription → portal opens
11. Cancel → webhook fires → tier back to `free`
12. Refund yourself

If any step fails, **do not launch**. Debug first.

### 10.3 The "GO" operation

CWS Developer Console → your listing → Distribution → Visibility → **Private → Public** → Save.

**Good news:** visibility change does NOT require a new code review if the current version already passed review as private. Public searchability propagates within a few hours.

### 10.4 Sequenced launch (PT timezone)

| Time (PT) | Action |
|---|---|
| 12:01 AM | Product Hunt post goes live (confirm with hunter night before, or self-post) |
| 7:00 AM | Personal network DMs (people check mail in AM — highest response window) |
| 8:00 AM | Hacker News Show HN post |
| 9:00 AM | Tweet thread |
| 9:30 AM | Landing page CTA: waitlist → CWS install link |
| 9:30 AM | Waitlist email blast |

**Never on launch day:**
- Push a new extension version (CWS re-review = momentum killer)
- Launch Friday–Monday
- Wait until afternoon for PH (loses half the voting window)

### 10.5 Real-time monitoring

- **PH comments**: check every 15–30 min. Respond to everything. Maker responses drive more upvotes than any other factor.
- **HN thread**: respond within an hour. Technical questions deserve technical answers. If it dies under 10 upvotes in 2 hours, move on.
- **CWS reviews**: check afternoon.
- **Twitter/X mentions**: search product name + domain. Respond to everyone.
- **Support inbox**: every 2 hours. Log bugs but don't ship fixes on launch day.
- **Stripe dashboard**: watch for first real conversion.

---

## Phase 11 — Day-2 operations (first 30 days)

### 11.1 Support SLA

Publish on `/support`:
> "We respond to all messages within 48 hours, Monday–Friday."

Triage buckets:
- **Bug report** — log in backlog, respond "thanks, logging this"
- **Billing issue** — **same-day response regardless of SLA** (unhandled billing → card dispute → Stripe mark on your account)
- **Feature request** — note for roadmap, respond briefly

### 11.2 Feedback collection

One channel. Don't fragment across Notion + Typeform + Google Sheet.

Tally.so free form at `/feedback`:
- What are you trying to do?
- What's frustrating?
- What would make this indispensable?

Link from extension settings. Read every submission personally at sub-100 users.

### 11.3 Review responses

**CWS shows your responses publicly** — prospective users read both before installing.

- **1-star:** "I'd like to understand what went wrong — can you email support@yourdomain so I can help?" Moves the difficult conversation off the public thread.
- **3-star:** Thank + acknowledge the criticism + "the issue you mentioned is logged for the next update."
- **5-star:** Brief "Thank you, this made my day" — no need to be effusive.

### 11.4 Metrics to watch (without over-engineering)

- **Installs**: CWS dev dashboard (daily updated)
- **D7 retention proxy**: CWS "weekly active users" metric, OR Supabase `last_seen` query for Pro users
- **"Would pay" signals**: Pro subscriptions + users hitting 30-item cap (track as event) + support emails asking about pricing
- **Conversion rate**: Pro subscribers / total installs (2–5% is healthy for local-first tools where free is genuinely useful)

**Don't build Mixpanel/Amplitude for v1.** CWS dashboard + Stripe dashboard + one Supabase query covers everything at launch scale.

### 11.5 First iteration priority (decision framework)

In this order:
1. **Crash / data loss reports** — ship immediately. Nothing else takes priority.
2. **3+ users ask for the same thing** — it's a real pattern. One ask is noise.
3. **5+ "I'd pay for X"** — clearest product direction.
4. **Conversion friction** — if users hit cap but don't upgrade, paywall UX is broken. Fix before adding features.
5. **D7 retention < 15%** — product doesn't deliver enough value day 7. Stop marketing, fix core loop.

**Known gaps to sequence post-launch:**
- Data export (GDPR-adjacent, do in sprint 2 regardless)
- Onboarding tutorial (if D7 retention low, this is likely culprit)
- Dunning / failed-payment retry (before you cross 20 Pro subscribers)

### 11.6 Runbooks

**Payments broken (upgrade button does nothing):**
1. Supabase → Edge Functions → `billing` → Logs. Look for wrong `STRIPE_SECRET_KEY` / `STRIPE_MONTHLY_PRICE_ID`.
2. Stripe → Developers → Logs. 401 = wrong key. 404 on price = archived/wrong ID.
3. Fix: `supabase secrets set ...` + `supabase functions deploy billing`.

**Webhook not firing after checkout:**
1. Stripe → Developers → Webhooks → Recent deliveries. 500 response? Read error body.
2. Most common: `STRIPE_WEBHOOK_SECRET` is test-mode but events are live-mode. Different `whsec_` per environment.
3. Fix: `supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_<live>` + redeploy.
4. Emergency pause: Stripe → disable webhook. Stripe retries for 3 days.

**Auth broken (Sign in failed):**
1. Check `VITE_GOOGLE_CLIENT_ID` matches GCP Chrome Extension client Item ID.
2. Supabase → Auth → Logs. `invalid_grant` = nonce/token expired.
3. Supabase → Auth → URL Config → confirm `*.chromiumapp.org/*` in redirect list.
4. If users see "app not verified": GCP → Consent Screen → flip from Testing to Production, submit for verification.

**DB down:**
1. `status.supabase.com` — platform incident? Just wait + comms.
2. Your project specific? Dashboard → Database → health indicator. Open support ticket.
3. Stripe webhooks retry for 72 hours; no data loss if outage under that window.

**CWS listing suspended:**
1. **Do not upload a new version while suspended** — extends suspension.
2. Read suspension email for specific policy cited.
3. Appeal via Developer Console → specific, factual appeal addressing the exact policy.
4. Appeal response: 3–10 business days.
5. Communicate: status on `/support` + email active Pro subscribers; issue prorated refunds if extension unusable.

### 11.7 Patch release cadence

- **Landing page**: push to main → Vercel deploys in 60s. No user action.
- **Edge functions**: `supabase functions deploy <name>` → live in 10s. Safest deploy path.
- **Extension**: every zip needs CWS review (1–5 days). **Batch fixes.** Do not push single-line patches — accumulate.

For emergencies (data loss / security): submit, flag as "security fix" in submission notes, contact CWS support to request expedited review. No guarantee but sometimes works.

**Versioning:**
- `1.0.0` launch
- `1.0.x` patches (bug fixes only)
- `1.x.0` minor (new features)

---

## Phase 12 — Rollback & incident response

### 12.1 Extension rollback

**There is no rollback in CWS.** You cannot revert to a prior version of a published extension.

- **Push a patched version forward immediately.** Keep local `.zip` archives of every submitted version. If 1.0.1 breaks, push 1.0.2 with the regression reverted.
- **Never resubmit with equal-or-lower version number** — CWS rejects.
- **Communicate via email** to registered users (Supabase Auth → Users → export) while the fix is in review.

**Prevention (better than rollback):**
- Always run Phase 10.2 full E2E on a clean profile before CWS submission
- Test against production Supabase, not local

### 12.2 Database PITR

- **Free tier**: daily backups, 7-day retention. Restore creates a *new project* — ~30 min process, downtime required. Then update `VITE_SUPABASE_URL` in extension (requires CWS re-review) and edge function secrets. Painful.
- **Pro**: PITR to any second, same "new project" caveat.

**For migration-related corruption, don't restore — write a compensating migration** instead. Test against `supabase db reset` locally, then `supabase db push` to prod.

### 12.3 Stripe missed events replay

Stripe retries failed webhook events for **72 hours** automatically. Beyond that window, replay manually:

Dashboard → Developers → Webhooks → Recent deliveries → filter "Failed" → Resend each.

Bulk replay via Stripe CLI:
```bash
stripe events list --type checkout.session.completed --created[gt]=<unix_ts>
stripe events resend <event_id>
```

After replay, cross-check `profiles.tier = 'paid'` against Stripe's customer list to catch any gaps.

---

## Do NOT build pre-launch (de-scope list)

These features will be requested, will feel important, and are genuine v2 priorities — but will delay ship date with zero impact on your 100-install target:

- **Data export / import** — handle manually via email for 30 days; CSV export in sprint 2
- **Onboarding tutorial** — build only if D7 retention shows it's needed
- **Team / shared workspaces** — different product surface entirely
- **Mobile companion** — out of scope
- **Firefox / Safari / Edge** — Chrome first, always
- **Notion / Todoist / Obsidian integrations** — power-user flattery; build core loop first
- **Focus timer / Pomodoro** — scope expansion
- **In-extension analytics dashboard** — post-launch
- **Custom themes / icon packs** — polish, post-launch
- **Keyboard shortcut customisation** — post-launch
- **Bulk operations** — users don't have enough data in week 1 to need bulk
- **Dunning / retry logic for failed payments** — add before 20 Pro subscribers; Stripe's default (3 retries over 7 days) is OK until then
- **Error monitoring** — Sentry is Phase 8, day-1 — not a blocker
- **A/B testing pricing/CTAs** — you need volume for meaningful tests; run nothing at 100 users
- **Full web dashboard** — separate product surface, deliberately deferred

**Rule for resisting additions:** "Does this change whether someone installs and keeps the extension after one week?" If no, post-launch.

---

## Final launch gate checklist

### Brand
- [ ] Name confirmed, trademark checked (USPTO TESS Class 009 + 042)
- [ ] Domain registered + Cloudflare DNS
- [ ] Logo in all required formats (128/48/32/16 PNG + SVG master, light + dark)
- [ ] `support@yourdomain` working and tested inbound + outbound

### Legal
- [ ] `/terms` live
- [ ] `/privacy` updated with subprocessors, data retention, right to deletion, GDPR transfer mechanism
- [ ] Supabase DPA signed
- [ ] Stripe DPA executed
- [ ] Refund policy documented

### Commercial
- [ ] Stripe production account identity-verified
- [ ] Bank account connected, payout schedule set
- [ ] Live-mode Products + Prices created (monthly + yearly)
- [ ] Restricted API key in use (not root `sk_live_`)
- [ ] Stripe Tax enabled

### Supabase
- [ ] Migrations 001–009 applied (gap at 006 intentional)
- [ ] `__dev_mode_enabled` table does NOT exist in prod
- [ ] Auto-pause disabled
- [ ] RLS enabled on all `public.*` tables
- [ ] Edge functions deployed
- [ ] Redirect URLs include `*.chromiumapp.org/*` and `chrome-extension://<ID>/*`
- [ ] Baseline backup taken

### CWS
- [ ] Developer account created ($5 paid)
- [ ] Listing assets uploaded (icon, promo tiles, 3–5 screenshots)
- [ ] Listing copy finalised with explicit free vs Pro disclosure
- [ ] Privacy Practices form completed
- [ ] Single-purpose statement written
- [ ] Permissions justifications filled in (including the optional `history` justification)
- [ ] `package.json` version = `"1.0.0"` or higher
- [ ] Extension ID noted
- [ ] Both CWS submissions through review

### Google OAuth
- [ ] GCP production project exists
- [ ] Consent screen in Production mode + verification submitted
- [ ] Chrome Extension OAuth client (Client 1) — item ID = CWS extension ID
- [ ] Web application OAuth client (Client 2) — used by Supabase Auth
- [ ] Supabase Auth configured with Web application Client ID + Secret

### Landing page
- [ ] Live on custom domain with valid SSL
- [ ] `/payment/success` and `/payment/cancel` pages exist
- [ ] OG image + `metadataBase` updated to real domain
- [ ] robots.txt + sitemap.xml live
- [ ] Pre-launch state: waitlist form (not broken `mailto:` CTAs)

### Observability
- [ ] Sentry DSN in `.env.production` + initialised
- [ ] UptimeRobot monitors configured
- [ ] Stripe notification settings (failed payments, disputes, payout failures)
- [ ] Log drain configured (if on free Supabase)

### Pre-launch content
- [ ] Product Hunt draft written (including maker's comment)
- [ ] HN Show HN draft written
- [ ] Tweet thread drafted
- [ ] Personal network DM list (20–30 names) prepared
- [ ] 3–5 beta users briefed on launch day ask
- [ ] Waitlist email drafted

### Go/no-go
- [ ] Production Stripe keys in build (NOT test keys)
- [ ] Real $3 charge tested end-to-end + refunded
- [ ] Privacy policy URL live + accessible
- [ ] Extension installs cleanly on fresh Chrome profile
- [ ] Full Phase 10.2 E2E passed

---

## Immediate next actions (in order)

1. **Check `launchpad.app` domain availability today.** If taken or premium-priced, start the rename process before anything else blocks.
2. **USPTO TESS search** for your candidate name in Class 009 and 042.
3. **Register domain** (Cloudflare Registrar).
4. **Set up email forwarding** (ImprovMX → personal Gmail). This unblocks the CWS dev account creation.
5. **Pick a waitlist tool** (Loops.so, Tally, or simple Google Form) so the landing page Install CTAs can be swapped from `mailto:` to a real capture form.
6. **Create CWS developer account** ($5) — also requires a dedicated business Google account first.

Everything from Phase 1 can happen this week. The rest is sequenced by the dependency chain at the top of this doc.
