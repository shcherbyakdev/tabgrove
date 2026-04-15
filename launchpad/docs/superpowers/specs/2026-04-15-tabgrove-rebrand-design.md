# Tabgrove Rebrand — Design

**Date:** 2026-04-15
**Status:** Spec (pending approval → plan)
**Context:** Pre-launch rebrand from "Launchpad" to "Tabgrove" before Chrome Web Store submission.

## Goal

Rename the product from "Launchpad" to "Tabgrove" across every surface a user sees, plus the internal code layer (packages, symbols, storage keys, logs) so the codebase stays consistent. Leave the repo directory and historical docs alone.

## Why now

Pre-launch is the only cheap moment to rename. No users means no storage-key migration pain, no CWS listing update, no SEO cost. The new name's grove metaphor (a calm, cohesive cluster) also fits the product's daily-clarity positioning better than Launchpad's rocket/forward motif.

## Scope

### In scope

| Layer | Change |
|---|---|
| Landing page copy | "Launchpad" → "Tabgrove" in all visible text, headers, footers, page titles, OG metadata |
| Extension manifest | `name: "Launchpad"` → `"Tabgrove"`, command description `"Save to Launchpad"` → `"Save to Tabgrove"` |
| Extension HTML titles | `New Tab — Launchpad`, `Launchpad Settings`, `Launchpad` (popup) → Tabgrove equivalents |
| Context menu | `"Save to Launchpad with screenshot"` → `"Save to Tabgrove with screenshot"` |
| Root package name | `"name": "launchpad"` → `"tabgrove"` in `package.json` |
| Workspace packages | `@launchpad/shared`, `@launchpad/ui`, `@launchpad/extension`, `@launchpad/web`, `@launchpad/storage-chrome`, `@launchpad/storage-supabase` → `@tabgrove/*`. Also update the `description` field in `apps/web/package.json` ("Launchpad marketing site…" → "Tabgrove marketing site…"). |
| Exported symbols | `createLaunchpadStore` → `createTabgroveStore`, `LaunchpadState` → `TabgroveState`, `LaunchpadData` (`packages/shared/src/types.ts`) → `TabgroveData` |
| Storage keys | `launchpad_theme_pref` → `tabgrove_theme_pref`, `launchpad_supabase_session` → `tabgrove_supabase_session`, `__launchpad_capture_error` → `__tabgrove_capture_error`, `SCREENSHOT_STORAGE_KEY_PREFIX = "launchpad_screenshot_"` (`packages/shared/src/screenshot.ts`) → `"tabgrove_screenshot_"`, `launchpad-sidebar-mode` localStorage key (`apps/extension/components/newtab-layout.tsx`) → `tabgrove-sidebar-mode` |
| Console prefix | `[Launchpad]` → `[Tabgrove]` — project-wide sweep across `apps/` and `packages/` (confirmed occurrences in `packages/shared/src/store.ts`, `packages/storage-supabase/src/adapter.ts`, `packages/storage-supabase/src/client.ts`, `apps/extension/lib/billing.ts`, `apps/extension/lib/auth.ts`, `apps/extension/entrypoints/background.ts`, `apps/extension/entrypoints/newtab/main.tsx`) |
| Supabase local config | `project_id = "launchpad"` → `"tabgrove"` in `supabase/config.toml` |
| DB migration comment | `-- Supabase migration: Launchpad initial schema` → Tabgrove wording (no schema changes) |
| Dev-migration docs | `supabase_db_launchpad` → `supabase_db_tabgrove` container name reference in comments |
| Billing function redirect URLs | `https://launchpad.app/payment/*` → `https://tabgrove.app/payment/*` (placeholder, real domain TBD) |
| Live docs | `smart-plan-board-claude-code-config/CLAUDE.md` (sibling folder, same git repo), `smart-plan-board-claude-code-config/docs/PRD.md`, `launchpad/docs/LAUNCH_GUIDE.md`, `launchpad/docs/PRODUCTION_CHECKLIST.md`, `launchpad/docs/LOCAL_SETUP.md`, `launchpad/apps/web/README.md` — references to the product name in prose (including the `LaunchpadData` example in PRD.md) |
| Visual identity | Replace lightning-bolt glyph in `apps/web/app/layout.tsx` header with a Lucide `sprout`-style inline SVG. Keep existing accent color. |

