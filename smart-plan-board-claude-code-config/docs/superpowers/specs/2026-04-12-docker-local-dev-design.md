# Launchpad — Local Supabase Dev Environment

> Spec for Docker-based local development setup to test the full Supabase sync flow.

**Date:** 2026-04-12
**Status:** Approved
**Branch:** feat/mvp1

---

## 1. Overview

Set up a local Supabase stack via the Supabase CLI + Docker so developers can test the full auth + sync flow (Google sign-in, data migration, cross-device sync, sign-out) without a hosted Supabase project.

### Goals

- One-command local Supabase start/stop
- Auto-apply database migrations on start
- Real Google OAuth flow (no mocks or bypasses)
- Seed data for quick testing
- Documented setup guide for Google Cloud OAuth

### Non-Goals

- CI/CD integration (future)
- Hosted Supabase project setup (separate concern)
- E2E test automation (future)

---

## 2. Supabase Local Stack

### Initialization

Run `supabase init` in the `launchpad/` root. This creates `supabase/config.toml` with default settings. The existing `supabase/migrations/` directory is already in place and will be auto-applied on `supabase start`.

### Config Customization (`supabase/config.toml`)

Key overrides from defaults:

```toml
[auth.external.google]
enabled = true
client_id = "env(GOOGLE_CLIENT_ID)"
secret = "env(GOOGLE_CLIENT_SECRET)"
```

The `env()` syntax reads from a `.env` file in the `supabase/` directory, keeping secrets out of the committed config.

### Local Endpoints

After `supabase start`:

| Service | URL |
|---------|-----|
| API (PostgREST) | `http://127.0.0.1:54321` |
| Auth (GoTrue) | `http://127.0.0.1:54321/auth/v1` |
| Realtime | `ws://127.0.0.1:54321/realtime/v1` |
| Studio | `http://127.0.0.1:54323` |
| Inbucket (email) | `http://127.0.0.1:54324` |

Anon key and service role key are printed on start and stored in `supabase/.temp/`.

---

## 3. Google Cloud OAuth Setup

One-time manual setup, documented in `docs/LOCAL_SETUP.md`:

1. Go to Google Cloud Console → Create new project (e.g., "Launchpad Dev")
2. Enable "Chrome Identity API" (or just proceed — `chrome.identity` doesn't require an API to be enabled in the Cloud project)
3. Go to Credentials → Create OAuth 2.0 Client ID
4. Application type: **Chrome Extension**
5. Extension ID: use the pinned dev ID from `wxt.config.ts`
6. Copy the Client ID → put in `wxt.config.ts` manifest `oauth2.client_id`
7. Copy Client ID + Client Secret → put in `supabase/.env`:
   ```
   GOOGLE_CLIENT_ID=<your-client-id>
   GOOGLE_CLIENT_SECRET=<your-client-secret>
   ```

### Pinning the Extension Dev ID

WXT generates a random extension ID on each build by default. For OAuth to work, the ID must be stable. WXT supports pinning via a key file:

In `apps/extension/wxt.config.ts`, add:
```typescript
manifest: {
  key: "YOUR_EXTENSION_PUBLIC_KEY",
  // ... existing config
}
```

The key can be generated from Chrome's extension management page by loading the unpacked extension once, noting the ID, and extracting the key. Alternatively, use WXT's `--extensionId` flag during dev.

---

## 4. Extension Environment for Local Dev

### `.env.local` (gitignored)

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<anon-key-from-supabase-start>
```

The anon key is printed by `supabase start` and is also available via `supabase status`.

### `.env.example` (committed, already exists)

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

---

## 5. Seed Data

Create `supabase/seed.sql` to insert test data after migrations:

```sql
-- Seed data runs after migrations on `supabase db reset`
-- No-op on `supabase start` unless --seed flag is used

-- Note: seed data requires a real auth user to be created first
-- via the Auth UI at http://127.0.0.1:54323 or via Google sign-in.
-- This file is intentionally minimal — sign in via the extension
-- and the background.ts will create the Inbox space automatically.
```

The seed file exists primarily as a placeholder. The extension's `background.ts` already creates the Inbox space on install, so manual seeding is unnecessary for the happy path.

---

## 6. Developer Workflow Scripts

Add to `launchpad/package.json`:

```json
{
  "scripts": {
    "supabase:start": "supabase start",
    "supabase:stop": "supabase stop",
    "supabase:reset": "supabase db reset",
    "supabase:status": "supabase status"
  }
}
```

### Full local dev flow:

```bash
# First time setup (one-time)
supabase init              # Creates config.toml (already done if config exists)
# Set up Google Cloud OAuth (see docs/LOCAL_SETUP.md)
# Create supabase/.env with GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
# Create apps/extension/.env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# Daily development
pnpm supabase:start        # Starts local Supabase (Docker containers)
pnpm dev                   # Starts WXT dev server
# Load extension in Chrome → chrome://extensions → Load unpacked
# Test full flow: sign-in, add items, verify in Studio, sign-out

# Clean up
pnpm supabase:stop         # Stops Docker containers

# Reset database (wipes all data, re-applies migrations)
pnpm supabase:reset
```

---

## 7. Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `supabase/config.toml` | Create (via `supabase init`, then customize) | Local Supabase config with Google OAuth |
| `supabase/.env` | Create (gitignored) | Google OAuth client ID/secret for local Auth |
| `supabase/.env.example` | Create (committed) | Template for supabase/.env |
| `supabase/seed.sql` | Create | Placeholder seed file |
| `apps/extension/.env.local` | Create (gitignored) | Local Supabase URL + anon key |
| `launchpad/package.json` | Modify | Add supabase:* scripts |
| `launchpad/.gitignore` | Modify | Add `supabase/.env`, `supabase/.temp/` |
| `docs/LOCAL_SETUP.md` | Create | Step-by-step setup guide |

---

## 8. .gitignore Additions

```
# Supabase local dev
supabase/.env
supabase/.temp/
supabase/.branches/

# Extension local env
apps/extension/.env.local
```
