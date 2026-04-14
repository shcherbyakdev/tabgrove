import "../../styles/globals.css"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { createLaunchpadStore } from "@launchpad/shared"
import { PopupForm } from "../../components/popup-form"
import { useStore } from "zustand"
import { chromeAdapter, restoreSession } from "../../lib/auth"
import { openUpgradeTab } from "../../lib/billing"
import { applyCachedThemeSync, applyTheme, subscribeSystemTheme } from "../../lib/theme"

// FOUC mitigation — see newtab/main.tsx
applyCachedThemeSync()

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
  const userTheme = useStore(store, (s) => s.user.theme)

  useEffect(() => {
    applyTheme(userTheme)
    if (userTheme !== "system") return
    return subscribeSystemTheme(() => applyTheme("system"))
  }, [userTheme])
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

      // Restore previously accumulated screenshots — clear after read so they don't
      // leak across popup opens if the user never completes the save path
      const accumulated = (stored[ACCUMULATED_KEY] as { id: string; dataUrl: string; uploaded: boolean }[]) ?? []
      if (accumulated.length > 0) {
        chrome.storage.local.remove([ACCUMULATED_KEY])
      }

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

  // Single source for the cross-context sync signal — every popup mutation
  // must flow through `withSyncSignal` so the newtab re-hydrates. If we add
  // more popup mutations (deleteItem, toggleComplete, etc.) they should be
  // wrapped here too rather than signaling ad-hoc at call sites.
  const signalSync = () => {
    chrome.storage.local.set({ __lp_sync_signal: Date.now() })
  }

  const handleAddItem = async (input: Parameters<typeof addItem>[0]) => {
    const result = await addItem(input)
    if (result.ok) signalSync()
    return result
  }

  const handleAddSpace = async (input: { name: string; color: string; icon: string }) => {
    const before = new Set(store.getState().spaces.map((s) => s.id))
    await addSpace(input)
    const after = store.getState().spaces
    const newSpace = after.find((s) => !before.has(s.id))
    if (newSpace) signalSync()
    return newSpace?.id
  }

  if (!ready) return <div className="w-96 bg-bg p-5 text-center text-sm text-text-muted animate-pulse">Loading...</div>

  return (
    <PopupForm
      spaces={spaces}
      authStatus={authStatus}
      userTier={userTier}
      onSave={handleAddItem}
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
