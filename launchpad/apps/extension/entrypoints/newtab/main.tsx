import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { createLaunchpadStore } from "@launchpad/shared"
import { useStore } from "zustand"
import { TodayView } from "../../components/today-view"

const adapter = new ChromeStorageAdapter()
const store = createLaunchpadStore(adapter)

const NewTab = () => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const user = useStore(store, (s) => s.user)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const reorderItems = useStore(store, (s) => s.reorderItems)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    store.getState().hydrate().then(() => setReady(true))
    const unsub = adapter.onChanged(() => store.getState().hydrate())
    return unsub
  }, [])

  const handleOpen = (url: string) => chrome.tabs.create({ url })

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-gray-400">Loading...</div>

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-2xl px-4 py-8">
        <TodayView
          items={items}
          spaces={spaces}
          userName={user.name}
          onToggleComplete={toggleComplete}
          onOpen={handleOpen}
          onReorder={reorderItems}
        />
      </div>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
