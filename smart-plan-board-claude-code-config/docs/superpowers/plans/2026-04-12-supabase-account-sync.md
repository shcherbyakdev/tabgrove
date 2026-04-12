# Supabase Account Sync — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add optional Google sign-in with Supabase-backed sync so users can access their Launchpad data across devices, while preserving fully offline anonymous usage.

**Architecture:** Anonymous-first extension. Signed-out users use `ChromeStorageAdapter` (unchanged). Signed-in users get `SupabaseStorageAdapter` as sole durable store with `chrome.storage.sync` as a bootstrap cache. Store uses mutable adapter ref for hot-swap on sign-in/out. Settings view in sidebar + dedicated Chrome options page.

**Tech Stack:** Supabase (Auth + Postgres + Realtime), `@supabase/supabase-js`, `chrome.identity` API, WXT, React 18, Zustand, Tailwind CSS 4.

**Spec:** `docs/superpowers/specs/2026-04-12-supabase-account-sync-design.md`

**Deferred to follow-up:**
- Offline write queue (`offline-queue.ts`) — the spec defines a queue structure for offline writes, but this plan handles offline gracefully via the store's try/catch rollback pattern. Writes that fail while offline are rolled back in the UI. A persistent offline queue that replays on reconnect is a follow-up enhancement.
- Merge UI for first sign-in "both have data" case — this plan uses cloud-wins for simplicity. Merge UI is a follow-up.

---

## File Map

### New files

| File | Purpose |
|------|---------|
| `packages/storage-supabase/package.json` | Package manifest for new workspace package |
| `packages/storage-supabase/tsconfig.json` | TypeScript config |
| `packages/storage-supabase/src/index.ts` | `SupabaseStorageAdapter` class |
| `packages/storage-supabase/src/client.ts` | Supabase client singleton factory |
| `packages/storage-supabase/src/mappers.ts` | Row ↔ domain type converters |
| `apps/extension/lib/auth.ts` | Auth logic: sign-in, sign-out, session restore |
| `apps/extension/components/settings-view.tsx` | Settings view component |
| `apps/extension/entrypoints/options/index.html` | Chrome options page HTML shell |
| `apps/extension/entrypoints/options/main.tsx` | Options page React entry (forces settings view) |
| `supabase/migrations/001_initial_schema.sql` | Database schema, RLS, triggers, RPC functions |
| `apps/extension/.env.example` | Template for Supabase env vars |

### Modified files

| File | What changes |
|------|-------------|
| `packages/shared/src/types.ts` | Add `updatedAt` to Item/Space, `sortOrder` to Space, `StorageUsage` type, `'settings'` to ViewType |
| `packages/shared/src/storage.ts` | Add granular ops (`upsertItem`, `deleteItem`, etc.), change `getStorageUsage` return type |
| `packages/shared/src/store.ts` | Mutable adapter ref, lock mechanism, `swapAdapter()`, auth/sync runtime state, error handling with rollback, switch actions to granular ops |
| `packages/shared/src/index.ts` | Re-export new types |
| `packages/storage-chrome/src/index.ts` | Implement granular ops, update `getStorageUsage` return, add write-origin flag |
| `apps/extension/wxt.config.ts` | Add `identity` permission, `oauth2` config |
| `apps/extension/package.json` | Add `@launchpad/storage-supabase` dependency |
| `apps/extension/entrypoints/newtab/main.tsx` | Adapter selection logic, auth state, pass settings props |
| `apps/extension/entrypoints/popup/main.tsx` | Adapter selection logic (match newtab pattern) |
| `apps/extension/entrypoints/background.ts` | Session restore on startup, use active adapter |
| `apps/extension/components/sidebar.tsx` | Add settings gear icon at bottom |
| `apps/extension/components/newtab-layout.tsx` | Add settings view routing, pass auth/sync props |

---

## Task 1: Update Data Model Types

**Files:**
- Modify: `packages/shared/src/types.ts`

- [ ] **Step 1: Add `updatedAt` to Item, `sortOrder` and `updatedAt` to Space, `StorageUsage` type, `'settings'` to ViewType**

```typescript
export type ItemType = "link" | "task" | "note"

export interface Item {
  id: string
  spaceId: string
  type: ItemType
  title: string
  url?: string
  favicon?: string
  intent?: string
  scheduledDate?: string
  completed: boolean
  completedAt?: number
  sortOrder: number
  createdAt: number
  updatedAt?: number
}

export interface Space {
  id: string
  name: string
  color: string
  icon: string
  isInbox: boolean
  sortOrder: number
  createdAt: number
  updatedAt?: number
}

export interface UserPreferences {
  name?: string
  theme: "light" | "dark" | "system"
}

export interface StorageUsage {
  bytes?: number
  itemCount?: number
  limit?: number
}

export interface LaunchpadData {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
}

export type ViewType = "today" | "upcoming" | "library" | "settings"
```

- [ ] **Step 2: Run typecheck to see what breaks**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: Errors in `store.ts` (`storageUsage: number` mismatch), `storage-chrome` (`getStorageUsage` return), and anywhere `Space` is constructed without `sortOrder`. These will be fixed in subsequent tasks.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/types.ts
git commit -m "feat(shared): add updatedAt, sortOrder, StorageUsage, settings view type"
```

---

## Task 2: Update StorageAdapter Interface

**Files:**
- Modify: `packages/shared/src/storage.ts`

- [ ] **Step 1: Add granular operations and update `getStorageUsage` return type**

```typescript
import type { Item, Space, UserPreferences, StorageUsage } from "./types"

export interface StorageAdapter {
  // Bulk operations (migration/initial sync)
  getItems(): Promise<Item[]>
  setItems(items: Item[]): Promise<void>
  getSpaces(): Promise<Space[]>
  setSpaces(spaces: Space[]): Promise<void>
  getUser(): Promise<UserPreferences>
  setUser(user: UserPreferences): Promise<void>

  // Granular operations
  upsertItem(item: Item): Promise<void>
  deleteItem(id: string): Promise<void>
  upsertSpace(space: Space): Promise<void>
  deleteSpace(id: string): Promise<void>

  // Storage info
  getStorageUsage(): Promise<StorageUsage>

  // Change listener
  onChanged(callback: () => void): () => void
}
```

- [ ] **Step 2: Update `packages/shared/src/index.ts` to re-export `StorageUsage`**

The `index.ts` already does `export * from "./types"` and `export * from "./storage"`, so `StorageUsage` is automatically exported. No change needed — just verify.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/storage.ts
git commit -m "feat(shared): add granular ops and StorageUsage to StorageAdapter"
```

---

## Task 3: Update ChromeStorageAdapter

**Files:**
- Modify: `packages/storage-chrome/src/index.ts`

- [ ] **Step 1: Implement granular operations and update `getStorageUsage`**

