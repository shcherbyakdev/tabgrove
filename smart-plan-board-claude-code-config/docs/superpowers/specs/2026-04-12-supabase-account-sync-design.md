# Launchpad — Account-Based Sync via Supabase

> Spec for adding Supabase-backed account sync and a Settings view to the Launchpad Chrome extension.

**Date:** 2026-04-12
**Status:** Approved
**Branch:** feat/mvp1

---

## 1. Overview

Add optional account-based sync so users can sign in with Google and have their data available across devices and Chrome profiles. The extension remains fully functional without an account (anonymous-first). Signed-in users get Supabase as their durable store; signed-out users continue using `chrome.storage.sync` unchanged.

### Goals

- Sync items, spaces, and preferences across devices via Supabase
- Google sign-in via `chrome.identity` API (no email/password)
- Local-first: extension works offline, queues changes for later sync
- Settings view accessible from sidebar and Chrome's options page
- No breaking changes to existing anonymous usage

### Non-Goals

- Multi-user collaboration / shared spaces (future)
- Export/import (trivial to add later once sync exists)
- Non-Google auth providers (schema supports it, UI does not)

---

## 2. Authentication Flow

### Sign-In

1. User clicks "Sign in with Google" in Settings view
2. Extension calls `chrome.identity.getAuthToken()` — Chrome handles OAuth natively, no popup/redirect
3. Google token exchanged with Supabase via `supabase.auth.signInWithIdToken()`
4. Supabase creates or finds the user, returns a session
5. Session stored in `chrome.storage.local` (not sync) for persistence across extension restarts
6. Adapter swaps from `ChromeStorageAdapter` → `SupabaseStorageAdapter`

### Sign-Out

1. User clicks "Sign out" in Settings view
2. Confirmation dialog: "Your data will be saved locally. Sign in again to resume syncing."
3. Current cloud data is snapshot to `chrome.storage.sync` (so user retains data locally)
4. Supabase session cleared from `chrome.storage.local`
5. Adapter swaps back to `ChromeStorageAdapter`, store re-hydrates from local

### Extension Manifest Requirements

```jsonc
{
  "permissions": ["identity"],
  "oauth2": {
    "client_id": "<Google Cloud Console client ID>",
    "scopes": ["openid", "email", "profile"]
  }
}
```

- OAuth client must be registered in Google Cloud Console
- Extension ID differs between dev and production in WXT — OAuth client must match the published ID

---

## 3. Database Schema (Supabase)

### `users` table (extends Supabase Auth)

| Column     | Type    | Notes                                  |
|------------|---------|----------------------------------------|
| id         | UUID    | From Supabase Auth (PK)                |
| name       | text    | Nullable, user display name            |
| theme      | text    | 'light' \| 'dark' \| 'system'         |
| provider   | text    | Auth provider (e.g., 'google'), future-proofing |
| created_at | timestamptz | Auto-set                           |
| updated_at | timestamptz | Via trigger                        |

### `spaces` table

| Column     | Type    | Notes                                  |
|------------|---------|----------------------------------------|
| id         | UUID    | PK                                     |
| user_id    | UUID    | FK → auth.users, indexed               |
| name       | text    |                                        |
| color      | text    | Hex color                              |
| icon       | text    | Icon name                              |
| is_inbox   | boolean |                                        |
| sort_order | integer | New field for ordered display          |
| created_at | timestamptz |                                    |
| updated_at | timestamptz | Via trigger                        |

### `items` table

| Column         | Type    | Notes                              |
|----------------|---------|-------------------------------------|
| id             | UUID    | PK                                  |
| user_id        | UUID    | FK → auth.users, indexed            |
| space_id       | UUID    | FK → spaces                         |
| type           | text    | 'link' \| 'task' \| 'note'         |
| title          | text    |                                     |
| url            | text    | Nullable                            |
| favicon        | text    | Nullable                            |
| intent         | text    | Nullable                            |
| scheduled_date | text    | ISO date (YYYY-MM-DD), nullable     |
| completed      | boolean |                                     |
| completed_at   | bigint  | Timestamp, nullable                 |
| sort_order     | integer |                                     |
| created_at     | timestamptz |                                 |
| updated_at     | timestamptz | Via trigger, used for conflict resolution |

