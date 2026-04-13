import { useEffect, useState } from "react"
import { useStore } from "zustand"
import { Pin, X, Plus } from "lucide-react"
import { DEFAULT_HOME_PREFERENCES } from "@launchpad/shared"
import type { createLaunchpadStore, PinnedShortcut } from "@launchpad/shared"
import { useHistoryShortcuts } from "../hooks/use-history-shortcuts"

const EMPTY_SHORTCUTS: PinnedShortcut[] = []

interface ShortcutsRowProps {
  store: ReturnType<typeof createLaunchpadStore>
}

export const ShortcutsRow = ({ store }: ShortcutsRowProps) => {
  const pinnedShortcuts = useStore(store, (s) => s.user.pinnedShortcuts ?? EMPTY_SHORTCUTS)
  const homePrefs = useStore(store, (s) => s.user.home)
  const addPinnedShortcut = useStore(store, (s) => s.addPinnedShortcut)
  const removePinnedShortcut = useStore(store, (s) => s.removePinnedShortcut)

  const hasPermission = homePrefs?.historyPermissionGranted ?? false

  // Auto-sync: if user previously granted history permission, update store so history loads immediately
  useEffect(() => {
    if (hasPermission) return
    chrome.permissions.contains({ permissions: ["history"] }).then((granted) => {
      if (granted) {
        const currentHome = store.getState().user.home ?? DEFAULT_HOME_PREFERENCES
        store.getState().setUser({
          home: { ...currentHome, historyPermissionGranted: true },
        })
      }
    })
  }, [hasPermission, store])

  const pinnedDomains = pinnedShortcuts.map((s) => {
    try {
      return new URL(s.url).hostname
    } catch {
      return ""
    }
  })

  // TODO: Load from chrome.storage.local (LocalHomeState.hiddenHistoryDomains) — deferred to polish pass
  const hiddenDomains: string[] = []

  const historyShortcuts = useHistoryShortcuts(hasPermission, pinnedDomains, hiddenDomains)

  const [showAddInput, setShowAddInput] = useState(false)
  const [addUrl, setAddUrl] = useState("")

  const requestHistoryPermission = async () => {
    const granted = await chrome.permissions.request({ permissions: ["history"] })
    if (granted) {
      const currentHome = store.getState().user.home ?? DEFAULT_HOME_PREFERENCES
      await store.getState().setUser({
        home: { ...currentHome, historyPermissionGranted: true },
      })
    }
  }

  const handleAddPin = async () => {
    if (!addUrl.trim()) return
    try {
      const url = addUrl.startsWith("http") ? addUrl : `https://${addUrl}`
      const parsed = new URL(url)
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return
      const domain = parsed.hostname.replace(/^www\./, "")
      await addPinnedShortcut({ url, title: domain })
      setAddUrl("")
      setShowAddInput(false)
    } catch {
      // Invalid URL
    }
  }

  const handlePinFromHistory = async (url: string, title: string) => {
    const favicon = `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`
    await addPinnedShortcut({ url, title, favicon })
  }

  const getFavicon = (url: string, stored?: string) => {
    if (stored) return stored
    try { return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64` } catch { return "" }
  }

  return (
    <div>
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted/40">
        Shortcuts
      </div>
      <div className="flex items-start gap-3">
        {/* Pinned shortcuts */}
        {pinnedShortcuts.map((shortcut) => (
          <ShortcutItem
            key={shortcut.id}
            url={shortcut.url}
            title={shortcut.title}
            favicon={getFavicon(shortcut.url, shortcut.favicon)}
            isPinned
            onRemove={() => removePinnedShortcut(shortcut.id)}
          />
        ))}

        {/* Divider */}
        {pinnedShortcuts.length > 0 && historyShortcuts.length > 0 && (
          <div className="mx-1 h-11 w-px flex-shrink-0 self-start bg-border" />
        )}

        {/* History shortcuts */}
        {historyShortcuts.map((shortcut) => (
          <ShortcutItem
            key={shortcut.domain}
            url={shortcut.url}
            title={shortcut.title}
            favicon={shortcut.favicon}
            onPin={() => handlePinFromHistory(shortcut.url, shortcut.title)}
          />
        ))}

        {/* Enable history button (if no permission) */}
        {!hasPermission && pinnedShortcuts.length === 0 && (
          <button
            onClick={requestHistoryPermission}
            className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-text-muted hover:border-accent hover:text-accent"
          >
            Show recently visited
          </button>
        )}

        {/* Add pin button */}
        {showAddInput ? (
          <div className="flex items-center gap-1">
            <input
              value={addUrl}
              onChange={(e) => setAddUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddPin()}
              placeholder="URL"
              className="w-28 rounded-lg border border-border bg-bg px-2 py-1.5 text-xs"
              autoFocus
            />
            <button onClick={handleAddPin} className="text-xs text-accent">
              Add
            </button>
            <button
              onClick={() => {
                setShowAddInput(false)
                setAddUrl("")
              }}
              className="text-xs text-text-muted"
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowAddInput(true)}
            className="flex w-15 flex-col items-center gap-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-dashed border-border text-text-muted/40 hover:border-accent hover:text-accent">
              <Plus className="h-4 w-4" />
            </div>
            <span className="text-[10px] text-text-muted/40">Pin</span>
          </button>
        )}
      </div>
    </div>
  )
}

const ShortcutItem = ({
  url,
  title,
  favicon,
  isPinned,
  onRemove,
  onPin,
}: {
  url: string
  title: string
  favicon: string
  isPinned?: boolean
  onRemove?: () => void
  onPin?: () => void
}) => {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className="group relative flex w-15 flex-col items-center gap-1"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <a
        href={/^https?:\/\//i.test(url) ? url : "#"}
        rel="noopener noreferrer"
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface transition-colors hover:border-accent"
      >
        <img src={favicon} alt="" className="h-5 w-5 rounded" loading="lazy" referrerPolicy="no-referrer" />
      </a>
      <span className="max-w-full truncate text-[10px] text-text-muted">{title}</span>

      {/* Hover actions */}
      {hovered && (
        <>
          {isPinned && onRemove && (
            <button
              onClick={(e) => {
                e.preventDefault()
                onRemove()
              }}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-white"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
          {!isPinned && onPin && (
            <button
              onClick={(e) => {
                e.preventDefault()
                onPin()
              }}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white"
            >
              <Pin className="h-2.5 w-2.5" />
            </button>
          )}
        </>
      )}

      {/* Pin indicator */}
      {isPinned && !hovered && (
        <div className="absolute -right-0.5 -top-0.5 text-[8px] opacity-40">📌</div>
      )}
    </div>
  )
}