```typescript
import type { StorageAdapter, Item, Space, UserPreferences, StorageUsage } from "@launchpad/shared"
import { DEFAULT_USER, STORAGE_LIMIT_BYTES } from "@launchpad/shared"

const KEYS = {
  items: "launchpad_items",
  spaces: "launchpad_spaces",
  user: "launchpad_user",
} as const

export class ChromeStorageAdapter implements StorageAdapter {
  private _skipNextChange = false

  async getItems(): Promise<Item[]> {
    const result = await chrome.storage.sync.get([KEYS.items])
    return (result[KEYS.items] as Item[]) ?? []
  }

  async setItems(items: Item[]): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.items]: items })
  }

  async getSpaces(): Promise<Space[]> {
    const result = await chrome.storage.sync.get([KEYS.spaces])
    return (result[KEYS.spaces] as Space[]) ?? []
  }

  async setSpaces(spaces: Space[]): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.spaces]: spaces })
  }

  async getUser(): Promise<UserPreferences> {
    const result = await chrome.storage.sync.get([KEYS.user])
    return (result[KEYS.user] as UserPreferences) ?? { ...DEFAULT_USER }
  }

  async setUser(user: UserPreferences): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.user]: user })
  }

  async upsertItem(item: Item): Promise<void> {
    const items = await this.getItems()
    const index = items.findIndex((i) => i.id === item.id)
    if (index >= 0) {
      items[index] = item
    } else {
      items.push(item)
    }
    await this.setItems(items)
  }

  async deleteItem(id: string): Promise<void> {
    const items = await this.getItems()
    await this.setItems(items.filter((i) => i.id !== id))
  }

  async upsertSpace(space: Space): Promise<void> {
    const spaces = await this.getSpaces()
    const index = spaces.findIndex((s) => s.id === space.id)
    if (index >= 0) {
      spaces[index] = space
    } else {
      spaces.push(space)
    }
    await this.setSpaces(spaces)
  }

  async deleteSpace(id: string): Promise<void> {
    const spaces = await this.getSpaces()
    await this.setSpaces(spaces.filter((s) => s.id !== id))
  }

  async getStorageUsage(): Promise<StorageUsage> {
    const bytes = await chrome.storage.sync.getBytesInUse()
    return { bytes, limit: STORAGE_LIMIT_BYTES }
  }

  /** Write to cache without triggering onChanged listener */
  async writeCacheOnly(data: { items?: Item[]; spaces?: Space[]; user?: UserPreferences }): Promise<void> {
    this._skipNextChange = true
    const payload: Record<string, unknown> = {}
    if (data.items) payload[KEYS.items] = data.items
    if (data.spaces) payload[KEYS.spaces] = data.spaces
    if (data.user) payload[KEYS.user] = data.user
    await chrome.storage.sync.set(payload)
  }

  onChanged(callback: () => void): () => void {
    const listener = () => {
      if (this._skipNextChange) {
        this._skipNextChange = false
        return
      }
      callback()
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }
}
```

- [ ] **Step 2: Run typecheck**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: `storage-chrome` should pass. Errors remain in `store.ts` and newtab (will fix next).

- [ ] **Step 3: Commit**

```bash
git add packages/storage-chrome/src/index.ts
git commit -m "feat(storage-chrome): add granular ops, StorageUsage, write-origin flag"
```

---

## Task 4: Refactor Store — Mutable Adapter Ref + Auth State

This is the biggest refactor. The store currently captures `adapter` as a closure parameter. Every action must read from `adapterRef.current` instead.

**Files:**
- Modify: `packages/shared/src/store.ts`

- [ ] **Step 1: Rewrite the store with mutable adapter ref, lock, swapAdapter, auth/sync state, granular ops, error handling**

