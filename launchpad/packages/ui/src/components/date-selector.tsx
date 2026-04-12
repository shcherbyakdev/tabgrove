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
    { label: "Pick", date: "__pick__", icon: Calendar },
    { label: "Someday", date: undefined, icon: Clock },
  ] as const

  return (
    <div className="space-y-2">
      <div className="flex gap-1 rounded-lg bg-surface p-1">
        {buttons.map((btn) => {
          const isActive =
            btn.date === "__pick__"
              ? showPicker || (value !== undefined && value !== today && value !== tomorrow)
              : value === btn.date
          return (
            <button
              key={btn.label}
              type="button"
              onClick={() => {
                if (btn.date === "__pick__") {
                  setShowPicker(!showPicker)
                } else {
                  setShowPicker(false)
                  onChange(btn.date)
                }
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2.5 text-xs font-medium transition-all duration-150 ${
                isActive
                  ? "bg-accent-subtle text-accent"
                  : "text-text-muted hover:bg-elevated hover:text-text-secondary"
              }`}
            >
              <btn.icon size={12} />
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
          className="date-input-dark w-full rounded-lg border border-border bg-elevated px-3 py-2 font-mono text-xs text-text transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
      )}
    </div>
  )
}
