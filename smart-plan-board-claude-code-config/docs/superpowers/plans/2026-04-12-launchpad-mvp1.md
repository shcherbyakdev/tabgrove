# Launchpad MVP-1 "Daily Clarity" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Chrome extension that replaces the new tab with a daily command center — capture links/tasks/notes, view today's items grouped by life area, browse upcoming and library views, reorder by drag-and-drop, and manage spaces.

**Architecture:** Turborepo monorepo with 3 packages (`shared`, `ui`, `storage-chrome`) and 1 app (`extension`). WXT builds the extension with React entrypoints for popup, newtab, and background. Zustand store hydrates from chrome.storage.sync via a StorageAdapter interface. All UI uses Tailwind CSS 4 + lucide-react icons.

**Tech Stack:** TypeScript 5.x, React 18, WXT, Tailwind CSS 4, Zustand, @dnd-kit/core, react-day-picker, lucide-react, Vitest, Biome

---

## File Structure

### Root

```
launchpad/
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
├── biome.json
├── tsconfig.json                    # Base TS config
```

### packages/shared

```
packages/shared/
├── package.json
├── tsconfig.json
├── src/
│   ├── types.ts                     # Item, Space, UserPreferences, LaunchpadData
│   ├── storage.ts                   # StorageAdapter interface
│   ├── store.ts                     # Zustand store factory (takes adapter)
│   ├── utils.ts                     # Date helpers, greeting, filtering, grouping
│   └── constants.ts                 # MAX_SPACES, ARCHIVE_DAYS, etc.
└── tests/
    ├── store.test.ts
    └── utils.test.ts
```

### packages/ui

```
packages/ui/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts                     # Barrel export
│   └── components/
│       ├── item-card.tsx            # Renders single item (link/task/note)
│       ├── space-badge.tsx          # Colored space chip with icon
│       ├── type-selector.tsx        # Link/Task/Note radio toggle
│       ├── date-selector.tsx        # Today/Tomorrow/Pick/Someday + calendar
│       ├── space-selector.tsx       # Space dropdown
│       └── empty-state.tsx          # Empty state with icon + message
```

### packages/storage-chrome

```
packages/storage-chrome/
├── package.json
├── tsconfig.json
├── src/
│   └── index.ts                     # ChromeStorageAdapter implements StorageAdapter
└── tests/
    └── chrome-storage.test.ts
```

### apps/extension

```
apps/extension/
├── package.json
├── tsconfig.json
├── wxt.config.ts
├── tailwind.config.ts
├── entrypoints/
│   ├── popup/
│   │   ├── index.html
│   │   └── main.tsx
│   ├── newtab/
│   │   ├── index.html
│   │   └── main.tsx
│   └── background.ts
├── components/
│   ├── popup-form.tsx               # Capture form (uses chrome.tabs)
│   ├── newtab-layout.tsx            # Sidebar + main content shell
│   ├── sidebar.tsx                  # View switcher + space list
│   ├── today-view.tsx               # Today items grouped by space
│   ├── upcoming-view.tsx            # Next 7 days grouped by day
│   ├── library-view.tsx             # All items grouped by space
│   ├── greeting.tsx                 # Time-based personalized greeting
│   ├── overdue-section.tsx          # Overdue items pinned at top
│   ├── completed-section.tsx        # Collapsed completed items
│   ├── space-items-group.tsx        # Items under a space header
│   ├── sortable-item-list.tsx       # dnd-kit sortable wrapper
│   └── space-manager.tsx            # Create/edit/delete spaces modal
└── styles/
    └── globals.css                  # Tailwind directives
```

---

## Task 1: Monorepo Scaffold

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `biome.json`, `tsconfig.json`
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`
- Create: `packages/ui/package.json`, `packages/ui/tsconfig.json`, `packages/ui/src/index.ts`
- Create: `packages/storage-chrome/package.json`, `packages/storage-chrome/tsconfig.json`, `packages/storage-chrome/src/index.ts`
- Create: `apps/extension/package.json`, `apps/extension/tsconfig.json`, `apps/extension/wxt.config.ts`
- Create: `apps/extension/entrypoints/popup/index.html`, `apps/extension/entrypoints/popup/main.tsx`
- Create: `apps/extension/entrypoints/newtab/index.html`, `apps/extension/entrypoints/newtab/main.tsx`
- Create: `apps/extension/entrypoints/background.ts`
- Create: `apps/extension/tailwind.config.ts`, `apps/extension/styles/globals.css`
- Create: `apps/web/package.json` (placeholder)

- [ ] **Step 1: Initialize root monorepo**

```bash
mkdir launchpad && cd launchpad
pnpm init
```

```json
// package.json
{
  "name": "launchpad",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "test": "turbo test"
  },
  "devDependencies": {
    "turbo": "^2",
    "typescript": "^5.7"
  },
  "packageManager": "pnpm@9.15.0"
}
```

```yaml
# pnpm-workspace.yaml
packages:
  - "packages/*"
  - "apps/*"
```

```json
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": {
      "cache": false,
      "persistent": true
    },
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".output/**", "dist/**", ".next/**"]
    },
    "lint": {},
    "typecheck": {
      "dependsOn": ["^build"]
    },
    "test": {}
  }
}
```

- [ ] **Step 2: Add Biome config**

```json
// biome.json
{
  "$schema": "https://biomejs.dev/schemas/2.0.0/schema.json",
  "organizeImports": {
    "enabled": true
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true
    }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2
  },
  "javascript": {
    "formatter": {
      "semicolons": "asNeeded"
    }
  }
}
```

- [ ] **Step 3: Add base tsconfig**

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 4: Create packages/shared**

```json
// packages/shared/package.json
{
  "name": "@launchpad/shared",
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
    "zustand": "^5"
  },
  "devDependencies": {
    "typescript": "^5.7",
    "vitest": "^3",
    "@types/chrome": "^0.0.300"
  }
}
```

```json
// packages/shared/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist"
  },
  "include": ["src/**/*", "tests/**/*"]
}
```

```typescript
// packages/shared/src/index.ts
export * from "./types"
export * from "./storage"
export * from "./constants"
export * from "./utils"
```

- [ ] **Step 5: Create packages/ui**

```json
// packages/ui/package.json
{
  "name": "@launchpad/ui",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "typecheck": "tsc --noEmit",
    "lint": "biome check src/"
  },
  "dependencies": {
    "@launchpad/shared": "workspace:*",
    "react": "^18",
    "lucide-react": "^0.470"
  },
  "devDependencies": {
    "typescript": "^5.7",
    "@types/react": "^18"
  },
  "peerDependencies": {
    "react": "^18"
  }
}
```

```json
// packages/ui/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist"
  },
  "include": ["src/**/*"]
}
```

```typescript
// packages/ui/src/index.ts
// Components will be exported here as they are created
```

- [ ] **Step 6: Create packages/storage-chrome**

```json
// packages/storage-chrome/package.json
{
  "name": "@launchpad/storage-chrome",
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
    "@launchpad/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.7",
    "vitest": "^3",
    "@types/chrome": "^0.0.300"
  }
}
```

```json
// packages/storage-chrome/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist"
  },
  "include": ["src/**/*", "tests/**/*"]
}
```

```typescript
// packages/storage-chrome/src/index.ts
export {}
```

- [ ] **Step 7: Create apps/extension with WXT**

```bash
cd apps
pnpm create wxt@latest extension --template react
cd extension
```

After scaffold, update these files:

```json
// apps/extension/package.json (merge with WXT scaffold)
{
  "name": "@launchpad/extension",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "wxt",
    "build": "wxt build",
    "zip": "wxt zip",
    "typecheck": "tsc --noEmit",
    "lint": "biome check ."
  },
  "dependencies": {
    "@launchpad/shared": "workspace:*",
    "@launchpad/ui": "workspace:*",
    "@launchpad/storage-chrome": "workspace:*",
    "react": "^18",
    "react-dom": "^18",
    "zustand": "^5",
    "lucide-react": "^0.470"
  },
  "devDependencies": {
    "wxt": "^0.20",
    "typescript": "^5.7",
    "@types/react": "^18",
    "@types/react-dom": "^18",
    "tailwindcss": "^4",
    "@tailwindcss/vite": "^4"
  }
}
```

```typescript
// apps/extension/wxt.config.ts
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
    permissions: ["storage", "activeTab", "notifications", "alarms"],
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

```css
/* apps/extension/styles/globals.css */
@import "tailwindcss";
```

- [ ] **Step 8: Create popup entrypoint**

```html
<!-- apps/extension/entrypoints/popup/index.html -->
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Launchpad</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

```tsx
// apps/extension/entrypoints/popup/main.tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"

