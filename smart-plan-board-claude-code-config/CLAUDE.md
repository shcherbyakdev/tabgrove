# Launchpad — Chrome Extension

> Open a tab. Know what matters today.
> Daily command center across life areas

## Tech stack

- **Monorepo:** Turborepo + pnpm workspaces
- **Language:** TypeScript 5.x (strict)
- **Framework:** React 18
- **Extension build:** WXT (Vite-based)
- **Web build:** Next.js 15 (v2 placeholder)
- **Styling:** Tailwind CSS 4
- **State:** Zustand + zustand-chrome-storage middleware
- **Storage:** chrome.storage.sync (100KB limit)
- **Linting:** Biome
- **Testing:** Vitest + Testing Library

## Project structure

```
launchpad/
├── turbo.json
├── pnpm-workspace.yaml
├── packages/
│   ├── shared/                  # Types, storage interface, utils
│   │   └── src/
│   │       ├── types.ts
│   │       ├── storage.ts       # StorageAdapter interface
│   │       ├── store.ts         # Zustand store (takes adapter)
│   │       ├── utils.ts
│   │       └── constants.ts
│   ├── ui/                      # Shared React components
│   │   └── src/
│   │       ├── components/
│   │       └── index.ts
│   └── storage-chrome/          # Chrome storage adapter
│       └── src/
│           └── index.ts
├── apps/
│   ├── extension/               # Chrome extension (WXT)
│   │   ├── entrypoints/
│   │   │   ├── popup/
│   │   │   ├── newtab/
│   │   │   └── background.ts
│   │   └── wxt.config.ts
│   └── web/                     # Next.js (v2 placeholder)
│       └── next.config.ts
```

## Commands

```bash
pnpm dev            # Start extension dev server
pnpm build          # Production build
pnpm lint           # Biome lint
pnpm typecheck      # TypeScript check
pnpm test           # Vitest tests
```

## Data model

```typescript
interface Item {
  id: string;              // crypto.randomUUID()
  spaceId: string;
  type: 'link' | 'task' | 'note';
  title: string;
  url?: string;
  favicon?: string;
  intent?: string;
  scheduledDate?: string;  // ISO date
  completed: boolean;
  completedAt?: number;
  sortOrder: number;
  recurrence?: RecurrenceRule;   // MVP-2
  reminderTime?: string;        // MVP-2
  createdAt: number;
}

interface Space {
  id: string;
  name: string;
  color: string;
  icon: string;
  isInbox: boolean;
  createdAt: number;
}

interface UserPreferences {
  name?: string;
  theme: 'light' | 'dark' | 'system';
}
```

## Key constraints

- Storage limit: 100KB total (chrome.storage.sync)
- No backend in v1 — everything local
- Max 8 spaces (Inbox doesn't count)
- Extension must work offline

## Current phase

MVP-1: "Daily Clarity" — Foundation + capture + display + navigation

## Conventions

- Use functional React components with hooks
- Zustand for all shared state
- All storage operations go through StorageAdapter interface
- Tailwind for styling, no CSS files
- Prefer `const` arrow functions for components
- Use crypto.randomUUID() for ID generation
- Biome for linting and formatting

## When compacting

Preserve: current phase, completed tasks, files modified, known bugs
