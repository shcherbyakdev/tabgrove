import { useState } from "react"
import { X, Plus, Pencil, Trash2 } from "lucide-react"
import type { Space } from "@launchpad/shared"
import { MAX_SPACES, SPACE_COLORS, SPACE_ICONS } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"

interface SpaceManagerProps {
  spaces: Space[]
  onAdd: (input: AddSpaceInput) => Promise<void>
  onUpdate: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}

export const SpaceManager = ({ spaces, onAdd, onUpdate, onDelete, onClose }: SpaceManagerProps) => {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [color, setColor] = useState<string>(SPACE_COLORS[0])
  const [icon, setIcon] = useState<string>(SPACE_ICONS[0])
  const [mode, setMode] = useState<"list" | "add" | "edit">("list")

  const nonInboxSpaces = spaces.filter((s) => !s.isInbox)
  const canAdd = nonInboxSpaces.length < MAX_SPACES

  const handleSave = async () => {
    if (!name.trim()) return
    if (mode === "add") {
      await onAdd({ name: name.trim(), color, icon })
    } else if (mode === "edit" && editingId) {
      await onUpdate(editingId, { name: name.trim(), color, icon })
    }
    resetForm()
  }

  const startEdit = (space: Space) => {
    setEditingId(space.id)
    setName(space.name)
    setColor(space.color)
    setIcon(space.icon)
    setMode("edit")
  }

  const resetForm = () => {
    setMode("list")
    setEditingId(null)
    setName("")
    setColor(SPACE_COLORS[0])
    setIcon(SPACE_ICONS[0])
  }

  return (
    <div className="fixed inset-0 z-50 flex animate-[fade-in_150ms_ease-out] items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-96 rounded-xl border border-border bg-surface p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-text">Manage Spaces</h2>
          <button onClick={onClose} className="text-text-muted transition-colors hover:text-text">
            <X size={18} />
          </button>
        </div>

        {mode === "list" ? (
          <>
            <div className="space-y-1.5">
              {spaces.map((space) => (
                <div key={space.id} className="flex items-center justify-between rounded-lg border border-border bg-elevated/50 p-3 transition-colors hover:border-border-hover">
                  <div className="flex items-center gap-2.5">
                    <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: space.color }} />
                    <span className="text-sm font-medium text-text">{space.name}</span>
                    {space.isInbox && <span className="font-mono text-[10px] text-text-muted">default</span>}
                  </div>
                  {!space.isInbox && (
                    <div className="flex gap-0.5">
                      <button onClick={() => startEdit(space)} className="rounded-md p-1.5 text-text-muted transition-colors hover:bg-elevated hover:text-text">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => onDelete(space.id)} className="rounded-md p-1.5 text-text-muted transition-colors hover:bg-danger-subtle hover:text-danger">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {canAdd && (
              <button
                onClick={() => setMode("add")}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2.5 font-mono text-xs text-text-muted transition-all hover:border-accent hover:text-accent"
              >
                <Plus size={14} /> Add space
              </button>
            )}
            {!canAdd && (
              <p className="mt-3 text-center font-mono text-xs text-text-muted">Maximum {MAX_SPACES} spaces</p>
            )}
          </>
        ) : (
          <>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Space name"
              className="mb-4 w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
              autoFocus
            />
            <div className="mb-4">
              <label className="mb-2 block font-mono text-[10px] font-medium uppercase tracking-widest text-text-muted">Color</label>
              <div className="flex gap-2">
                {SPACE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-full transition-all focus:outline-none ${color === c ? "ring-2 ring-accent ring-offset-1 ring-offset-surface" : "hover:scale-110"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={resetForm} className="flex-1 rounded-lg border border-border py-2.5 text-sm text-text transition-colors hover:bg-elevated focus:outline-none focus:ring-2 focus:ring-accent/30">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!name.trim()}
                className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-semibold text-white transition-all hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-40"
              >
                {mode === "add" ? "Add" : "Save"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