```typescript
import { createStore } from "zustand/vanilla"
import type { Item, Space, UserPreferences, ItemType, StorageUsage } from "./types"
import type { StorageAdapter } from "./storage"
import { MAX_SPACES, ARCHIVE_AFTER_DAYS } from "./constants"

interface AddItemInput {
  type: ItemType
  title: string
  spaceId: string
  url?: string
  favicon?: string
  intent?: string
  scheduledDate?: string
}

interface AddSpaceInput {
  name: string
  color: string
  icon: string
}

type AuthStatus = "signed_out" | "signing_in" | "signed_in" | "error"
type SyncStatus = "idle" | "syncing" | "offline" | "error"

interface LaunchpadState {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
  storageUsage: StorageUsage
  activeView: "today" | "upcoming" | "library" | "settings"
  selectedSpaceId: string | null

  // Auth/sync runtime state (not persisted)
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncedAt?: number
  userId?: string
  userEmail?: string
  userAvatar?: string

  hydrate(): Promise<void>
  addItem(input: AddItemInput): Promise<void>
  updateItem(id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>): Promise<void>
  deleteItem(id: string): Promise<void>
  toggleComplete(id: string): Promise<void>
  reorderItems(orderedIds: string[]): Promise<void>
  addSpace(input: AddSpaceInput): Promise<void>
  updateSpace(id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>): Promise<void>
  deleteSpace(id: string): Promise<void>
  setView(view: "today" | "upcoming" | "library" | "settings"): void
  setSelectedSpace(spaceId: string | null): void
  setUser(user: Partial<UserPreferences>): Promise<void>
  archiveOldItems(): Promise<void>
  refreshStorageUsage(): Promise<void>
  swapAdapter(newAdapter: StorageAdapter): Promise<void>
  setAuthState(state: Partial<Pick<LaunchpadState, "authStatus" | "syncStatus" | "lastSyncedAt" | "userId" | "userEmail" | "userAvatar">>): void
}

export const createLaunchpadStore = (initialAdapter: StorageAdapter) => {
  const adapterRef = { current: initialAdapter }
  const locked = { current: false }
  let unsubscribeOnChanged: (() => void) | null = null

  const store = createStore<LaunchpadState>((set, get) => ({
    items: [],
    spaces: [],
    user: { theme: "system" },
    storageUsage: {},
    activeView: "today",
    selectedSpaceId: null,

    authStatus: "signed_out",
    syncStatus: "idle",
    lastSyncedAt: undefined,
    userId: undefined,
    userEmail: undefined,
    userAvatar: undefined,

    async hydrate() {
      const [items, spaces, user, storageUsage] = await Promise.all([
        adapterRef.current.getItems(),
        adapterRef.current.getSpaces(),
        adapterRef.current.getUser(),
        adapterRef.current.getStorageUsage(),
      ])
      set({ items, spaces, user, storageUsage })
    },

    async addItem(input) {
      if (locked.current) return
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
        completed: false,
        sortOrder: get().items.length,
        createdAt: now,
        updatedAt: now,
      }
      const previousItems = get().items
      set({ items: [...previousItems, item] })
      try {
        await adapterRef.current.upsertItem(item)
      } catch {
        set({ items: previousItems })
      }
    },

    async updateItem(id, updates) {
      if (locked.current) return
      const previousItems = get().items
      const items = previousItems.map((item) =>
        item.id === id ? { ...item, ...updates, updatedAt: Date.now() } : item
      )
      const updatedItem = items.find((i) => i.id === id)
      set({ items })
      try {
        if (updatedItem) await adapterRef.current.upsertItem(updatedItem)
      } catch {
        set({ items: previousItems })
      }
    },

    async deleteItem(id) {
      if (locked.current) return
      const previousItems = get().items
      set({ items: previousItems.filter((item) => item.id !== id) })
      try {
        await adapterRef.current.deleteItem(id)
      } catch {
        set({ items: previousItems })
      }
    },

    async toggleComplete(id) {
      if (locked.current) return
      const previousItems = get().items
      const now = Date.now()
      const items = previousItems.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              completedAt: !item.completed ? now : undefined,
              updatedAt: now,
            }
          : item
      )
      const updatedItem = items.find((i) => i.id === id)
      set({ items })
      try {
        if (updatedItem) await adapterRef.current.upsertItem(updatedItem)
      } catch {
        set({ items: previousItems })
      }
    },

    async reorderItems(orderedIds) {
      if (locked.current) return
      const previousItems = get().items
      const now = Date.now()
      const items = previousItems.map((item) => {
        const newIndex = orderedIds.indexOf(item.id)
        return newIndex !== -1 ? { ...item, sortOrder: newIndex, updatedAt: now } : item
      })
      const changedItems = items.filter((item) => {
        const prev = previousItems.find((p) => p.id === item.id)
        return prev && prev.sortOrder !== item.sortOrder
      })
      set({ items })
      try {
        for (const item of changedItems) {
          await adapterRef.current.upsertItem(item)
        }
      } catch {
        set({ items: previousItems })
      }
    },

    async addSpace(input) {
      if (locked.current) return
      const nonInbox = get().spaces.filter((s) => !s.isInbox)
      if (nonInbox.length >= MAX_SPACES) return

      const now = Date.now()
      const maxSortOrder = Math.max(0, ...get().spaces.map((s) => s.sortOrder ?? 0))
      const space: Space = {
        id: crypto.randomUUID(),
        name: input.name,
        color: input.color,
        icon: input.icon,
        isInbox: false,
        sortOrder: maxSortOrder + 1,
        createdAt: now,
        updatedAt: now,
      }
      const previousSpaces = get().spaces
      set({ spaces: [...previousSpaces, space] })
      try {
        await adapterRef.current.upsertSpace(space)
      } catch {
        set({ spaces: previousSpaces })
      }
    },

    async updateSpace(id, updates) {
      if (locked.current) return
      const previousSpaces = get().spaces
      const spaces = previousSpaces.map((space) =>
        space.id === id ? { ...space, ...updates, updatedAt: Date.now() } : space
      )
      const updatedSpace = spaces.find((s) => s.id === id)
      set({ spaces })
      try {
        if (updatedSpace) await adapterRef.current.upsertSpace(updatedSpace)
      } catch {
        set({ spaces: previousSpaces })
      }
    },

    async deleteSpace(id) {
      if (locked.current) return
      const space = get().spaces.find((s) => s.id === id)
      if (!space || space.isInbox) return

      const inbox = get().spaces.find((s) => s.isInbox)
      if (!inbox) return

      const previousItems = get().items
      const previousSpaces = get().spaces
      const now = Date.now()

      const items = previousItems.map((item) =>
        item.spaceId === id ? { ...item, spaceId: inbox.id, updatedAt: now } : item
      )
      const spaces = previousSpaces.filter((s) => s.id !== id)

      set({ items, spaces })
      try {
        // Reassign items first, then delete space
        const reassigned = items.filter((item) => item.spaceId === inbox.id && previousItems.find((p) => p.id === item.id)?.spaceId === id)
        for (const item of reassigned) {
          await adapterRef.current.upsertItem(item)
        }
        await adapterRef.current.deleteSpace(id)
      } catch {
        set({ items: previousItems, spaces: previousSpaces })
      }
    },

    setView(view) {
      set({ activeView: view })
    },

    setSelectedSpace(spaceId) {
      set({ selectedSpaceId: spaceId })
    },

    async setUser(updates) {
      if (locked.current) return
      const previousUser = get().user
      const user = { ...previousUser, ...updates }
      set({ user })
      try {
        await adapterRef.current.setUser(user)
      } catch {
        set({ user: previousUser })
      }
    },

    async archiveOldItems() {
      if (locked.current) return
      const cutoff = Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000
      const toArchive = get().items.filter(
        (item) => item.completed && item.completedAt && item.completedAt < cutoff
      )
      if (toArchive.length === 0) return

      const remaining = get().items.filter(
        (item) => !(item.completed && item.completedAt && item.completedAt < cutoff)
      )
      set({ items: remaining })
      try {
        for (const item of toArchive) {
          await adapterRef.current.deleteItem(item.id)
        }
      } catch {
        // Best-effort archive — don't rollback
      }
    },

    async refreshStorageUsage() {
      const storageUsage = await adapterRef.current.getStorageUsage()
      set({ storageUsage })
    },

    async swapAdapter(newAdapter) {
      locked.current = true

      if (unsubscribeOnChanged) {
        unsubscribeOnChanged()
        unsubscribeOnChanged = null
      }

      adapterRef.current = newAdapter

      await get().hydrate()

      unsubscribeOnChanged = newAdapter.onChanged(() => get().hydrate())

      locked.current = false
    },

    setAuthState(state) {
      set(state)
    },
  }))

  // Wire up initial listener
  unsubscribeOnChanged = initialAdapter.onChanged(() => store.getState().hydrate())

  return store
}

export type { LaunchpadState, AddItemInput, AddSpaceInput, AuthStatus, SyncStatus }
```

- [ ] **Step 2: Run typecheck**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: `store.ts` should pass. Remaining errors in newtab/popup where `storageUsage` is used as `number`. Fix in Task 5.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/store.ts
git commit -m "feat(shared): refactor store with mutable adapter ref, granular ops, auth state"
```

---

## Task 5: Update Newtab + Popup Entry Points (Storage Warning Fix)

**Files:**
- Modify: `apps/extension/entrypoints/newtab/main.tsx`
- Modify: `apps/extension/entrypoints/popup/main.tsx`

- [ ] **Step 1: Fix newtab storage warning to use `StorageUsage.bytes`**

In `apps/extension/entrypoints/newtab/main.tsx`, change the storage warning to:

```tsx
{storageUsage.bytes !== undefined && storageUsage.bytes > STORAGE_WARNING_BYTES && (
  <div className="border-b border-warning-border bg-warning-subtle px-4 py-2 text-center font-mono text-xs text-warning">
    Storage is almost full ({Math.round(storageUsage.bytes / 1024)}KB / 100KB). Consider completing or deleting old items.
  </div>
)}
```

And update the `storageUsage` selector type — it's now `StorageUsage` not `number`:

```tsx
import { createLaunchpadStore, STORAGE_WARNING_BYTES, type StorageUsage } from "@launchpad/shared"
```

- [ ] **Step 2: Run typecheck**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: All packages pass.

- [ ] **Step 3: Commit**

```bash
git add apps/extension/entrypoints/newtab/main.tsx apps/extension/entrypoints/popup/main.tsx
git commit -m "fix(extension): update storage warning to use StorageUsage type"
```

---

## Task 6: Supabase Database Migration

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`