### Out of scope

| Item | Reason |
|---|---|
| Rename repo directory `launchpad/` → `tabgrove/` | Cosmetic; breaks IDE workspaces, worktrees, open branches. Can be done later as a pure mechanical move. |
| Historical specs/plans in `docs/superpowers/specs/` and `docs/superpowers/plans/` | Historical record — these documents were written when the product was called Launchpad. Leave their content untouched. New specs (like this one) use Tabgrove. |
| Git branch names, commit history | Unchanged; rewriting history pre-launch is unnecessary churn. |
| Actual DB table names, column names, RLS policies | None reference "launchpad" — already neutral (`items`, `spaces`, `users`, etc.). No schema change needed. |
| Chrome Web Store listing, domain registration, favicon/extension PNG icons | External to this repo. Tracked as follow-up tasks. |
| Accent color / full theme redesign | Separate design pass; cascades into extension tokens. |
| Tagline | "Open a tab. Know what matters today." describes user behaviour, not brand identity. See "Tagline stays" under Key decisions. |

## Key decisions

### Storage keys: hard reset, not migration

Pre-launch, no users. The five affected keys are:
- `launchpad_theme_pref` — loses theme on first new-tab; falls back to `system` default. Acceptable.
- `launchpad_supabase_session` — user re-authenticates on first open. Acceptable pre-launch.
- `__launchpad_capture_error` — transient capture-error flag. No user impact.
- `launchpad_screenshot_*` (prefix used for per-item screenshot blobs in `chrome.storage.local`) — hard reset means any blobs stored under the old prefix become orphaned. Pre-launch, no real data to orphan; the cleanup sweep in `newtab/main.tsx` that deletes legacy blobs will also be updated to the new prefix as part of this rename.
- `launchpad-sidebar-mode` (browser `localStorage` key storing the user's sidebar expanded/collapsed preference; hyphen-separated, not underscore — different naming style from the `chrome.storage` keys above) — loses sidebar-mode preference on first load; falls back to default. Acceptable.

Writing a migration-on-read shim would be wasted code. If beta testers exist at implementation time, revisit.

### Header icon: Lucide `sprout`

Options considered:
- **Keep bolt** — rejected, incongruous with grove metaphor.
- **Leaf** — single leaf reads too generic.
- **Tree** — heavy at 14px.
- **Sprout** (recommended) — reads as "a place where things are planted and grow," matches the product's capture-then-return loop. Already exists in Lucide; we'll inline the SVG path to match the existing pattern (no new dep).

The current header uses inline SVG, not the Lucide component, so we'll copy the `sprout` SVG path in rather than adding an import.

### Package naming: scoped `@tabgrove/*`

Mirrors the existing `@launchpad/*` pattern exactly — no structural change, just a string replace in `package.json` files and all imports. TypeScript will catch any straggler imports at `pnpm typecheck`.

### Supabase project_id change impact

Changing `project_id = "launchpad"` → `"tabgrove"` in `supabase/config.toml` renames the local Docker containers (`supabase_db_launchpad` → `supabase_db_tabgrove`) and creates a fresh volume. Requires one `supabase stop && supabase start` cycle. On restart, the CLI replays every migration file in `supabase/migrations/` into the new volume from scratch — so **any uncommitted local schema changes (ad-hoc SQL, seed data typed into the local DB) are lost**. Before this step, ensure all schema work is captured as committed migration files. Does not affect any hosted Supabase project (that's a separate, cloud-side concern).

### Domain placeholder

`https://launchpad.app` in `supabase/functions/billing/index.ts` is already aspirational (the domain isn't registered). Changing it to `https://tabgrove.app` keeps it aspirational but consistent. **Hard constraint: do not deploy the billing function to Supabase cloud until the chosen domain resolves.** A successful Stripe checkout redirecting to an unresolvable URL silently swallows the session — users pay, get no confirmation, and the flow fails in production. Domain acquisition is tracked outside this spec, but deploys of `supabase/functions/billing` are gated on it.

### Tagline stays

"Open a tab. Know what matters today." is kept unchanged. The tagline describes user behaviour, not brand identity — it has no "launch" or "pad" language that ties it to the old name. A rebrand that changes a name-agnostic tagline creates churn without value.

## Migration order

Ordered so each step leaves the codebase in a compiling, test-passing state:

1. **Packages first.** Rename all `@launchpad/*` workspace packages (including `@launchpad/web`) to `@tabgrove/*` in their own `package.json` files. Update all imports across `apps/` and `packages/`. Update `pnpm-workspace.yaml` if it references package names explicitly (it typically uses globs — no change). Run `pnpm install` to regenerate the lockfile. Verify `pnpm typecheck` passes before moving on.
2. **Exported symbols.** Rename `createLaunchpadStore` → `createTabgroveStore`, `LaunchpadState` → `TabgroveState`, and `LaunchpadData` → `TabgroveData` at their definition sites in `packages/shared/src/store.ts` and `packages/shared/src/types.ts`, then find-replace all call sites. **Test files (`packages/shared/tests/store.test.ts`, `store-home.test.ts`, `screenshot.test.ts`) import these symbols directly by relative path — update them in the same commit as the definition sites.** TypeScript catches stragglers in production code; `pnpm test` catches test-file stragglers.
3. **Storage keys & console prefix — project-wide sweep.** Rename `SCREENSHOT_STORAGE_KEY_PREFIX` value, `launchpad_theme_pref`, `launchpad_supabase_session`, `__launchpad_capture_error`. Console `[Launchpad]` → `[Tabgrove]` across `apps/` and `packages/` (not just the extension — `packages/shared/src/store.ts` and `packages/storage-supabase/src/*.ts` also log with this prefix). Use a repo-wide find-replace, then verify with `rg '\[Launchpad\]' apps/ packages/` returning zero.
4. **User-facing strings.** Manifest, page titles (popup, newtab, options), landing copy (layout.tsx, page.tsx, payment pages, support/privacy), extension components that show the name (greeting, settings-view, etc.).
5. **Visual.** Swap the header glyph in `apps/web/app/layout.tsx` from the bolt path to the sprout path. Eyeball the new glyph next to the existing accent color in a browser before committing — if it clashes, accept it for now and add an accent refresh to follow-up.
6. **Supabase layer.** `config.toml` project_id, migration-file comment, dev-migration docs (`supabase_db_launchpad` → `supabase_db_tabgrove` in comments), billing function redirect URLs. Before running `supabase stop && supabase start`, confirm all local schema changes are committed as files in `supabase/migrations/`.
7. **Docs.** `CLAUDE.md`, `docs/LAUNCH_GUIDE.md`, `docs/PRODUCTION_CHECKLIST.md`, `docs/LOCAL_SETUP.md`, `apps/web/README.md`. Historical specs/plans in `docs/superpowers/specs/` and `docs/superpowers/plans/` stay untouched.
8. **Verify.** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` all green. Final sweep: `rg -i launchpad apps/ packages/ supabase/ CLAUDE.md docs/*.md apps/web/README.md` returns zero. Load the extension unpacked locally, confirm new tab renders, manifest shows Tabgrove, sign-in flow still works, capture still works.

## Success criteria

- `rg -i 'launchpad'` in `launchpad/apps/`, `launchpad/packages/`, `launchpad/supabase/`, `launchpad/docs/*.md` (top-level docs only), `launchpad/apps/web/README.md`, `smart-plan-board-claude-code-config/CLAUDE.md`, `smart-plan-board-claude-code-config/docs/PRD.md` returns zero results. Historical files under `launchpad/docs/superpowers/specs/`, `launchpad/docs/superpowers/plans/`, `smart-plan-board-claude-code-config/docs/superpowers/`, and `smart-plan-board-claude-code-config/.superpowers/` are explicitly exempt.
- `pnpm typecheck`, `pnpm test`, `pnpm build` all pass. (`pnpm lint` is intentionally NOT gated — biome isn't installed as a dep at baseline; see launch-blocking follow-ups. Pre-existing issue, orthogonal to the rebrand.)
- Extension loads and displays "Tabgrove" in Chrome's extension bar.
- New-tab page title reads "New Tab — Tabgrove".
- Landing page at `apps/web` shows Tabgrove branding and the sprout glyph.
- Sprout glyph rendered next to the current accent color does not clash visually (eyeball check in browser at 14px header size).
- Supabase local dev (`supabase start`) succeeds with the new project_id on a fresh volume.
- Sign-in flow works end-to-end on a fresh Chrome profile (no migration fallback needed since pre-launch).

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Missed import after package rename | `pnpm typecheck` catches all unresolved module imports. CI runs it. |
| Hardcoded `"launchpad"` string somewhere we missed | `rg -i launchpad` sweep at the end; acceptance criterion. |
| Storage key reset loses a local tester's theme/session | Accept it pre-launch. If testers complain, add a one-time migration shim. |
| Supabase dev restart hiccup | Documented in migration step 6; one `supabase stop && supabase start` cycle. |
| Old branches carry `@launchpad/*` imports and conflict on merge | Rebase or resolve on next merge. No way to avoid this; cost of any rename. |

## Pre-execution gate

Verify these **before** starting implementation. Each one, if left to chance, can render the rebrand worthless:

- **Chrome Web Store name availability** — search CWS for "Tabgrove"; confirm no conflicting published extension.
- **Domain WHOIS** — confirm `tabgrove.app` (or chosen domain) is available to register. If not, pick an alternative before the spec freezes — the domain name threads through `supabase/functions/billing/index.ts`, landing OG metadata, and documentation.
- **Social handles** — check `@tabgrove` (or chosen variant) on X/Twitter, GitHub organization name, Product Hunt, and Bluesky. Not all must be identical, but they should be consistent enough to recognize as the same brand.
- **Trademark sweep (light)** — a quick USPTO TESS / EUIPO search for "Tabgrove" in software/SaaS classes. Not a legal clearance, but catches obvious conflicts.

If any of these fail, pause and reconsider the name. Implementation should not start until the user has confirmed all four.

## Launch-blocking follow-ups (not in this spec, but required before CWS submission)

These items are outside the scope of this rebrand but must be completed before the extension can actually ship:

- **Extension icon PNG set** — the extension currently has no `public/` directory and ships with WXT's default generic icons. A branded PNG set (`icon16.png`, `icon48.png`, `icon128.png`) must be produced, added to `apps/extension/public/` (or equivalent WXT location), and referenced from `wxt.config.ts`. This is independent of the rebrand — even Launchpad would have needed this for CWS.
- **Install and green `pnpm lint`** — `@biomejs/biome` is referenced in every package's lint script but is not a declared dependency anywhere, nor is it globally installed. `pnpm lint` has never worked on this repo. To fix: add `@biomejs/biome` (latest 1.x, matched to whatever `biome.json` config expects) as a root `devDependency`, run `pnpm install`, then `pnpm lint` — and fix whatever lint errors the first real pass surfaces. Independent of the rebrand, so the rebrand's verify steps skip lint; this must be resolved before CWS submission so future regressions are caught by CI.
- **Domain acquisition** — register `tabgrove.app` (or chosen). **The billing Supabase function (`supabase/functions/billing/index.ts`) must not be deployed until the domain resolves** — otherwise successful Stripe sessions silently redirect to an unresolvable URL.
- **Marketing screenshots** — the launch guide (`docs/LAUNCH_GUIDE.md`, committed in `d86c03f`) references screenshots that were taken when the product was called Launchpad. Re-capture them after the rebrand lands.
- **CWS listing copy** — short description, long description, category selection, screenshots, promo images. Not in-repo.

## Non-blocking follow-ups

- Rename the repo directory `launchpad/` → `tabgrove/` once all open branches are merged (pure mechanical move, separate PR).
- Consider accent color refresh if the sprout glyph feels stylistically off against the current accent.