const Popup = () => {
  return (
    <div className="w-80 p-4">
      <h1 className="text-lg font-semibold">Launchpad</h1>
      <p className="text-sm text-gray-500">Popup placeholder</p>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<Popup />)
```

- [ ] **Step 9: Create newtab entrypoint**

```html
<!-- apps/extension/entrypoints/newtab/index.html -->
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New Tab — Launchpad</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

```tsx
// apps/extension/entrypoints/newtab/main.tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"

const NewTab = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-2xl font-bold">Good morning</h1>
      <p className="text-gray-500">New tab placeholder</p>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
```

- [ ] **Step 10: Create background entrypoint**

```typescript
// apps/extension/entrypoints/background.ts
export default defineBackground(() => {
  console.log("Launchpad background service worker started")
})
```

- [ ] **Step 11: Create web app placeholder**

```json
// apps/web/package.json
{
  "name": "@launchpad/web",
  "version": "0.0.0",
  "private": true,
  "description": "Next.js web app — v2 placeholder"
}
```

- [ ] **Step 12: Install dependencies and verify**

```bash
cd launchpad
pnpm install
pnpm dev --filter=@launchpad/extension
```

Expected: WXT dev server starts, extension loads in Chrome with popup and newtab working.

- [ ] **Step 13: Commit**

```bash
git init
echo "node_modules\ndist\n.output\n.wxt\n.turbo" > .gitignore
git add .
git commit -m "feat: scaffold monorepo with WXT, Turborepo, pnpm workspaces"
```

---

## Task 2: Shared Types + Constants

**Files:**
- Create: `packages/shared/src/types.ts`
- Create: `packages/shared/src/constants.ts`
- Modify: `packages/shared/src/index.ts`

- [ ] **Step 1: Define all TypeScript types**

```typescript
// packages/shared/src/types.ts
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
}

export interface Space {
  id: string
  name: string
  color: string
  icon: string
  isInbox: boolean
  createdAt: number
}

export interface UserPreferences {
  name?: string
  theme: "light" | "dark" | "system"
}

export interface LaunchpadData {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
}

export type ViewType = "today" | "upcoming" | "library"
```

- [ ] **Step 2: Define constants**

```typescript
// packages/shared/src/constants.ts
export const MAX_SPACES = 8
export const ARCHIVE_AFTER_DAYS = 30
export const STORAGE_WARNING_BYTES = 81_920 // 80KB
export const STORAGE_LIMIT_BYTES = 102_400 // 100KB

export const DEFAULT_USER: UserPreferences = {
  theme: "system",
}

export const INBOX_SPACE: Omit<Space, "id" | "createdAt"> = {
  name: "Inbox",
  color: "#6B7280",
  icon: "inbox",
  isInbox: true,
}

export const SPACE_COLORS = [
  "#EF4444", // red
  "#F97316", // orange
  "#EAB308", // yellow
  "#22C55E", // green
  "#06B6D4", // cyan
  "#3B82F6", // blue
  "#8B5CF6", // violet
  "#EC4899", // pink
] as const

export const SPACE_ICONS = [
  "briefcase",
  "home",
  "rocket",
  "heart",
  "book",
  "code",
  "music",
  "camera",
  "globe",
  "star",
] as const

import type { UserPreferences, Space } from "./types"
```

Wait — the import needs to be at the top. Fix:

```typescript
// packages/shared/src/constants.ts
import type { UserPreferences, Space } from "./types"

export const MAX_SPACES = 8
export const ARCHIVE_AFTER_DAYS = 30
export const STORAGE_WARNING_BYTES = 81_920 // 80KB
export const STORAGE_LIMIT_BYTES = 102_400 // 100KB

export const DEFAULT_USER: UserPreferences = {
  theme: "system",
}

export const INBOX_SPACE: Omit<Space, "id" | "createdAt"> = {
  name: "Inbox",
  color: "#6B7280",
  icon: "inbox",
  isInbox: true,
}

export const SPACE_COLORS = [
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#06B6D4",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
] as const

export const SPACE_ICONS = [
  "briefcase",
  "home",
  "rocket",
  "heart",
  "book",
  "code",
  "music",
  "camera",
  "globe",
  "star",
] as const
```

- [ ] **Step 3: Run typecheck**

```bash
pnpm typecheck --filter=@launchpad/shared
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add packages/shared/
git commit -m "feat: add shared types and constants"
```

---

## Task 3: Storage Adapter + Chrome Implementation

**Files:**
- Create: `packages/shared/src/storage.ts`
- Create: `packages/storage-chrome/src/index.ts`
- Create: `packages/storage-chrome/tests/chrome-storage.test.ts`

- [ ] **Step 1: Define StorageAdapter interface**

```typescript
// packages/shared/src/storage.ts
import type { Item, Space, UserPreferences } from "./types"

export interface StorageAdapter {
  getItems(): Promise<Item[]>
  setItems(items: Item[]): Promise<void>
  getSpaces(): Promise<Space[]>
  setSpaces(spaces: Space[]): Promise<void>
  getUser(): Promise<UserPreferences>
  setUser(user: UserPreferences): Promise<void>
  getStorageUsage(): Promise<number>
  onChanged(callback: () => void): () => void
}
```

- [ ] **Step 2: Write tests for ChromeStorageAdapter**

```typescript
// packages/storage-chrome/tests/chrome-storage.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest"
import { ChromeStorageAdapter } from "../src/index"
import type { Item, Space, UserPreferences } from "@launchpad/shared"

const mockStorage: Record<string, unknown> = {}

const chromeMock = {
  storage: {
    sync: {
      get: vi.fn((keys: string[]) =>
        Promise.resolve(
          Object.fromEntries(keys.map((k) => [k, mockStorage[k]]))
        )
      ),
      set: vi.fn((data: Record<string, unknown>) => {
        Object.assign(mockStorage, data)
        return Promise.resolve()
      }),
      getBytesInUse: vi.fn(() => Promise.resolve(256)),
    },
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },
}

vi.stubGlobal("chrome", chromeMock)

describe("ChromeStorageAdapter", () => {
  let adapter: ChromeStorageAdapter

  beforeEach(() => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k])
    vi.clearAllMocks()
    adapter = new ChromeStorageAdapter()
  })

  it("returns empty arrays when storage is empty", async () => {
    const items = await adapter.getItems()
    expect(items).toEqual([])
  })

  it("persists and retrieves items", async () => {
    const item: Item = {
      id: "test-id",
      spaceId: "space-1",
      type: "task",
      title: "Test task",
      completed: false,
      sortOrder: 0,
      createdAt: Date.now(),
    }
    await adapter.setItems([item])
    const items = await adapter.getItems()
    expect(items).toEqual([item])
  })

  it("persists and retrieves spaces", async () => {
    const space: Space = {
      id: "space-1",
      name: "Work",
      color: "#3B82F6",
      icon: "briefcase",
      isInbox: false,
      createdAt: Date.now(),
    }
    await adapter.setSpaces([space])
    const spaces = await adapter.getSpaces()
    expect(spaces).toEqual([space])
  })

  it("persists and retrieves user preferences", async () => {
    const user: UserPreferences = { name: "Andrii", theme: "dark" }
    await adapter.setUser(user)
    const result = await adapter.getUser()
    expect(result).toEqual(user)
  })

  it("returns storage usage in bytes", async () => {
    const usage = await adapter.getStorageUsage()
    expect(usage).toBe(256)
  })

  it("registers and unregisters change listener", () => {
    const callback = vi.fn()
    const unsubscribe = adapter.onChanged(callback)
    expect(chromeMock.storage.onChanged.addListener).toHaveBeenCalled()
    unsubscribe()
    expect(chromeMock.storage.onChanged.removeListener).toHaveBeenCalled()
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
pnpm test --filter=@launchpad/storage-chrome
```

Expected: FAIL — `ChromeStorageAdapter` is not exported.

- [ ] **Step 4: Implement ChromeStorageAdapter**

```typescript
// packages/storage-chrome/src/index.ts
import type { StorageAdapter, Item, Space, UserPreferences } from "@launchpad/shared"
import { DEFAULT_USER } from "@launchpad/shared"

const KEYS = {
  items: "launchpad_items",
  spaces: "launchpad_spaces",
  user: "launchpad_user",
} as const

export class ChromeStorageAdapter implements StorageAdapter {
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

  async getStorageUsage(): Promise<number> {
    return chrome.storage.sync.getBytesInUse()
  }

  onChanged(callback: () => void): () => void {
    const listener = () => callback()
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
pnpm test --filter=@launchpad/storage-chrome
```

Expected: All 6 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/storage.ts packages/storage-chrome/
git commit -m "feat: add StorageAdapter interface and Chrome implementation"
```

---

## Task 4: Zustand Store

**Files:**
- Create: `packages/shared/src/store.ts`
- Create: `packages/shared/tests/store.test.ts`

- [ ] **Step 1: Write store tests**

```typescript
// packages/shared/tests/store.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest"
import { createLaunchpadStore } from "../src/store"
import type { StorageAdapter, Item, Space, UserPreferences } from "../src/types"
import { DEFAULT_USER } from "../src/constants"

const createMockAdapter = (): StorageAdapter => {
  let items: Item[] = []
  let spaces: Space[] = []
  let user: UserPreferences = { ...DEFAULT_USER }

  return {
    getItems: vi.fn(async () => items),
    setItems: vi.fn(async (i: Item[]) => { items = i }),
    getSpaces: vi.fn(async () => spaces),
    setSpaces: vi.fn(async (s: Space[]) => { spaces = s }),
    getUser: vi.fn(async () => user),
    setUser: vi.fn(async (u: UserPreferences) => { user = u }),
    getStorageUsage: vi.fn(async () => 0),
    onChanged: vi.fn(() => () => {}),
  }
}

describe("LaunchpadStore", () => {
  let store: ReturnType<typeof createLaunchpadStore>
  let adapter: StorageAdapter

  beforeEach(async () => {
    adapter = createMockAdapter()
    store = createLaunchpadStore(adapter)
    await store.getState().hydrate()
  })

  it("starts with empty state after hydration", () => {
    const state = store.getState()
    expect(state.items).toEqual([])
    expect(state.spaces).toEqual([])
  })

  it("adds an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test task",
      spaceId: "inbox",
      scheduledDate: "2026-04-12",
    })
    expect(store.getState().items).toHaveLength(1)
    expect(store.getState().items[0].title).toBe("Test task")
    expect(store.getState().items[0].completed).toBe(false)
    expect(adapter.setItems).toHaveBeenCalled()
  })

  it("completes an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    expect(store.getState().items[0].completed).toBe(true)
    expect(store.getState().items[0].completedAt).toBeDefined()
  })

  it("uncompletes an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    await store.getState().toggleComplete(id)
    expect(store.getState().items[0].completed).toBe(false)
    expect(store.getState().items[0].completedAt).toBeUndefined()
  })

  it("deletes an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().deleteItem(id)
    expect(store.getState().items).toHaveLength(0)
  })

  it("adds a space", async () => {
    await store.getState().addSpace({
      name: "Work",
      color: "#3B82F6",
      icon: "briefcase",
    })
    expect(store.getState().spaces).toHaveLength(1)
    expect(store.getState().spaces[0].name).toBe("Work")
    expect(store.getState().spaces[0].isInbox).toBe(false)
    expect(adapter.setSpaces).toHaveBeenCalled()
  })

  it("deletes a space and moves items to inbox", async () => {
    await store.getState().addSpace({
      name: "Work",
      color: "#3B82F6",
      icon: "briefcase",
    })
    const spaceId = store.getState().spaces[0].id
    await store.getState().addItem({
      type: "task",
      title: "Work task",
      spaceId,
    })

    const inboxId = "inbox-id"
    store.setState((s) => ({
      spaces: [
        ...s.spaces,
        { id: inboxId, name: "Inbox", color: "#6B7280", icon: "inbox", isInbox: true, createdAt: Date.now() },
      ],
    }))

    await store.getState().deleteSpace(spaceId)
    expect(store.getState().spaces.find((s) => s.id === spaceId)).toBeUndefined()
    expect(store.getState().items[0].spaceId).toBe(inboxId)
  })

  it("updates sort order", async () => {
    await store.getState().addItem({ type: "task", title: "A", spaceId: "inbox" })
    await store.getState().addItem({ type: "task", title: "B", spaceId: "inbox" })
    const ids = store.getState().items.map((i) => i.id)
    await store.getState().reorderItems([ids[1], ids[0]])
    expect(store.getState().items.find((i) => i.id === ids[1])!.sortOrder).toBe(0)
    expect(store.getState().items.find((i) => i.id === ids[0])!.sortOrder).toBe(1)
  })

  it("updates an item", async () => {
    await store.getState().addItem({ type: "task", title: "Old", spaceId: "inbox" })
    const id = store.getState().items[0].id
    await store.getState().updateItem(id, { title: "New", scheduledDate: "2026-04-15" })
    expect(store.getState().items[0].title).toBe("New")
    expect(store.getState().items[0].scheduledDate).toBe("2026-04-15")
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm test --filter=@launchpad/shared
```

Expected: FAIL — `createLaunchpadStore` is not defined.

- [ ] **Step 3: Implement the store**

```typescript
// packages/shared/src/store.ts
import { createStore } from "zustand/vanilla"
import type { Item, Space, UserPreferences, ItemType } from "./types"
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

interface LaunchpadState {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
  storageUsage: number
  activeView: "today" | "upcoming" | "library"
  selectedSpaceId: string | null

  hydrate(): Promise<void>
  addItem(input: AddItemInput): Promise<void>
  updateItem(id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>): Promise<void>
  deleteItem(id: string): Promise<void>
  toggleComplete(id: string): Promise<void>
  reorderItems(orderedIds: string[]): Promise<void>
  addSpace(input: AddSpaceInput): Promise<void>
  updateSpace(id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>): Promise<void>
  deleteSpace(id: string): Promise<void>
  setView(view: "today" | "upcoming" | "library"): void
  setSelectedSpace(spaceId: string | null): void
  setUser(user: Partial<UserPreferences>): Promise<void>
}

export const createLaunchpadStore = (adapter: StorageAdapter) => {
  const store = createStore<LaunchpadState>((set, get) => ({
    items: [],
    spaces: [],
    user: { theme: "system" },
    storageUsage: 0,
    activeView: "today",
    selectedSpaceId: null,

    async hydrate() {
      const [items, spaces, user, storageUsage] = await Promise.all([
        adapter.getItems(),
        adapter.getSpaces(),
        adapter.getUser(),
        adapter.getStorageUsage(),
      ])
      set({ items, spaces, user, storageUsage })
    },

    async addItem(input) {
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
        createdAt: Date.now(),
      }
      const items = [...get().items, item]
      set({ items })
      await adapter.setItems(items)
    },

    async updateItem(id, updates) {
      const items = get().items.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      )
      set({ items })
      await adapter.setItems(items)
    },

    async deleteItem(id) {
      const items = get().items.filter((item) => item.id !== id)
      set({ items })
      await adapter.setItems(items)
    },

    async toggleComplete(id) {
      const items = get().items.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              completedAt: !item.completed ? Date.now() : undefined,
            }
          : item
      )
      set({ items })
      await adapter.setItems(items)
    },

    async reorderItems(orderedIds) {
      const items = get().items.map((item) => {
        const newIndex = orderedIds.indexOf(item.id)
        return newIndex !== -1 ? { ...item, sortOrder: newIndex } : item
      })
      set({ items })
      await adapter.setItems(items)
    },

    async addSpace(input) {
      const nonInbox = get().spaces.filter((s) => !s.isInbox)
      if (nonInbox.length >= MAX_SPACES) return

      const space: Space = {
        id: crypto.randomUUID(),
        name: input.name,
        color: input.color,
        icon: input.icon,
        isInbox: false,
        createdAt: Date.now(),
      }
      const spaces = [...get().spaces, space]
      set({ spaces })
      await adapter.setSpaces(spaces)
    },

    async updateSpace(id, updates) {
      const spaces = get().spaces.map((space) =>
        space.id === id ? { ...space, ...updates } : space
      )
      set({ spaces })
      await adapter.setSpaces(spaces)
    },

    async deleteSpace(id) {
      const space = get().spaces.find((s) => s.id === id)
      if (!space || space.isInbox) return

      const inbox = get().spaces.find((s) => s.isInbox)
      if (!inbox) return

      const items = get().items.map((item) =>
        item.spaceId === id ? { ...item, spaceId: inbox.id } : item
      )
      const spaces = get().spaces.filter((s) => s.id !== id)

      set({ items, spaces })
      await Promise.all([adapter.setItems(items), adapter.setSpaces(spaces)])
    },

    setView(view) {
      set({ activeView: view })
    },

    setSelectedSpace(spaceId) {
      set({ selectedSpaceId: spaceId })
    },

    async setUser(updates) {
      const user = { ...get().user, ...updates }
      set({ user })
      await adapter.setUser(user)
    },
  }))

  return store
}

