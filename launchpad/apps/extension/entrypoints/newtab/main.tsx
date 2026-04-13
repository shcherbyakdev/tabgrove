import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore, STORAGE_WARNING_BYTES } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"
import { chromeAdapter, restoreSession, signIn, signOut } from "../../lib/auth"
import { ChromeScreenshotStorage } from "@launchpad/storage-chrome"

const screenshotStorage = new ChromeScreenshotStorage()
const store = createLaunchpadStore(chromeAdapter, { screenshotStorage })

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
  const setUser = useStore(store, (s) => s.setUser)
  const clearCompleted = useStore(store, (s) => s.clearCompleted)
  const deleteItem = useStore(store, (s) => s.deleteItem)
  const updateItem = useStore(store, (s) => s.updateItem)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await store.getState().archiveOldItems()
      await store.getState().refreshStorageUsage()
      // Clean up orphaned screenshots (fire-and-forget)
      const items = store.getState().items
      const activeScreenshotIds = new Set(
        items.map((i) => i.screenshotId).filter(Boolean) as string[]
      )
      screenshotStorage.removeOrphans(activeScreenshotIds).then((count) => {
        if (count > 0) console.log(`[Launchpad] Cleaned up ${count} orphaned screenshots`)
      })
      await restoreSession(store)
      setReady(true)
    }
    init()
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })
  const handleSignIn = () => signIn(store)
  const handleSignOut = () => signOut(store)

  if (!ready) return <div className="flex min-h-screen items-center justify-center bg-bg text-text-muted">Loading...</div>

  return (
    <>
      {storageUsage.bytes !== undefined && storageUsage.bytes > STORAGE_WARNING_BYTES && (
        <div className="border-b border-warning-border bg-warning-subtle px-4 py-2 text-center font-mono text-xs text-warning">
          Storage is almost full ({Math.round(storageUsage.bytes / 1024)}KB / 100KB). Consider completing or deleting old items.
        </div>
      )}
      <NewtabLayout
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
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSetUser={setUser}
        onDeleteItem={deleteItem}
        onUpdateItem={updateItem}
      />
    </>
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
