import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { createLaunchpadStore } from "@launchpad/shared"
import { useStore } from "zustand"
import { NewtabLayout } from "../../components/newtab-layout"

const adapter = new ChromeStorageAdapter()
const store = createLaunchpadStore(adapter)

const NewTab = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const activeView = useStore(store, (s) => s.activeView)
  const selectedSpaceId = useStore(store, (s) => s.selectedSpaceId)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)
  const setSelectedSpace = useStore(store, (s) => s.setSelectedSpace)
  const reorderItems = useStore(store, (s) => s.reorderItems)
  const addSpace = useStore(store, (s) => s.addSpace)
  const updateSpace = useStore(store, (s) => s.updateSpace)
  const deleteSpace = useStore(store, (s) => s.deleteSpace)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    store.getState().hydrate().then(() => setReady(true))
    const unsub = adapter.onChanged(() => store.getState().hydrate())
    return unsub
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-gray-400">Loading...</div>

  return (
    <NewtabLayout
      items={items}
      spaces={spaces}
      userName={user.name}
      activeView={activeView}
      selectedSpaceId={selectedSpaceId}
      onViewChange={setView}
      onSelectSpace={setSelectedSpace}
      onToggleComplete={toggleComplete}
      onOpen={handleOpen}
      onReorder={reorderItems}
      onAddSpace={addSpace}
      onUpdateSpace={updateSpace}
      onDeleteSpace={deleteSpace}
    />
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