export type { LaunchpadState, AddItemInput, AddSpaceInput }
```

- [ ] **Step 4: Update shared index to export store**

```typescript
// packages/shared/src/index.ts
export * from "./types"
export * from "./storage"
export * from "./constants"
export * from "./utils"
export * from "./store"
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
pnpm test --filter=@launchpad/shared
```

Expected: All 8 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/
git commit -m "feat: add Zustand store with CRUD actions and tests"
```

---

## Task 5: Utility Functions

**Files:**
- Create: `packages/shared/src/utils.ts`
- Create: `packages/shared/tests/utils.test.ts`

- [ ] **Step 1: Write utility tests**

```typescript
// packages/shared/tests/utils.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
  getGreeting,
  getTodayISO,
  isOverdue,
  isToday,
  isUpcoming,
  daysOverdue,
  groupItemsBySpace,
  groupItemsByDay,
  filterTodayItems,
  filterUpcomingItems,
} from "../src/utils"
import type { Item, Space } from "../src/types"

const makeItem = (overrides: Partial<Item> = {}): Item => ({
  id: crypto.randomUUID(),
  spaceId: "space-1",
  type: "task",
  title: "Test",
  completed: false,
  sortOrder: 0,
  createdAt: Date.now(),
  ...overrides,
})

describe("getGreeting", () => {
  afterEach(() => vi.useRealTimers())

  it("returns morning greeting before noon", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T09:00:00"))
    expect(getGreeting("Andrii")).toBe("Good morning, Andrii")
  })

  it("returns afternoon greeting", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T14:00:00"))
    expect(getGreeting("Andrii")).toBe("Good afternoon, Andrii")
  })

  it("returns evening greeting", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T20:00:00"))
    expect(getGreeting("Andrii")).toBe("Good evening, Andrii")
  })

  it("omits name when not provided", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T09:00:00"))
    expect(getGreeting()).toBe("Good morning")
  })
})

describe("date utilities", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T12:00:00"))
  })
  afterEach(() => vi.useRealTimers())

  it("getTodayISO returns today in ISO format", () => {
    expect(getTodayISO()).toBe("2026-04-12")
  })

  it("isToday returns true for today's date", () => {
    expect(isToday("2026-04-12")).toBe(true)
    expect(isToday("2026-04-11")).toBe(false)
  })

  it("isOverdue returns true for past dates", () => {
    expect(isOverdue("2026-04-11")).toBe(true)
    expect(isOverdue("2026-04-12")).toBe(false)
    expect(isOverdue("2026-04-13")).toBe(false)
  })

  it("isUpcoming returns true for next 7 days excluding today", () => {
    expect(isUpcoming("2026-04-12")).toBe(false)
    expect(isUpcoming("2026-04-13")).toBe(true)
    expect(isUpcoming("2026-04-19")).toBe(true)
    expect(isUpcoming("2026-04-20")).toBe(false)
  })

  it("daysOverdue returns correct count", () => {
    expect(daysOverdue("2026-04-10")).toBe(2)
    expect(daysOverdue("2026-04-12")).toBe(0)
  })
})

describe("filtering", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T12:00:00"))
  })
  afterEach(() => vi.useRealTimers())

  it("filterTodayItems includes today and overdue, excludes completed", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-12" }),
      makeItem({ scheduledDate: "2026-04-10" }),
      makeItem({ scheduledDate: "2026-04-12", completed: true }),
      makeItem({ scheduledDate: "2026-04-15" }),
      makeItem({}), // no date = someday
    ]
    const result = filterTodayItems(items)
    expect(result).toHaveLength(2)
  })

  it("filterUpcomingItems includes next 7 days, excludes completed", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-13" }),
      makeItem({ scheduledDate: "2026-04-19" }),
      makeItem({ scheduledDate: "2026-04-20" }),
      makeItem({ scheduledDate: "2026-04-13", completed: true }),
    ]
    const result = filterUpcomingItems(items)
    expect(result).toHaveLength(2)
  })
})

describe("grouping", () => {
  it("groupItemsBySpace groups correctly", () => {
    const items = [
      makeItem({ spaceId: "a" }),
      makeItem({ spaceId: "b" }),
      makeItem({ spaceId: "a" }),
    ]
    const spaces: Space[] = [
      { id: "a", name: "Work", color: "#000", icon: "briefcase", isInbox: false, createdAt: 0 },
      { id: "b", name: "Home", color: "#000", icon: "home", isInbox: false, createdAt: 0 },
    ]
    const groups = groupItemsBySpace(items, spaces)
    expect(groups).toHaveLength(2)
    expect(groups[0].items).toHaveLength(2)
    expect(groups[1].items).toHaveLength(1)
  })

  it("groupItemsByDay groups by scheduledDate", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-13" }),
      makeItem({ scheduledDate: "2026-04-13" }),
      makeItem({ scheduledDate: "2026-04-15" }),
    ]
    const groups = groupItemsByDay(items)
    expect(groups).toHaveLength(2)
    expect(groups[0].date).toBe("2026-04-13")
    expect(groups[0].items).toHaveLength(2)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm test --filter=@launchpad/shared
```

