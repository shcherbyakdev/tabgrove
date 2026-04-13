import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"
import { chromeAdapter, restoreSession } from "../../lib/auth"
import { ChromeScreenshotStorage } from "@launchpad/storage-chrome"

const screenshotStorage = new ChromeScreenshotStorage()
const store = createLaunchpadStore(chromeAdapter, { screenshotStorage })

const Popup = () => {
  const spaces = useStore(store, (s) => s.spaces)
  const addItem = useStore(store, (s) => s.addItem)
  const addSpace = useStore(store, (s) => s.addSpace)
  const [ready, setReady] = useState(false)
  const [pendingCapture, setPendingCapture] = useState<{
    screenshotId: string
    url?: string
    title?: string
    favIconUrl?: string
  } | null>(null)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)

      // Check for pending capture from context menu
      const result = await chrome.storage.session.get(["pendingCapture"])
      if (result.pendingCapture) {
        setPendingCapture(result.pendingCapture as any)
        await chrome.storage.session.remove(["pendingCapture"])
      }

      setReady(true)
    }
    init()
  }, [])

  const handleAddSpace = async (input: { name: string; color: string; icon: string }) => {
    const before = new Set(store.getState().spaces.map((s) => s.id))
    await addSpace(input)
    const after = store.getState().spaces
    const newSpace = after.find((s) => !before.has(s.id))
    return newSpace?.id
  }

  if (!ready) return <div className="w-96 bg-bg p-5 text-center text-sm text-text-muted animate-pulse">Loading...</div>

  return <PopupForm spaces={spaces} onSave={addItem} onAddSpace={handleAddSpace} pendingCapture={pendingCapture} />
}

createRoot(document.getElementById("root")!).render(<Popup />)
