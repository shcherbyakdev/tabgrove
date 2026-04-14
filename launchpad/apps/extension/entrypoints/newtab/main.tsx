import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore, STORAGE_WARNING_BYTES, SCREENSHOT_STORAGE_KEY_PREFIX } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"
import { chromeAdapter, restoreSession, signIn, signOut } from "../../lib/auth"
import { openUpgradeTab, openBillingPortal, refreshTier } from "../../lib/billing"
import { applyCachedThemeSync, applyTheme, subscribeSystemTheme } from "../../lib/theme"
import { ScreenshotContext } from "../../lib/screenshot-context"

// Apply last-known theme immediately (synchronously) to avoid a dark flash
// for users whose explicit preference is light. Will be superseded by the
// value from chrome.storage once the store hydrates.
applyCachedThemeSync()

const store = createLaunchpadStore(chromeAdapter)

const NewTab = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const activeView = useStore(store, (s) => s.activeView)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)
  const reorderItems = useStore(store, (s) => s.reorderItems)
  const addSpace = useStore(store, (s) => s.addSpace)
  const updateSpace = useStore(store, (s) => s.updateSpace)
  const deleteSpace = useStore(store, (s) => s.deleteSpace)
  const storageUsage = useStore(store, (s) => s.storageUsage)
  const authStatus = useStore(store, (s) => s.authStatus)
  const syncStatus = useStore(store, (s) => s.syncStatus)
  const lastSyncedAt = useStore(store, (s) => s.lastSyncedAt)
  const userEmail = useStore(store, (s) => s.userEmail)
  const userAvatar = useStore(store, (s) => s.userAvatar)
  const userTier = useStore(store, (s) => s.userTier)
  const searchFocusNonce = useStore(store, (s) => s.searchFocusNonce)
  const setUser = useStore(store, (s) => s.setUser)
  const clearCompleted = useStore(store, (s) => s.clearCompleted)
  const deleteItem = useStore(store, (s) => s.deleteItem)
  const updateItem = useStore(store, (s) => s.updateItem)
  const getScreenshot = useStore(store, (s) => s.getScreenshot)
  const [ready, setReady] = useState(false)

  // Apply theme reactively whenever user.theme changes
  useEffect(() => {
    applyTheme(user.theme)
    // When the OS preference flips under "system", re-apply so colorScheme
    // tracks even though the CSS media query already handles the token swap
    if (user.theme !== "system") return
    return subscribeSystemTheme(() => applyTheme("system"))
  }, [user.theme])

  useEffect(() => {
    const init = async () => {
      // Critical path: hydrate and show UI immediately
      await store.getState().hydrate()
      setReady(true)

      // Background tasks — non-blocking
      store.getState().archiveOldItems().catch((err) => console.error("[Launchpad] Archive failed:", err))
      store.getState().refreshStorageUsage().catch((err) => console.error("[Launchpad] Storage refresh failed:", err))
      restoreSession(store).catch(() => {
        store.getState().setAuthState({ authStatus: "signed_out" })
      })

      // One-time cleanup: remove legacy local screenshots
      chrome.storage.local.get(null).then((all) => {
        const legacyKeys = Object.keys(all).filter((k) => k.startsWith(SCREENSHOT_STORAGE_KEY_PREFIX))
        if (legacyKeys.length > 0) {
          chrome.storage.local.remove(legacyKeys)
          console.log(`[Launchpad] Cleaned up ${legacyKeys.length} legacy local screenshots`)
        }
      })
    }
    init()

    // Listen for cross-context sync signals (e.g., popup saved an item or created a space)
    const syncListener = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.__lp_sync_signal) {
        // Skip hydrate while auth is being restored — swapAdapter will hydrate from the
        // correct adapter (Supabase) when restoreSession completes. Hydrating here with the
        // still-active Chrome adapter would miss data written to Supabase by the popup.
        if (store.getState().authStatus === "restoring") return
        store.getState().hydrate()
      }
    }
    chrome.storage.local.onChanged.addListener(syncListener)

    // Global "/" shortcut — jump to Library with the search input focused.
    // Skipped while a form field has focus so it doesn't intercept typing.
    const isTypingContext = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true
      if (target.isContentEditable) return true
      return false
    }
    const searchShortcut = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingContext(e.target)) return
      e.preventDefault()
      const s = store.getState()
      s.setView("library")
      s.focusLibrarySearch()
    }
    window.addEventListener("keydown", searchShortcut)

    return () => {
      chrome.storage.local.onChanged.removeListener(syncListener)
      window.removeEventListener("keydown", searchShortcut)
    }
  }, [])

  const handleOpen = (url: string) => {
    if (/^https?:\/\//i.test(url)) chrome.tabs.create({ url })
  }
  const handleSignIn = () => signIn(store)
  const handleSignOut = () => signOut(store)
  const handleUpgrade = (interval: "monthly" | "yearly") => openUpgradeTab(interval, store)
  const handleManageBilling = () => openBillingPortal(store)
  const handleRefreshTier = () => refreshTier(store)

  if (!ready) return <div className="flex h-screen items-center justify-center bg-bg text-text-muted">Loading...</div>

  return (
    <ScreenshotContext.Provider value={getScreenshot}>
      <div className="flex h-screen flex-col overflow-hidden">
        {storageUsage.bytes !== undefined && storageUsage.bytes > STORAGE_WARNING_BYTES && (
          <div className="shrink-0 border-b border-warning-border bg-warning-subtle px-4 py-2 text-center font-mono text-xs text-warning">
            Storage is almost full ({Math.round(storageUsage.bytes / 1024)}KB / 100KB). Consider completing or deleting old items.
          </div>
        )}
        <div className="flex-1 min-h-0">
        <NewtabLayout
          store={store}
          items={items}
          spaces={spaces}
          userName={user.name}
          userTheme={user.theme}
          activeView={activeView}
          onViewChange={setView}
          onToggleComplete={toggleComplete}
          onOpen={handleOpen}
          onReorder={reorderItems}
          onClearCompleted={clearCompleted}
          onAddSpace={addSpace}
          onUpdateSpace={updateSpace}
          onDeleteSpace={deleteSpace}
          authStatus={authStatus}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          userEmail={userEmail}
          userAvatar={userAvatar}
          userTier={userTier}
          searchFocusNonce={searchFocusNonce}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSetUser={setUser}
          onDeleteItem={deleteItem}
          onUpdateItem={updateItem}
          onUpgrade={handleUpgrade}
          onManageBilling={handleManageBilling}
          onRefreshTier={handleRefreshTier}
        />
        </div>
      </div>
    </ScreenshotContext.Provider>
  )
}

// Store root on container to survive HMR module re-execution
const container = document.getElementById("root")!
const root = (container as any).__root ?? ((container as any).__root = createRoot(container))
root.render(<NewTab />)
