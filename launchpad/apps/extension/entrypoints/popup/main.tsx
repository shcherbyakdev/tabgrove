import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { createLaunchpadStore } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"

const adapter = new ChromeStorageAdapter()
const store = createLaunchpadStore(adapter)

const Popup = () => {
  const spaces = useStore(store, (s) => s.spaces)
  const addItem = useStore(store, (s) => s.addItem)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    store.getState().hydrate().then(() => setReady(true))
  }, [])

  if (!ready) return <div className="w-96 bg-bg p-5 text-center text-sm text-text-muted animate-pulse">Loading...</div>

  return <PopupForm spaces={spaces} onSave={addItem} />
}

createRoot(document.getElementById("root")!).render(<Popup />)
