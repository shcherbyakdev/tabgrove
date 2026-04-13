import { useState } from "react"
import type { Item, Space } from "@launchpad/shared"
import { ChevronRight, ChevronDown, CheckCircle2, Trash2 } from "lucide-react"
import { ItemCardWithScreenshot } from "./item-card-with-screenshot"

interface CompletedSectionProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onClearCompleted: () => void
  spaceId?: string
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
}

export const CompletedSection = ({ items, spaces, onToggleComplete, onOpen, onClearCompleted, spaceId, onDelete, onUpdateItem }: CompletedSectionProps) => {
  const [expanded, setExpanded] = useState(false)
  const completedItems = items.filter(
    (i) => i.completed && (spaceId ? i.spaceId === spaceId : true)
  )

  if (completedItems.length === 0) return null

  return (
    <div className="mt-8 border-t border-border pt-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-sm font-medium text-text-muted transition-colors duration-150 hover:text-text-secondary"
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <CheckCircle2 size={14} className="text-success" />
          <span>Completed ({completedItems.length})</span>
        </button>
        {expanded && (
          <button
            onClick={() => {
              if (window.confirm(`Clear ${completedItems.length} completed item${completedItems.length !== 1 ? "s" : ""}?`)) {
                onClearCompleted()
              }
            }}
            className="flex items-center gap-1.5 text-xs text-text-muted transition-colors duration-150 hover:text-danger"
          >
            <Trash2 size={12} />
            Clear all
          </button>
        )}
      </div>
      {expanded && (
        <div className="mt-4 space-y-2">
          {completedItems.map((item) => (
            <ItemCardWithScreenshot
              key={item.id}
              item={item}
              space={spaces.find((s) => s.id === item.spaceId)}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              onDelete={onDelete}
              onUpdateItem={onUpdateItem}
            />
          ))}
        </div>
      )}
    </div>
  )
}