### Row Level Security

All tables have RLS enabled:

```sql
CREATE POLICY "Users can only access their own data"
  ON items FOR ALL
  USING (user_id = auth.uid());
```

Same policy on `spaces` and `users` tables.

### `updated_at` Trigger

```sql
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Same trigger on spaces, users
```

---

## 4. Sync Strategy

### Two Modes

| State       | Durable Store         | Local Cache                  |
|-------------|----------------------|------------------------------|
| Signed out  | `chrome.storage.sync` | N/A (it IS the store)        |
| Signed in   | Supabase             | `chrome.storage.sync` (read-only bootstrap cache) |

### First Sign-In (Data Migration)

1. Check if user has data in Supabase
2. **Supabase empty, local has data** → push all local data to Supabase
3. **Local empty, Supabase has data** → pull everything down
4. **Both have data** → prompt user: "Keep cloud data" / "Keep local data" / "Merge"
   - Merge combines both, deduplicates by item ID
   - Items without `updatedAt` fall back to `createdAt` for comparison
   - **Tiebreaker when timestamps are equal: local wins** (user's current device data takes precedence)

### On Every Write (Signed In)

1. Write to Supabase (source of truth)
2. On success, update local `chrome.storage.sync` cache (with write-origin flag to prevent feedback loop)
3. If Supabase unreachable → write to offline queue in `chrome.storage.local`

### On App Open / Tab Focus (Signed In)

1. Pull latest from Supabase (hydrate-on-focus)
2. Compare `updated_at` timestamps
3. Last-write-wins for conflicts

### Offline Behavior

- Extension works exactly as today
- Pending changes queue in `chrome.storage.local` with structure:
  ```json
  { "op": "upsert_item", "entityId": "item-uuid", "data": {...}, "updatedAt": "...", "queuedAt": "..." }
  ```
- **Queue deduplication:** before flushing, deduplicate by `(op, entityId)` keeping only the latest entry. Prevents redundant writes from rapid edits to the same item.
- On reconnect, flush deduplicated queue to Supabase in order
- Documented trade-off: multi-device edits during offline windows use last-write-wins

### Cross-Device Live Updates

- Supabase Realtime subscriptions used in **foreground tabs only** (newtab, popup)
- NOT used in service worker (MV3 kills WebSocket after ~30s of inactivity)
- Realtime is a nice-to-have enhancement, not the primary sync mechanism
- Primary sync: hydrate-on-focus pull

### Feedback Loop Prevention

When Supabase pull-writes update `chrome.storage.sync`, the `onChanged` listener must NOT re-trigger hydration. Solution: write-origin flag on the adapter — writes tagged as "sync-cache-update" are ignored by the change listener.

---

## 5. Data Model Changes

### TypeScript Type Updates

Add to `Item`:
```typescript
updatedAt?: number;  // Timestamp, set on every mutation
```

Add to `Space`:
```typescript
sortOrder: number;
updatedAt?: number;
```

### `getStorageUsage` Breaking Change

**This is a coordinated breaking change.** The return type changes from `Promise<number>` to `Promise<StorageUsage>`. The following must be updated together:
- `StorageAdapter` interface in `packages/shared/src/storage.ts`
- `LaunchpadState.storageUsage` type from `number` to `StorageUsage`
- `refreshStorageUsage()` and `hydrate()` in `packages/shared/src/store.ts`
- `ChromeStorageAdapter.getStorageUsage()` — wrap return in `{ bytes, limit: QUOTA_BYTES }`
- Storage warning UI in newtab — read `storageUsage.bytes` instead of raw number, only show for Chrome adapter (when `bytes` is defined)

### StorageAdapter Interface Changes

Add granular operations:
```typescript
interface StorageAdapter {
  // Existing bulk operations (used for migration/initial sync)
  getItems(): Promise<Item[]>;
  setItems(items: Item[]): Promise<void>;
  getSpaces(): Promise<Space[]>;
  setSpaces(spaces: Space[]): Promise<void>;
  getUser(): Promise<UserPreferences>;
  setUser(user: UserPreferences): Promise<void>;

  // New granular operations
  upsertItem(item: Item): Promise<void>;
  deleteItem(id: string): Promise<void>;
  upsertSpace(space: Space): Promise<void>;
  deleteSpace(id: string): Promise<void>;

  // Updated return type
  getStorageUsage(): Promise<StorageUsage>;

  onChanged(callback: () => void): () => void;
}

interface StorageUsage {
  bytes?: number;      // Chrome: bytes used
  itemCount?: number;  // Supabase: row count
  limit?: number;      // Chrome: 102400, Supabase: undefined
}
```

`ChromeStorageAdapter` implements granular operations by reading full array, modifying, writing back (same as today, just wrapped).

`SupabaseStorageAdapter` implements granular operations as individual database calls.

### Multi-Entity Transaction Handling

Operations that modify multiple entities atomically (e.g., `deleteSpace` reassigns orphaned items then deletes the space) must use a **Supabase RPC function** (server-side) to ensure atomicity. If the RPC call fails, no partial state is committed.

```sql
-- Example: delete_space_with_reassign(space_id, inbox_id)
-- Reassigns items to inbox, then deletes the space, all in one transaction
```

`ChromeStorageAdapter` continues using `Promise.all` for multi-entity writes (acceptable for single-writer local storage).

### `Space.sortOrder` Default

`addSpace` must set `sortOrder` to `spaces.length` (or max existing `sortOrder + 1`) when constructing a new space. This applies to both adapters.

---

## 6. New Package — `storage-supabase`

**Location:** `packages/storage-supabase/`

**Dependencies:** `@launchpad/shared`, `@supabase/supabase-js` — no React, no Chrome APIs.

### `SupabaseStorageAdapter` Class

```typescript
class SupabaseStorageAdapter implements StorageAdapter {
  constructor(private supabase: SupabaseClient, private userId: string)

  // Reads: SELECT with user_id filter
  getItems(): Promise<Item[]>
  getSpaces(): Promise<Space[]>
  getUser(): Promise<UserPreferences>

  // Bulk writes: used for migration only
  setItems(items: Item[]): Promise<void>
  setSpaces(spaces: Space[]): Promise<void>
  setUser(user: UserPreferences): Promise<void>

  // Granular writes: used for individual mutations
  upsertItem(item: Item): Promise<void>   // supabase.from('items').upsert(...)
  deleteItem(id: string): Promise<void>   // supabase.from('items').delete().eq('id', id)
  upsertSpace(space: Space): Promise<void>
  deleteSpace(id: string): Promise<void>

  // Supabase Realtime subscription
  onChanged(callback: () => void): () => void

  // Row count estimate
  getStorageUsage(): Promise<StorageUsage>
}
```

### Adapter Switching

**Store refactor required:** `createLaunchpadStore` currently captures `adapter` as a closure parameter. All ~10 action closures (`addItem`, `deleteItem`, `toggleComplete`, etc.) must be refactored to read from `adapterRef.current` instead of the closed-over variable.

The store holds a mutable adapter reference and manages listener lifecycle:

```typescript
// In store factory
const adapterRef = { current: initialAdapter };
const locked = { current: false };
let unsubscribeOnChanged: (() => void) | null = null;

// Wire up initial listener
unsubscribeOnChanged = adapterRef.current.onChanged(() => store.hydrate());

async function swapAdapter(newAdapter: StorageAdapter) {
  locked.current = true;                    // Block all writes

  // Tear down old listener (prevents stale Chrome listener calling hydrate on Supabase adapter)
  if (unsubscribeOnChanged) {
    unsubscribeOnChanged();
    unsubscribeOnChanged = null;
  }

  adapterRef.current = newAdapter;
  await store.hydrate();                    // Re-read from new adapter

  // Wire up new listener
  unsubscribeOnChanged = newAdapter.onChanged(() => store.hydrate());

  locked.current = false;                   // Unlock
}
```

All store write actions check `locked.current` and either queue or reject while locked.

Store actions read from `adapterRef.current` — no store reconstruction needed, React subscribers preserved.

### Error Handling

All store actions that write through the Supabase adapter are wrapped in try/catch:

```typescript
async upsertItem(item: Item) {
  const previousItems = get().items;  // Snapshot for rollback
  set({ items: optimisticUpdate(get().items, item) });  // Optimistic UI

  try {
    await adapterRef.current.upsertItem(item);
  } catch (error) {
    set({ items: previousItems });  // Rollback
    surfaceErrorToast(error);       // Notify user
  }
}
```

---

## 7. Settings View

### Navigation

- Gear icon at the **bottom** of sidebar nav, visually separated from main views (Today, Upcoming, Library)
- `'settings'` added to `ViewType` union
- `activeView` is ephemeral (not persisted) — always resets to `'today'` on mount

### Chrome Options Page

- Dedicated `entrypoints/options/` WXT entrypoint (NOT query-param approach)
- Imports same layout, forces `activeView = 'settings'`
- Registered in `wxt.config.ts` manifest as `options_ui`
- Chrome right-click → "Options" opens this page

### Settings View Sections

Follows existing card-list Tailwind pattern from `library-view.tsx`.

**Account (top):**
- Signed out: "Sign in with Google to sync your data across devices" + Google sign-in button
- Signed in: Google avatar, email, sync status ("Synced" / "Syncing..." / "Offline — changes will sync later"), sign-out button

**Appearance:**
- Name input (existing preference)
- Theme toggle: Light / Dark / System (existing preference)

**Data:**
- Signed in: "Your data is synced to the cloud" + last sync timestamp
- Signed out: "Your data is stored locally in this browser"

**About:**
- Extension version
- Support/feedback link

### Store Additions (Runtime-Only)

These fields are NOT persisted to storage — they're runtime state:

```typescript
// Added to LaunchpadState
authStatus: 'signed_out' | 'signing_in' | 'signed_in' | 'error';
syncStatus: 'idle' | 'syncing' | 'offline' | 'error';
lastSyncedAt?: number;
userId?: string;
userEmail?: string;
userAvatar?: string;
```

---

## 8. Dependency Graph (Updated)

```
@launchpad/extension
  → @launchpad/shared
  → @launchpad/storage-chrome
  → @launchpad/storage-supabase (new)
  → @launchpad/ui

@launchpad/storage-supabase (new)
  → @launchpad/shared
  → @supabase/supabase-js

@launchpad/storage-chrome
  → @launchpad/shared

@launchpad/ui
  → @launchpad/shared
  → react

@launchpad/shared
  → zustand

@launchpad/web (v2, future)
  → @launchpad/shared
  → @launchpad/storage-supabase (reuses same package)
  → @launchpad/ui
```

The web app (v2) will reuse `storage-supabase` directly — no new backend work needed.

---

## 9. Build & Scaffolding Requirements

### New package scaffolding

- Create `packages/storage-supabase/package.json` with workspace name `@launchpad/storage-supabase`
- Register in `pnpm-workspace.yaml` (already covered by `packages/*` glob if present, verify)
- Add `@launchpad/storage-supabase` as dependency in `apps/extension/package.json`
- Verify `turbo.json` pipeline picks up the new package (Turborepo infers from workspace links, but verify build order)

### Environment variables

Supabase credentials injected at build time via WXT/Vite env:

- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anonymous/public key

Access via `import.meta.env.VITE_SUPABASE_URL` in code. These are safe to expose (RLS protects data). Store in `.env.local` (gitignored) for dev, inject in CI for production builds.

---

## 10. Migration Path

No breaking changes to existing users:

1. Extension update ships with Settings view + Supabase adapter
2. Existing users continue using `chrome.storage.sync` — zero behavior change
3. Users who want sync tap "Sign in with Google" in Settings
4. First sign-in migrates local data to Supabase
5. Sign-out snapshots cloud data back to local

---

## 11. Open Questions

1. **Supabase project setup** — free tier sufficient? (Yes for MVP: 500MB database, 50K monthly active users, unlimited API requests)
2. **Auto-archive interaction with sync** — archived items should also be deleted from Supabase, not just local. Archive logic needs to run through the active adapter.
3. **Rate limiting** — Supabase has a 1000 req/s limit on free tier. Rapid-fire writes (e.g., drag-and-drop reordering) should be debounced at 500ms in the `SupabaseStorageAdapter` before calling the Supabase client. Local state updates remain instant.