Expected: FAIL — util functions not defined.

- [ ] **Step 3: Implement utilities**

```typescript
// packages/shared/src/utils.ts
import type { Item, Space } from "./types"

export const getTodayISO = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export const getGreeting = (name?: string): string => {
  const hour = new Date().getHours()
  let period: string
  if (hour < 12) period = "morning"
  else if (hour < 18) period = "afternoon"
  else period = "evening"
  return name ? `Good ${period}, ${name}` : `Good ${period}`
}

export const isToday = (date: string): boolean => date === getTodayISO()

export const isOverdue = (date: string): boolean => date < getTodayISO()

export const isUpcoming = (date: string): boolean => {
  const today = getTodayISO()
  const nextWeek = new Date()
  nextWeek.setDate(nextWeek.getDate() + 7)
  const nextWeekISO = `${nextWeek.getFullYear()}-${String(nextWeek.getMonth() + 1).padStart(2, "0")}-${String(nextWeek.getDate()).padStart(2, "0")}`
  return date > today && date <= nextWeekISO
}

export const daysOverdue = (date: string): number => {
  const today = new Date(getTodayISO())
  const target = new Date(date)
  const diff = today.getTime() - target.getTime()
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)))
}

export const filterTodayItems = (items: Item[]): Item[] =>
  items.filter(
    (item) =>
      !item.completed &&
      item.scheduledDate &&
      (isToday(item.scheduledDate) || isOverdue(item.scheduledDate))
  )

export const filterUpcomingItems = (items: Item[]): Item[] =>
  items.filter(
    (item) =>
      !item.completed && item.scheduledDate && isUpcoming(item.scheduledDate)
  )

export interface SpaceGroup {
  space: Space
  items: Item[]
}

export const groupItemsBySpace = (
  items: Item[],
  spaces: Space[]
): SpaceGroup[] => {
  const groups: SpaceGroup[] = []
  for (const space of spaces) {
    const spaceItems = items.filter((i) => i.spaceId === space.id)
    if (spaceItems.length > 0) {
      groups.push({ space, items: spaceItems })
    }
  }
  return groups
}

export interface DayGroup {
  date: string
  items: Item[]
}

export const groupItemsByDay = (items: Item[]): DayGroup[] => {
  const map = new Map<string, Item[]>()
  for (const item of items) {
    if (!item.scheduledDate) continue
    const existing = map.get(item.scheduledDate) ?? []
    existing.push(item)
    map.set(item.scheduledDate, existing)
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items }))
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm test --filter=@launchpad/shared
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/
git commit -m "feat: add date, greeting, filtering, and grouping utilities with tests"
```

---

## Task 6: Background Service Worker

**Files:**
- Modify: `apps/extension/entrypoints/background.ts`

- [ ] **Step 1: Implement onInstalled handler that seeds Inbox**

```typescript
// apps/extension/entrypoints/background.ts
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { INBOX_SPACE, DEFAULT_USER } from "@launchpad/shared"

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === "install") {
      const adapter = new ChromeStorageAdapter()
      const existingSpaces = await adapter.getSpaces()

      if (existingSpaces.length === 0) {
        const inbox = {
          id: crypto.randomUUID(),
          ...INBOX_SPACE,
          createdAt: Date.now(),
        }
        await adapter.setSpaces([inbox])
        await adapter.setUser({ ...DEFAULT_USER })
      }
    }
  })
})
```

- [ ] **Step 2: Manually test in Chrome**

Load the extension unpacked. Check `chrome.storage.sync` via DevTools:
```js
chrome.storage.sync.get(null, console.log)
```

Expected: `launchpad_spaces` contains one Inbox space, `launchpad_user` has default preferences.

- [ ] **Step 3: Commit**

```bash
git add apps/extension/entrypoints/background.ts
git commit -m "feat: seed Inbox space on extension install"
```

---

## Task 7: Shared UI Components

**Files:**
- Create: `packages/ui/src/components/item-card.tsx`
- Create: `packages/ui/src/components/space-badge.tsx`
- Create: `packages/ui/src/components/type-selector.tsx`
- Create: `packages/ui/src/components/date-selector.tsx`
- Create: `packages/ui/src/components/space-selector.tsx`
- Create: `packages/ui/src/components/empty-state.tsx`
- Modify: `packages/ui/src/index.ts`

- [ ] **Step 1: Create SpaceBadge**

```tsx
// packages/ui/src/components/space-badge.tsx
import type { Space } from "@launchpad/shared"

interface SpaceBadgeProps {
  space: Space
  size?: "sm" | "md"
}

export const SpaceBadge = ({ space, size = "sm" }: SpaceBadgeProps) => {
  const sizeClasses = size === "sm" ? "text-xs px-1.5 py-0.5" : "text-sm px-2 py-1"
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${sizeClasses}`}
      style={{ backgroundColor: `${space.color}15`, color: space.color }}
    >
      {space.name}
    </span>
  )
}
```

- [ ] **Step 2: Create ItemCard**

```tsx
// packages/ui/src/components/item-card.tsx
import type { Item, Space } from "@launchpad/shared"
import { daysOverdue } from "@launchpad/shared"
import { Check, ExternalLink, GripVertical, AlertTriangle } from "lucide-react"

interface ItemCardProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen?: (url: string) => void
  showDragHandle?: boolean
  showOverdueIndicator?: boolean
  dragListeners?: Record<string, Function>
}

export const ItemCard = ({
  item,
  space,
  onToggleComplete,
  onOpen,
  showDragHandle = false,
  showOverdueIndicator = false,
  dragListeners,
}: ItemCardProps) => {
  const overdue = item.scheduledDate ? daysOverdue(item.scheduledDate) : 0
  const isOverdueItem = showOverdueIndicator && overdue > 0

  return (
    <div
      className={`group flex items-start gap-3 rounded-lg border p-3 transition-colors ${
        item.completed
          ? "border-gray-100 bg-gray-50 opacity-60"
          : isOverdueItem
            ? "border-red-200 bg-red-50"
            : "border-gray-200 bg-white hover:border-gray-300"
      }`}
    >
      {showDragHandle && (
        <button className="mt-0.5 cursor-grab text-gray-300 hover:text-gray-500" aria-label="Drag to reorder" {...dragListeners}>
          <GripVertical size={16} />
        </button>
      )}

      <button
        onClick={() => onToggleComplete(item.id)}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
          item.completed
            ? "border-green-500 bg-green-500 text-white"
            : "border-gray-300 hover:border-gray-400"
        }`}
        aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
      >
        {item.completed && <Check size={12} />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${item.completed ? "line-through text-gray-400" : "text-gray-900"}`}>
          {item.title}
        </p>

        {item.url && (
          <button
            onClick={() => onOpen?.(item.url!)}
            className="mt-0.5 flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700"
          >
            {item.favicon && <img src={item.favicon} alt="" className="h-3 w-3" />}
            <span className="truncate">{new URL(item.url).hostname}</span>
            <ExternalLink size={10} />
          </button>
        )}

        {item.intent && (
          <p className="mt-1 text-xs text-gray-500">{item.intent}</p>
        )}

        <div className="mt-1 flex items-center gap-2">
          {isOverdueItem && (
            <span className="flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertTriangle size={12} />
              {overdue}d overdue
            </span>
          )}
          {space && (
            <span className="text-xs text-gray-400" style={{ color: space.color }}>
              {space.name}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create TypeSelector**

```tsx
// packages/ui/src/components/type-selector.tsx
import type { ItemType } from "@launchpad/shared"
import { Link, CheckSquare, StickyNote } from "lucide-react"

interface TypeSelectorProps {
  value: ItemType
  onChange: (type: ItemType) => void
}

const options: { type: ItemType; label: string; icon: typeof Link }[] = [
  { type: "link", label: "Link", icon: Link },
  { type: "task", label: "Task", icon: CheckSquare },
  { type: "note", label: "Note", icon: StickyNote },
]

export const TypeSelector = ({ value, onChange }: TypeSelectorProps) => (
  <div className="flex gap-1">
    {options.map(({ type, label, icon: Icon }) => (
      <button
        key={type}
        onClick={() => onChange(type)}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          value === type
            ? "bg-blue-100 text-blue-700"
            : "text-gray-500 hover:bg-gray-100"
        }`}
      >
        <Icon size={14} />
        {label}
      </button>
    ))}
  </div>
)
```

- [ ] **Step 4: Create DateSelector**

```tsx
// packages/ui/src/components/date-selector.tsx
import { getTodayISO } from "@launchpad/shared"
import { Calendar, Sun, ArrowRight, Clock } from "lucide-react"
import { useState } from "react"

