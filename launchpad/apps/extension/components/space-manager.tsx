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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-96 rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Manage Spaces</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        {mode === "list" ? (
          <>
            <div className="space-y-2">
              {spaces.map((space) => (
                <div key={space.id} className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full" style={{ backgroundColor: space.color }} />
                    <span className="text-sm font-medium">{space.name}</span>
                    {space.isInbox && <span className="text-xs text-gray-400">(default)</span>}
                  </div>
                  {!space.isInbox && (
                    <div className="flex gap-1">
                      <button onClick={() => startEdit(space)} className="p-1 text-gray-400 hover:text-gray-600">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => onDelete(space.id)} className="p-1 text-gray-400 hover:text-red-500">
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
                className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 py-2 text-sm text-gray-500 hover:border-gray-400 hover:text-gray-600"
              >
                <Plus size={14} /> Add space
              </button>
            )}
            {!canAdd && (
              <p className="mt-3 text-center text-xs text-gray-400">Maximum {MAX_SPACES} spaces reached</p>
            )}
          </>
        ) : (
          <>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Space name"
              className="mb-3 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              autoFocus
            />
            <div className="mb-3">
              <label className="mb-1 block text-xs font-medium text-gray-500">Color</label>
              <div className="flex gap-2">
                {SPACE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-full ${color === c ? "ring-2 ring-offset-2 ring-blue-500" : ""}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={resetForm} className="flex-1 rounded-md border border-gray-300 py-2 text-sm">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!name.trim()}
                className="flex-1 rounded-md bg-blue-600 py-2 text-sm text-white disabled:opacity-50"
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
