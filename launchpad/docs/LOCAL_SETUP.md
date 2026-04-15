# Local Development Setup

This guide sets up a local Supabase stack via Docker so you can test the full auth + sync flow.

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (running)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`brew install supabase/tap/supabase`)
- [pnpm](https://pnpm.io/) (`npm install -g pnpm`)
- [Google Cloud Console](https://console.cloud.google.com/) account

## 1. Google Cloud OAuth Setup (one-time)

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (e.g., "Tabgrove Dev")
3. Go to **APIs & Services → Credentials**
4. Click **Create Credentials → OAuth 2.0 Client ID**
5. Application type: **Web application**
6. Name: "Tabgrove Local Dev"
7. Authorized redirect URIs: add `https://<your-extension-id>.chromiumapp.org/`
   - To find your extension ID: load the unpacked extension once in Chrome, check `chrome://extensions`
8. Click **Create** — copy the **Client ID** and **Client Secret**

## 2. Configure Supabase Local Auth

Create `supabase/.env` (gitignored):

```bash
cp supabase/.env.example supabase/.env
```

Edit `supabase/.env` with your Google credentials:

```
GOOGLE_CLIENT_ID=123456789.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxx
```

## 3. Configure Extension Environment

Create `apps/extension/.env.local` (gitignored):

```bash
cp apps/extension/.env.example apps/extension/.env.local
```

Start Supabase first to get the anon key:

```bash
pnpm supabase:start
```

This prints the local endpoints and keys. Copy the `anon key` and update `.env.local`:

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<anon-key-from-supabase-start>
VITE_GOOGLE_CLIENT_ID=<same-client-id-from-step-1>
```

## 4. Start Development

```bash
# Terminal 1: Supabase (if not already running)
pnpm supabase:start

# Terminal 2: Extension dev server
pnpm dev
```

## 5. Load Extension in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select `apps/extension/.output/chrome-mv3`
5. Note the extension ID — it must match the redirect URI in your Google OAuth client

## 6. Test the Full Flow

1. Open a new tab — Tabgrove dashboard loads
2. Click **Settings** (gear icon at sidebar bottom)
3. Click **Sign in with Google**
4. Complete the Google auth flow
5. Verify: account section shows your email + "Synced" status
6. Add items, verify they appear in [Supabase Studio](http://127.0.0.1:54323)
7. Sign out — verify data persists locally

## Useful Commands

| Command | Description |
|---------|-------------|
| `pnpm supabase:start` | Start local Supabase (Docker) |
| `pnpm supabase:stop` | Stop all containers |
| `pnpm supabase:reset` | Wipe database, re-apply migrations + seed |
| `pnpm supabase:status` | Show local endpoints and keys |
| `pnpm dev` | Start WXT dev server |
| `pnpm build` | Production build |
| `pnpm typecheck` | Type check all packages |

## Troubleshooting

### "Missing Supabase credentials" error
Check that `apps/extension/.env.local` exists and has valid values. Restart the dev server after creating it.

### Google sign-in fails with "redirect_uri_mismatch"
The redirect URI in your Google OAuth client must exactly match `https://<extension-id>.chromiumapp.org/`. Check your extension ID in `chrome://extensions`.

### Docker containers won't start
Make sure Docker Desktop is running. Try `docker ps` to verify. If ports are in use, stop other services on 54321-54327.

### Port conflict between git worktrees
Supabase CLI allocates fixed host ports (5432 for Postgres, 54321 for the API) and does not multiplex them across worktrees. If you have multiple worktrees of this repo with different `project_id` values, **only run `pnpm supabase:start` in one worktree at a time** — the second invocation will fail with a port conflict. Volumes (`supabase_db_<project_id>`) are independent per worktree, so data is isolated, but the ports are shared.

### Database schema out of date
Run `pnpm supabase:reset` to wipe and re-apply all migrations.