interface DateSelectorProps {
  value: string | undefined
  onChange: (date: string | undefined) => void
}

export const DateSelector = ({ value, onChange }: DateSelectorProps) => {
  const [showPicker, setShowPicker] = useState(false)
  const today = getTodayISO()
  const tomorrow = (() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  })()

  const buttons = [
    { label: "Today", date: today, icon: Sun },
    { label: "Tomorrow", date: tomorrow, icon: ArrowRight },
    { label: "Pick date", date: "__pick__", icon: Calendar },
    { label: "Someday", date: undefined, icon: Clock },
  ] as const

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {buttons.map((btn) => {
          const isActive =
            btn.date === "__pick__"
              ? value !== undefined && value !== today && value !== tomorrow
              : value === btn.date
          return (
            <button
              key={btn.label}
              onClick={() => {
                if (btn.date === "__pick__") {
                  setShowPicker(!showPicker)
                } else {
                  setShowPicker(false)
                  onChange(btn.date)
                }
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <btn.icon size={14} />
              {btn.label}
            </button>
          )
        })}
      </div>
      {showPicker && (
        <input
          type="date"
          value={value ?? ""}
          min={today}
          onChange={(e) => {
            onChange(e.target.value || undefined)
            setShowPicker(false)
          }}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm"
        />
      )}
    </div>
  )
}
```

- [ ] **Step 5: Create SpaceSelector**

```tsx
// packages/ui/src/components/space-selector.tsx
import type { Space } from "@launchpad/shared"

interface SpaceSelectorProps {
  spaces: Space[]
  value: string
  onChange: (spaceId: string) => void
}

export const SpaceSelector = ({ spaces, value, onChange }: SpaceSelectorProps) => {
  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sorted = inbox ? [inbox, ...others] : others

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
    >
      {sorted.map((space) => (
        <option key={space.id} value={space.id}>
          {space.name}
        </option>
      ))}
    </select>
  )
}
```

- [ ] **Step 6: Create EmptyState**

```tsx
// packages/ui/src/components/empty-state.tsx
import { Inbox } from "lucide-react"
import type { ReactNode } from "react"

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
}

export const EmptyState = ({ icon, title, description }: EmptyStateProps) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <div className="mb-3 text-gray-300">
      {icon ?? <Inbox size={48} />}
    </div>
    <h3 className="text-sm font-medium text-gray-900">{title}</h3>
    {description && (
      <p className="mt-1 text-sm text-gray-500">{description}</p>
    )}
  </div>
)
```

- [ ] **Step 7: Update barrel export**

```typescript
// packages/ui/src/index.ts
export { ItemCard } from "./components/item-card"
export { SpaceBadge } from "./components/space-badge"
export { TypeSelector } from "./components/type-selector"
export { DateSelector } from "./components/date-selector"
export { SpaceSelector } from "./components/space-selector"
export { EmptyState } from "./components/empty-state"
```

- [ ] **Step 8: Run typecheck**

```bash
pnpm typecheck --filter=@launchpad/ui
```

Expected: No errors.

- [ ] **Step 9: Commit**

```bash
git add packages/ui/
git commit -m "feat: add shared UI components (ItemCard, DateSelector, SpaceSelector, etc.)"
```

---

## Task 8: Popup Capture Form (F1)

**Files:**
- Create: `apps/extension/components/popup-form.tsx`
- Modify: `apps/extension/entrypoints/popup/main.tsx`

- [ ] **Step 1: Create PopupForm component**

```tsx
// apps/extension/components/popup-form.tsx
import { useState, useEffect } from "react"
import type { ItemType, Space } from "@launchpad/shared"
import { getTodayISO } from "@launchpad/shared"
import { TypeSelector, DateSelector, SpaceSelector } from "@launchpad/ui"
import { Zap } from "lucide-react"
import type { AddItemInput } from "@launchpad/shared"

interface TabInfo {
  title: string
  url: string
  favIconUrl?: string
}

interface PopupFormProps {
  spaces: Space[]
  onSave: (input: AddItemInput) => Promise<void>
}

export const PopupForm = ({ spaces, onSave }: PopupFormProps) => {
  const [tab, setTab] = useState<TabInfo | null>(null)
  const [type, setType] = useState<ItemType>("link")
  const [title, setTitle] = useState("")
  const [intent, setIntent] = useState("")
  const [spaceId, setSpaceId] = useState("")
  const [scheduledDate, setScheduledDate] = useState<string | undefined>(getTodayISO())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0]
      if (activeTab?.url && !activeTab.url.startsWith("chrome://") && !activeTab.url.startsWith("chrome-extension://")) {
        setTab({
          title: activeTab.title ?? "",
          url: activeTab.url,
          favIconUrl: activeTab.favIconUrl,
        })
        setTitle(activeTab.title ?? "")
        setType("link")
      } else {
        setType("task")
      }
    })
  }, [])

  useEffect(() => {
    const inbox = spaces.find((s) => s.isInbox)
    if (inbox && !spaceId) setSpaceId(inbox.id)
  }, [spaces, spaceId])

  const handleSubmit = async () => {
    if (!title.trim() || !spaceId) return
    setSaving(true)
    await onSave({
      type,
      title: title.trim(),
      spaceId,
      url: type === "link" ? tab?.url : undefined,
      favicon: type === "link" ? tab?.favIconUrl : undefined,
      intent: intent.trim() || undefined,
      scheduledDate,
    })
    window.close()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="w-80 space-y-3 p-4" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-2">
        <Zap size={18} className="text-blue-600" />
        <h1 className="text-base font-semibold">Launchpad</h1>
      </div>

      <TypeSelector value={type} onChange={setType} />

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={type === "note" ? "Quick note..." : "Title"}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        autoFocus={type !== "link"}
      />

      {type === "link" && tab?.url && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          {tab.favIconUrl && <img src={tab.favIconUrl} alt="" className="h-4 w-4" />}
          <span className="truncate">{new URL(tab.url).hostname}</span>
        </div>
      )}

      <textarea
        value={intent}
        onChange={(e) => setIntent(e.target.value)}
        placeholder="What's this for? (optional)"
        rows={2}
        className="w-full resize-none rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        autoFocus={type === "link"}
      />

      {spaces.length > 0 && (
        <SpaceSelector spaces={spaces} value={spaceId} onChange={setSpaceId} />
      )}

      <DateSelector value={scheduledDate} onChange={setScheduledDate} />

      <button
        onClick={handleSubmit}
        disabled={!title.trim() || saving}
        className="w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Wire popup entrypoint to store**

```tsx
// apps/extension/entrypoints/popup/main.tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { createLaunchpadStore } from "@launchpad/shared"
import type { LaunchpadState, AddItemInput } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"

const adapter = new ChromeStorageAdapter()
const store = createLaunchpadStore(adapter)

const Popup = () => {
  const spaces = useStore(store, (s) => s.spaces)
  const addItem = useStore(store, (s) => s.addItem)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    store.getState().hydrate().then(() => setReady(true))
  }, [])

  if (!ready) return <div className="w-80 p-4 text-center text-sm text-gray-400">Loading...</div>

  return <PopupForm spaces={spaces} onSave={addItem} />
}

createRoot(document.getElementById("root")!).render(<Popup />)
```

- [ ] **Step 3: Add Escape key handler to popup**

Add this inside `PopupForm`, inside the existing `useEffect` or as a new one:

```tsx
// Add inside PopupForm component body, after the tab detection useEffect
useEffect(() => {
  const handleEsc = (e: KeyboardEvent) => {
    if (e.key === "Escape") window.close()
  }
  window.addEventListener("keydown", handleEsc)
  return () => window.removeEventListener("keydown", handleEsc)
}, [])
```

- [ ] **Step 4: Load extension in Chrome and test popup**

- Navigate to a real webpage
- Press Cmd+Shift+S
- Verify: type auto-detects as Link, title and URL pre-filled
- Change to Task, verify URL field disappears
- Fill intent, pick space, pick date, click Save
- Verify popup closes
- Check `chrome.storage.sync.get(null, console.log)` in DevTools — item should be saved

- [ ] **Step 5: Commit**

```bash
git add apps/extension/
git commit -m "feat: add popup capture form with auto-detect, type selector, date picker"
```

---

## Task 9: Newtab — Today View (F2, F4, F5)

**Files:**
- Create: `apps/extension/components/greeting.tsx`
- Create: `apps/extension/components/overdue-section.tsx`
- Create: `apps/extension/components/space-items-group.tsx`
- Create: `apps/extension/components/completed-section.tsx`
- Create: `apps/extension/components/today-view.tsx`
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Create Greeting component**

```tsx
// apps/extension/components/greeting.tsx
import { getGreeting, filterTodayItems, isOverdue } from "@launchpad/shared"
import type { Item } from "@launchpad/shared"

interface GreetingProps {
  name?: string
  items: Item[]
}

export const Greeting = ({ name, items }: GreetingProps) => {
  const todayItems = filterTodayItems(items)
  const overdueCount = todayItems.filter(
    (i) => i.scheduledDate && isOverdue(i.scheduledDate)
  ).length
  const totalCount = todayItems.length

  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-gray-900">{getGreeting(name)}</h1>
      <p className="mt-1 text-sm text-gray-500">
        {totalCount === 0
          ? "Nothing planned for today"
          : `${totalCount} item${totalCount !== 1 ? "s" : ""} today${
              overdueCount > 0 ? ` \u00b7 ${overdueCount} overdue` : ""
            }`}
      </p>
    </div>
  )
}
```

