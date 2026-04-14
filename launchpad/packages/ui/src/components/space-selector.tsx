import { useState, forwardRef, useImperativeHandle } from "react"
import type { Space } from "@launchpad/shared"
import { SPACE_COLORS, MAX_SPACES } from "@launchpad/shared"
import { Plus, Check, X } from "lucide-react"

export interface SpaceSelectorHandle {
  /** Commit any pending inline space creation. Returns the new space id if one was created,
   *  null if nothing was pending (or the pending name was empty). */
  commitPending: () => Promise<string | null>
}

interface SpaceSelectorProps {
  spaces: Space[]
  value: string
  onChange: (spaceId: string) => void
  onCreateSpace?: (input: { name: string; color: string; icon: string }) => Promise<string | undefined>
}

export const SpaceSelector = forwardRef<SpaceSelectorHandle, SpaceSelectorProps>(
  ({ spaces, value, onChange, onCreateSpace }, ref) => {
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [newColor, setNewColor] = useState(() => getNextColor(spaces))

  useImperativeHandle(ref, () => ({
    commitPending: async () => {
      if (!creating || !newName.trim() || !onCreateSpace) return null
      const newId = await onCreateSpace({ name: newName.trim(), color: newColor, icon: "star" })
      if (!newId) return null
      onChange(newId)
      setCreating(false)
      setNewName("")
      return newId
    },
  }), [creating, newName, newColor, onCreateSpace, onChange])

  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sorted = inbox ? [inbox, ...others] : others
  const selected = spaces.find((s) => s.id === value)
  const atLimit = others.length >= MAX_SPACES

  const handleCreate = async () => {
    if (!newName.trim() || !onCreateSpace) return
    const newId = await onCreateSpace({ name: newName.trim(), color: newColor, icon: "star" })
    if (!newId) return
    onChange(newId)
    setCreating(false)
    setNewName("")
  }

  const handleCancelCreate = () => {
    setCreating(false)
    setNewName("")
  }

  if (creating) {
    return (
      <div
        className="flex flex-col gap-2"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation()
            handleCancelCreate()
          }
          if (e.key === "Enter") {
            e.stopPropagation()
            e.preventDefault()
            handleCreate()
          }
        }}
      >
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 transition-colors duration-150 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
          <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: newColor }} />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Space name"
            maxLength={30}
            autoFocus
            className="min-w-0 flex-1 border-none bg-transparent text-sm text-text shadow-none outline-none ring-0 placeholder:text-text-muted focus:border-none focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={handleCreate}
            disabled={!newName.trim()}
            className="shrink-0 rounded-md p-1 text-accent hover:bg-accent-subtle disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Check size={14} />
          </button>
          <button
            type="button"
            onClick={handleCancelCreate}
            className="shrink-0 rounded-md p-1 text-text-muted hover:bg-elevated hover:text-text transition-colors"
          >
            <X size={14} />
          </button>
        </div>
        <div style={{ display: "flex", gap: "8px", padding: "0 4px" }}>
          {SPACE_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setNewColor(color)}
              className={newColor === color ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : ""}
              style={{ width: 20, height: 20, minWidth: 20, minHeight: 20, borderRadius: "50%", backgroundColor: color, border: "none", padding: 0, cursor: "pointer" }}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-2">
      <div className="relative flex min-w-0 flex-1 rounded-lg border border-border bg-surface transition-colors duration-150 hover:border-border-hover focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="hide-select-arrow absolute inset-0 w-full cursor-pointer border-none bg-transparent opacity-0 shadow-none outline-none ring-0 focus:border-none focus:outline-none focus:ring-0"
        >
          {sorted.map((space) => (
            <option key={space.id} value={space.id}>
              {space.name}
            </option>
          ))}
        </select>
        <div className="pointer-events-none flex flex-1 items-center gap-2.5 px-3 py-2.5">
          {selected && (
            <div
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: selected.color }}
            />
          )}
          <span className="min-w-0 flex-1 truncate text-sm text-text">{selected?.name}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-text-muted">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </div>
      {onCreateSpace && (
        <button
          type="button"
          onClick={() => {
            setNewColor(getNextColor(spaces))
            setCreating(true)
          }}
          disabled={atLimit}
          title={atLimit ? `Space limit reached (${MAX_SPACES})` : "New space"}
          className="flex items-center justify-center rounded-lg border border-border bg-surface px-2.5 text-text-muted transition-colors duration-150 hover:border-border-hover hover:text-text disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Plus size={16} />
        </button>
      )}
    </div>
  )
})

SpaceSelector.displayName = "SpaceSelector"

const getNextColor = (spaces: Space[]): string => {
  const usedColors = new Set(spaces.map((s) => s.color))
  return SPACE_COLORS.find((c) => !usedColors.has(c)) ?? SPACE_COLORS[0]
}
