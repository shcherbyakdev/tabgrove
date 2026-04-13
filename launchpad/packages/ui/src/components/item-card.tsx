import { useState, useRef, useEffect, useMemo } from "react"
import type { Item, Space } from "@launchpad/shared"
import { isOverdue } from "@launchpad/shared"
import { Camera, Check, Circle, ExternalLink, GripVertical, Trash2 } from "lucide-react"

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
  showCompletionToggle?: boolean
  dragListeners?: Record<string, Function>
  onUpdateDate?: (id: string, date: string | undefined) => void
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
  screenshotSrc?: string | null
  onScreenshotClick?: () => void
  onScreenshotError?: () => void
}

export const ItemCard = ({
  item,
  space,
  onToggleComplete,
  onOpen,
  showDragHandle = false,
  showCompletionToggle = true,
  dragListeners,
  onUpdateDate,
  onDelete,
  onUpdateItem,
  screenshotSrc,
  onScreenshotClick,
  onScreenshotError,
}: ItemCardProps) => {
  const hostname = useMemo(() => {
    if (!item.url) return null
    try { return new URL(item.url).hostname.replace(/^www\./, "") } catch { return item.url }
  }, [item.url])

  const [showDatePicker, setShowDatePicker] = useState(false)
  const datePickerRef = useRef<HTMLDivElement>(null)
  const isPastDue = !item.completed && item.scheduledDate ? isOverdue(item.scheduledDate) : false
  const [editingTitle, setEditingTitle] = useState(false)
  const [editTitle, setEditTitle] = useState(item.title)
  const [editingIntent, setEditingIntent] = useState(false)
  const [editIntent, setEditIntent] = useState(item.intent ?? "")

  useEffect(() => {
    if (!editingTitle) setEditTitle(item.title)
  }, [item.title, editingTitle])

  useEffect(() => {
    if (!editingIntent) setEditIntent(item.intent ?? "")
  }, [item.intent, editingIntent])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false)
      }
    }
    if (showDatePicker) document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [showDatePicker])

  return (
    <div
      className={`group flex h-full min-h-[168px] flex-col rounded-xl border transition-all duration-150 ${
        item.completed && showCompletionToggle
          ? "border-border bg-surface/50 opacity-50"
          : "border-border bg-surface hover:border-accent/20 hover:shadow-lg hover:shadow-black/20"
      }`}
    >
      {/* Space color accent bar */}
      <div
        className="h-[3px] w-full shrink-0 rounded-t-[10px]"
        style={{ backgroundColor: space?.color ?? "transparent" }}
      />

      {/* Content area */}
      <div className="flex flex-1 items-start gap-2.5 px-4 pt-4 pb-2">
        {showDragHandle && (
          <button className="mt-0.5 cursor-grab text-text-muted opacity-30 transition-opacity group-hover:opacity-100" aria-label="Drag to reorder" {...dragListeners}>
            <GripVertical size={16} />
          </button>
        )}

        {showCompletionToggle && (item.scheduledDate || item.completed) && (
          <button
            onClick={() => onToggleComplete(item.id)}
            className="mt-0.5 shrink-0 transition-all duration-150"
            aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
          >
            {item.completed ? (
              <div className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-success">
                <Check size={11} strokeWidth={3} className="text-bg" />
              </div>
            ) : (
              <Circle size={18} strokeWidth={1.5} className="text-text-muted hover:text-accent" />
            )}
          </button>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {editingTitle && onUpdateItem ? (
            <input
              autoFocus
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={() => {
                if (editTitle.trim() && editTitle.trim() !== item.title) {
                  onUpdateItem(item.id, { title: editTitle.trim() })
                } else {
                  setEditTitle(item.title)
                }
                setEditingTitle(false)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur()
                } else if (e.key === "Escape") {
                  setEditTitle(item.title)
                  setEditingTitle(false)
                }
              }}
              className="w-full rounded bg-elevated px-1.5 py-0.5 text-sm font-semibold text-text outline-none ring-1 ring-accent"
            />
          ) : (
            <p
              className={`text-sm font-semibold leading-snug line-clamp-2 ${item.completed && showCompletionToggle ? "line-through text-text-muted" : "text-text"} ${onUpdateItem && !item.completed ? "cursor-text rounded px-0.5 -mx-0.5 hover:bg-elevated/50" : ""}`}
              onClick={() => {
                if (onUpdateItem && !item.completed) {
                  setEditTitle(item.title)
                  setEditingTitle(true)
                }
              }}
            >
              {item.title}
            </p>
          )}

          {item.url && (
            <button
              onClick={() => onOpen?.(item.url!)}
              className="mt-1.5 flex items-center gap-1.5 text-text-muted transition-colors duration-150 hover:text-accent"
            >
              {isValidFaviconUrl(item.favicon) && <img src={item.favicon} alt="" className="h-3.5 w-3.5 rounded-sm" referrerPolicy="no-referrer" />}
              <span className="truncate font-mono text-[11px]">{hostname}</span>
              <ExternalLink size={10} className="shrink-0 opacity-50" />
            </button>
          )}

          {item.intent && !editingIntent && (
            <p
              className={`mt-1.5 text-xs leading-relaxed text-text-muted line-clamp-2 ${onUpdateItem && !item.completed ? "cursor-text rounded px-0.5 -mx-0.5 hover:bg-elevated/50" : ""}`}
              onClick={() => {
                if (onUpdateItem && !item.completed) {
                  setEditIntent(item.intent ?? "")
                  setEditingIntent(true)
                }
              }}
            >
              {item.intent}
            </p>
          )}
          {editingIntent && onUpdateItem && (
            <input
              autoFocus
              value={editIntent}
              onChange={(e) => setEditIntent(e.target.value)}
              onBlur={() => {
                if (editIntent.trim() !== (item.intent ?? "")) {
                  onUpdateItem(item.id, { intent: editIntent.trim() || undefined })
                }
                setEditingIntent(false)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur()
                } else if (e.key === "Escape") {
                  setEditIntent(item.intent ?? "")
                  setEditingIntent(false)
                }
              }}
              className="mt-1.5 w-full rounded bg-elevated px-1.5 py-0.5 text-xs text-text-muted outline-none ring-1 ring-accent"
              placeholder="Add a note..."
            />
          )}
        </div>
      </div>

      {/* Footer — pinned to bottom */}
      <div className="flex items-center gap-2.5 border-t border-border px-4 py-2.5">
        {space && (
          <span
            className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: `${space.color}18`, color: space.color }}
          >
            {space.name}
          </span>
        )}
        {screenshotSrc && (
          <button
            type="button"
            onClick={onScreenshotClick}
            className="text-text-muted/50 transition-colors hover:text-accent"
            aria-label="View screenshot"
          >
            <Camera size={13} />
          </button>
        )}
        {item.scheduledDate && (
          onUpdateDate ? (
            <div ref={datePickerRef} className="relative">
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className={`font-mono text-[11px] transition-colors duration-150 hover:text-accent ${
                  isPastDue ? "text-amber-500" : "text-text-muted/60"
                }`}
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
          ) : (
            <span className={`font-mono text-[11px] ${isPastDue ? "text-amber-500" : "text-text-muted/60"}`}>
              {item.scheduledDate}
            </span>
          )
        )}
        {onDelete && (
          <button
            onClick={() => {
              if (window.confirm("Delete this item?")) {
                onDelete(item.id)
              }
            }}
            className="ml-auto rounded-md p-1 text-text-muted/30 transition-all duration-150 hover:bg-danger-subtle hover:text-danger"
            aria-label="Delete item"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