- [ ] **Step 2: Create OverdueSection**

```tsx
// apps/extension/components/overdue-section.tsx
import type { Item, Space } from "@launchpad/shared"
import { isOverdue } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"
import { AlertTriangle } from "lucide-react"

interface OverdueSectionProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

export const OverdueSection = ({ items, spaces, onToggleComplete, onOpen }: OverdueSectionProps) => {
  const overdueItems = items
    .filter((i) => !i.completed && i.scheduledDate && isOverdue(i.scheduledDate))
    .sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!))

  if (overdueItems.length === 0) return null

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-red-600">
        <AlertTriangle size={16} />
        OVERDUE
      </div>
      <div className="space-y-2">
        {overdueItems.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            space={spaces.find((s) => s.id === item.spaceId)}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
            showOverdueIndicator
          />
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create SpaceItemsGroup**

```tsx
// apps/extension/components/space-items-group.tsx
import type { Item, Space } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"

interface SpaceItemsGroupProps {
  space: Space
  items: Item[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  showDragHandles?: boolean
}

export const SpaceItemsGroup = ({
  space,
  items,
  onToggleComplete,
  onOpen,
  showDragHandles = false,
}: SpaceItemsGroupProps) => {
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2">
        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: space.color }} />
        <h2 className="text-sm font-semibold text-gray-700">{space.name}</h2>
      </div>
      <div className="space-y-2">
        {sorted.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
            showDragHandle={showDragHandles}
          />
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Create CompletedSection**

```tsx
// apps/extension/components/completed-section.tsx
import { useState } from "react"
import type { Item, Space } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"
import { ChevronRight, ChevronDown, CheckCircle2 } from "lucide-react"

interface CompletedSectionProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
}

export const CompletedSection = ({ items, spaces, onToggleComplete }: CompletedSectionProps) => {
  const [expanded, setExpanded] = useState(false)
  const completedItems = items.filter((i) => i.completed)

  if (completedItems.length === 0) return null

  return (
    <div className="mt-6 border-t border-gray-200 pt-4">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-700"
      >
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <CheckCircle2 size={16} className="text-green-500" />
        Completed ({completedItems.length})
      </button>
      {expanded && (
        <div className="mt-3 space-y-2">
          {completedItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              space={spaces.find((s) => s.id === item.spaceId)}
              onToggleComplete={onToggleComplete}
              onOpen={() => {}}
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 5: Create TodayView**

```tsx
// apps/extension/components/today-view.tsx
import type { Item, Space } from "@launchpad/shared"
import { filterTodayItems, groupItemsBySpace, isOverdue, isToday } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { Sun } from "lucide-react"
import { Greeting } from "./greeting"
import { OverdueSection } from "./overdue-section"
import { SpaceItemsGroup } from "./space-items-group"
import { CompletedSection } from "./completed-section"

interface TodayViewProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const todayOnlyItems = todayItems.filter(
    (i) => i.scheduledDate && isToday(i.scheduledDate)
  )
  const groups = groupItemsBySpace(todayOnlyItems, spaces)

  return (
    <div>
      <Greeting name={userName} items={items} />

      <OverdueSection
        items={items}
        spaces={spaces}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
      />

      {groups.length === 0 && todayItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Use Cmd+Shift+S to save items for today"
        />
      ) : (
        groups.map(({ space, items: spaceItems }) => (
          <SpaceItemsGroup
            key={space.id}
            space={space}
            items={spaceItems}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
            showDragHandles
          />
        ))
      )}

      <CompletedSection items={items} spaces={spaces} onToggleComplete={onToggleComplete} />
    </div>
  )
}
```

- [ ] **Step 6: Wire newtab entrypoint**

```tsx
// apps/extension/entrypoints/newtab/main.tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { createLaunchpadStore } from "@launchpad/shared"
import { useStore } from "zustand"
import { TodayView } from "../../components/today-view"

const adapter = new ChromeStorageAdapter()
const store = createLaunchpadStore(adapter)

const NewTab = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    store.getState().hydrate().then(() => setReady(true))
    const unsub = adapter.onChanged(() => store.getState().hydrate())
    return unsub
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-gray-400">Loading...</div>

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-2xl px-4 py-8">
        <TodayView
          items={items}
          spaces={spaces}
          userName={user.name}
          onToggleComplete={toggleComplete}
          onOpen={handleOpen}
        />
      </div>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
```

- [ ] **Step 7: Test end-to-end in Chrome**

- Save an item via popup (Cmd+Shift+S)
- Open new tab
- Verify: greeting shows, item appears under its space
- Click checkbox — item moves to completed section
- Save an item with yesterday's date — verify it shows in overdue section

- [ ] **Step 8: Commit**

```bash
git add apps/extension/
git commit -m "feat: add newtab Today view with greeting, overdue, grouped items, completed section"
```

---

## Task 10: Sidebar + View Switching (F3, F6, F6b)

**Files:**
- Create: `apps/extension/components/sidebar.tsx`
- Create: `apps/extension/components/upcoming-view.tsx`
- Create: `apps/extension/components/library-view.tsx`
- Create: `apps/extension/components/newtab-layout.tsx`
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Create Sidebar**

```tsx
// apps/extension/components/sidebar.tsx
import type { Space, ViewType } from "@launchpad/shared"
import { Zap, CalendarDays, Library } from "lucide-react"

interface SidebarProps {
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  spaces: Space[]
  selectedSpaceId: string | null
  onSelectSpace: (id: string | null) => void
}

const viewItems: { view: ViewType; label: string; icon: typeof Zap }[] = [
  { view: "today", label: "Today", icon: Zap },
  { view: "upcoming", label: "Upcoming", icon: CalendarDays },
  { view: "library", label: "Library", icon: Library },
]

export const Sidebar = ({
  activeView,
  onViewChange,
  spaces,
  selectedSpaceId,
  onSelectSpace,
}: SidebarProps) => {
  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sortedSpaces = inbox ? [inbox, ...others] : others

  return (
    <aside className="flex w-52 shrink-0 flex-col border-r border-gray-200 bg-white p-4">
      <div className="mb-6 space-y-1">
        {viewItems.map(({ view, label, icon: Icon }) => (
          <button
            key={view}
            onClick={() => {
              onViewChange(view)
              onSelectSpace(null)
            }}
            className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              activeView === view && !selectedSpaceId
                ? "bg-blue-50 text-blue-700"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
        Spaces
      </div>
      <div className="space-y-1">
        {sortedSpaces.map((space) => (
          <button
            key={space.id}
            onClick={() => {
              onSelectSpace(selectedSpaceId === space.id ? null : space.id)
              onViewChange("library")
            }}
            className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              selectedSpaceId === space.id
                ? "bg-gray-100 text-gray-900"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: space.color }} />
            {space.name}
          </button>
        ))}
      </div>
    </aside>
  )
}
```

- [ ] **Step 2: Create UpcomingView**

```tsx
// apps/extension/components/upcoming-view.tsx
import type { Item, Space } from "@launchpad/shared"
import { filterUpcomingItems, groupItemsByDay } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { CalendarDays } from "lucide-react"

interface UpcomingViewProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

const formatDayHeader = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const today = new Date()
  const tomorrow = new Date()
  tomorrow.setDate(today.getDate() + 1)

  if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow"
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
}

