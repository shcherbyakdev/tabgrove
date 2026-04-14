import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore, STORAGE_WARNING_BYTES } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"
import { chromeAdapter, restoreSession, signIn, signOut } from "../../lib/auth"
import { openUpgradeTab, openBillingPortal, refreshTier } from "../../lib/billing"
import { applyCachedThemeSync, applyTheme, subscribeSystemTheme } from "../../lib/theme"
import { ScreenshotContext } from "../../lib/screenshot-context"

// FOUC mitigation — see newtab/main.tsx
applyCachedThemeSync()

const store = createLaunchpadStore(chromeAdapter)

const Options = () => {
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
  const [ready, setReady] = useState(false)

  useEffect(() => {
    applyTheme(user.theme)
    if (user.theme !== "system") return
    return subscribeSystemTheme(() => applyTheme("system"))
  }, [user.theme])

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)
      await store.getState().refreshStorageUsage()
      store.getState().setView("settings")
      setReady(true)
    }
    init()
  }, [])

  const getScreenshot = useStore(store, (s) => s.getScreenshot)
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

const container = document.getElementById("root")!
const root = (container as any).__root ?? ((container as any).__root = createRoot(container))
root.render(<Options />)
