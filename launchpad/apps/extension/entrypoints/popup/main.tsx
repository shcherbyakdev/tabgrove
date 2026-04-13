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
    previewDataUrl?: string
    url?: string
    title?: string
    favIconUrl?: string
  } | null>(null)
  const [captureError, setCaptureError] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      await store.getState().hydrate()
      await restoreSession(store)

      // Check for pending capture from background (stored in chrome.storage.local)
      const pending = await chrome.storage.local.get([
        "__launchpad_pending",
        "__launchpad_pending_preview",
        "__launchpad_capture_error",
      ])
      if (pending.__launchpad_pending) {
        const capture = pending.__launchpad_pending as { screenshotId: string; url?: string; title?: string; favIconUrl?: string }
        setPendingCapture({
          ...capture,
          previewDataUrl: (pending.__launchpad_pending_preview as string) ?? undefined,
        })
        await chrome.storage.local.remove(["__launchpad_pending", "__launchpad_pending_preview"])
      }
      if (pending.__launchpad_capture_error) {
        setCaptureError(pending.__launchpad_capture_error as string)
        await chrome.storage.local.remove(["__launchpad_capture_error"])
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
        // Run OAuth in background (popup closes when auth window opens,
        // but the background service worker persists and completes the flow).
        chrome.runtime.sendMessage({ type: "SIGN_IN" })
        window.close()
      }}
      pendingCapture={pendingCapture}
      captureError={captureError}
      getScreenshot={getScreenshot}
    />
  )
}

createRoot(document.getElementById("root")!).render(<Popup />)