- [ ] **Step 1: Write the full schema migration**

```sql
-- Supabase migration: Launchpad initial schema
-- Run via Supabase Dashboard > SQL Editor, or supabase CLI

-- ===========================================
-- profiles table (extends auth.users)
-- ===========================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  provider TEXT NOT NULL DEFAULT 'google',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, provider)
  VALUES (NEW.id, COALESCE(NEW.raw_app_meta_data->>'provider', 'google'));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===========================================
-- spaces table
-- ===========================================
CREATE TABLE public.spaces (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  is_inbox BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_spaces_user_id ON public.spaces(user_id);

ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own spaces"
  ON public.spaces FOR ALL
  USING (user_id = auth.uid());

-- ===========================================
-- items table
-- ===========================================
CREATE TABLE public.items (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  space_id UUID NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('link', 'task', 'note')),
  title TEXT NOT NULL,
  url TEXT,
  favicon TEXT,
  intent TEXT,
  scheduled_date TEXT,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at BIGINT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_items_user_id ON public.items(user_id);
CREATE INDEX idx_items_space_id ON public.items(space_id);

ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own items"
  ON public.items FOR ALL
  USING (user_id = auth.uid());

-- ===========================================
-- updated_at triggers
-- ===========================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at_profiles
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER set_updated_at_spaces
  BEFORE UPDATE ON public.spaces
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER set_updated_at_items
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ===========================================
-- RPC: delete space with item reassignment (atomic)
-- ===========================================
CREATE OR REPLACE FUNCTION public.delete_space_with_reassign(
  p_space_id UUID,
  p_inbox_id UUID
)
RETURNS VOID AS $$
BEGIN
  UPDATE public.items SET space_id = p_inbox_id, updated_at = now()
    WHERE space_id = p_space_id AND user_id = auth.uid();
  DELETE FROM public.spaces
    WHERE id = p_space_id AND user_id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===========================================
-- Enable Realtime for items and spaces
-- ===========================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.spaces;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/001_initial_schema.sql
git commit -m "feat(supabase): add initial schema with RLS, triggers, and RPC"
```

---

## Task 7: Scaffold `storage-supabase` Package

**Files:**
- Create: `packages/storage-supabase/package.json`
- Create: `packages/storage-supabase/tsconfig.json`
- Create: `packages/storage-supabase/src/client.ts`
- Create: `packages/storage-supabase/src/mappers.ts`
- Create: `packages/storage-supabase/src/index.ts` (stub)
- Modify: `apps/extension/package.json`

- [ ] **Step 1: Create `packages/storage-supabase/package.json`**

```json
{
  "name": "@launchpad/storage-supabase",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "lint": "biome check src/"
  },
  "dependencies": {
    "@launchpad/shared": "workspace:*",
    "@supabase/supabase-js": "^2"
  },
  "devDependencies": {
    "typescript": "^5.7",
    "vitest": "^3"
  }
}
```

- [ ] **Step 2: Create `packages/storage-supabase/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `packages/storage-supabase/src/client.ts`**

```typescript
import { createClient, type SupabaseClient } from "@supabase/supabase-js"

let client: SupabaseClient | null = null

export const getSupabaseClient = (url: string, anonKey: string): SupabaseClient => {
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: false, // We manage session in chrome.storage.local
      },
    })
  }
  return client
}
```

- [ ] **Step 4: Create `packages/storage-supabase/src/mappers.ts`**

Converts between Supabase row format (snake_case) and domain types (camelCase).

```typescript
import type { Item, Space, UserPreferences } from "@launchpad/shared"

// --- Row types (what Supabase returns) ---

interface ItemRow {
  id: string
  user_id: string
  space_id: string
  type: string
  title: string
  url: string | null
  favicon: string | null
  intent: string | null
  scheduled_date: string | null
  completed: boolean
  completed_at: number | null
  sort_order: number
  created_at: string
  updated_at: string
}

