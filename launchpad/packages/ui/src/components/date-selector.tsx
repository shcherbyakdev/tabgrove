import { getTodayISO } from "@launchpad/shared"
import { Calendar, Bookmark, Sun, ArrowRight } from "lucide-react"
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

  const isLater = value === undefined
  const isPick = !isLater

  return (
    <div className="space-y-2">
      <div className="flex gap-1 rounded-lg bg-surface p-1">
        <button
          type="button"
          onClick={() => {
            setShowPicker(false)
            onChange(undefined)
          }}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2.5 text-xs font-medium transition-all duration-150 ${
            isLater
              ? "bg-accent-subtle text-accent"
              : "text-text-muted hover:bg-elevated hover:text-text-secondary"
          }`}
        >
          <Bookmark size={12} />
          Later
        </button>
        <button
          type="button"
          onClick={() => setShowPicker(isPick ? !showPicker : true)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2.5 text-xs font-medium transition-all duration-150 ${
            isPick
              ? "bg-accent-subtle text-accent"
              : showPicker
                ? "bg-elevated text-text-secondary"
                : "text-text-muted hover:bg-elevated hover:text-text-secondary"
          }`}
        >
          <Calendar size={12} />
          {value ? formatDateLabel(value, today, tomorrow) : "Pick date"}
        </button>
      </div>
      {showPicker && (
        <div className="space-y-2 rounded-lg border border-border bg-elevated p-2">
          <div className="flex gap-1">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(today)
                setShowPicker(false)
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition-all duration-150 ${
                value === today
                  ? "bg-accent-subtle text-accent"
                  : "text-text-muted hover:bg-surface hover:text-text-secondary"
              }`}
            >
              <Sun size={12} />
              Today
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(tomorrow)
                setShowPicker(false)
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition-all duration-150 ${
                value === tomorrow
                  ? "bg-accent-subtle text-accent"
                  : "text-text-muted hover:bg-surface hover:text-text-secondary"
              }`}
            >
              <ArrowRight size={12} />
              Tomorrow
            </button>
          </div>
          <div className="relative flex items-center rounded-lg border border-border bg-surface px-3 py-2 transition-colors duration-150 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
            <input
              type="date"
              value={value ?? ""}
              min={today}
              onChange={(e) => {
                onChange(e.target.value || undefined)
                setShowPicker(false)
              }}
              className="date-input-dark absolute inset-0 w-full cursor-pointer border-none bg-transparent opacity-0 shadow-none outline-none ring-0 focus:border-none focus:outline-none focus:ring-0"
            />
            <span className="pointer-events-none flex-1 font-mono text-xs text-text">
              {value ? formatDateLabel(value, today, tomorrow) : "Pick a date..."}
            </span>
            <Calendar size={14} className="pointer-events-none shrink-0 text-text-muted" />
          </div>
        </div>
      )}
    </div>
  )
}

const formatDateLabel = (date: string, today: string, tomorrow: string): string => {
  if (date === today) return "Today"
  if (date === tomorrow) return "Tomorrow"
  const d = new Date(date + "T00:00:00")
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}
