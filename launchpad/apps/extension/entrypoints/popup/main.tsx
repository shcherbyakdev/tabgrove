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
  const addSpace = useStore(store, (s) => s.addSpace)
  const authStatus = useStore(store, (s) => s.authStatus)
  const getScreenshot = useStore(store, (s) => s.getScreenshot)
  const [ready, setReady] = useState(false)
  const [pendingCapture, setPendingCapture] = useState<{
    screenshotId: string
    url?: string
    title?: string
    favIconUrl?: string
  } | null>(null)
  const [captureError, setCaptureError] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)

      // Check for pending capture from context menu or background
      const result = await chrome.storage.session.get(["pendingCapture", "captureError"])
      if (result.pendingCapture) {
        setPendingCapture(result.pendingCapture as any)
        await chrome.storage.session.remove(["pendingCapture"])
      }
      if (result.captureError) {
        setCaptureError(result.captureError as string)
        await chrome.storage.session.remove(["captureError"])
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

  return (
    <PopupForm
      spaces={spaces}
      authStatus={authStatus}
      onSave={addItem}
      onAddSpace={handleAddSpace}
      onSignIn={() => {
        // Can't run OAuth from popup (it closes when auth window opens).
        // Open newtab where sign-in works, then user can retry from popup.
        chrome.tabs.create({ url: chrome.runtime.getURL("/newtab.html") })
        window.close()
      }}
      pendingCapture={pendingCapture}
      captureError={captureError}
      getScreenshot={getScreenshot}
    />
  )
}

createRoot(document.getElementById("root")!).render(<Popup />)
