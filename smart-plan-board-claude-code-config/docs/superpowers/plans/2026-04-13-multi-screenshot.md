# Multi-Screenshot Per Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Support up to 5 screenshots per link item with thumbnail row in popup and gallery preview modal.

**Architecture:** Replace `screenshotId?: string` with `screenshotIds?: string[]` on `Item`. Each screenshot remains a separate file in Supabase. Popup form shows a horizontal thumbnail row; preview modal gains left/right gallery navigation. Backward-compatible migration wraps existing single IDs into arrays.

**Tech Stack:** TypeScript, React 18, Zustand, Supabase Storage, chrome.storage.sync, Vitest

---

## File Structure

| File | Responsibility |
|---|---|
| `packages/shared/src/types.ts` | `Item.screenshotIds` field |
| `packages/shared/src/store.ts` | `AddItemInput`, `updateItem` sig, 4 cleanup sites |
| `packages/shared/tests/store.test.ts` | Store screenshot cleanup tests |
| `packages/storage-supabase/src/mappers.ts` | `ItemRow` + mapper functions |
| `packages/storage-chrome/src/index.ts` | Hydration normalization |
| `apps/extension/lib/screenshot-context.ts` | No change needed (works per-ID) |
| `apps/extension/hooks/use-screenshots.ts` | New `useScreenshots` hook (new file) |
| `apps/extension/components/popup-form.tsx` | Thumbnail row, multi-capture, paste |
| `apps/extension/components/screenshot-preview-modal.tsx` | Gallery navigation |
| `apps/extension/components/item-card-with-screenshot.tsx` | Array prop, `onUpdateItem` type |
| `apps/extension/entrypoints/background.ts` | Quota check in UPLOAD_SCREENSHOT |

---

### Task 1: Data Model — `screenshotId` → `screenshotIds`

**Files:**
- Modify: `packages/shared/src/types.ts:17`
- Modify: `packages/shared/src/store.ts:9-18` (AddItemInput)
- Modify: `packages/shared/src/store.ts:51` (updateItem signature)
- Modify: `packages/shared/src/store.ts:128-156` (addItem body)

- [ ] **Step 1: Update Item type**

In `packages/shared/src/types.ts`, replace line 17:

```typescript
// OLD
screenshotId?: string
// NEW
screenshotIds?: string[]
```

- [ ] **Step 2: Update AddItemInput**

In `packages/shared/src/store.ts`, replace `screenshotId?: string` (line 17 of the interface) with:

```typescript
screenshotIds?: string[]
```

- [ ] **Step 3: Update updateItem signature**

In `packages/shared/src/store.ts`, line 51, change the `Partial<Pick<...>>` union:

```typescript
// OLD
updateItem(id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type" | "screenshotId">>): Promise<void>
// NEW
updateItem(id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type" | "screenshotIds">>): Promise<void>
```

- [ ] **Step 4: Update addItem body**

In `packages/shared/src/store.ts`, in the `addItem` function (~line 140), change:

```typescript
// OLD
screenshotId: input.screenshotId,
// NEW
screenshotIds: input.screenshotIds,
```

- [ ] **Step 5: Run typecheck to see expected failures**

Run: `cd launchpad && pnpm typecheck`

Expected: TypeScript errors in mappers.ts, popup-form.tsx, item-card-with-screenshot.tsx, store.ts (cleanup sites) — these are expected and will be fixed in subsequent tasks.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/types.ts packages/shared/src/store.ts
git commit -m "feat(shared): screenshotId → screenshotIds on Item and store"
```

---

### Task 2: Store Cleanup Sites — Array Loops

**Files:**
- Modify: `packages/shared/src/store.ts:158-178` (updateItem)
- Modify: `packages/shared/src/store.ts:180-196` (deleteItem)
- Modify: `packages/shared/src/store.ts:413-441` (archiveOldItems)
- Modify: `packages/shared/src/store.ts:443-470` (clearCompleted)

- [ ] **Step 1: Write failing test for deleteItem screenshot cleanup**

In `packages/shared/tests/store.test.ts`, add:

```typescript
import type { ScreenshotStorage } from "../src/screenshot"

const createMockScreenshotStorage = (): ScreenshotStorage => ({
  save: vi.fn(async () => {}),
  get: vi.fn(async () => null),
  delete: vi.fn(async () => {}),
  getUsage: vi.fn(async () => ({ count: 0, estimatedBytes: 0 })),
})

