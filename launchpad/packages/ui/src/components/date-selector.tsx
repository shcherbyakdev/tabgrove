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
    { label: "Pick date", date: "__pick__", icon: Calendar },
    { label: "Someday", date: undefined, icon: Clock },
  ] as const

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {buttons.map((btn) => {
          const isActive =
            btn.date === "__pick__"
              ? value !== undefined && value !== today && value !== tomorrow
              : value === btn.date
          return (
            <button
              key={btn.label}
              onClick={() => {
                if (btn.date === "__pick__") {
                  setShowPicker(!showPicker)
                } else {
                  setShowPicker(false)
                  onChange(btn.date)
                }
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <btn.icon size={14} />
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
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm"
        />
      )}
    </div>
  )
}
