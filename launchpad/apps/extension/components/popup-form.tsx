import { useState, useEffect, useCallback, useRef } from "react"
import type { ItemType, Space, AuthStatus } from "@launchpad/shared"
import type { AddItemInput, AddSpaceInput } from "@launchpad/shared"
import { TypeSelector, DateSelector, SpaceSelector } from "@launchpad/ui"
import type { SpaceSelectorHandle } from "@launchpad/ui"
import { Zap, Camera, X, Plus, Sparkles } from "lucide-react"
import { SCREENSHOT_MAX_WIDTH, SCREENSHOT_JPEG_QUALITY } from "@launchpad/shared"
import { ScreenshotPreviewModal } from "./screenshot-preview-modal"
import { UpgradePrompt } from "./upgrade-prompt"

const MAX_SCREENSHOTS_PER_ITEM = 5
const ACCUMULATED_KEY = "__lp_pending_screenshots"
const FORM_STATE_KEY = "__lp_pending_form_state"

interface PersistedFormState {
  title?: string
  type?: ItemType
  intent?: string
  spaceId?: string
  scheduledDate?: string
}

interface TabInfo {
  title: string
  url: string
  favIconUrl?: string
}

interface ScreenshotEntry {
  id: string       // crypto.randomUUID() — local placeholder until uploaded
  dataUrl: string
  uploaded: boolean // true if already has a real screenshotId from Supabase
}

interface PopupFormProps {
  spaces: Space[]
  authStatus: AuthStatus
  userTier: "free" | "paid"
  onSave: (input: AddItemInput) => Promise<{ ok: boolean; reason?: string }>
  onAddSpace: (input: AddSpaceInput) => Promise<string | undefined>
  onSignIn?: () => void
  onUpgrade?: (interval: "monthly" | "yearly") => void
  pendingCapture?: {
    screenshotId: string
    previewDataUrl?: string
    url?: string
    title?: string
    favIconUrl?: string
  } | null
  captureError?: string | null
  initialScreenshots?: { id: string; dataUrl: string; uploaded: boolean }[]
  initialFormState?: PersistedFormState | null
}

const compressImage = (dataUrl: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement("canvas")
      const scale = Math.min(1, SCREENSHOT_MAX_WIDTH / img.width)
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      const ctx = canvas.getContext("2d")
      if (!ctx) { reject(new Error("Canvas not supported")); return }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL("image/jpeg", SCREENSHOT_JPEG_QUALITY))
    }
    img.onerror = () => reject(new Error("Failed to load image"))
    img.src = dataUrl
  })