describe("screenshot cleanup", () => {
  it("deletes all screenshots when item is deleted", async () => {
    const ssStorage = createMockScreenshotStorage()
    const adapter = createMockAdapter()
    const store = createLaunchpadStore(adapter, { screenshotStorage: ssStorage })
    await store.getState().hydrate()

    await store.getState().addItem({
      type: "link",
      title: "Test link",
      spaceId: store.getState().spaces[0].id,
      screenshotIds: ["ss-1", "ss-2", "ss-3"],
    })
    const id = store.getState().items[0].id

    await store.getState().deleteItem(id)

    expect(ssStorage.delete).toHaveBeenCalledTimes(3)
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-1")
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-2")
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-3")
  })

  it("deletes orphaned screenshots on updateItem", async () => {
    const ssStorage = createMockScreenshotStorage()
    const adapter = createMockAdapter()
    const store = createLaunchpadStore(adapter, { screenshotStorage: ssStorage })
    await store.getState().hydrate()

    await store.getState().addItem({
      type: "link",
      title: "Test link",
      spaceId: store.getState().spaces[0].id,
      screenshotIds: ["ss-1", "ss-2", "ss-3"],
    })
    const id = store.getState().items[0].id

    // Remove ss-2 from the array
    await store.getState().updateItem(id, { screenshotIds: ["ss-1", "ss-3"] })

    expect(ssStorage.delete).toHaveBeenCalledTimes(1)
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-2")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd launchpad && pnpm test -- packages/shared/tests/store.test.ts`

Expected: FAIL — the current store code references `screenshotId` (singular).

- [ ] **Step 3: Update updateItem cleanup logic**

In `packages/shared/src/store.ts`, replace the screenshot cleanup block in `updateItem` (~lines 170-173):

```typescript
// OLD
if (oldItem?.screenshotId && !updatedItem?.screenshotId && screenshotStorageRef.current) {
  screenshotStorageRef.current.delete(oldItem.screenshotId).catch(() => {})
}

// NEW — orphan diffing: delete IDs present in old but absent in new
if (screenshotStorageRef.current && oldItem?.screenshotIds?.length) {
  const newIds = new Set(updatedItem?.screenshotIds ?? [])
  for (const id of oldItem.screenshotIds) {
    if (!newIds.has(id)) {
      screenshotStorageRef.current.delete(id).catch(() => {})
    }
  }
}
```

- [ ] **Step 4: Update deleteItem cleanup logic**

In `packages/shared/src/store.ts`, replace the screenshot cleanup block in `deleteItem` (~lines 188-191):

```typescript
// OLD
if (deletedItem?.screenshotId && screenshotStorageRef.current) {
  screenshotStorageRef.current.delete(deletedItem.screenshotId).catch(() => {})
}

// NEW
if (screenshotStorageRef.current && deletedItem?.screenshotIds?.length) {
  for (const id of deletedItem.screenshotIds) {
    screenshotStorageRef.current.delete(id).catch(() => {})
  }
}
```

- [ ] **Step 5: Update archiveOldItems cleanup logic**

In `packages/shared/src/store.ts`, replace the screenshot cleanup block in `archiveOldItems` (~lines 430-435):

```typescript
// OLD
for (const item of toArchive) {
  if (item.screenshotId) {
    screenshotStorageRef.current.delete(item.screenshotId).catch(() => {})
  }
}

// NEW
for (const item of toArchive) {
  for (const id of item.screenshotIds ?? []) {
    screenshotStorageRef.current.delete(id).catch(() => {})
  }
}
```

- [ ] **Step 6: Update clearCompleted cleanup logic**

In `packages/shared/src/store.ts`, replace the screenshot cleanup block in `clearCompleted` (~lines 459-464):

```typescript
// OLD
for (const item of completed) {
  if (item.screenshotId) {
    screenshotStorageRef.current.delete(item.screenshotId).catch(() => {})
  }
}

// NEW
for (const item of completed) {
  for (const id of item.screenshotIds ?? []) {
    screenshotStorageRef.current.delete(id).catch(() => {})
  }
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `cd launchpad && pnpm test -- packages/shared/tests/store.test.ts`

Expected: PASS for all screenshot cleanup tests.

- [ ] **Step 8: Commit**

```bash
git add packages/shared/src/store.ts packages/shared/tests/store.test.ts
git commit -m "feat(store): update 4 screenshot cleanup sites for screenshotIds array"
```

---

### Task 3: Supabase Mappers — `screenshot_ids`

**Files:**
- Modify: `packages/storage-supabase/src/mappers.ts:3-19` (ItemRow)
- Modify: `packages/storage-supabase/src/mappers.ts:42-57` (rowToItem)
- Modify: `packages/storage-supabase/src/mappers.ts:75-89` (itemToRow)

- [ ] **Step 1: Update ItemRow interface**

In `packages/storage-supabase/src/mappers.ts`, add the new field to `ItemRow` and keep the old one for Phase 1 backward compat:

```typescript
// Keep existing line 15:
screenshot_id: string | null
// Add after it:
screenshot_ids: string[] | null
```

- [ ] **Step 2: Update rowToItem with fallback**

In `packages/storage-supabase/src/mappers.ts`, replace line 53:

```typescript
// OLD
screenshotId: row.screenshot_id ?? undefined,

// NEW — read screenshot_ids first, fall back to wrapping screenshot_id
screenshotIds: row.screenshot_ids?.length
  ? row.screenshot_ids
  : row.screenshot_id
    ? [row.screenshot_id]
    : undefined,
```

- [ ] **Step 3: Update itemToRow**

In `packages/storage-supabase/src/mappers.ts`, replace line 87:

```typescript
// OLD
screenshot_id: item.screenshotId ?? null,

// NEW — write to both columns during Phase 1
screenshot_id: item.screenshotIds?.[0] ?? null,
screenshot_ids: item.screenshotIds?.length ? item.screenshotIds : null,
```

- [ ] **Step 4: Run typecheck**

Run: `cd launchpad && pnpm typecheck`

Expected: Fewer errors now. Remaining errors should be in popup-form.tsx, item-card-with-screenshot.tsx, and background.ts.

- [ ] **Step 5: Commit**

```bash
git add packages/storage-supabase/src/mappers.ts
git commit -m "feat(supabase): update mappers for screenshot_ids array column"
```

---

### Task 4: Chrome Storage Adapter — Hydration Normalization

**Files:**
- Modify: `packages/storage-chrome/src/index.ts:11-14` (getItems)

- [ ] **Step 1: Add normalization in getItems**

In `packages/storage-chrome/src/index.ts`, update `getItems()`:

```typescript
async getItems(): Promise<Item[]> {
  const result = await chrome.storage.sync.get([KEYS.items])
  const items = (result[KEYS.items] as Item[]) ?? []

  // Normalize legacy screenshotId → screenshotIds
  let needsWriteBack = false
  for (const item of items) {
    const legacy = (item as Item & { screenshotId?: string }).screenshotId
    if (legacy && !item.screenshotIds?.length) {
      item.screenshotIds = [legacy]
      delete (item as Item & { screenshotId?: string }).screenshotId
      needsWriteBack = true
    }
  }
  if (needsWriteBack) {
    await chrome.storage.sync.set({ [KEYS.items]: items })
  }

  return items
}
```

- [ ] **Step 2: Commit**

```bash
git add packages/storage-chrome/src/index.ts
git commit -m "feat(storage-chrome): normalize legacy screenshotId on hydration"
```

---

### Task 5: `useScreenshots` Hook

**Files:**
- Create: `apps/extension/hooks/use-screenshots.ts`

- [ ] **Step 1: Create the hook**

Create `apps/extension/hooks/use-screenshots.ts`:

```typescript
import { useState, useEffect, useRef, useCallback } from "react"
import { useGetScreenshot } from "../lib/screenshot-context"

const SIGNED_URL_MAX_AGE_MS = 50 * 60 * 1000 // 50 minutes

/**
 * Lazy-loads signed URLs for multiple screenshot IDs.
 * Single IntersectionObserver per component — fetches all URLs in parallel when visible.
 */
export const useScreenshots = (screenshotIds: string[]) => {
  const [urls, setUrls] = useState<Map<string, string | null>>(new Map())
  const [loading, setLoading] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const fetchedAtRef = useRef<Map<string, number>>(new Map())
  const getScreenshot = useGetScreenshot()

  // Reset when IDs change
  const idsKey = screenshotIds.join(",")
  useEffect(() => {
    fetchedAtRef.current.clear()
    setUrls(new Map())
  }, [idsKey])

  const loadAll = useCallback(async () => {
    if (screenshotIds.length === 0) return
    setLoading(true)
    try {
      const results = await Promise.all(
        screenshotIds.map(async (id) => {
          try {
            const url = await getScreenshot(id)
            fetchedAtRef.current.set(id, Date.now())
            return [id, url] as const
          } catch {
            return [id, null] as const
          }
        })
      )
      setUrls(new Map(results))
    } finally {
      setLoading(false)
    }
  }, [idsKey, getScreenshot])

  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }

      if (!node || screenshotIds.length === 0) return

      // Skip if all recently fetched
      const allFresh = screenshotIds.every((id) => {
        const fetchedAt = fetchedAtRef.current.get(id) ?? 0
        return fetchedAt > 0 && Date.now() - fetchedAt < SIGNED_URL_MAX_AGE_MS
      })
      if (allFresh) return

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            loadAll()
            observerRef.current?.disconnect()
          }
        },
        { threshold: 0.1 },
      )
      observerRef.current.observe(node)
    },
    [idsKey, loadAll],
  )

  const refreshOne = useCallback(async (id: string) => {
    fetchedAtRef.current.delete(id)
    try {
      const url = await getScreenshot(id)
      fetchedAtRef.current.set(id, Date.now())
      setUrls((prev) => new Map(prev).set(id, url))
    } catch {
      setUrls((prev) => new Map(prev).set(id, null))
    }
  }, [getScreenshot])

  useEffect(() => () => { observerRef.current?.disconnect() }, [])

  return { urls, loading, ref, refreshOne }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/hooks/use-screenshots.ts
