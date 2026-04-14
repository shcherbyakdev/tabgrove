import { useState, useMemo, useRef, useEffect } from "react"
import { useStore } from "zustand"
import { useVirtualizer } from "@tanstack/react-virtual"
import { sortItemsByCreatedAt, formatRelativeTime } from "@launchpad/shared"
import type { Item, Space, createLaunchpadStore } from "@launchpad/shared"
import { Favicon } from "@launchpad/ui"
import { VirtualGridRow } from "./virtual-grid-row"
import { PopupShortcutHint } from "./popup-shortcut-hint"
import { LayoutGrid, List } from "lucide-react"

interface ItemsGridProps {
  store: ReturnType<typeof createLaunchpadStore>
  onOpen: (url: string) => void
}

export const ItemsGrid = ({ store, onOpen }: ItemsGridProps) => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const viewMode = useStore(store, (s) => s.user.home?.viewMode ?? "grid")
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const deleteItem = useStore(store, (s) => s.deleteItem)
  const updateItem = useStore(store, (s) => s.updateItem)
  const setViewMode = useStore(store, (s) => s.setViewMode)

  const [activeSpace, setActiveSpace] = useState<string | null>(null)
  const [columns, setColumns] = useState(3)

  const filteredItems = useMemo(() => {
    const sorted = sortItemsByCreatedAt(items)
    if (!activeSpace) return sorted
    return sorted.filter((i) => i.spaceId === activeSpace)
  }, [items, activeSpace])

  // Group into rows for grid mode
  const rows = useMemo(() => {
    if (viewMode === "list") return filteredItems.map((item) => [item])
    const result: Item[][] = []
    for (let i = 0; i < filteredItems.length; i += columns) {
      result.push(filteredItems.slice(i, i + columns))
    }
    return result
  }, [filteredItems, viewMode, columns])

  const parentRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Responsive columns via ResizeObserver — scales up on wide/ultrawide displays
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0].contentRect.width
      // Breakpoints tuned so each card gets ~280–360px of width
      let cols = 2
      if (width >= 1500) cols = 5
      else if (width >= 1150) cols = 4
      else if (width >= 780) cols = 3
      setColumns(cols)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => (viewMode === "grid" ? 220 : 48),
    gap: viewMode === "grid" ? 20 : 0,
    overscan: 3,
  })

  // Unique spaces that have items
  const spaceFilters = useMemo(() => {
    const ids = new Set(items.map((i) => i.spaceId))
    return spaces.filter((s) => ids.has(s.id))
  }, [items, spaces])

  return (
    <div ref={containerRef} className="flex flex-1 flex-col min-w-0 min-h-0">
      {/* Filter bar */}
      <div className="mb-4 flex items-center gap-2.5">
        <button
          onClick={() => setActiveSpace(null)}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            !activeSpace ? "bg-accent text-white" : "bg-surface text-text-muted hover:text-text"
          }`}
        >
          All
        </button>
        {spaceFilters.map((space) => (
          <button
            key={space.id}
            onClick={() => setActiveSpace(activeSpace === space.id ? null : space.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeSpace === space.id ? "bg-accent text-white" : "bg-surface text-text-muted hover:text-text"
            }`}
          >
            {space.name}
          </button>
        ))}
        <div className="flex-1" />
        {/* Grid/List toggle */}
        <div className="flex gap-0.5 rounded-lg bg-surface p-1">
          <button
            onClick={() => setViewMode("grid")}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${viewMode === "grid" ? "bg-elevated text-text" : "text-text-muted/40 hover:text-text-muted"}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${viewMode === "list" ? "bg-elevated text-text" : "text-text-muted/40 hover:text-text-muted"}`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-4 text-center">
            <div>
              <p className="text-sm font-medium text-text-muted">
                {activeSpace
                  ? `No items in ${spaceFilters.find((s) => s.id === activeSpace)?.name ?? "this space"}`
                  : "Save your first item"}
              </p>
              <p className="mt-1 text-xs text-text-muted/60">
                Click the extension icon or use the shortcut to save links, tasks, and notes
              </p>
            </div>
            {!activeSpace && <PopupShortcutHint />}
          </div>
        </div>
      ) : (
        <div ref={parentRef} className="flex-1 overflow-auto">
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => (
              <div
                key={virtualRow.key}
                ref={virtualizer.measureElement}
                data-index={virtualRow.index}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className=""
              >
                {viewMode === "grid" ? (
                  <VirtualGridRow
                    items={rows[virtualRow.index]}
                    spaces={spaces}
                    columns={columns}
                    onToggleComplete={toggleComplete}
                    onOpen={onOpen}
                    onDeleteItem={deleteItem}
                    onUpdateItem={updateItem}
                  />
                ) : (
                  <ListRow
                    item={rows[virtualRow.index][0]}
                    spaces={spaces}
                    onToggleComplete={toggleComplete}
                    onOpen={onOpen}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const ListRow = ({
  item,
  spaces,
  onToggleComplete,
  onOpen,
}: {
  item: Item
  spaces: Space[]
  onToggleComplete: (id: string) => Promise<void>
  onOpen: (url: string) => void
}) => {
  const hostname = useMemo(() => {
    if (!item.url) return null
    try {
      return new URL(item.url).hostname.replace(/^www\./, "")
    } catch {
      return null
    }
  }, [item.url])

  const space = spaces.find((s) => s.id === item.spaceId)

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-bg px-3 py-2 hover:border-accent/30 transition-colors">
      {item.type === "task" ? (
        <button
          onClick={() => onToggleComplete(item.id)}
          aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
          className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border-2 ${
            item.completed ? "border-accent bg-accent" : "border-accent"
          }`}
        />
      ) : (
        <Favicon favicon={item.favicon} hostname={hostname} size={16} />
      )}
      <button
        onClick={() => (item.url ? onOpen(item.url) : undefined)}
        className={`flex-1 truncate text-left text-xs font-medium ${item.completed ? "text-text-muted line-through" : "text-text"}`}
      >
        {item.title}
      </button>
      {space && (
        <span
          className="rounded px-1.5 py-0.5 text-[9px] font-medium"
          style={{ backgroundColor: `${space.color}20`, color: space.color }}
        >
          {space.name}
        </span>
      )}
      <span className="text-[10px] text-text-muted/40">{formatRelativeTime(item.createdAt)}</span>
    </div>
  )
}
