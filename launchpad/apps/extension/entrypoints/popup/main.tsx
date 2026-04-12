import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"
import { chromeAdapter, restoreSession } from "../../lib/auth"

const store = createLaunchpadStore(chromeAdapter)

const Popup = () => {
  const spaces = useStore(store, (s) => s.spaces)
  const addItem = useStore(store, (s) => s.addItem)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)
      setReady(true)
    }
    init()
  }, [])

  if (!ready) return <div className="w-96 bg-bg p-5 text-center text-sm text-text-muted animate-pulse">Loading...</div>

  return <PopupForm spaces={spaces} onSave={addItem} />
}

createRoot(document.getElementById("root")!).render(<Popup />)
