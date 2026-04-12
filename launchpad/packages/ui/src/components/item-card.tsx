import { useState } from "react"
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
          {item.scheduledDate && onUpdateDate && (
            <div className="relative">
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="text-xs text-gray-400 hover:text-blue-500"
              >
                {item.scheduledDate}
              </button>
              {showDatePicker && (
                <div className="absolute left-0 top-6 z-10 rounded-lg border bg-white p-3 shadow-lg">
                  <input
                    type="date"
                    value={item.scheduledDate ?? ""}
                    onChange={(e) => {
                      onUpdateDate(item.id, e.target.value || undefined)
                      setShowDatePicker(false)
                    }}
                    className="rounded-md border border-gray-300 px-2 py-1 text-sm"
                  />
                  <button
                    onClick={() => {
                      onUpdateDate(item.id, undefined)
                      setShowDatePicker(false)
                    }}
                    className="mt-1 block text-xs text-gray-500 hover:text-gray-700"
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
