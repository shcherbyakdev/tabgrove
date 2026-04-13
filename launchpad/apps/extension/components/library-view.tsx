import { useState, useCallback, useRef, useEffect } from "react"
import type { Item, Space } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { Library as LibraryIcon, ArrowLeft, Settings } from "lucide-react"
import { SpaceManager } from "./space-manager"
import { SortableItemList } from "./sortable-item-list"
import { CompletedSection } from "./completed-section"

interface SpaceDetailViewProps {
  items: Item[]
  spaces: Space[]
  selectedSpace: Space
  onBack: () => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: (spaceId?: string) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
}

const SpaceDetailView = ({
  items,
  spaces,
  selectedSpace,
  onBack,
  onToggleComplete,
  onOpen,
  onReorder,
  onClearCompleted,
  onDeleteItem,
  onUpdateItem,
}: SpaceDetailViewProps) => {
  const spaceItems = items.filter((i) => i.spaceId === selectedSpace.id && !i.completed)
  const completedItems = items.filter((i) => i.spaceId === selectedSpace.id && i.completed)

  const [leavingIds, setLeavingIds] = useState<Set<string>>(new Set())
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  useEffect(() => {
    return () => { timersRef.current.forEach(clearTimeout) }
  }, [])

  const handleToggleComplete = useCallback(
    (id: string) => {
      const existing = timersRef.current.get(id)
      if (existing) {
        clearTimeout(existing)
        timersRef.current.delete(id)
        setLeavingIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        return
      }

      const item = items.find((i) => i.id === id)
      if (!item) return

      if (!item.completed) {
        setLeavingIds((prev) => new Set(prev).add(id))
        const timer = setTimeout(() => {
          timersRef.current.delete(id)
          setLeavingIds((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
          onToggleComplete(id)
        }, 300)
        timersRef.current.set(id, timer)
      } else {
        onToggleComplete(id)
      }
    },
    [items, onToggleComplete]
  )

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-6 flex items-center gap-2 text-sm text-text-muted transition-colors duration-150 hover:text-text"
      >
        <ArrowLeft size={14} />
        Back to Library
      </button>
      <div className="mb-8 flex items-center gap-3">
        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: selectedSpace.color }} />
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">{selectedSpace.name}</h1>
        <span className="font-mono text-sm text-text-muted">
          {spaceItems.length} active{completedItems.length > 0 ? ` · ${completedItems.length} done` : ""}
        </span>
      </div>
      {spaceItems.length === 0 ? (
        <EmptyState
          icon={<LibraryIcon size={48} strokeWidth={1} />}
          title="No items yet"
          description="Use Cmd+Shift+S to save items to this space"
        />
      ) : (
        <SortableItemList
          items={spaceItems}
          space={selectedSpace}
          leavingIds={leavingIds}
          onToggleComplete={handleToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
          onDelete={onDeleteItem}
          onUpdateItem={onUpdateItem}
        />
      )}
      <CompletedSection
        items={items}
        spaces={spaces}
        spaceId={selectedSpace.id}
        onToggleComplete={handleToggleComplete}
        onOpen={onOpen}
        onClearCompleted={() => onClearCompleted(selectedSpace.id)}
        onDelete={onDeleteItem}
        onUpdateItem={onUpdateItem}
      />
    </div>
  )
}

interface LibraryViewProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: (spaceId?: string) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
}

export const LibraryView = ({
  items,
  spaces,
  onToggleComplete,
  onOpen,
  onAddSpace,
  onUpdateSpace,
  onDeleteSpace,
  onReorder,
  onClearCompleted,
  onDeleteItem,
  onUpdateItem,
}: LibraryViewProps) => {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null)
  const [showSpaceManager, setShowSpaceManager] = useState(false)

  const selectedSpace = spaces.find((s) => s.id === selectedSpaceId)

  if (selectedSpace) {
    return (
      <SpaceDetailView
        items={items}
        spaces={spaces}
        selectedSpace={selectedSpace}
        onBack={() => setSelectedSpaceId(null)}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
        onReorder={onReorder}
        onClearCompleted={onClearCompleted}
        onDeleteItem={onDeleteItem}
        onUpdateItem={onUpdateItem}
      />
    )
  }

  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sortedSpaces = inbox ? [inbox, ...others] : others

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Library</h1>
        <button
          onClick={() => setShowSpaceManager(true)}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors duration-150 hover:bg-elevated hover:text-text-secondary"
        >
          <Settings size={14} />
          Manage
        </button>
      </div>

      {sortedSpaces.length === 0 ? (
        <EmptyState
          icon={<LibraryIcon size={48} strokeWidth={1} />}
          title="No spaces yet"
          description="Create a space to organize your items"
        />
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {sortedSpaces.map((space) => {
            const spaceItems = items.filter((i) => i.spaceId === space.id && !i.completed)
            const completedCount = items.filter((i) => i.spaceId === space.id && i.completed).length

            return (
              <button
                key={space.id}
                onClick={() => setSelectedSpaceId(space.id)}
                className="group flex flex-col rounded-xl border border-border bg-surface p-5 text-left transition-all duration-150 hover:-translate-y-px hover:border-border-hover hover:shadow-lg hover:shadow-black/10"
              >
                <div className="mb-1 h-1 w-10 rounded-full" style={{ backgroundColor: space.color }} />
                <h3 className="mt-3 font-display text-sm font-semibold text-text">{space.name}</h3>
                <p className="mt-1 font-mono text-xs text-text-muted">
                  {spaceItems.length} active{completedCount > 0 ? ` · ${completedCount} done` : ""}
                </p>
                {spaceItems.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    {spaceItems.slice(0, 3).map((item) => (
                      <p key={item.id} className="truncate text-xs text-text-secondary">
                        {item.title}
                      </p>
                    ))}
                    {spaceItems.length > 3 && (
                      <p className="text-xs text-text-muted">+{spaceItems.length - 3} more</p>
                    )}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}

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
