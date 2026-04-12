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
  <div className="flex gap-1 rounded-lg bg-surface p-1">
    {options.map(({ type, label, icon: Icon }) => (
      <button
        key={type}
        onClick={() => onChange(type)}
        className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
          value === type
            ? "bg-accent-subtle text-accent shadow-sm"
            : "text-text-muted hover:text-text-secondary"
        }`}
      >
        <Icon size={13} />
        {label}
      </button>
    ))}
  </div>
)
