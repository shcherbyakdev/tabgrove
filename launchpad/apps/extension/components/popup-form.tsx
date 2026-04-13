import { useState, useEffect } from "react"
import type { ItemType, Space } from "@launchpad/shared"
import { TypeSelector, DateSelector, SpaceSelector } from "@launchpad/ui"
import { Zap } from "lucide-react"
import type { AddItemInput, AddSpaceInput } from "@launchpad/shared"

interface TabInfo {
  title: string
  url: string
  favIconUrl?: string
}

interface PopupFormProps {
  spaces: Space[]
  onSave: (input: AddItemInput) => Promise<void>
  onAddSpace: (input: AddSpaceInput) => Promise<string | undefined>
}

export const PopupForm = ({ spaces, onSave, onAddSpace }: PopupFormProps) => {
  const [tab, setTab] = useState<TabInfo | null>(null)
  const [type, setType] = useState<ItemType>("link")
  const [title, setTitle] = useState("")
  const [intent, setIntent] = useState("")
  const [spaceId, setSpaceId] = useState("")
  const [scheduledDate, setScheduledDate] = useState<string | undefined>(undefined)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0]
      if (activeTab?.url && !activeTab.url.startsWith("chrome://") && !activeTab.url.startsWith("chrome-extension://")) {
        setTab({
          title: activeTab.title ?? "",
          url: activeTab.url,
          favIconUrl: activeTab.favIconUrl,
        })
        setTitle(activeTab.title ?? "")
        setType("link")
      } else {
        setType("task")
      }
    })
  }, [])

  useEffect(() => {
    const inbox = spaces.find((s) => s.isInbox)
    if (inbox && !spaceId) setSpaceId(inbox.id)
  }, [spaces, spaceId])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.close()
    }
    window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [])

  const handleSubmit = async () => {
    if (!title.trim() || !spaceId) return
    setSaving(true)
    await onSave({
      type,
      title: title.trim(),
      spaceId,
      url: type === "link" ? tab?.url : undefined,
      favicon: type === "link" ? tab?.favIconUrl : undefined,
      intent: intent.trim() || undefined,
      scheduledDate,
    })
    window.close()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="w-96 space-y-3 bg-bg p-5" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-subtle">
          <Zap size={14} className="text-accent" />
        </div>
        <h1 className="font-display text-sm font-semibold text-text">Launchpad</h1>
      </div>

      <TypeSelector value={type} onChange={setType} />

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={type === "note" ? "Quick note..." : "Title"}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        autoFocus={type !== "link"}
      />

      {type === "link" && tab?.url && (
        <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2">
          {tab.favIconUrl && <img src={tab.favIconUrl} alt="" className="h-3.5 w-3.5 rounded-sm" />}
          <span className="truncate font-mono text-xs text-text-muted">{new URL(tab.url).hostname}</span>
        </div>
      )}

      <textarea
        value={intent}
        onChange={(e) => setIntent(e.target.value)}
        placeholder="What's this for? (optional)"
        rows={2}
        className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        autoFocus={type === "link"}
      />

      {spaces.length > 0 && (
        <SpaceSelector spaces={spaces} value={spaceId} onChange={setSpaceId} onCreateSpace={onAddSpace} />
      )}

      <DateSelector value={scheduledDate} onChange={setScheduledDate} />

      <button
        onClick={handleSubmit}
        disabled={!title.trim() || !spaceId || saving}
        className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  )
}