interface SpaceRow {
  id: string
  user_id: string
  name: string
  color: string
  icon: string
  is_inbox: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

interface ProfileRow {
  id: string
  name: string | null
  theme: string
  provider: string
  created_at: string
  updated_at: string
}

// --- Row → Domain ---

export const rowToItem = (row: ItemRow): Item => ({
  id: row.id,
  spaceId: row.space_id,
  type: row.type as Item["type"],
  title: row.title,
  url: row.url ?? undefined,
  favicon: row.favicon ?? undefined,
  intent: row.intent ?? undefined,
  scheduledDate: row.scheduled_date ?? undefined,
  completed: row.completed,
  completedAt: row.completed_at ?? undefined,
  sortOrder: row.sort_order,
  createdAt: new Date(row.created_at).getTime(),
  updatedAt: new Date(row.updated_at).getTime(),
})

export const rowToSpace = (row: SpaceRow): Space => ({
  id: row.id,
  name: row.name,
  color: row.color,
  icon: row.icon,
  isInbox: row.is_inbox,
  sortOrder: row.sort_order,
  createdAt: new Date(row.created_at).getTime(),
  updatedAt: new Date(row.updated_at).getTime(),
})

export const rowToUserPreferences = (row: ProfileRow): UserPreferences => ({
  name: row.name ?? undefined,
  theme: row.theme as UserPreferences["theme"],
})

// --- Domain → Row (for inserts/upserts) ---

export const itemToRow = (item: Item, userId: string): Omit<ItemRow, "created_at" | "updated_at"> => ({
  id: item.id,
  user_id: userId,
  space_id: item.spaceId,
  type: item.type,
  title: item.title,
  url: item.url ?? null,
  favicon: item.favicon ?? null,
  intent: item.intent ?? null,
  scheduled_date: item.scheduledDate ?? null,
  completed: item.completed,
  completed_at: item.completedAt ?? null,
  sort_order: item.sortOrder,
})

export const spaceToRow = (space: Space, userId: string): Omit<SpaceRow, "created_at" | "updated_at"> => ({
  id: space.id,
  user_id: userId,
  name: space.name,
  color: space.color,
  icon: space.icon,
  is_inbox: space.isInbox,
  sort_order: space.sortOrder,
})

export type { ItemRow, SpaceRow, ProfileRow }
```

- [ ] **Step 5: Create stub `packages/storage-supabase/src/index.ts`**

```typescript
export { SupabaseStorageAdapter } from "./adapter"
export { getSupabaseClient } from "./client"
```

(We'll create `adapter.ts` in the next task.)

- [ ] **Step 6: Add dependency to extension**

In `apps/extension/package.json`, add to `dependencies`:

```json
"@launchpad/storage-supabase": "workspace:*"
```

- [ ] **Step 7: Create `.env.example`**

Create `apps/extension/.env.example`:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

- [ ] **Step 8: Install dependencies**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm install`

- [ ] **Step 9: Commit**

```bash
git add packages/storage-supabase/ apps/extension/package.json apps/extension/.env.example pnpm-lock.yaml
git commit -m "feat(storage-supabase): scaffold package with client, mappers, env config"
```

---

## Task 8: Implement `SupabaseStorageAdapter`

**Files:**
- Create: `packages/storage-supabase/src/adapter.ts`

- [ ] **Step 1: Write the adapter**

```typescript
import type { SupabaseClient, RealtimeChannel } from "@supabase/supabase-js"
import type { StorageAdapter, Item, Space, UserPreferences, StorageUsage } from "@launchpad/shared"
import { rowToItem, rowToSpace, rowToUserPreferences, itemToRow, spaceToRow } from "./mappers"
import type { ItemRow, SpaceRow, ProfileRow } from "./mappers"

export class SupabaseStorageAdapter implements StorageAdapter {
  private channel: RealtimeChannel | null = null

  constructor(
    private supabase: SupabaseClient,
    private userId: string,
  ) {}

  // --- Reads ---

  async getItems(): Promise<Item[]> {
    const { data, error } = await this.supabase
      .from("items")
      .select("*")
      .eq("user_id", this.userId)
      .order("sort_order")
    if (error) throw error
    return (data as ItemRow[]).map(rowToItem)
  }

  async getSpaces(): Promise<Space[]> {
    const { data, error } = await this.supabase
      .from("spaces")
      .select("*")
      .eq("user_id", this.userId)
      .order("sort_order")
    if (error) throw error
    return (data as SpaceRow[]).map(rowToSpace)
  }

  async getUser(): Promise<UserPreferences> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("*")
      .eq("id", this.userId)
      .single()
    if (error) throw error
    return rowToUserPreferences(data as ProfileRow)
  }

  // --- Bulk writes (migration only) ---

  async setItems(items: Item[]): Promise<void> {
    const rows = items.map((item) => itemToRow(item, this.userId))
    const { error } = await this.supabase.from("items").upsert(rows)
    if (error) throw error
  }

  async setSpaces(spaces: Space[]): Promise<void> {
    const rows = spaces.map((space) => spaceToRow(space, this.userId))
    const { error } = await this.supabase.from("spaces").upsert(rows)
    if (error) throw error
  }

  async setUser(user: UserPreferences): Promise<void> {
    const { error } = await this.supabase
      .from("profiles")
      .update({ name: user.name ?? null, theme: user.theme })
      .eq("id", this.userId)
    if (error) throw error
  }

  // --- Granular writes ---

  async upsertItem(item: Item): Promise<void> {
    const row = itemToRow(item, this.userId)
    const { error } = await this.supabase.from("items").upsert(row)
    if (error) throw error
  }

  async deleteItem(id: string): Promise<void> {
    const { error } = await this.supabase
      .from("items")
      .delete()
      .eq("id", id)
      .eq("user_id", this.userId)
    if (error) throw error
  }

  async upsertSpace(space: Space): Promise<void> {
    const row = spaceToRow(space, this.userId)
    const { error } = await this.supabase.from("spaces").upsert(row)
    if (error) throw error
  }

  async deleteSpace(id: string): Promise<void> {
    const { error } = await this.supabase
      .from("spaces")
      .delete()
      .eq("id", id)
      .eq("user_id", this.userId)
    if (error) throw error
  }

  // --- Storage usage ---

  async getStorageUsage(): Promise<StorageUsage> {
    const { count, error } = await this.supabase
      .from("items")
      .select("*", { count: "exact", head: true })
      .eq("user_id", this.userId)
    if (error) throw error
    return { itemCount: count ?? 0 }
  }

  // --- Realtime ---

  onChanged(callback: () => void): () => void {
    this.channel = this.supabase
      .channel(`launchpad-${this.userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "items", filter: `user_id=eq.${this.userId}` },
        () => callback()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "spaces", filter: `user_id=eq.${this.userId}` },
        () => callback()
      )
      .subscribe()

    return () => {
      if (this.channel) {
        this.supabase.removeChannel(this.channel)
        this.channel = null
      }
    }
  }
}
```

- [ ] **Step 2: Run typecheck**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: `storage-supabase` passes.

- [ ] **Step 3: Commit**

```bash
git add packages/storage-supabase/src/adapter.ts packages/storage-supabase/src/index.ts
git commit -m "feat(storage-supabase): implement SupabaseStorageAdapter with Realtime"
```

---

## Task 9: Auth Module

**Files:**
- Create: `apps/extension/lib/auth.ts`

- [ ] **Step 1: Write the auth module**

This module handles Google sign-in/out via `chrome.identity`, Supabase session exchange, and adapter swapping.

```typescript
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { SupabaseStorageAdapter, getSupabaseClient } from "@launchpad/storage-supabase"
import type { LaunchpadState } from "@launchpad/shared"
import type { StoreApi } from "zustand/vanilla"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

const SESSION_KEY = "launchpad_supabase_session"

interface StoredSession {
  access_token: string
  refresh_token: string
  user_id: string
  email: string
  avatar_url?: string
}

const chromeAdapter = new ChromeStorageAdapter()

export const getStoredSession = async (): Promise<StoredSession | null> => {
  const result = await chrome.storage.local.get([SESSION_KEY])
  return (result[SESSION_KEY] as StoredSession) ?? null
}

const saveSession = async (session: StoredSession): Promise<void> => {
  await chrome.storage.local.set({ [SESSION_KEY]: session })
}

const clearSession = async (): Promise<void> => {
  await chrome.storage.local.remove([SESSION_KEY])
}