export const PopupForm = ({
  spaces,
  authStatus,
  userTier,
  onSave,
  onAddSpace,
  onSignIn,
  onUpgrade,
  pendingCapture,
  captureError,
  initialScreenshots,
  initialFormState,
}: PopupFormProps) => {
  const [tab, setTab] = useState<TabInfo | null>(null)
  const [type, setType] = useState<ItemType>(initialFormState?.type ?? "link")
  const [title, setTitle] = useState(initialFormState?.title ?? pendingCapture?.title ?? "")
  const [intent, setIntent] = useState(initialFormState?.intent ?? "")
  const [spaceId, setSpaceId] = useState(initialFormState?.spaceId ?? "")
  const [scheduledDate, setScheduledDate] = useState<string | undefined>(initialFormState?.scheduledDate)
  const [saving, setSaving] = useState(false)
  const [screenshots, setScreenshots] = useState<ScreenshotEntry[]>(initialScreenshots ?? [])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [showUpgrade, setShowUpgrade] = useState<"item_limit" | null>(null)
  const spaceSelectorRef = useRef<SpaceSelectorHandle>(null)

  const canAddMore = screenshots.length < MAX_SCREENSHOTS_PER_ITEM

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0]
      if (activeTab?.url && !activeTab.url.startsWith("chrome://") && !activeTab.url.startsWith("chrome-extension://")) {
        setTab({
          title: activeTab.title ?? "",
          url: activeTab.url,
          favIconUrl: activeTab.favIconUrl,
        })
        // Only seed title from active tab if we don't already have persisted/pending state
        if (!initialFormState?.title && !pendingCapture?.title) {
          setTitle(activeTab.title ?? "")
        }
        if (!initialFormState?.type) setType("link")
      } else if (!initialFormState?.type) {
        setType("task")
      }
    })
  }, [])

  useEffect(() => {
    if (spaceId) {
      // If persisted spaceId doesn't exist in current spaces, fall back to Inbox
      const exists = spaces.some((s) => s.id === spaceId)
      if (!exists) {
        const inbox = spaces.find((s) => s.isInbox)
        if (inbox) setSpaceId(inbox.id)
      }
      return
    }
    const inbox = spaces.find((s) => s.isInbox)
    if (inbox) setSpaceId(inbox.id)
  }, [spaces, spaceId])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      // Don't close popup if gallery modal is open (it handles its own Escape)
      if (previewIndex !== null) return
      if (e.key === "Escape") window.close()
    }
    window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [previewIndex])

  // Set title from pending capture (screenshot already merged in popup/main.tsx)
  useEffect(() => {
    if (pendingCapture?.title) setTitle(pendingCapture.title)
  }, [pendingCapture])

  // Clipboard paste handler
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!canAddMore) return
      const items = e.clipboardData?.items
      if (!items) return

      for (const item of items) {
        if (!item.type.startsWith("image/")) continue
        e.preventDefault()
        const file = item.getAsFile()
        if (!file) continue

        const reader = new FileReader()
        reader.onload = async () => {
          try {
            const compressed = await compressImage(reader.result as string)
            setScreenshots((prev) => {
              if (prev.length >= MAX_SCREENSHOTS_PER_ITEM) return prev
              return [...prev, { id: crypto.randomUUID(), dataUrl: compressed, uploaded: false }]
            })
          } catch {
            // Compression failed — ignore
          }
        }
        reader.readAsDataURL(file)
        break // Only handle first image
      }
    }
    document.addEventListener("paste", handlePaste)
    return () => document.removeEventListener("paste", handlePaste)
  }, [canAddMore])

  const [captureErrorLocal, setCaptureErrorLocal] = useState<string | null>(captureError ?? null)

  const handleCapture = async () => {
    if (!canAddMore) return
    setCaptureErrorLocal(null)
    try {
      const response = await chrome.runtime.sendMessage({ type: "START_SCREENSHOT_SELECTION" })
      if (response?.error) {
        setCaptureErrorLocal(response.error)
        return
      }
      // Persist form state + accumulated screenshots before closing so they survive popup reopen
      const persistedState: PersistedFormState = {
        title: title || undefined,
        type,
        intent: intent || undefined,
        spaceId: spaceId || undefined,
        scheduledDate,
      }
      const payload: Record<string, unknown> = { [FORM_STATE_KEY]: persistedState }
      if (screenshots.length > 0) {
        payload[ACCUMULATED_KEY] = screenshots
      }
      await chrome.storage.local.set(payload)
      window.close()
    } catch (err) {
      setCaptureErrorLocal((err as Error).message)
    }
  }

  const handleRemoveScreenshot = (index: number) => {
    setScreenshots((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async () => {
    if (!title.trim()) return
    setSaving(true)
    setUploadError(null)

    // Auto-commit any pending inline space creation (user typed a name but didn't click ✓)
    let effectiveSpaceId = spaceId
    try {
      const committedId = await spaceSelectorRef.current?.commitPending()
      if (committedId) effectiveSpaceId = committedId
    } catch (err) {
      console.error("[Launchpad] Failed to auto-commit pending space:", err)
    }

    if (!effectiveSpaceId) {
      setSaving(false)
      return
    }

    // Upload all un-uploaded screenshots
    const uploadedIds: string[] = []
    let failedCount = 0
    for (const ss of screenshots) {
      if (ss.uploaded) {
        uploadedIds.push(ss.id)
        continue
      }
      try {
        const response = await chrome.runtime.sendMessage({
          type: "UPLOAD_SCREENSHOT",
          dataUrl: ss.dataUrl,
        })
        if (response?.ok) {
          uploadedIds.push(response.screenshotId)
        } else {
          failedCount++
        }
      } catch {
        failedCount++
      }
    }

    // Save item with whatever screenshots succeeded
    const result = await onSave({
      type,
      title: title.trim(),
      spaceId: effectiveSpaceId,
      url: type === "link" ? tab?.url : undefined,
      favicon: type === "link" ? tab?.favIconUrl : undefined,
      intent: intent.trim() || undefined,
      scheduledDate,
      screenshotIds: uploadedIds.length > 0 ? uploadedIds : undefined,
    })

    if (!result.ok && result.reason === "item_limit") {
      // Clear persisted state too — user hit a hard wall, reopening should be a clean slate
      chrome.storage.local.remove([ACCUMULATED_KEY, FORM_STATE_KEY])
      setSaving(false)
      setShowUpgrade("item_limit")
      return
    }

    // Clear persisted form state + accumulated screenshots from storage
    chrome.storage.local.remove([ACCUMULATED_KEY, FORM_STATE_KEY])
    // Cross-context sync signal is emitted centrally by popup/main.tsx's
    // handleAddItem wrapper, so nothing to do here.

    if (failedCount > 0) {
      // Don't close — show error so user knows some screenshots failed
      setSaving(false)
      setUploadError(`${failedCount} screenshot${failedCount > 1 ? "s" : ""} failed to upload. Item saved with ${uploadedIds.length} screenshot${uploadedIds.length !== 1 ? "s" : ""}.`)
      // Remove failed screenshots from state (uploaded ones are already saved)
      setScreenshots((prev) => prev.filter((ss) => ss.uploaded || uploadedIds.includes(ss.id)))
      return
    }
    window.close()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Cmd/Ctrl+Enter submits from any field (including the intent textarea
    // where plain Enter inserts a newline)
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSubmit()
      return
    }
    // Plain Enter submits from single-line inputs (not textarea)
    if (e.key === "Enter" && !e.shiftKey && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const screenshotCountLabel = screenshots.length >= 4
    ? `${screenshots.length} of ${MAX_SCREENSHOTS_PER_ITEM}`
    : screenshots.length > 0
      ? `${screenshots.length} screenshot${screenshots.length > 1 ? "s" : ""}`
      : null

  return (
    <div className="w-96 space-y-3 bg-bg p-5" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-subtle">
          <Zap size={14} className="text-accent" />
        </div>
        <h1 className="font-display text-sm font-semibold text-text">Launchpad</h1>
        <div className="flex-1" />
        {authStatus === "signed_in" && userTier === "paid" && (
          <span
            className="flex items-center gap-1 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-400"
            title="You're on the Pro plan"
          >
            <Sparkles size={10} />
            Pro
          </span>
        )}
        {authStatus === "signed_in" && userTier === "free" && (
          <button
            type="button"
            onClick={() => onUpgrade?.("yearly")}
            className="flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-2 py-0.5 text-[10px] font-semibold text-white transition-shadow hover:shadow-md hover:shadow-indigo-500/30"
          >
            <Sparkles size={10} />
            Go Pro
          </button>
        )}
      </div>

      <TypeSelector value={type} onChange={setType} />

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={type === "note" ? "Quick note..." : "Title"}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        autoFocus={type !== "link"}
      />

      {type === "link" && tab?.url && (
        <div className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2">
          {tab.favIconUrl && <img src={tab.favIconUrl} alt="" className="h-3.5 w-3.5 rounded-sm" />}
          <span className="truncate font-mono text-xs text-text-muted">{new URL(tab.url).hostname}</span>
        </div>
      )}

      <textarea
        value={intent}
        onChange={(e) => setIntent(e.target.value)}
        placeholder="What's this for? (optional)"
        rows={2}
        className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        autoFocus={type === "link"}
      />

      {/* Screenshot capture */}
      {authStatus === "signed_in" ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {canAddMore && (
              <button
                type="button"
                onClick={handleCapture}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-text-muted transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                <Camera size={14} />
                Screenshot
              </button>
            )}
            {screenshotCountLabel && (
              <span className="text-xs text-text-muted">{screenshotCountLabel}</span>
            )}
          </div>

          {/* Thumbnail row */}
          {screenshots.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {screenshots.map((ss, index) => (
                <div
                  key={ss.id}
                  className="group relative h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border"
                  onClick={() => setPreviewIndex(index)}
                >
                  <img
                    src={ss.dataUrl}
                    alt={`Screenshot ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRemoveScreenshot(index)
                    }}
                    className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                    aria-label={`Remove screenshot ${index + 1}`}
                  >
                    <X size={8} />
                  </button>
                </div>
              ))}
              {canAddMore && (
                <button
                  type="button"
                  onClick={handleCapture}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-border text-text-muted transition-colors hover:border-accent hover:text-accent"
                  aria-label="Add screenshot"
                >
                  <Plus size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-1.5 text-xs text-text-muted transition-colors duration-150 hover:border-accent hover:text-accent"
        >
          <Camera size={14} />
          Sign in to capture screenshots
        </button>
      )}
      {captureErrorLocal === "limit_reached" && (
        <UpgradePrompt
          reason="screenshot_limit"
          isSignedIn={authStatus === "signed_in"}
          onUpgrade={(interval) => onUpgrade?.(interval)}
          onSignIn={() => onSignIn?.()}
        />
      )}
      {captureErrorLocal && captureErrorLocal !== "limit_reached" && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {captureErrorLocal === "auth_required" && "Sign in required to capture screenshots."}
          {captureErrorLocal !== "auth_required" && captureErrorLocal}
        </div>
      )}
      {showUpgrade && (
        <UpgradePrompt
          reason={showUpgrade}
          isSignedIn={authStatus === "signed_in"}
          onUpgrade={(interval) => onUpgrade?.(interval)}
          onSignIn={() => onSignIn?.()}
        />
      )}
      {uploadError && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {uploadError}
        </div>
      )}

      {spaces.length > 0 && (
        <SpaceSelector ref={spaceSelectorRef} spaces={spaces} value={spaceId} onChange={setSpaceId} onCreateSpace={onAddSpace} />
      )}

      <DateSelector value={scheduledDate} onChange={setScheduledDate} />

      <button
        onClick={handleSubmit}
        disabled={!title.trim() || !spaceId || saving}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-40"
      >
        <span>{saving ? "Saving..." : "Save"}</span>
        {!saving && (
          <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/80">
            {navigator.platform.startsWith("Mac") ? "⌘↵" : "Ctrl+↵"}
          </kbd>
        )}
      </button>

      {/* Gallery preview modal */}
      {previewIndex !== null && screenshots.length > 0 && (
        <ScreenshotPreviewModal
          dataUrls={screenshots.map((ss) => ss.dataUrl)}
          initialIndex={previewIndex}
          onClose={() => setPreviewIndex(null)}
          onDelete={(index) => {
            handleRemoveScreenshot(index)
            if (screenshots.length <= 1) {
              setPreviewIndex(null)
            }
          }}
        />
      )}
    </div>
  )
}