export const UpcomingView = ({ items, spaces, onToggleComplete, onOpen }: UpcomingViewProps) => {
  const upcoming = filterUpcomingItems(items)
  const dayGroups = groupItemsByDay(upcoming)

  if (dayGroups.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays size={48} />}
        title="Nothing coming up"
        description="Items scheduled for the next 7 days will appear here"
      />
    )
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Upcoming</h1>
      {dayGroups.map(({ date, items: dayItems }) => (
        <div key={date} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-gray-500">{formatDayHeader(date)}</h2>
          <div className="space-y-2">
            {dayItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                space={spaces.find((s) => s.id === item.spaceId)}
                onToggleComplete={onToggleComplete}
                onOpen={onOpen}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Create LibraryView**

```tsx
// apps/extension/components/library-view.tsx
import type { Item, Space } from "@launchpad/shared"
import { groupItemsBySpace } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { Library as LibraryIcon } from "lucide-react"

interface LibraryViewProps {
  items: Item[]
  spaces: Space[]
  selectedSpaceId: string | null
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

export const LibraryView = ({
  items,
  spaces,
  selectedSpaceId,
  onToggleComplete,
  onOpen,
}: LibraryViewProps) => {
  const filteredItems = selectedSpaceId
    ? items.filter((i) => i.spaceId === selectedSpaceId)
    : items

  const filteredSpaces = selectedSpaceId
    ? spaces.filter((s) => s.id === selectedSpaceId)
    : spaces

  const groups = groupItemsBySpace(filteredItems, filteredSpaces)

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<LibraryIcon size={48} />}
        title="Library is empty"
        description="Saved items will appear here organized by space"
      />
    )
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Library</h1>
      {groups.map(({ space, items: spaceItems }) => (
        <div key={space.id} className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: space.color }} />
            <h2 className="text-sm font-semibold text-gray-700">{space.name}</h2>
            <span className="text-xs text-gray-400">({spaceItems.length})</span>
          </div>
          <div className="space-y-2">
            {spaceItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onToggleComplete={onToggleComplete}
                onOpen={onOpen}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Create NewtabLayout**

```tsx
// apps/extension/components/newtab-layout.tsx
import type { Item, Space, ViewType } from "@launchpad/shared"
import { Sidebar } from "./sidebar"
import { TodayView } from "./today-view"
import { UpcomingView } from "./upcoming-view"
import { LibraryView } from "./library-view"

interface NewtabLayoutProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  activeView: ViewType
  selectedSpaceId: string | null
  onViewChange: (view: ViewType) => void
  onSelectSpace: (id: string | null) => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

export const NewtabLayout = ({
  items,
  spaces,
  userName,
  activeView,
  selectedSpaceId,
  onViewChange,
  onSelectSpace,
  onToggleComplete,
  onOpen,
}: NewtabLayoutProps) => (
  <div className="flex min-h-screen bg-gray-50">
    <Sidebar
      activeView={activeView}
      onViewChange={onViewChange}
      spaces={spaces}
      selectedSpaceId={selectedSpaceId}
      onSelectSpace={onSelectSpace}
    />
    <main className="flex-1 overflow-y-auto p-8">
      <div className="mx-auto max-w-2xl">
        {activeView === "today" && (
          <TodayView
            items={items}
            spaces={spaces}
            userName={userName}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
          />
        )}
        {activeView === "upcoming" && (
          <UpcomingView
            items={items}
            spaces={spaces}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
          />
        )}
        {activeView === "library" && (
          <LibraryView
            items={items}
            spaces={spaces}
            selectedSpaceId={selectedSpaceId}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
          />
        )}
      </div>
    </main>
  </div>
)
```

- [ ] **Step 5: Update newtab entrypoint to use layout**

```tsx
// apps/extension/entrypoints/newtab/main.tsx
import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { createLaunchpadStore } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"

const adapter = new ChromeStorageAdapter()
const store = createLaunchpadStore(adapter)

const NewTab = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const activeView = useStore(store, (s) => s.activeView)
  const selectedSpaceId = useStore(store, (s) => s.selectedSpaceId)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)
  const setSelectedSpace = useStore(store, (s) => s.setSelectedSpace)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    store.getState().hydrate().then(() => setReady(true))
    const unsub = adapter.onChanged(() => store.getState().hydrate())
    return unsub
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-gray-400">Loading...</div>

  return (
    <NewtabLayout
      items={items}
      spaces={spaces}
      userName={user.name}
      activeView={activeView}
      selectedSpaceId={selectedSpaceId}
      onViewChange={setView}
      onSelectSpace={setSelectedSpace}
      onToggleComplete={toggleComplete}
      onOpen={handleOpen}
    />
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
```

- [ ] **Step 6: Test in Chrome**

- Open new tab — sidebar should show Today/Upcoming/Library + space list
- Click Upcoming — shows items for next 7 days
- Click Library — shows all items grouped by space
- Click a space in sidebar — filters Library to that space
- Click Today — back to today view

- [ ] **Step 7: Commit**

```bash
git add apps/extension/
git commit -m "feat: add sidebar, upcoming view, library view, and view switching"
```

---

## Task 11: Drag-and-Drop Ordering (F7)

**Files:**
- Create: `apps/extension/components/sortable-item-list.tsx`
- Modify: `apps/extension/components/space-items-group.tsx`
- Modify: `apps/extension/components/today-view.tsx`

- [ ] **Step 1: Install dnd-kit**

```bash
cd apps/extension
pnpm add @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

- [ ] **Step 2: Create SortableItemList wrapper**

```tsx
// apps/extension/components/sortable-item-list.tsx
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import type { Item, Space } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"

interface SortableItemProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

const SortableItem = ({ item, space, onToggleComplete, onOpen }: SortableItemProps) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <ItemCard
        item={item}
        space={space}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
        showDragHandle
        dragListeners={listeners}
      />
    </div>
  )
}

interface SortableItemListProps {
  items: Item[]
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
}

export const SortableItemList = ({
  items,
  space,
  onToggleComplete,
  onOpen,
  onReorder,
}: SortableItemListProps) => {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = sorted.findIndex((i) => i.id === active.id)
    const newIndex = sorted.findIndex((i) => i.id === over.id)

    const newOrder = [...sorted]
    const [moved] = newOrder.splice(oldIndex, 1)
    newOrder.splice(newIndex, 0, moved)

    onReorder(newOrder.map((i) => i.id))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sorted.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {sorted.map((item) => (
            <SortableItem
              key={item.id}
              item={item}
              space={space}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
```

- [ ] **Step 3: Update SpaceItemsGroup to use SortableItemList**

```tsx
// apps/extension/components/space-items-group.tsx
import type { Item, Space } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"
import { SortableItemList } from "./sortable-item-list"

interface SpaceItemsGroupProps {
  space: Space
  items: Item[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  showDragHandles?: boolean
  onReorder?: (orderedIds: string[]) => void
}

export const SpaceItemsGroup = ({
  space,
  items,
  onToggleComplete,
  onOpen,
  showDragHandles = false,
  onReorder,
}: SpaceItemsGroupProps) => {
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2">
        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: space.color }} />
        <h2 className="text-sm font-semibold text-gray-700">{space.name}</h2>
      </div>
      {showDragHandles && onReorder ? (
        <SortableItemList
          items={sorted}
          space={space}
          onToggleComplete={onToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
        />
      ) : (
        <div className="space-y-2">
          {sorted.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Wire onReorder through TodayView, NewtabLayout, and newtab entry**

Add `onReorder` to `TodayViewProps` and pass it to `SpaceItemsGroup`:

```tsx
// apps/extension/components/today-view.tsx — update the interface and component:

// Add to TodayViewProps:
interface TodayViewProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
}

// In the render, pass onReorder to each SpaceItemsGroup:
groups.map(({ space, items: spaceItems }) => (
  <SpaceItemsGroup
    key={space.id}
    space={space}
    items={spaceItems}
    onToggleComplete={onToggleComplete}
    onOpen={onOpen}
    showDragHandles
    onReorder={onReorder}
  />
))
```

Add `onReorder` to `NewtabLayoutProps` and pass it to `TodayView`:

```tsx
// apps/extension/components/newtab-layout.tsx — add to NewtabLayoutProps:
interface NewtabLayoutProps {
  // ... existing props ...
  onReorder: (orderedIds: string[]) => void
}

// Pass it to TodayView in the render:
<TodayView
  items={items}
  spaces={spaces}
  userName={userName}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  onReorder={onReorder}
/>
```

Wire `reorderItems` from the store in `newtab/main.tsx`:

```tsx
// apps/extension/entrypoints/newtab/main.tsx — add to the component:
const reorderItems = useStore(store, (s) => s.reorderItems)

// Pass to NewtabLayout:
<NewtabLayout
  // ... existing props ...
  onReorder={reorderItems}
/>
```

- [ ] **Step 5: Test drag-and-drop in Chrome**

- Add 3+ items to the same space, all scheduled for today
- Open new tab
- Drag items to reorder
- Refresh the tab — order should persist

- [ ] **Step 6: Commit**

```bash
git add apps/extension/
git commit -m "feat: add drag-and-drop reordering within Today view"
```

---

## Task 12: Space Management (F8)

**Files:**
- Create: `apps/extension/components/space-manager.tsx`
- Modify: `apps/extension/components/sidebar.tsx`

- [ ] **Step 1: Create SpaceManager modal**

```tsx
// apps/extension/components/space-manager.tsx
import { useState } from "react"
import { X, Plus, Pencil, Trash2 } from "lucide-react"
import type { Space } from "@launchpad/shared"
import { MAX_SPACES, SPACE_COLORS, SPACE_ICONS } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"

interface SpaceManagerProps {
  spaces: Space[]
  onAdd: (input: AddSpaceInput) => Promise<void>
  onUpdate: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}

export const SpaceManager = ({ spaces, onAdd, onUpdate, onDelete, onClose }: SpaceManagerProps) => {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [color, setColor] = useState(SPACE_COLORS[0])
  const [icon, setIcon] = useState(SPACE_ICONS[0])
  const [mode, setMode] = useState<"list" | "add" | "edit">("list")

  const nonInboxSpaces = spaces.filter((s) => !s.isInbox)
  const canAdd = nonInboxSpaces.length < MAX_SPACES

  const handleSave = async () => {
    if (!name.trim()) return
    if (mode === "add") {
      await onAdd({ name: name.trim(), color, icon })
    } else if (mode === "edit" && editingId) {
      await onUpdate(editingId, { name: name.trim(), color, icon })
    }
    resetForm()
  }

  const startEdit = (space: Space) => {
    setEditingId(space.id)
    setName(space.name)
    setColor(space.color)
    setIcon(space.icon)
    setMode("edit")
  }

  const resetForm = () => {
    setMode("list")
    setEditingId(null)
    setName("")
    setColor(SPACE_COLORS[0])
    setIcon(SPACE_ICONS[0])
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-96 rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Manage Spaces</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        {mode === "list" ? (
          <>
            <div className="space-y-2">
              {spaces.map((space) => (
                <div key={space.id} className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full" style={{ backgroundColor: space.color }} />
                    <span className="text-sm font-medium">{space.name}</span>
                    {space.isInbox && <span className="text-xs text-gray-400">(default)</span>}
                  </div>
                  {!space.isInbox && (
                    <div className="flex gap-1">
                      <button onClick={() => startEdit(space)} className="p-1 text-gray-400 hover:text-gray-600">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => onDelete(space.id)} className="p-1 text-gray-400 hover:text-red-500">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {canAdd && (
              <button
                onClick={() => setMode("add")}
                className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 py-2 text-sm text-gray-500 hover:border-gray-400 hover:text-gray-600"
              >
                <Plus size={14} /> Add space
              </button>
            )}
            {!canAdd && (
              <p className="mt-3 text-center text-xs text-gray-400">Maximum {MAX_SPACES} spaces reached</p>
            )}
          </>
        ) : (
          <>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Space name"
              className="mb-3 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              autoFocus
            />
            <div className="mb-3">
              <label className="mb-1 block text-xs font-medium text-gray-500">Color</label>
              <div className="flex gap-2">
                {SPACE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-full ${color === c ? "ring-2 ring-offset-2 ring-blue-500" : ""}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={resetForm} className="flex-1 rounded-md border border-gray-300 py-2 text-sm">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!name.trim()}
                className="flex-1 rounded-md bg-blue-600 py-2 text-sm text-white disabled:opacity-50"
              >
                {mode === "add" ? "Add" : "Save"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Add "Manage spaces" button to Sidebar**

Add to the bottom of the Sidebar component, after the space list:

```tsx
// In sidebar.tsx, add after the space list div:
<button
  onClick={onManageSpaces}
  className="mt-2 text-xs text-gray-400 hover:text-gray-600"
>
  Manage spaces
</button>
```

Add `onManageSpaces: () => void` to `SidebarProps`.

- [ ] **Step 3: Wire SpaceManager into NewtabLayout**

Add `showSpaceManager` state and space CRUD props:

```tsx
// apps/extension/components/newtab-layout.tsx — add to NewtabLayoutProps:
interface NewtabLayoutProps {
  // ... existing props ...
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
}

// Add state inside the component (convert to function component with state):
import { useState } from "react"
import { SpaceManager } from "./space-manager"

export const NewtabLayout = ({ /* all props */ }: NewtabLayoutProps) => {
  const [showSpaceManager, setShowSpaceManager] = useState(false)

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
        activeView={activeView}
        onViewChange={onViewChange}
        spaces={spaces}
        selectedSpaceId={selectedSpaceId}
        onSelectSpace={onSelectSpace}
        onManageSpaces={() => setShowSpaceManager(true)}
      />
      <main className="flex-1 overflow-y-auto p-8">
        <div className="mx-auto max-w-2xl">
          {/* ... existing view switching ... */}
        </div>
      </main>
      {showSpaceManager && (
        <SpaceManager
          spaces={spaces}
          onAdd={onAddSpace}
          onUpdate={onUpdateSpace}
          onDelete={onDeleteSpace}
          onClose={() => setShowSpaceManager(false)}
        />
      )}
    </div>
  )
}
```

Wire the store actions in `newtab/main.tsx`:

```tsx
// apps/extension/entrypoints/newtab/main.tsx — add:
const addSpace = useStore(store, (s) => s.addSpace)
const updateSpace = useStore(store, (s) => s.updateSpace)
const deleteSpace = useStore(store, (s) => s.deleteSpace)

// Pass to NewtabLayout:
<NewtabLayout
  // ... existing props ...
  onAddSpace={addSpace}
  onUpdateSpace={updateSpace}
  onDeleteSpace={deleteSpace}
/>
```

- [ ] **Step 4: Test space management in Chrome**

- Click "Manage spaces" in sidebar
- Add a space with name, color
- Edit a space
- Delete a space — verify items move to Inbox
- Try to add more than 8 — verify limit enforced

- [ ] **Step 5: Commit**

```bash
git add apps/extension/
git commit -m "feat: add space management modal (create, edit, delete)"
```

---

## Task 13: Robustness + Polish (Week 4)

**Files:**
- Modify: `packages/shared/src/store.ts`
- Modify: `packages/shared/src/utils.ts`
- Modify: `apps/extension/entrypoints/background.ts`

- [ ] **Step 1: Add archiveOldItems to store**

```typescript
// Add to store.ts, inside createLaunchpadStore actions:
async archiveOldItems() {
  const cutoff = Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000
  const items = get().items.filter(
    (item) => !(item.completed && item.completedAt && item.completedAt < cutoff)
  )
  if (items.length !== get().items.length) {
    set({ items })
    await adapter.setItems(items)
  }
},
```

Import `ARCHIVE_AFTER_DAYS` from constants at the top of store.ts.

- [ ] **Step 2: Add storage usage refresh to store**

```typescript
// Add to store.ts, inside createLaunchpadStore actions:
async refreshStorageUsage() {
  const storageUsage = await adapter.getStorageUsage()
  set({ storageUsage })
},
```

- [ ] **Step 3: Run archive on extension startup**

```typescript
// In apps/extension/entrypoints/background.ts, add inside defineBackground:
chrome.runtime.onStartup.addListener(async () => {
  const adapter = new ChromeStorageAdapter()
  const store = createLaunchpadStore(adapter)
  await store.getState().hydrate()
  await store.getState().archiveOldItems()
})
```

Add imports for `createLaunchpadStore`.

- [ ] **Step 4: Add inline reschedule to ItemCard (F4, F6)**

The PRD requires items to be reschedulable from newtab and inline-editable from Upcoming view. Add a date badge to ItemCard that opens a small popover with DateSelector:

```tsx
// packages/ui/src/components/item-card.tsx — add to ItemCardProps:
interface ItemCardProps {
  // ... existing props ...
  onUpdateDate?: (id: string, date: string | undefined) => void
}

// Inside ItemCard component, add after the intent line, before the bottom metadata:
{item.scheduledDate && onUpdateDate && (
  <div className="relative mt-1">
    <button
      onClick={() => setShowDatePicker(!showDatePicker)}
      className="text-xs text-gray-400 hover:text-blue-500"
    >
      {item.scheduledDate}
    </button>
    {showDatePicker && (
      <div className="absolute left-0 top-6 z-10 rounded-lg border bg-white p-3 shadow-lg">
        <DateSelector
          value={item.scheduledDate}
          onChange={(date) => {
            onUpdateDate(item.id, date)
            setShowDatePicker(false)
          }}
        />
      </div>
    )}
  </div>
)}
```

Add `useState` import and `const [showDatePicker, setShowDatePicker] = useState(false)` inside ItemCard.

Thread `onUpdateDate` through `TodayView`, `UpcomingView`, `LibraryView`, `NewtabLayout`, and `newtab/main.tsx`, wired to `store.getState().updateItem(id, { scheduledDate: date })`:

```tsx
// In newtab/main.tsx:
const updateItem = useStore(store, (s) => s.updateItem)
const handleUpdateDate = (id: string, date: string | undefined) =>
  updateItem(id, { scheduledDate: date })

// Pass as onUpdateDate={handleUpdateDate} to NewtabLayout, which forwards to all views.
```

- [ ] **Step 5: Add storage warning to newtab**

In `newtab/main.tsx`, after hydration, check `storageUsage` against `STORAGE_WARNING_BYTES`. If exceeded, show a warning bar at the top of the page:

```tsx
{storageUsage > STORAGE_WARNING_BYTES && (
  <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-sm text-amber-700">
    Storage is almost full ({Math.round(storageUsage / 1024)}KB / 100KB). Consider completing or deleting old items.
  </div>
)}
```

- [ ] **Step 6: Write tests for archiveOldItems**

```typescript
// Add to packages/shared/tests/store.test.ts:
it("archives completed items older than 30 days", async () => {
  await store.getState().addItem({ type: "task", title: "Old", spaceId: "inbox" })
  const id = store.getState().items[0].id
  await store.getState().toggleComplete(id)

  // Manually set completedAt to 31 days ago
  store.setState((s) => ({
    items: s.items.map((i) =>
      i.id === id
        ? { ...i, completedAt: Date.now() - 31 * 24 * 60 * 60 * 1000 }
        : i
    ),
  }))

  await store.getState().archiveOldItems()
  expect(store.getState().items).toHaveLength(0)
})

it("keeps recently completed items", async () => {
  await store.getState().addItem({ type: "task", title: "Recent", spaceId: "inbox" })
  const id = store.getState().items[0].id
  await store.getState().toggleComplete(id)
  await store.getState().archiveOldItems()
  expect(store.getState().items).toHaveLength(1)
})
```

- [ ] **Step 7: Run all tests**

```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 8: Commit**

```bash
git add .
git commit -m "feat: add auto-archive, storage monitoring, inline reschedule, and storage warning"
```

- [ ] **Step 9: Final manual testing**

Full end-to-end test:
1. Install extension fresh — Inbox space created
2. Cmd+Shift+S on a webpage — popup opens, type=Link, title auto-filled
3. Save with Today date — item appears in newtab Today view
4. Save with tomorrow date — item appears in Upcoming
5. Save with no date (Someday) — item appears in Library under its space
6. Complete an item — moves to completed section
7. Uncomplete — moves back
8. Create spaces via sidebar → Manage Spaces
9. Drag to reorder items in Today
10. Delete a space — items move to Inbox
11. Overdue items show warning indicator

- [ ] **Step 10: Commit any fixes**

```bash
git add .
git commit -m "fix: address issues found during final testing"
```

---

## Summary

| Task | What it builds | Tests |
|------|---------------|-------|
| 1 | Monorepo scaffold (Turbo + pnpm + WXT) | Manual load |
| 2 | Shared types + constants | Typecheck |
| 3 | StorageAdapter + Chrome implementation | 6 unit tests |
| 4 | Zustand store with CRUD actions | 8 unit tests |
| 5 | Date, greeting, filtering utilities | 12 unit tests |
| 6 | Background SW (seed Inbox) | Manual verify |
| 7 | Shared UI components | Typecheck |
| 8 | Popup capture form (F1) | Manual e2e |
| 9 | Newtab Today view (F2, F4, F5) | Manual e2e |
| 10 | Sidebar + Upcoming + Library (F3, F6, F6b) | Manual e2e |
| 11 | Drag-and-drop ordering (F7) | Manual e2e |
| 12 | Space management (F8) | Manual e2e |
| 13 | Robustness: archive, storage, polish | 2 unit tests + full e2e |