git commit -m "feat(hooks): add useScreenshots hook for multi-screenshot support"
```

---

### Task 6: Gallery Preview Modal

**Files:**
- Modify: `apps/extension/components/screenshot-preview-modal.tsx`

- [ ] **Step 1: Rewrite modal for gallery support**

Replace the full contents of `apps/extension/components/screenshot-preview-modal.tsx`:

```typescript
import { useState, useEffect, useCallback } from "react"
import { createPortal } from "react-dom"
import { X, Trash2, ChevronLeft, ChevronRight } from "lucide-react"

interface ScreenshotPreviewModalProps {
  dataUrls: string[]
  initialIndex?: number
  onClose: () => void
  onDelete?: (index: number) => void
}

export const ScreenshotPreviewModal = ({
  dataUrls,
  initialIndex = 0,
  onClose,
  onDelete,
}: ScreenshotPreviewModalProps) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)

  const canGoPrev = currentIndex > 0
  const canGoNext = currentIndex < dataUrls.length - 1

  const goPrev = useCallback(() => {
    if (canGoPrev) setCurrentIndex((i) => i - 1)
  }, [canGoPrev])

  const goNext = useCallback(() => {
    if (canGoNext) setCurrentIndex((i) => i + 1)
  }, [canGoNext])

  const handleDelete = useCallback(() => {
    if (!onDelete) return
    onDelete(currentIndex)
    if (dataUrls.length <= 1) {
      onClose()
      return
    }
    // Advance to next, or fall back to previous if deleting last
    if (currentIndex >= dataUrls.length - 1) {
      setCurrentIndex((i) => Math.max(0, i - 1))
    }
  }, [currentIndex, dataUrls.length, onDelete, onClose])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
      if (e.key === "ArrowLeft") goPrev()
      if (e.key === "ArrowRight") goNext()
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose, goPrev, goNext])

  const currentUrl = dataUrls[currentIndex]
  if (!currentUrl) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-8 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        className="relative max-w-4xl overflow-hidden rounded-xl border border-border bg-elevated shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2.5">
          <span className="text-xs font-medium text-text-muted">
            {dataUrls.length > 1
              ? `Screenshot ${currentIndex + 1} of ${dataUrls.length}`
              : "Screenshot preview"}
          </span>
          <div className="flex items-center gap-3">
            {onDelete && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-text-muted transition-colors hover:bg-danger-subtle hover:text-danger"
                aria-label="Delete screenshot"
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface hover:text-text"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="relative">
          <img
            src={currentUrl}
            alt={`Screenshot ${currentIndex + 1}`}
            className="block max-h-[75vh] w-full object-contain"
          />

          {canGoPrev && (
            <button
              onClick={goPrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
              aria-label="Previous screenshot"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {canGoNext && (
            <button
              onClick={goNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
              aria-label="Next screenshot"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/screenshot-preview-modal.tsx
git commit -m "feat(modal): gallery navigation with arrows, counter, index-based delete"
```

---

### Task 7: Item Card With Screenshot — Array Props

**Files:**
- Modify: `apps/extension/components/item-card-with-screenshot.tsx`

- [ ] **Step 1: Update component for screenshotIds array**

Replace the full contents of `apps/extension/components/item-card-with-screenshot.tsx`:

```typescript
import { useState } from "react"
import { ItemCard } from "@launchpad/ui"
import type { Item, Space } from "@launchpad/shared"
import { useScreenshots } from "../hooks/use-screenshots"
import { ScreenshotPreviewModal } from "./screenshot-preview-modal"

interface ItemCardWithScreenshotProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen?: (url: string) => void
  showDragHandle?: boolean
  showCompletionToggle?: boolean
  dragListeners?: Record<string, Function>
  onUpdateDate?: (id: string, date: string | undefined) => void
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent" | "screenshotIds">>) => void
}

export const ItemCardWithScreenshot = (props: ItemCardWithScreenshotProps) => {
  const ids = props.item.screenshotIds ?? []
  const { urls, ref, refreshOne } = useScreenshots(ids)
  const [showPreview, setShowPreview] = useState(false)

  // Use first screenshot URL for the card's camera icon indicator
  const firstUrl = ids.length > 0 ? (urls.get(ids[0]) ?? undefined) : undefined

  const handleDeleteScreenshot = (index: number) => {
    if (!window.confirm("Delete this screenshot?")) return
    const newIds = ids.filter((_, i) => i !== index)
    props.onUpdateItem?.(props.item.id, {
      screenshotIds: newIds.length > 0 ? newIds : undefined,
    })
  }

  // Build array of resolved URLs for the gallery modal
  const resolvedUrls = ids.map((id) => urls.get(id)).filter((u): u is string => u != null)

  return (
    <div ref={ref} className="flex h-full w-full flex-col">
      <ItemCard
        {...props}
        screenshotSrc={firstUrl}
        onScreenshotClick={() => setShowPreview(true)}
        onScreenshotError={() => { if (ids[0]) refreshOne(ids[0]) }}
      />
      {showPreview && resolvedUrls.length > 0 && (
        <ScreenshotPreviewModal
          dataUrls={resolvedUrls}
          initialIndex={0}
          onClose={() => setShowPreview(false)}
          onDelete={handleDeleteScreenshot}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 2: Run typecheck**

Run: `cd launchpad && pnpm typecheck`

Expected: Should pass for shared + storage packages. Extension may still have popup-form errors (fixed next task).

- [ ] **Step 3: Commit**

```bash
git add apps/extension/components/item-card-with-screenshot.tsx
git commit -m "feat(card): update ItemCardWithScreenshot for screenshotIds array"
```

---

### Task 8: Popup Form — Thumbnail Row & Multi-Capture

**Files:**
- Modify: `apps/extension/components/popup-form.tsx`

- [ ] **Step 1: Update state and props for multiple screenshots**

In `apps/extension/components/popup-form.tsx`, update the imports, props, and state. Replace the full file:

```typescript
import { useState, useEffect, useCallback } from "react"
import type { ItemType, Space, AuthStatus } from "@launchpad/shared"
import type { AddItemInput, AddSpaceInput } from "@launchpad/shared"
import { TypeSelector, DateSelector, SpaceSelector } from "@launchpad/ui"
import { Zap, Camera, X, Plus } from "lucide-react"
import { SCREENSHOT_MAX_WIDTH, SCREENSHOT_JPEG_QUALITY } from "@launchpad/shared"
import { ScreenshotPreviewModal } from "./screenshot-preview-modal"

const MAX_SCREENSHOTS_PER_ITEM = 5

interface TabInfo {
  title: string
  url: string
  favIconUrl?: string
}

interface ScreenshotEntry {
  id: string       // crypto.randomUUID() — local placeholder until uploaded
  dataUrl: string
  uploaded: boolean // true if already has a real screenshotId from Supabase
}

interface PopupFormProps {
  spaces: Space[]
  authStatus: AuthStatus
  onSave: (input: AddItemInput) => Promise<void>
  onAddSpace: (input: AddSpaceInput) => Promise<string | undefined>
  onSignIn?: () => void
  pendingCapture?: {
    screenshotId: string
    previewDataUrl?: string
    url?: string
    title?: string
    favIconUrl?: string
  } | null
  captureError?: string | null
  getScreenshot?: (id: string) => Promise<string | null>
}

const compressImage = (dataUrl: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement("canvas")
      const scale = Math.min(1, SCREENSHOT_MAX_WIDTH / img.width)
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      const ctx = canvas.getContext("2d")
      if (!ctx) { reject(new Error("Canvas not supported")); return }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL("image/jpeg", SCREENSHOT_JPEG_QUALITY))
    }
    img.onerror = () => reject(new Error("Failed to load image"))
    img.src = dataUrl
  })

export const PopupForm = ({
  spaces,
  authStatus,
  onSave,
  onAddSpace,
  onSignIn,
  pendingCapture,
  captureError,
}: PopupFormProps) => {
  const [tab, setTab] = useState<TabInfo | null>(null)
  const [type, setType] = useState<ItemType>("link")
  const [title, setTitle] = useState(pendingCapture?.title ?? "")
  const [intent, setIntent] = useState("")
  const [spaceId, setSpaceId] = useState("")
  const [scheduledDate, setScheduledDate] = useState<string | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [screenshots, setScreenshots] = useState<ScreenshotEntry[]>([])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const canAddMore = screenshots.length < MAX_SCREENSHOTS_PER_ITEM

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0]
      if (activeTab?.url && !activeTab.url.startsWith("chrome://") && !activeTab.url.startsWith("chrome-extension://")) {
        setTab({
          title: activeTab.title ?? "",
          url: activeTab.url,
          favIconUrl: activeTab.favIconUrl,
        })
        if (!pendingCapture?.title) {
          setTitle(activeTab.title ?? "")
        }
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

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      // Don't close popup if gallery modal is open (it handles its own Escape)
      if (previewIndex !== null) return
      if (e.key === "Escape") window.close()
    }
    window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [previewIndex])

  // Load pending capture from context menu flow
  useEffect(() => {
    if (!pendingCapture?.previewDataUrl) return
    setScreenshots((prev) => {
      if (prev.length >= MAX_SCREENSHOTS_PER_ITEM) return prev
      return [...prev, {
        id: pendingCapture.screenshotId ?? crypto.randomUUID(),
        dataUrl: pendingCapture.previewDataUrl!,
        uploaded: !!pendingCapture.screenshotId,
      }]
    })
    if (pendingCapture.title) setTitle(pendingCapture.title)
  }, [pendingCapture])

  // Clipboard paste handler
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!canAddMore) return
      const items = e.clipboardData?.items
      if (!items) return

      for (const item of items) {
        if (!item.type.startsWith("image/")) continue
        e.preventDefault()
        const file = item.getAsFile()
        if (!file) continue

        const reader = new FileReader()
        reader.onload = async () => {
          try {
            const compressed = await compressImage(reader.result as string)
            setScreenshots((prev) => {
              if (prev.length >= MAX_SCREENSHOTS_PER_ITEM) return prev
              return [...prev, { id: crypto.randomUUID(), dataUrl: compressed, uploaded: false }]
            })
          } catch {
            // Compression failed — ignore
          }
        }
        reader.readAsDataURL(file)
        break // Only handle first image
      }
    }
    document.addEventListener("paste", handlePaste)
    return () => document.removeEventListener("paste", handlePaste)
  }, [canAddMore])

  const [captureErrorLocal, setCaptureErrorLocal] = useState<string | null>(captureError ?? null)

  const handleCapture = async () => {
    if (!canAddMore) return
    setCaptureErrorLocal(null)
    try {
      const response = await chrome.runtime.sendMessage({ type: "START_SCREENSHOT_SELECTION" })
      if (response?.error) {
        setCaptureErrorLocal(response.error)
        return
      }
      window.close()
    } catch (err) {
      setCaptureErrorLocal((err as Error).message)
    }
  }

  const handleRemoveScreenshot = (index: number) => {
    setScreenshots((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async () => {
    if (!title.trim() || !spaceId) return
    setSaving(true)
    setUploadError(null)

    // Upload all un-uploaded screenshots
    const uploadedIds: string[] = []
    let failedCount = 0
    for (const ss of screenshots) {
      if (ss.uploaded) {
        uploadedIds.push(ss.id)
        continue
      }
      try {
        const response = await chrome.runtime.sendMessage({
          type: "UPLOAD_SCREENSHOT",
          dataUrl: ss.dataUrl,
        })
        if (response?.ok) {
          uploadedIds.push(response.screenshotId)
        } else {
          failedCount++
        }
      } catch {
        failedCount++
      }
    }

    // Save item with whatever screenshots succeeded
    await onSave({
      type,
      title: title.trim(),
      spaceId,
      url: type === "link" ? tab?.url : undefined,
      favicon: type === "link" ? tab?.favIconUrl : undefined,
      intent: intent.trim() || undefined,
      scheduledDate,
      screenshotIds: uploadedIds.length > 0 ? uploadedIds : undefined,
    })

    if (failedCount > 0) {
      // Don't close — show error so user knows some screenshots failed
      setSaving(false)
      setUploadError(`${failedCount} screenshot${failedCount > 1 ? "s" : ""} failed to upload. Item saved with ${uploadedIds.length} screenshot${uploadedIds.length !== 1 ? "s" : ""}.`)
      // Remove failed screenshots from state (uploaded ones are already saved)
      setScreenshots((prev) => prev.filter((ss) => ss.uploaded || uploadedIds.includes(ss.id)))
      return
    }
    window.close()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const screenshotCountLabel = screenshots.length >= 4
    ? `${screenshots.length} of ${MAX_SCREENSHOTS_PER_ITEM}`
    : screenshots.length > 0
      ? `${screenshots.length} screenshot${screenshots.length > 1 ? "s" : ""}`
      : null

  return (
    <div className="w-96 space-y-3 bg-bg p-5" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-subtle">
          <Zap size={14} className="text-accent" />
        </div>
        <h1 className="font-display text-sm font-semibold text-text">Launchpad</h1>
      </div>

      <TypeSelector value={type} onChange={setType} />

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={type === "note" ? "Quick note..." : "Title"}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        autoFocus={type !== "link"}
      />

      {type === "link" && tab?.url && (
        <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2">
          {tab.favIconUrl && <img src={tab.favIconUrl} alt="" className="h-3.5 w-3.5 rounded-sm" />}
          <span className="truncate font-mono text-xs text-text-muted">{new URL(tab.url).hostname}</span>
        </div>
      )}

      <textarea
        value={intent}
        onChange={(e) => setIntent(e.target.value)}
        placeholder="What's this for? (optional)"
        rows={2}
        className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        autoFocus={type === "link"}
      />

      {/* Screenshot capture */}
      {authStatus === "signed_in" ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {canAddMore && (
              <button
                type="button"
                onClick={handleCapture}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-text-muted transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                <Camera size={14} />
                Screenshot
              </button>
            )}
            {screenshotCountLabel && (
              <span className="text-xs text-text-muted">{screenshotCountLabel}</span>
            )}
          </div>

          {/* Thumbnail row */}
          {screenshots.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {screenshots.map((ss, index) => (
                <div
                  key={ss.id}
                  className="group relative h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border"
                  onClick={() => setPreviewIndex(index)}
                >
                  <img
                    src={ss.dataUrl}
                    alt={`Screenshot ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRemoveScreenshot(index)
                    }}
                    className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                    aria-label={`Remove screenshot ${index + 1}`}
                  >
                    <X size={8} />
                  </button>
                </div>
              ))}
              {canAddMore && (
                <button
                  type="button"
                  onClick={handleCapture}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-border text-text-muted transition-colors hover:border-accent hover:text-accent"
                  aria-label="Add screenshot"
                >
                  <Plus size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-1.5 text-xs text-text-muted transition-colors duration-150 hover:border-accent hover:text-accent"
        >
          <Camera size={14} />
          Sign in to capture screenshots
        </button>
      )}
      {captureErrorLocal && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {captureErrorLocal === "limit_reached" && "Free screenshot limit reached."}
          {captureErrorLocal === "auth_required" && "Sign in required to capture screenshots."}
          {captureErrorLocal !== "limit_reached" && captureErrorLocal !== "auth_required" && captureErrorLocal}
        </div>
      )}
      {uploadError && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {uploadError}
        </div>
      )}

      {spaces.length > 0 && (
        <SpaceSelector spaces={spaces} value={spaceId} onChange={setSpaceId} onCreateSpace={onAddSpace} />
      )}

      <DateSelector value={scheduledDate} onChange={setScheduledDate} />

      <button
        onClick={handleSubmit}
        disabled={!title.trim() || !spaceId || saving}
        className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving ? "Saving..." : "Save"}
      </button>

      {/* Gallery preview modal */}
      {previewIndex !== null && screenshots.length > 0 && (
        <ScreenshotPreviewModal
          dataUrls={screenshots.map((ss) => ss.dataUrl)}
          initialIndex={previewIndex}
          onClose={() => setPreviewIndex(null)}
          onDelete={(index) => {
            handleRemoveScreenshot(index)
            if (screenshots.length <= 1) {
              setPreviewIndex(null)
            }
          }}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 2: Verify `SCREENSHOT_MAX_WIDTH` and `SCREENSHOT_JPEG_QUALITY` are exported from shared**

Check that `packages/shared/src/index.ts` exports these constants. If not, add them to the barrel export.

Run: `grep -n "SCREENSHOT_MAX_WIDTH\|SCREENSHOT_JPEG_QUALITY" launchpad/packages/shared/src/index.ts`

If missing, add to the exports in `packages/shared/src/index.ts`:

```typescript
export { SCREENSHOT_MAX_WIDTH, SCREENSHOT_JPEG_QUALITY } from "./screenshot"
```

- [ ] **Step 3: Run typecheck**

Run: `cd launchpad && pnpm typecheck`

Expected: Should pass. If there are errors about `AddItemInput` not having `screenshotIds`, verify the shared package exports are correct.

- [ ] **Step 4: Commit**

```bash
git add apps/extension/components/popup-form.tsx packages/shared/src/index.ts
git commit -m "feat(popup): thumbnail row, multi-capture, clipboard paste support"
```

---

### Task 9: Background Worker — Quota Check on Upload

**Files:**
- Modify: `apps/extension/entrypoints/background.ts:149-168` (UPLOAD_SCREENSHOT handler)

- [ ] **Step 1: Add quota check to UPLOAD_SCREENSHOT handler**

In `apps/extension/entrypoints/background.ts`, update the `UPLOAD_SCREENSHOT` handler to check quota before uploading:

```typescript
// Find the UPLOAD_SCREENSHOT handler and replace the try block body:
if (message.type === "UPLOAD_SCREENSHOT") {
  ;(async () => {
    try {
      const session = await getStoredSession()
      if (!session) { sendResponse({ ok: false, error: "auth_required" }); return }

      const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
      await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
      const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)

      // Quota check before upload
      const { count } = await ssStorage.getUsage()
      if (count >= SCREENSHOT_FREE_TIER_LIMIT) {
        sendResponse({ ok: false, error: "limit_reached" })
        return
      }

      const screenshotId = crypto.randomUUID()
      await ssStorage.save(screenshotId, message.dataUrl)
      sendResponse({ ok: true, screenshotId })
    } catch (err) {
      sendResponse({ ok: false, error: (err as Error).message })
    }
  })()
  return true
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/entrypoints/background.ts
git commit -m "feat(background): add quota check before each screenshot upload"
```

---

### Task 10: Supabase Migration — Add `screenshot_ids` Column

**Files:**
- Create: `supabase/migrations/add_screenshot_ids.sql` (or run via Supabase dashboard)

- [ ] **Step 1: Write migration SQL**

Create the migration file (or run directly in Supabase SQL editor):

```sql
-- Add screenshot_ids column
ALTER TABLE items ADD COLUMN screenshot_ids text[] DEFAULT NULL;

-- Backfill from existing screenshot_id
UPDATE items
SET screenshot_ids = ARRAY[screenshot_id]
WHERE screenshot_id IS NOT NULL;

-- Add index for querying items with screenshots
CREATE INDEX idx_items_screenshot_ids ON items USING GIN (screenshot_ids);
```

- [ ] **Step 2: Run migration**

Run the migration against the Supabase project, either via CLI or the dashboard SQL editor.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/add_screenshot_ids.sql
git commit -m "feat(db): add screenshot_ids column with backfill from screenshot_id"
```

---

### Task 11: Final Typecheck & Integration Test

**Files:**
- All modified files

- [ ] **Step 1: Run full typecheck**

Run: `cd launchpad && pnpm typecheck`

Expected: PASS with zero errors.

- [ ] **Step 2: Run full test suite**

Run: `cd launchpad && pnpm test`

Expected: PASS for all tests including new screenshot cleanup tests.

- [ ] **Step 3: Run lint**

Run: `cd launchpad && pnpm lint`

Fix any formatting issues that Biome flags.

- [ ] **Step 4: Manual test in browser**

Run: `cd launchpad && pnpm dev`

Test the following:
1. Open popup → capture a screenshot → verify thumbnail appears in row
2. Capture a second screenshot → verify both thumbnails show
3. Click a thumbnail → verify gallery modal opens at correct index
4. Navigate with arrows in gallery → verify left/right work
5. Delete a screenshot from gallery → verify it's removed from thumbnail row
6. Delete via X on thumbnail → verify removal
7. Paste an image (Ctrl+V) → verify it appears as thumbnail
8. Capture 5 screenshots → verify capture button hides
9. Save item → verify all screenshots uploaded and item saved correctly
10. Check new tab page → verify camera icon shows on items with screenshots
11. Click camera icon on card → verify gallery modal opens with all screenshots

- [ ] **Step 5: Commit any fixes**

```bash
git add -A
git commit -m "fix: integration fixes from manual testing"
```
