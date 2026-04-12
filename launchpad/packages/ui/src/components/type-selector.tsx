import type { ItemType } from "@launchpad/shared"
import { Link, CheckSquare, StickyNote } from "lucide-react"

interface TypeSelectorProps {
  value: ItemType
  onChange: (type: ItemType) => void
}

const options: { type: ItemType; label: string; icon: typeof Link }[] = [
  { type: "link", label: "Link", icon: Link },
  { type: "task", label: "Task", icon: CheckSquare },
  { type: "note", label: "Note", icon: StickyNote },
]

export const TypeSelector = ({ value, onChange }: TypeSelectorProps) => (
  <div className="flex gap-1">
    {options.map(({ type, label, icon: Icon }) => (
      <button
        key={type}
        onClick={() => onChange(type)}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          value === type
            ? "bg-blue-100 text-blue-700"
            : "text-gray-500 hover:bg-gray-100"
        }`}
      >
        <Icon size={14} />
        {label}
      </button>
    ))}
  </div>
)