export const signIn = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const state = store.getState()
  state.setAuthState({ authStatus: "signing_in" })

  try {
    // 1. Get Google token via chrome.identity
    const token = await chrome.identity.getAuthToken({ interactive: true })
    if (!token.token) throw new Error("No token received")

    // 2. Exchange with Supabase
    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: token.token,
    })
    if (error || !data.session || !data.user) throw error ?? new Error("Sign-in failed")

    // 3. Save session
    const session: StoredSession = {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      user_id: data.user.id,
      email: data.user.email ?? "",
      avatar_url: data.user.user_metadata?.avatar_url,
    }
    await saveSession(session)

    // 4. Check if Supabase has data (for migration)
    const supabaseAdapter = new SupabaseStorageAdapter(supabase, data.user.id)
    const [remoteItems, remoteSpaces] = await Promise.all([
      supabaseAdapter.getItems(),
      supabaseAdapter.getSpaces(),
    ])
    const localItems = state.items
    const localSpaces = state.spaces

    const remoteHasData = remoteItems.length > 0 || remoteSpaces.length > 0
    const localHasData = localItems.length > 0 || localSpaces.length > 0

    if (!remoteHasData && localHasData) {
      // Push local data to Supabase
      await supabaseAdapter.setSpaces(localSpaces)
      await supabaseAdapter.setItems(localItems)
      await supabaseAdapter.setUser(state.user)
    }
    // If remote has data and local doesn't, hydrate will pull it
    // If both have data, for MVP we use remote (cloud wins)
    // TODO: implement merge UI for "both have data" case

    // 5. Swap adapter
    await state.swapAdapter(supabaseAdapter)

    state.setAuthState({
      authStatus: "signed_in",
      syncStatus: "idle",
      lastSyncedAt: Date.now(),
      userId: data.user.id,
      userEmail: data.user.email ?? "",
      userAvatar: data.user.user_metadata?.avatar_url,
    })
  } catch {
    state.setAuthState({ authStatus: "error" })
  }
}

export const signOut = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const state = store.getState()

  try {
    // 1. Snapshot current cloud data to local cache
    chromeAdapter.writeCacheOnly({
      items: state.items,
      spaces: state.spaces,
      user: state.user,
    })

    // 2. Swap back to Chrome adapter
    await state.swapAdapter(chromeAdapter)

    // 3. Clear session
    await clearSession()

    // 4. Sign out of Supabase
    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    await supabase.auth.signOut()

    // 5. Revoke Chrome identity token
    const token = await chrome.identity.getAuthToken({ interactive: false })
    if (token.token) {
      await chrome.identity.removeCachedAuthToken({ token: token.token })
    }

    state.setAuthState({
      authStatus: "signed_out",
      syncStatus: "idle",
      lastSyncedAt: undefined,
      userId: undefined,
      userEmail: undefined,
      userAvatar: undefined,
    })
  } catch {
    state.setAuthState({ authStatus: "error" })
  }
}

export const restoreSession = async (store: StoreApi<LaunchpadState>): Promise<void> => {
  const session = await getStoredSession()
  if (!session) return

  try {
    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const { error } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    })
    if (error) {
      await clearSession()
      return
    }

    const supabaseAdapter = new SupabaseStorageAdapter(supabase, session.user_id)
    await store.getState().swapAdapter(supabaseAdapter)

    store.getState().setAuthState({
      authStatus: "signed_in",
      syncStatus: "idle",
      lastSyncedAt: Date.now(),
      userId: session.user_id,
      userEmail: session.email,
      userAvatar: session.avatar_url,
    })
  } catch {
    await clearSession()
  }
}

export { chromeAdapter }
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/lib/auth.ts
git commit -m "feat(extension): add auth module with sign-in, sign-out, session restore"
```

---

## Task 10: Update Newtab Entry to Use Auth

**Files:**
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Rewrite newtab entry with session restore and auth state**

```tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore, STORAGE_WARNING_BYTES } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"
import { chromeAdapter, restoreSession, signIn, signOut } from "../../lib/auth"

const store = createLaunchpadStore(chromeAdapter)

const NewTab = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const activeView = useStore(store, (s) => s.activeView)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)
  const reorderItems = useStore(store, (s) => s.reorderItems)
  const addSpace = useStore(store, (s) => s.addSpace)
  const updateSpace = useStore(store, (s) => s.updateSpace)
  const deleteSpace = useStore(store, (s) => s.deleteSpace)
  const storageUsage = useStore(store, (s) => s.storageUsage)
  const authStatus = useStore(store, (s) => s.authStatus)
  const syncStatus = useStore(store, (s) => s.syncStatus)
  const lastSyncedAt = useStore(store, (s) => s.lastSyncedAt)
  const userEmail = useStore(store, (s) => s.userEmail)
  const userAvatar = useStore(store, (s) => s.userAvatar)
  const setUser = useStore(store, (s) => s.setUser)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)
      await store.getState().refreshStorageUsage()
      setReady(true)
    }
    init()
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })
  const handleSignIn = () => signIn(store)
  const handleSignOut = () => signOut(store)

  if (!ready) return <div className="flex min-h-screen items-center justify-center bg-bg text-text-muted">Loading...</div>

  return (
    <>
      {storageUsage.bytes !== undefined && storageUsage.bytes > STORAGE_WARNING_BYTES && (
        <div className="border-b border-warning-border bg-warning-subtle px-4 py-2 text-center font-mono text-xs text-warning">
          Storage is almost full ({Math.round(storageUsage.bytes / 1024)}KB / 100KB). Consider completing or deleting old items.
        </div>
      )}
      <NewtabLayout
        items={items}
        spaces={spaces}
        userName={user.name}
        userTheme={user.theme}
        activeView={activeView}
        onViewChange={setView}
        onToggleComplete={toggleComplete}
        onOpen={handleOpen}
        onReorder={reorderItems}
        onAddSpace={addSpace}
        onUpdateSpace={updateSpace}
        onDeleteSpace={deleteSpace}
        authStatus={authStatus}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        userEmail={userEmail}
        userAvatar={userAvatar}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSetUser={setUser}
      />
    </>
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
```

- [ ] **Step 2: Update popup entry similarly**

In `apps/extension/entrypoints/popup/main.tsx`, replace the adapter creation:

```tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"
import { chromeAdapter, restoreSession } from "../../lib/auth"

const store = createLaunchpadStore(chromeAdapter)

const Popup = () => {
  const spaces = useStore(store, (s) => s.spaces)
  const addItem = useStore(store, (s) => s.addItem)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)
      setReady(true)
    }
    init()
  }, [])

  if (!ready) return <div className="w-96 bg-bg p-5 text-center text-sm text-text-muted animate-pulse">Loading...</div>

  return <PopupForm spaces={spaces} onSave={addItem} />
}

