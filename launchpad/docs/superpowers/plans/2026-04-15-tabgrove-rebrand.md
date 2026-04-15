# Tabgrove Rebrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the product from "Launchpad" to "Tabgrove" across every user-facing surface plus the internal code layer (packages, symbols, storage keys, console prefix, Supabase local config, and a header glyph swap). Repo directory and historical docs stay untouched.

**Architecture:** This is a rename, not a feature build — no new tests are written. Each task performs targeted find/replace, commits atomically, and verifies the codebase still compiles and tests still pass. Tasks are ordered so each leaves the repo in a green state. Spec: `launchpad/docs/superpowers/specs/2026-04-15-tabgrove-rebrand-design.md`.

**Tech Stack:** TypeScript 5, pnpm 9, Turborepo, React 18, Next.js 14 (landing), WXT (extension), Tailwind 4, Zustand, Supabase, Vitest, Biome.

## Path conventions

- **Git repository root:** `/Users/andriishcherbiak/Pet projects/smart-plan-board/` — this one git repo contains TWO sibling trees that are both in scope:
  - `launchpad/` — the monorepo (extension + landing + packages + supabase)
  - `smart-plan-board-claude-code-config/` — CLAUDE.md + PRD live here
- **Working directory for pnpm commands:** always `launchpad/` — run `cd launchpad` before any `pnpm …` invocation. All pnpm paths (`packages/…`, `apps/…`) are relative to `launchpad/`.
- **Working directory for git commands:** either the git root or inside `launchpad/` works — git resolves relative to the worktree root.
- File paths in this plan are shown either as `launchpad/<path>` or `smart-plan-board-claude-code-config/<path>` from the git root, so there's no ambiguity about which tree is meant.

---

## Task 0: Pre-execution gate (human verification)

**This task is a hard gate. Do not start Task 1 until the user has confirmed all four items below.** If any check fails, pause and ask the user before continuing — if the chosen name is taken or trademarked, a large chunk of this plan needs to be redone with a different name.

- [ ] **Step 1: Confirm Chrome Web Store name availability**

  Search the Chrome Web Store for "Tabgrove". Confirm no published extension already uses that exact name (case-insensitive).
  Expected: no existing extension named "Tabgrove". If one exists, halt and surface to user.

- [ ] **Step 2: Confirm domain availability**

  Run a WHOIS check on `tabgrove.app`. Confirm the domain is available (or already owned by the user).
  Expected: domain is acquirable. If taken and not by the user, halt and ask for an alternative — the alternative name threads through `supabase/functions/billing/index.ts`, landing OG metadata, and documentation.

