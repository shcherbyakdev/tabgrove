import { useState, useRef, useEffect } from "react"
import type { Item, Space } from "@launchpad/shared"
import { daysOverdue } from "@launchpad/shared"
import { Check, ExternalLink, GripVertical, AlertTriangle } from "lucide-react"

const isValidFaviconUrl = (url?: string): boolean => {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" || parsed.protocol === "chrome:"
  } catch {
    return false
  }
}

interface ItemCardProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen?: (url: string) => void
  showDragHandle?: boolean
  showOverdueIndicator?: boolean
  dragListeners?: Record<string, Function>
  onUpdateDate?: (id: string, date: string | undefined) => void
}

export const ItemCard = ({
  item,
  space,
  onToggleComplete,
  onOpen,
  showDragHandle = false,
  showOverdueIndicator = false,
  dragListeners,
  onUpdateDate,
}: ItemCardProps) => {
  const [showDatePicker, setShowDatePicker] = useState(false)
  const datePickerRef = useRef<HTMLDivElement>(null)
  const overdue = item.scheduledDate ? daysOverdue(item.scheduledDate) : 0

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false)
      }
    }
    if (showDatePicker) document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [showDatePicker])
  const isOverdueItem = showOverdueIndicator && overdue > 0

  return (
    <div
      className={`group flex items-start gap-3 rounded-lg border p-3 transition-all duration-150 ${
        item.completed
          ? "border-border bg-surface/50 opacity-50"
          : isOverdueItem
            ? "border-danger-border bg-danger-subtle hover:border-danger/40"
            : "border-border bg-surface hover:border-border-hover hover:-translate-y-px hover:shadow-md hover:shadow-black/10"
      }`}
    >
      {showDragHandle && (
        <button className="mt-0.5 cursor-grab text-text-muted opacity-0 transition-opacity group-hover:opacity-100" aria-label="Drag to reorder" {...dragListeners}>
          <GripVertical size={14} />
        </button>
      )}

      <button
        onClick={() => onToggleComplete(item.id)}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-150 ${
          item.completed
            ? "border-success bg-success text-bg"
            : "border-text-muted/40 hover:border-accent hover:bg-accent-subtle"
        }`}
        aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
      >
        {item.completed && <Check size={10} strokeWidth={3} />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${item.completed ? "line-through text-text-muted" : "text-text"}`}>
          {item.title}
        </p>

        {item.url && (
          <button
            onClick={() => onOpen?.(item.url!)}
            className="mt-1 flex items-center gap-1.5 text-accent transition-colors duration-150 hover:text-accent-hover"
          >
            {isValidFaviconUrl(item.favicon) && <img src={item.favicon} alt="" className="h-3 w-3 rounded-sm" referrerPolicy="no-referrer" />}
            <span className="truncate font-mono text-xs">{(() => { try { return new URL(item.url!).hostname } catch { return item.url } })()}</span>
            <ExternalLink size={10} />
          </button>
        )}

        {item.intent && (
          <p className="mt-1 text-xs text-text-muted">{item.intent}</p>
        )}

        <div className="mt-1.5 flex items-center gap-2">
          {isOverdueItem && (
            <span className="flex items-center gap-1 font-mono text-xs font-medium text-danger">
              <AlertTriangle size={12} />
              {overdue}d overdue
            </span>
          )}
          {space && (
            <span className="font-mono text-xs" style={{ color: space.color }}>
              {space.name}
            </span>
          )}
          {item.scheduledDate && onUpdateDate && (
            <div ref={datePickerRef} className="relative">
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="font-mono text-xs text-text-muted transition-colors duration-150 hover:text-accent"
              >
                {item.scheduledDate}
              </button>
              {showDatePicker && (
                <div className="absolute left-0 top-6 z-50 rounded-lg border border-border bg-elevated p-3 shadow-2xl shadow-black/30">
                  <input
                    type="date"
                    value={item.scheduledDate ?? ""}
                    onChange={(e) => {
                      onUpdateDate(item.id, e.target.value || undefined)
                      setShowDatePicker(false)
                    }}
                    className="date-input-dark rounded-md border border-border bg-surface px-2 py-1.5 font-mono text-xs text-text transition-colors duration-150 focus:border-accent focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      onUpdateDate(item.id, undefined)
                      setShowDatePicker(false)
                    }}
                    className="mt-2 block text-xs text-text-muted transition-colors duration-150 hover:text-danger"
                  >
                    Remove date
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