createRoot(document.getElementById("root")!).render(<Popup />)
```

- [ ] **Step 3: Update background.ts**

```typescript
import { INBOX_SPACE, DEFAULT_USER, createLaunchpadStore } from "@launchpad/shared"
import { chromeAdapter, restoreSession } from "../lib/auth"

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === "install") {
      const existingSpaces = await chromeAdapter.getSpaces()

      if (existingSpaces.length === 0) {
        const inbox = {
          id: crypto.randomUUID(),
          ...INBOX_SPACE,
          sortOrder: 0,
          createdAt: Date.now(),
        }
        await chromeAdapter.setSpaces([inbox])
        await chromeAdapter.setUser({ ...DEFAULT_USER })
      }
    }
  })

  chrome.runtime.onStartup.addListener(async () => {
    const store = createLaunchpadStore(chromeAdapter)
    await store.getState().hydrate()
    await restoreSession(store)
    await store.getState().archiveOldItems()
  })
})
```

- [ ] **Step 4: Commit**

```bash
git add apps/extension/entrypoints/newtab/main.tsx apps/extension/entrypoints/popup/main.tsx apps/extension/entrypoints/background.ts
git commit -m "feat(extension): wire auth into newtab, popup, and background"
```

---

## Task 11: Settings View Component

**Files:**
- Create: `apps/extension/components/settings-view.tsx`

- [ ] **Step 1: Create the settings view**

```tsx
import type { AuthStatus, SyncStatus } from "@launchpad/shared"
import { Settings as SettingsIcon, LogOut, User, Palette, Database, Info } from "lucide-react"

interface SettingsViewProps {
  userName?: string
  userTheme: "light" | "dark" | "system"
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncedAt?: number
  userEmail?: string
  userAvatar?: string
  onSignIn: () => void
  onSignOut: () => void
  onSetUser: (updates: { name?: string; theme?: "light" | "dark" | "system" }) => void
}

const SyncStatusBadge = ({ status }: { status: SyncStatus }) => {
  const config = {
    idle: { label: "Synced", className: "text-green-400" },
    syncing: { label: "Syncing...", className: "text-accent animate-pulse" },
    offline: { label: "Offline — changes will sync later", className: "text-yellow-400" },
    error: { label: "Sync error", className: "text-red-400" },
  }
  const { label, className } = config[status]
  return <span className={`text-xs font-mono ${className}`}>{label}</span>
}

export const SettingsView = ({
  userName,
  userTheme,
  authStatus,
  syncStatus,
  lastSyncedAt,
  userEmail,
  userAvatar,
  onSignIn,
  onSignOut,
  onSetUser,
}: SettingsViewProps) => {
  return (
    <div>
      <div className="mb-8 flex items-center gap-3">
        <SettingsIcon size={24} className="text-text-muted" />
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Settings</h1>
      </div>

      <div className="space-y-6">
        {/* Account Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <User size={14} />
            Account
          </h2>

          {authStatus === "signed_in" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {userAvatar && (
                  <img src={userAvatar} alt="" className="h-10 w-10 rounded-full" />
                )}
                <div>
                  <p className="text-sm font-medium text-text">{userEmail}</p>
                  <SyncStatusBadge status={syncStatus} />
                </div>
              </div>
              <button
                onClick={onSignOut}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-elevated hover:text-text-secondary"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary">
                Sign in with Google to sync your data across devices.
              </p>
              <button
                onClick={onSignIn}
                disabled={authStatus === "signing_in"}
                className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-50"
              >
                {authStatus === "signing_in" ? "Signing in..." : "Sign in with Google"}
              </button>
              {authStatus === "error" && (
                <p className="text-xs text-red-400">Sign-in failed. Please try again.</p>
              )}
            </div>
          )}
        </section>

        {/* Appearance Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Palette size={14} />
            Appearance
          </h2>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm text-text-secondary">Display name</label>
              <input
                type="text"
                value={userName ?? ""}
                onChange={(e) => onSetUser({ name: e.target.value || undefined })}
                placeholder="Your name"
                className="w-full max-w-xs rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm text-text-secondary">Theme</label>
              <div className="flex gap-2">
                {(["light", "dark", "system"] as const).map((theme) => (
                  <button
                    key={theme}
                    onClick={() => onSetUser({ theme })}
                    className={`rounded-lg px-3 py-2 text-sm capitalize transition-colors ${
                      userTheme === theme
                        ? "bg-accent-subtle text-accent"
                        : "text-text-muted hover:bg-elevated hover:text-text-secondary"
                    }`}
                  >
                    {theme}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Data Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Database size={14} />
            Data
          </h2>

          {authStatus === "signed_in" ? (
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">Your data is synced to the cloud.</p>
              {lastSyncedAt && (
                <p className="text-xs text-text-muted">
                  Last synced: {new Date(lastSyncedAt).toLocaleString()}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-secondary">
              Your data is stored locally in this browser.
            </p>
          )}
        </section>

        {/* About Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Info size={14} />
            About
          </h2>
          <p className="text-sm text-text-secondary">
            Launchpad v{chrome.runtime.getManifest().version}
          </p>
        </section>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/settings-view.tsx
git commit -m "feat(extension): add settings view component"
```

---

## Task 12: Add Settings to Sidebar + Layout Routing

**Files:**
- Modify: `apps/extension/components/sidebar.tsx`
- Modify: `apps/extension/components/newtab-layout.tsx`

- [ ] **Step 1: Add settings gear icon to sidebar**

In `sidebar.tsx`, add the settings button between the navigation items and the sidebar mode control. Import the gear icon and add a settings button above the `mt-auto` section:

Add import:
```tsx
import { Zap, CalendarDays, Library, PanelLeft, PanelLeftClose, MousePointerClick, Settings } from "lucide-react"
```

After the `viewItems` nav block (the `<div className="space-y-0.5 px-2">` block), add a settings button inside a new `mt-auto` wrapper. Move the existing sidebar mode control inside this same wrapper:

Replace the `<div className="mt-auto px-2">` block and everything above it with:

```tsx
      {/* ... existing viewItems nav stays unchanged ... */}

      <div className="mt-auto space-y-0.5 px-2">
        <div className="mb-2 border-t border-border pt-2">
          <button
            title={!isExpanded ? "Settings" : undefined}
            onClick={() => onViewChange("settings")}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition-all duration-150 ${
              activeView === "settings"
                ? "bg-accent-subtle text-accent"
                : "text-text-muted hover:bg-elevated hover:text-text-secondary"
            }`}
          >
            <Settings size={18} className="shrink-0" />
            <span className={`truncate text-sm font-medium transition-opacity duration-200 ${showLabels}`}>
              Settings
            </span>
          </button>
        </div>

        {/* Existing sidebar mode control stays here */}
```

- [ ] **Step 2: Update `NewtabLayout` to accept and route settings props**

In `newtab-layout.tsx`:

Add imports:
```tsx
import { SettingsView } from "./settings-view"
import type { AuthStatus, SyncStatus } from "@launchpad/shared"
```

Extend `NewtabLayoutProps`:
```tsx
interface NewtabLayoutProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  userTheme: "light" | "dark" | "system"
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncedAt?: number
  userEmail?: string
  userAvatar?: string
  onSignIn: () => void
  onSignOut: () => void
  onSetUser: (updates: { name?: string; theme?: "light" | "dark" | "system" }) => void
}
```

Add settings view case in the content area:
```tsx
{activeView === "settings" && (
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
  />
)}
```

- [ ] **Step 3: Run typecheck**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: All packages pass.

- [ ] **Step 4: Commit**

```bash
git add apps/extension/components/sidebar.tsx apps/extension/components/newtab-layout.tsx
git commit -m "feat(extension): add settings to sidebar nav and layout routing"
```

---

## Task 13: Chrome Options Page Entrypoint

**Files:**
- Create: `apps/extension/entrypoints/options/index.html`
- Create: `apps/extension/entrypoints/options/main.tsx`

- [ ] **Step 1: Create `apps/extension/entrypoints/options/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Launchpad Settings</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 2: Create `apps/extension/entrypoints/options/main.tsx`**

This is a minimal entry that reuses the full newtab UI but forces `activeView = 'settings'`:

```tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore, STORAGE_WARNING_BYTES } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"
import { chromeAdapter, restoreSession, signIn, signOut } from "../../lib/auth"

const store = createLaunchpadStore(chromeAdapter)

const Options = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const activeView = useStore(store, (s) => s.activeView)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)
  const reorderItems = useStore(store, (s) => s.reorderItems)
  const addSpace = useStore(store, (s) => s.addSpace)
  const updateSpace = useStore(store, (s) => s.updateSpace)
  const deleteSpace = useStore(store, (s) => s.deleteSpace)
  const storageUsage = useStore(store, (s) => s.storageUsage)
  const authStatus = useStore(store, (s) => s.authStatus)
  const syncStatus = useStore(store, (s) => s.syncStatus)
  const lastSyncedAt = useStore(store, (s) => s.lastSyncedAt)
  const userEmail = useStore(store, (s) => s.userEmail)
  const userAvatar = useStore(store, (s) => s.userAvatar)
  const setUser = useStore(store, (s) => s.setUser)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)
      await store.getState().refreshStorageUsage()
      // Force settings view on options page
      store.getState().setView("settings")
      setReady(true)
    }
    init()
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })
  const handleSignIn = () => signIn(store)
  const handleSignOut = () => signOut(store)

  if (!ready) return <div className="flex min-h-screen items-center justify-center bg-bg text-text-muted">Loading...</div>

  return (
    <>
      {storageUsage.bytes !== undefined && storageUsage.bytes > STORAGE_WARNING_BYTES && (
        <div className="border-b border-warning-border bg-warning-subtle px-4 py-2 text-center font-mono text-xs text-warning">
          Storage is almost full ({Math.round(storageUsage.bytes / 1024)}KB / 100KB). Consider completing or deleting old items.
        </div>
      )}
      <NewtabLayout
        items={items}
        spaces={spaces}
        userName={user.name}
        userTheme={user.theme}
        activeView={activeView}
        onViewChange={setView}
        onToggleComplete={toggleComplete}
        onOpen={handleOpen}
        onReorder={reorderItems}
        onAddSpace={addSpace}
        onUpdateSpace={updateSpace}
        onDeleteSpace={deleteSpace}
        authStatus={authStatus}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        userEmail={userEmail}
        userAvatar={userAvatar}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSetUser={setUser}
      />
    </>
  )
}