- [ ] **Step 3: Confirm social handles**

  Check `@tabgrove` (or the user's chosen variant) on X/Twitter, GitHub organization, Product Hunt, and Bluesky. Note which are available.
  Expected: enough handles are available to form a consistent brand. If `@tabgrove` is taken on critical platforms, surface to user before continuing.

- [ ] **Step 4: Confirm light trademark sweep**

  Run a USPTO TESS search for "Tabgrove" in classes 9 (software) and 42 (SaaS). Not legal clearance — just a quick conflict check.
  Expected: no obvious trademark conflict. If a conflict exists, halt and surface to user.

- [ ] **Step 5: Get explicit user sign-off**

  Ask the user: "Pre-execution gate checks: CWS — [available/taken], domain — [status], handles — [status], trademark — [status]. Proceed with implementation?"
  Wait for explicit approval. Do not proceed without it.

---

## Task 1: Rename workspace packages (@launchpad/* → @tabgrove/*)

**Files:**
- Modify: `launchpad/package.json`
- Modify: `launchpad/packages/shared/package.json`
- Modify: `launchpad/packages/ui/package.json`
- Modify: `launchpad/packages/storage-chrome/package.json`
- Modify: `launchpad/packages/storage-supabase/package.json`
- Modify: `launchpad/apps/extension/package.json`
- Modify: `launchpad/apps/web/package.json`
- Modify: every file under `launchpad/apps/` and `launchpad/packages/` that imports from `@launchpad/*` (TypeScript/TSX)

**Note on `pnpm-workspace.yaml`:** Already uses globs (`packages/*`, `apps/*`) — no change needed. Verified.

- [ ] **Step 1: Enumerate `@launchpad/*` import sites**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg -l '@launchpad/' apps/ packages/`
  Expected: a list of ~40+ TypeScript/TSX files. Keep this list in mind — you'll verify zero occurrences after the rename.

- [ ] **Step 2: Update each package's own `name` field in `package.json`**

  Edit the seven `package.json` files above:
  - `launchpad/package.json`: `"name": "launchpad"` → `"name": "tabgrove"`
  - `launchpad/packages/shared/package.json`: `"name": "@launchpad/shared"` → `"name": "@tabgrove/shared"`
  - `launchpad/packages/ui/package.json`: `"name": "@launchpad/ui"` → `"name": "@tabgrove/ui"`
  - `launchpad/packages/storage-chrome/package.json`: `"name": "@launchpad/storage-chrome"` → `"name": "@tabgrove/storage-chrome"`
  - `launchpad/packages/storage-supabase/package.json`: `"name": "@launchpad/storage-supabase"` → `"name": "@tabgrove/storage-supabase"`
  - `launchpad/apps/extension/package.json`: `"name": "@launchpad/extension"` → `"name": "@tabgrove/extension"`
  - `launchpad/apps/web/package.json`: `"name": "@launchpad/web"` → `"name": "@tabgrove/web"`, and also update the `"description"` field from `"Launchpad marketing site: landing, privacy, support"` → `"Tabgrove marketing site: landing, privacy, support"`

- [ ] **Step 3: Update `dependencies` blocks in consumer packages**

  In `launchpad/apps/extension/package.json`, replace the four `@launchpad/*` dep keys with `@tabgrove/*` equivalents (values stay as `"workspace:*"`). Same pattern for any other package-json that lists `@launchpad/*` as a dependency (none currently, but verify).

  After this step, run: `rg '"@launchpad/' launchpad/ --glob '*.json'`
  Expected: zero matches.

- [ ] **Step 4: Project-wide rename of import strings**

  Replace every occurrence of `@launchpad/` with `@tabgrove/` across `.ts`, `.tsx`, `.js`, `.mjs` files under `launchpad/apps/` and `launchpad/packages/`. Covers both `import … from "@launchpad/shared"` and `import("@launchpad/shared")` forms.

  After the replace, run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg '@launchpad/' apps/ packages/`
  Expected: zero matches.

- [ ] **Step 5: Regenerate the pnpm lockfile**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm install`
  Expected: lockfile updates with new package names. No errors. If pnpm complains about unresolved `workspace:` references, something in Step 3 was missed — grep again.

- [ ] **Step 6: Verify typecheck passes**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm typecheck`
  Expected: all packages pass type checking. If errors mention `Cannot find module '@launchpad/…'`, Step 4 missed a file — grep and fix.

- [ ] **Step 7: Verify tests still pass**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm test`
  Expected: all test suites pass. This is the same test set as pre-rename — behaviour is unchanged.

- [ ] **Step 8: Commit**

  ```bash
  git add launchpad/package.json launchpad/packages/ launchpad/apps/ launchpad/pnpm-lock.yaml
  git commit -m "refactor(rebrand): rename @launchpad/* workspace packages to @tabgrove/*"
  ```

---

## Task 2: Rename exported symbols (createLaunchpadStore, LaunchpadState, LaunchpadData)

**Files:**
- Modify: `launchpad/packages/shared/src/store.ts` (definition of `createLaunchpadStore`, `LaunchpadState`)
- Modify: `launchpad/packages/shared/src/types.ts` (definition of `LaunchpadData`)
- Modify: `launchpad/packages/shared/src/index.ts` (re-exports, if any)
- Modify: `launchpad/packages/shared/tests/store.test.ts`
- Modify: `launchpad/packages/shared/tests/store-home.test.ts`
- Modify: `launchpad/packages/shared/tests/screenshot.test.ts`
- Modify: every call site in `launchpad/apps/extension/entrypoints/*` and `launchpad/apps/extension/components/*` (already enumerated by the earlier grep: items-grid, home-view, home-top-bar, today-rail, shortcuts-row, newtab-layout, sign-in-cta, `lib/auth.ts`, `lib/billing.ts`)

- [ ] **Step 1: Enumerate call sites**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg 'createLaunchpadStore|LaunchpadState|LaunchpadData' apps/ packages/`
  Expected: all three symbols appear. Note the file set — both production and test files.

- [ ] **Step 2: Rename at the definition sites**

  In `launchpad/packages/shared/src/store.ts`:
  - Rename the exported function `createLaunchpadStore` → `createTabgroveStore` (both at the declaration and in any JSDoc).
  - Rename the exported type `LaunchpadState` → `TabgroveState`.
  - Rename any internal helpers/types that use the word "Launchpad" (there shouldn't be many beyond these two — spot-check).

  In `launchpad/packages/shared/src/types.ts`:
  - Rename the exported interface `LaunchpadData` → `TabgroveData`.

  In `launchpad/packages/shared/src/index.ts`:
  - If it re-exports by explicit name, update the re-export list. If it uses `export * from "./store"` / `export * from "./types"`, no change is needed.

- [ ] **Step 3: Update all call sites (production code)**

  Project-wide replace across `.ts`, `.tsx` files under `launchpad/apps/`:
  - `createLaunchpadStore` → `createTabgroveStore`
  - `LaunchpadState` → `TabgroveState`
  - `LaunchpadData` → `TabgroveData`

  Verify: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg 'LaunchpadState|LaunchpadData|createLaunchpadStore' apps/`
  Expected: zero matches.

- [ ] **Step 4: Update the three test files in `packages/shared/tests/`**

  These test files import `createLaunchpadStore` (and the related types) by relative path. Replace the symbol names in all three:
  - `launchpad/packages/shared/tests/store.test.ts`
  - `launchpad/packages/shared/tests/store-home.test.ts`
  - `launchpad/packages/shared/tests/screenshot.test.ts`

  Verify: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg 'LaunchpadState|LaunchpadData|createLaunchpadStore' packages/`
  Expected: zero matches.

- [ ] **Step 5: Verify typecheck passes**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm typecheck`
  Expected: no errors. If any remain, the error location will show a call site that missed the rename.

- [ ] **Step 6: Verify tests still pass**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm test`
  Expected: all test suites pass.

- [ ] **Step 7: Commit**

  ```bash
  git add launchpad/packages/ launchpad/apps/
  git commit -m "refactor(rebrand): rename createLaunchpadStore, LaunchpadState, LaunchpadData to Tabgrove-prefixed equivalents"
  ```

---

## Task 3: Rename storage keys

**Files:**
- Modify: `launchpad/packages/shared/src/screenshot.ts` (SCREENSHOT_STORAGE_KEY_PREFIX)
- Modify: `launchpad/apps/extension/lib/theme.ts` (THEME_CACHE_KEY)
- Modify: `launchpad/apps/extension/lib/auth.ts` (SESSION_KEY)
- Modify: `launchpad/apps/extension/entrypoints/background.ts` (`__launchpad_capture_error` and any references)
- Modify: `launchpad/apps/extension/entrypoints/newtab/main.tsx` (legacy screenshot cleanup sweep that hardcodes the prefix)
- Modify: `launchpad/apps/extension/components/newtab-layout.tsx` (`launchpad-sidebar-mode` localStorage key — hyphen-separated, not underscore)

- [ ] **Step 1: Rename `SCREENSHOT_STORAGE_KEY_PREFIX` value**

  In `launchpad/packages/shared/src/screenshot.ts`, change:
  ```ts
  export const SCREENSHOT_STORAGE_KEY_PREFIX = "launchpad_screenshot_"
  ```
  to:
  ```ts
  export const SCREENSHOT_STORAGE_KEY_PREFIX = "tabgrove_screenshot_"
  ```
  The constant name stays; only the string value changes.

- [ ] **Step 2: Rename `launchpad_theme_pref` in `apps/extension/lib/theme.ts`**

  Change:
  ```ts
  const THEME_CACHE_KEY = "launchpad_theme_pref"
  ```
  to:
  ```ts
  const THEME_CACHE_KEY = "tabgrove_theme_pref"
  ```

- [ ] **Step 3: Rename `launchpad_supabase_session` in `apps/extension/lib/auth.ts`**

  Change:
  ```ts
  const SESSION_KEY = "launchpad_supabase_session"
  ```
  to:
  ```ts
  const SESSION_KEY = "tabgrove_supabase_session"
  ```

- [ ] **Step 4: Rename `__launchpad_capture_error` in `apps/extension/entrypoints/background.ts`**

  Find every occurrence of the string literal `"__launchpad_capture_error"` (and any bare `__launchpad_capture_error` key access) and replace with `"__tabgrove_capture_error"`. Also grep content scripts / overlays for any matching read side.

  Verify: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg '__launchpad_capture_error' apps/ packages/`
  Expected: zero matches.

- [ ] **Step 5: Update the legacy-screenshot cleanup sweep in `apps/extension/entrypoints/newtab/main.tsx`**

  This file contains cleanup code that iterates over `chrome.storage.local` keys and deletes keys starting with the screenshot prefix. The prefix is now imported via `SCREENSHOT_STORAGE_KEY_PREFIX` (updated in Step 1), so if the cleanup uses the constant, no additional change is needed. If any string literal `"launchpad_screenshot_"` is hardcoded, replace with the imported constant or with `"tabgrove_screenshot_"`.

  Verify: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg 'launchpad_screenshot_' apps/ packages/`
  Expected: zero matches.

- [ ] **Step 6: Rename `launchpad-sidebar-mode` in `apps/extension/components/newtab-layout.tsx`**

  Find the two occurrences of `"launchpad-sidebar-mode"` (one `localStorage.getItem`, one `localStorage.setItem`) and replace both with `"tabgrove-sidebar-mode"`. Note: hyphen, not underscore — do not confuse with the other keys.

  Verify: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg 'launchpad-sidebar-mode' apps/`
  Expected: zero matches.

- [ ] **Step 7: Full storage-key sweep**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg -i 'launchpad[_-]' apps/ packages/`
  Expected: zero matches. (The regex covers both `launchpad_` and `launchpad-` variants.)

- [ ] **Step 8: Verify typecheck and tests**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm typecheck && pnpm test`
  Expected: all pass. The storage keys are string values, so TS won't catch stragglers — the grep in Step 7 is the real gate.

- [ ] **Step 9: Commit**

  ```bash
  git add launchpad/packages/ launchpad/apps/
  git commit -m "refactor(rebrand): rename launchpad_* / launchpad- storage keys to tabgrove_ / tabgrove- equivalents"
  ```

---

## Task 4: Replace `[Launchpad]` console prefix

**Files (confirmed occurrences):**
- `launchpad/packages/shared/src/store.ts`
- `launchpad/packages/storage-supabase/src/adapter.ts`
- `launchpad/packages/storage-supabase/src/client.ts`
- `launchpad/apps/extension/lib/billing.ts`
- `launchpad/apps/extension/lib/auth.ts`
- `launchpad/apps/extension/entrypoints/background.ts`
- `launchpad/apps/extension/entrypoints/newtab/main.tsx`
- `launchpad/apps/extension/components/popup-form.tsx` (confirmed line 227)

- [ ] **Step 1: Project-wide replace of the literal `[Launchpad]`**

  Replace every occurrence of the exact string `[Launchpad]` with `[Tabgrove]` across `.ts` and `.tsx` files under `launchpad/apps/` and `launchpad/packages/`. Preserve surrounding quotes and concatenations (e.g., `"[Launchpad] Failed to load"` → `"[Tabgrove] Failed to load"`).

- [ ] **Step 2: Verify zero residual occurrences**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg '\[Launchpad\]' apps/ packages/`
  Expected: zero matches.

- [ ] **Step 3: Verify typecheck and tests**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm typecheck && pnpm test`
  Expected: all pass. Console strings aren't type-checked; this is belt-and-suspenders.

- [ ] **Step 4: Commit**

  ```bash
  git add launchpad/packages/ launchpad/apps/
  git commit -m "refactor(rebrand): replace [Launchpad] console prefix with [Tabgrove]"
  ```

---

## Task 5: Update user-facing strings

**Files:**
- Modify: `launchpad/apps/extension/wxt.config.ts` (manifest `name`, `description`, command description)
- Modify: `launchpad/apps/extension/entrypoints/popup/index.html` (`<title>Launchpad</title>`)
- Modify: `launchpad/apps/extension/entrypoints/newtab/index.html` (`<title>New Tab — Launchpad</title>`)
- Modify: `launchpad/apps/extension/entrypoints/options/index.html` (`<title>Launchpad Settings</title>`)
- Modify: `launchpad/apps/extension/entrypoints/background.ts` (context menu title `"Save to Launchpad with screenshot"`)
- Modify: `launchpad/apps/extension/components/popup-form.tsx` (line 321: `<h1 …>Launchpad</h1>`)
- Modify: `launchpad/apps/extension/components/sidebar.tsx` (line ~75: `Launchpad` brand text)
- Modify: `launchpad/apps/extension/components/settings-view.tsx` (line ~357: `Launchpad v{version}`)
- Modify: `launchpad/apps/web/app/layout.tsx` (metadata title `"Launchpad — Daily Command Center"` appears twice, header brand text, footer `© Launchpad`)
- Modify: `launchpad/apps/web/app/page.tsx` (mockup label ~line 373, FAQ body ~lines 797–798)
- Modify: `launchpad/apps/web/app/privacy/page.tsx` (metadata title + description + 6 body mentions)
- Modify: `launchpad/apps/web/app/support/page.tsx` (metadata title + description + 3 body mentions)
- Modify: `launchpad/apps/web/app/payment/success/page.tsx` (metadata title `"You're in — Launchpad Pro"`, description)
- Modify: `launchpad/apps/web/app/payment/cancel/page.tsx` (metadata title `"Checkout cancelled — Launchpad"`)

- [ ] **Step 1: Update extension manifest (`wxt.config.ts`)**

  In `launchpad/apps/extension/wxt.config.ts`, change:
  - `name: "Launchpad"` → `name: "Tabgrove"`
  - The `commands._execute_action.description` value `"Save to Launchpad"` → `"Save to Tabgrove"`
  - The top-level `description` stays ("Open a tab. Know what matters today.") — it's already name-agnostic per the tagline decision in the spec.

- [ ] **Step 2: Update HTML `<title>` tags**

  - `launchpad/apps/extension/entrypoints/popup/index.html`: `<title>Launchpad</title>` → `<title>Tabgrove</title>`
  - `launchpad/apps/extension/entrypoints/newtab/index.html`: `<title>New Tab — Launchpad</title>` → `<title>New Tab — Tabgrove</title>`
  - `launchpad/apps/extension/entrypoints/options/index.html`: `<title>Launchpad Settings</title>` → `<title>Tabgrove Settings</title>`

- [ ] **Step 3: Update context menu string in `background.ts`**

  In `launchpad/apps/extension/entrypoints/background.ts`, change the context-menu `title` literal `"Save to Launchpad with screenshot"` → `"Save to Tabgrove with screenshot"`.

- [ ] **Step 4: Update extension UI components that display the brand name**

  - `launchpad/apps/extension/components/popup-form.tsx` line 321: `<h1 className="font-display text-sm font-semibold text-text">Launchpad</h1>` → replace text with `Tabgrove`.
  - `launchpad/apps/extension/components/sidebar.tsx` line ~75: the brand name text `Launchpad` → `Tabgrove`.
  - `launchpad/apps/extension/components/settings-view.tsx` line ~357: `Launchpad v{chrome.runtime.getManifest().version}` → `Tabgrove v{chrome.runtime.getManifest().version}`.

  Verify: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg -i 'launchpad' apps/extension/`
  Expected: zero matches.

- [ ] **Step 5: Update landing-page layout (`apps/web/app/layout.tsx`)**

  Three distinct edits in `launchpad/apps/web/app/layout.tsx`:
  - Metadata `title` field (line 6): `"Launchpad — Daily Command Center"` → `"Tabgrove — Daily Command Center"`
  - Metadata `openGraph.title` (line 12): same replacement.
  - Header brand span (line 40): `<span …>Launchpad</span>` → `<span …>Tabgrove</span>`
  - Footer copyright (line 58): `© {new Date().getFullYear()} Launchpad.` → `© {new Date().getFullYear()} Tabgrove.`

  Do not touch the bolt `<path …>` glyph yet — that's Task 6.

- [ ] **Step 6: Update landing-page hero/FAQ copy (`apps/web/app/page.tsx`)**

  In `launchpad/apps/web/app/page.tsx`:
  - Around line 373 (mockup label): `<span …>Launchpad</span>` → `<span …>Tabgrove</span>`
  - Around lines 797–798 (FAQ question/answer about browsing history): replace both "Launchpad" occurrences with "Tabgrove".

- [ ] **Step 7: Update privacy, support, and payment pages**

  - `launchpad/apps/web/app/privacy/page.tsx`: replace every "Launchpad" with "Tabgrove" (7 occurrences incl. metadata title, description, and body copy on lines 18, 23, 46, 58, 88, 116).
  - `launchpad/apps/web/app/support/page.tsx`: replace every "Launchpad" with "Tabgrove" (4 occurrences incl. metadata title/description and body lines 64, 67, 77).
  - `launchpad/apps/web/app/payment/success/page.tsx`: metadata title `"You're in — Launchpad Pro"` → `"You're in — Tabgrove Pro"`, metadata description mention → `"Welcome to Tabgrove Pro. …"`.
  - `launchpad/apps/web/app/payment/cancel/page.tsx`: metadata title `"Checkout cancelled — Launchpad"` → `"Checkout cancelled — Tabgrove"`.

- [ ] **Step 8: Verify sweep (excluding Supabase, docs, and this plan's own spec)**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg -i 'launchpad' apps/`
  Expected: zero matches.

- [ ] **Step 9: Verify typecheck, tests**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/.worktrees/feat-tabgrove-rebrand/launchpad" && pnpm typecheck && pnpm test`
  Expected: all pass. (Note: `pnpm lint` is intentionally skipped — biome isn't installed as a dep at baseline; see launch-blocking follow-ups in the spec. This is orthogonal to the rebrand.)

- [ ] **Step 10: Commit**

  ```bash
  git add launchpad/apps/
  git commit -m "refactor(rebrand): update user-facing strings from Launchpad to Tabgrove across extension and landing"
  ```

---

## Task 6: Swap the header glyph from lightning bolt to sprout

**Files:**
- Modify: `launchpad/apps/web/app/layout.tsx` (the inline `<svg>` in `SiteHeader`)

- [ ] **Step 1: Locate the current bolt path**

  In `launchpad/apps/web/app/layout.tsx`, find the inline SVG inside `SiteHeader` (around lines 36–38). The current single `<path>` is:
  ```jsx
  <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
  ```

- [ ] **Step 2: Replace with Lucide's `sprout` icon paths**

  Replace the single `<path>` with the four paths from Lucide `sprout` (viewBox `0 0 24 24`, stroke 2.5, same stroke-linecap/linejoin as existing — the enclosing `<svg>` attributes stay unchanged):

  ```jsx
  <path d="M7 20h10" />
  <path d="M10 20c5.5-2.5.8-6.4 3-10" />
  <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
  <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
  ```

  The `<svg>` wrapper (width=14, height=14, viewBox=0 0 24 24, stroke=currentColor, strokeWidth=2.5, strokeLinecap=round, strokeLinejoin=round, className="text-accent") stays identical.

- [ ] **Step 3: Visually verify the new glyph**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm --filter @tabgrove/web dev`
  Open the local dev URL (usually http://localhost:3001), confirm the header shows the sprout glyph rendered against the current `bg-accent-subtle` background with `text-accent` stroke color. Check:
  - The glyph is legible at 14px (should read as a small plant/sprout, not a blob).
  - The color combination does not clash visually (if it does — sprout green inside a different accent — document it in the PR description; the spec allows deferring a full accent refresh to follow-up).

- [ ] **Step 4: Verify build still succeeds**

  Stop the dev server (Ctrl+C), then run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm --filter @tabgrove/web build`
  Expected: clean production build, no errors.

- [ ] **Step 5: Commit**

  ```bash
  git add launchpad/apps/web/app/layout.tsx
  git commit -m "feat(rebrand): swap header lightning-bolt glyph for Lucide sprout to match Tabgrove identity"
  ```

---

## Task 7: Update Supabase layer

**Files:**
- Modify: `launchpad/supabase/config.toml` (`project_id = "launchpad"`)
- Modify: `launchpad/supabase/migrations/001_initial_schema.sql` (leading comment `-- Supabase migration: Launchpad initial schema`)
- Modify: `launchpad/supabase/dev-migrations/006_dev_mock_payments.sql` (comment referencing `supabase_db_launchpad`)
- Modify: `launchpad/supabase/functions/billing/index.ts` (redirect URLs `https://launchpad.app/payment/*`)

- [ ] **Step 1: Safety check — commit any in-flight local schema**

  Before touching `config.toml`, confirm you have no uncommitted SQL modifications applied directly to the local DB that aren't captured as files under `launchpad/supabase/migrations/`. On restart, the CLI replays only what's in the migrations folder; anything typed directly into the local DB is lost.

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && git status supabase/`
  Expected: if any `.sql` file under `supabase/migrations/` is unstaged/uncommitted, commit or stash it before proceeding. If you have raw SQL you ran locally but never captured as a migration, capture it now.

- [ ] **Step 2: Update `supabase/config.toml`**

  Change `project_id = "launchpad"` → `project_id = "tabgrove"`.

- [ ] **Step 3: Update migration file comment**

  In `launchpad/supabase/migrations/001_initial_schema.sql`, change the top comment `-- Supabase migration: Launchpad initial schema` → `-- Supabase migration: Tabgrove initial schema`. Do not change any schema — no `CREATE TABLE` / `ALTER` statements reference "launchpad".

- [ ] **Step 4: Update dev-migration container name reference**

  In `launchpad/supabase/dev-migrations/006_dev_mock_payments.sql`, find the comment block that references `supabase_db_launchpad` (a Docker container name) and replace with `supabase_db_tabgrove`. This is comment-only — no SQL change.

- [ ] **Step 5: Update billing function redirect URLs**

  In `launchpad/supabase/functions/billing/index.ts`, change the two literal URLs:
  - `"https://launchpad.app/payment/success"` → `"https://tabgrove.app/payment/success"`
  - `"https://launchpad.app/payment/cancel"` → `"https://tabgrove.app/payment/cancel"`

  These are placeholders until the domain is registered. Add a comment above them if one doesn't exist: `// TODO(launch): do not deploy this function until tabgrove.app resolves — unresolved redirects silently swallow successful Stripe sessions.`

- [ ] **Step 6: Verify Supabase sweep**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && rg -i 'launchpad' supabase/`
  Expected: zero matches.

- [ ] **Step 7: Restart local Supabase**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm supabase:stop && pnpm supabase:start`
  Expected: Supabase CLI creates fresh containers named `supabase_db_tabgrove` (and related), replays all migrations, prints connection URLs. Any local DB state (data you'd inserted by hand) is gone — this is expected per Step 1's warning.

- [ ] **Step 8: Sanity-check local Supabase works**

  Run: `cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm supabase:status`
  Expected: all services report healthy.

- [ ] **Step 9: Commit**

  ```bash
  git add launchpad/supabase/
  git commit -m "refactor(rebrand): rename Supabase local project_id, migration comments, and billing redirect URLs from launchpad to tabgrove"
  ```

---

## Task 8: Update live docs

**Files:**
- Modify: `smart-plan-board-claude-code-config/CLAUDE.md`
- Modify: `smart-plan-board-claude-code-config/docs/PRD.md` (including the `interface LaunchpadData` code block)
- Modify: `launchpad/docs/LAUNCH_GUIDE.md`
- Modify: `launchpad/docs/PRODUCTION_CHECKLIST.md`
- Modify: `launchpad/docs/LOCAL_SETUP.md`
- Modify: `launchpad/apps/web/README.md`

**Out of scope — leave untouched:**
- `launchpad/docs/superpowers/specs/*.md` (historical specs, except the 2026-04-15 Tabgrove spec which already uses the new name)
- `launchpad/docs/superpowers/plans/*.md` (historical plans)
- `smart-plan-board-claude-code-config/docs/superpowers/**` (historical)
- `smart-plan-board-claude-code-config/.superpowers/**` (brainstorm snapshots)

- [ ] **Step 1: Update CLAUDE.md**

  In `smart-plan-board-claude-code-config/CLAUDE.md`, replace every occurrence of "Launchpad" with "Tabgrove" in the product-description prose. The heading `# Launchpad — Chrome Extension` becomes `# Tabgrove — Chrome Extension`. Leave any filesystem path references that mention `launchpad/` (the directory name) untouched — the directory rename is out of scope for this spec.

- [ ] **Step 2: Update PRD.md**

  In `smart-plan-board-claude-code-config/docs/PRD.md`, replace every occurrence of "Launchpad" with "Tabgrove" in prose. Also:
  - Rename the example `interface LaunchpadData` (around line 353) → `interface TabgroveData` to match the now-renamed type.
  - The ASCII mockup `│ ⚡ Launchpad                 │` (around line 76) — update the name; the lightning bolt emoji can stay as-is in ASCII art (it's not the user-facing glyph — the sprout only lives in the landing header).
  - Directory references (like `launchpad/`) stay unchanged — directory rename is out of scope.

- [ ] **Step 3: Update launch guide**

  In `launchpad/docs/LAUNCH_GUIDE.md`, replace product-name mentions. Flag at the top of the file (or add a note near any screenshot reference) that marketing screenshots need re-capture post-rebrand — the existing ones show Launchpad branding.

- [ ] **Step 4: Update production checklist, local setup, web README**

  Project-wide in these three files, replace "Launchpad" → "Tabgrove" in prose. Keep directory paths that mention `launchpad/` intact.

  - `launchpad/docs/PRODUCTION_CHECKLIST.md`
  - `launchpad/docs/LOCAL_SETUP.md`
  - `launchpad/apps/web/README.md`

- [ ] **Step 5: Docs-sweep verification**

  Run from the git repo root:
  ```bash
  cd "/Users/andriishcherbiak/Pet projects/smart-plan-board" && rg -i 'launchpad' smart-plan-board-claude-code-config/CLAUDE.md smart-plan-board-claude-code-config/docs/PRD.md launchpad/docs/LAUNCH_GUIDE.md launchpad/docs/PRODUCTION_CHECKLIST.md launchpad/docs/LOCAL_SETUP.md launchpad/apps/web/README.md
  ```
  Expected: zero matches except in deliberate directory-path references (e.g., `cd launchpad && pnpm test`). These are out of scope for this rebrand.

- [ ] **Step 6: Commit**

  ```bash
  git add smart-plan-board-claude-code-config/CLAUDE.md smart-plan-board-claude-code-config/docs/PRD.md launchpad/docs/LAUNCH_GUIDE.md launchpad/docs/PRODUCTION_CHECKLIST.md launchpad/docs/LOCAL_SETUP.md launchpad/apps/web/README.md
  git commit -m "docs(rebrand): update live docs (CLAUDE.md, PRD, launch guide, production checklist, local setup, web README) to Tabgrove"
  ```

---

## Task 9: Final verification & smoke test

- [ ] **Step 1: Full `rg -i launchpad` sweep (success criterion from the spec)**

  Run from the git root:
  ```bash
  cd "/Users/andriishcherbiak/Pet projects/smart-plan-board" && rg -i 'launchpad' \
    launchpad/apps/ \
    launchpad/packages/ \
    launchpad/supabase/ \
    launchpad/docs/LAUNCH_GUIDE.md \
    launchpad/docs/PRODUCTION_CHECKLIST.md \
    launchpad/docs/LOCAL_SETUP.md \
    launchpad/apps/web/README.md \
    smart-plan-board-claude-code-config/CLAUDE.md \
    smart-plan-board-claude-code-config/docs/PRD.md
  ```
  Expected: zero matches. If any appear, inspect — some may be legitimate directory-path references (like `cd launchpad`) which are accepted (directory rename is out of scope). Any others must be fixed before proceeding.

- [ ] **Step 2: Run the verification gauntlet (lint intentionally skipped)**

  ```bash
  cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/.worktrees/feat-tabgrove-rebrand/launchpad" && pnpm typecheck && pnpm test && pnpm build
  ```
  Expected: all three pass. (`pnpm lint` is skipped because biome isn't installed at baseline — pre-existing issue, flagged as launch-blocking follow-up in the spec.) If `pnpm build` produces unexpected warnings about missing icons, that's the WXT-default-icons issue — not a rebrand regression.

- [ ] **Step 3: Load the extension unpacked in Chrome and smoke-test**

  - `chrome://extensions` → Developer mode on → Load unpacked → select `launchpad/apps/extension/.output/chrome-mv3/` (the WXT build output).
  - Extension appears in the bar with the name "Tabgrove".
  - Click the extension icon → popup opens, header reads "Tabgrove".
  - Open a new tab → page title tab reads "New Tab — Tabgrove", the app renders.
  - Open extension settings → title "Tabgrove Settings", version string reads "Tabgrove v…".
  - Right-click a page → context menu shows "Save to Tabgrove with screenshot".
  - Keyboard shortcut Ctrl/Cmd+Shift+S → popup opens with save-intent dialog.
  - Sign-in flow (if you have local Supabase running from Task 7): click sign in → OAuth flow completes on a fresh Chrome profile → user data loads.
  - Capture flow: save a link → appears in the inbox → persists across new-tab reload.

- [ ] **Step 4: Visual check of the landing page**

  ```bash
  cd "/Users/andriishcherbiak/Pet projects/smart-plan-board/launchpad" && pnpm --filter @tabgrove/web dev
  ```
  Open the dev URL and confirm:
  - Tab title reads "Tabgrove — Daily Command Center".
  - Header shows the sprout glyph + "Tabgrove" wordmark.
  - Hero, FAQ, footer, privacy page, support page, and payment pages all say Tabgrove, no stray Launchpad text.
  - Sprout glyph color/legibility acceptable at header size.

- [ ] **Step 5: Final status report**

  No commit in this step. Instead, report back to the user:
  - Green status of lint/typecheck/test/build.
  - Smoke-test results (extension + landing).
  - Any remaining `launchpad` references that were deliberately kept (e.g., filesystem paths).
  - Remind: launch-blocking follow-ups from the spec (icon PNG set, domain acquisition, marketing screenshots, CWS listing copy) are now the next items on the path to CWS submission — they are outside this rebrand scope.

---

## Rollback

If any task reveals a blocker that can't be worked around, each task was committed independently — `git revert <commit-sha>` the latest task's commit and the repo returns to the prior green state. Tests and typecheck at every boundary mean rollback always lands on a compilable commit.
