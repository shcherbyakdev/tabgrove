import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"
import { chromeAdapter, restoreSession } from "../../lib/auth"
import { openUpgradeTab } from "../../lib/billing"

const store = createLaunchpadStore(chromeAdapter)

const PENDING_KEY = "__lp_screenshot"
const PENDING_IMG_KEY = "__lp_screenshot_img"
const PENDING_ERR_KEY = "__lp_screenshot_err"
const ACCUMULATED_KEY = "__lp_pending_screenshots"
const FORM_STATE_KEY = "__lp_pending_form_state"

interface PersistedFormState {
  title?: string
  type?: "link" | "task" | "note"
  intent?: string
  spaceId?: string
  scheduledDate?: string
}

const Popup = () => {
  const spaces = useStore(store, (s) => s.spaces)
  const addItem = useStore(store, (s) => s.addItem)
  const addSpace = useStore(store, (s) => s.addSpace)
  const authStatus = useStore(store, (s) => s.authStatus)
  const userTier = useStore(store, (s) => s.userTier)
  const [ready, setReady] = useState(false)
  const [initialScreenshots, setInitialScreenshots] = useState<
    { id: string; dataUrl: string; uploaded: boolean }[]
  >([])
  const [initialFormState, setInitialFormState] = useState<PersistedFormState | null>(null)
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
      // 1. Read accumulated screenshots + new pending capture + persisted form state (fast, local storage)
      const stored = await chrome.storage.local.get([PENDING_KEY, PENDING_IMG_KEY, PENDING_ERR_KEY, ACCUMULATED_KEY, FORM_STATE_KEY])

      // Restore persisted form state if user bounced through a screenshot flow
      const persistedState = stored[FORM_STATE_KEY] as PersistedFormState | undefined
      if (persistedState) {
        setInitialFormState(persistedState)
        chrome.storage.local.remove([FORM_STATE_KEY])
      }

      // Restore previously accumulated screenshots
      const accumulated = (stored[ACCUMULATED_KEY] as { id: string; dataUrl: string; uploaded: boolean }[]) ?? []

      // Read new single pending capture and append to accumulated
      if (stored[PENDING_KEY]) {
        const meta = stored[PENDING_KEY] as { screenshotId: string; url?: string; title?: string; favIconUrl?: string }
        const dataUrl = (stored[PENDING_IMG_KEY] as string) ?? undefined
        if (dataUrl) {
          accumulated.push({
            id: meta.screenshotId ?? crypto.randomUUID(),
            dataUrl,
            uploaded: !!meta.screenshotId,
          })
        }
        setPendingCapture(meta) // still pass for title extraction
        chrome.storage.local.remove([PENDING_KEY, PENDING_IMG_KEY])
      }

      setInitialScreenshots(accumulated)

      if (stored[PENDING_ERR_KEY]) {
        setCaptureError(stored[PENDING_ERR_KEY] as string)
        chrome.storage.local.remove([PENDING_ERR_KEY])
      }

      // 2. Then do slow operations (hydrate, auth)
      await store.getState().hydrate()
      await restoreSession(store)

      setReady(true)
    }
    init()
  }, [])

  const handleAddSpace = async (input: { name: string; color: string; icon: string }) => {
    const before = new Set(store.getState().spaces.map((s) => s.id))
    await addSpace(input)
    const after = store.getState().spaces
    const newSpace = after.find((s) => !before.has(s.id))
    // Signal other contexts (newtab) to re-hydrate — space creation
    // happens independently of item save, so we need to notify separately
    chrome.storage.local.set({ __lp_sync_signal: Date.now() })
    return newSpace?.id
  }

  if (!ready) return <div className="w-96 bg-bg p-5 text-center text-sm text-text-muted animate-pulse">Loading...</div>

  return (
    <PopupForm
      spaces={spaces}
      authStatus={authStatus}
      userTier={userTier}
      onSave={addItem}
      onAddSpace={handleAddSpace}
      onSignIn={() => {
        chrome.runtime.sendMessage({ type: "SIGN_IN" })
        window.close()
      }}
      onUpgrade={(interval) => openUpgradeTab(interval, store)}
      pendingCapture={pendingCapture}
      captureError={captureError}
      initialScreenshots={initialScreenshots}
      initialFormState={initialFormState}
    />
  )
}

createRoot(document.getElementById("root")!).render(<Popup />)