createRoot(document.getElementById("root")!).render(<Options />)
```

- [ ] **Step 3: Commit**

```bash
git add apps/extension/entrypoints/options/
git commit -m "feat(extension): add Chrome options page entrypoint"
```

---

## Task 14: Update WXT Manifest Config

**Files:**
- Modify: `apps/extension/wxt.config.ts`

- [ ] **Step 1: Add `identity` permission and `oauth2` config**

```typescript
import { defineConfig } from "wxt"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: "Launchpad",
    description: "Open a tab. Know what matters today.",
    permissions: ["storage", "activeTab", "notifications", "alarms", "identity"],
    oauth2: {
      client_id: "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
      scopes: ["openid", "email", "profile"],
    },
    commands: {
      _execute_action: {
        suggested_key: {
          default: "Ctrl+Shift+S",
          mac: "Command+Shift+S",
        },
        description: "Save to Launchpad",
      },
    },
  },
})
```

Note: Replace `YOUR_GOOGLE_CLIENT_ID` with the actual client ID from Google Cloud Console before testing. This must match the extension ID.

- [ ] **Step 2: Run build to verify manifest generation**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm build`

Expected: Build succeeds. Check `.output/chrome-mv3/manifest.json` includes `identity` permission and `oauth2` block.

- [ ] **Step 3: Commit**

```bash
git add apps/extension/wxt.config.ts
git commit -m "feat(extension): add identity permission and oauth2 to manifest"
```

---

## Task 15: Fix Inbox Space Creation (Add sortOrder)

**Files:**
- Modify: `apps/extension/entrypoints/background.ts`
- Modify: `packages/shared/src/constants.ts`

- [ ] **Step 1: Update INBOX_SPACE constant to include sortOrder**

In `packages/shared/src/constants.ts`, update the `INBOX_SPACE`:

```typescript
export const INBOX_SPACE: Omit<Space, "id" | "createdAt"> = {
  name: "Inbox",
  color: "#6B7280",
  icon: "inbox",
  isInbox: true,
  sortOrder: 0,
}
```

- [ ] **Step 2: Run typecheck**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm typecheck`

Expected: All packages pass. No errors.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/constants.ts
git commit -m "fix(shared): add sortOrder to INBOX_SPACE constant"
```

---

## Task 16: End-to-End Smoke Test

No new files. This is a manual verification task.

- [ ] **Step 1: Start dev server**

Run: `cd /Users/andriishcherbiak/Pet\ projects/smart-plan-board/launchpad && pnpm dev`

- [ ] **Step 2: Load extension in Chrome**

1. Open `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `.output/chrome-mv3` directory

- [ ] **Step 3: Verify anonymous flow (no regressions)**

1. Open new tab — dashboard loads
2. Add an item via popup (Cmd+Shift+S)
3. Switch between Today / Upcoming / Library views
4. Verify sidebar has Settings gear icon at the bottom

- [ ] **Step 4: Verify settings view**

1. Click Settings gear in sidebar
2. Settings view shows with Account, Appearance, Data, About sections
3. Account shows "Sign in with Google" button
4. Data shows "Your data is stored locally"
5. Theme toggle works
6. Name input works

- [ ] **Step 5: Verify options page**

1. Right-click extension icon → "Options"
2. Opens the full newtab layout with settings view active

- [ ] **Step 6: Verify Google sign-in (requires Supabase project + OAuth client)**

Skip if Supabase project is not yet configured. When ready:
1. Click "Sign in with Google"
2. Chrome identity popup appears
3. After auth, account section shows email + avatar
4. Data section shows "synced to the cloud"
5. Add/edit items — verify they appear in Supabase dashboard
6. Sign out — data remains locally

- [ ] **Step 7: Commit any fixes discovered during testing**
