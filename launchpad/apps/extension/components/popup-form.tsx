import { useState, useEffect } from "react"
import type { ItemType, Space } from "@launchpad/shared"
import type { AddItemInput, AddSpaceInput } from "@launchpad/shared"
import { TypeSelector, DateSelector, SpaceSelector } from "@launchpad/ui"
import { Zap, Camera, Loader2 } from "lucide-react"
import { ScreenshotCrop } from "./screenshot-crop"

interface TabInfo {
  title: string
  url: string
  favIconUrl?: string
}

interface PopupFormProps {
  spaces: Space[]
  authStatus: "signed_out" | "signed_in" | "signing_in" | "error"
  onSave: (input: AddItemInput) => Promise<void>
  onAddSpace: (input: AddSpaceInput) => Promise<string | undefined>
  onSignIn?: () => void
  pendingCapture?: {
    screenshotId: string
    previewDataUrl?: string
    url?: string
    title?: string
    favIconUrl?: string
  } | null
  captureError?: string | null
  getScreenshot?: (id: string) => Promise<string | null>
}

export const PopupForm = ({
  spaces,
  authStatus,
  onSave,
  onAddSpace,
  onSignIn,
  pendingCapture,
  captureError,
  getScreenshot,
}: PopupFormProps) => {
  const [tab, setTab] = useState<TabInfo | null>(null)
  const [type, setType] = useState<ItemType>("link")
  const [title, setTitle] = useState(pendingCapture?.title ?? "")
  const [intent, setIntent] = useState("")
  const [spaceId, setSpaceId] = useState("")
  const [scheduledDate, setScheduledDate] = useState<string | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [screenshotId, setScreenshotId] = useState<string | null>(pendingCapture?.screenshotId ?? null)
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(pendingCapture?.previewDataUrl ?? null)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0]
      if (activeTab?.url && !activeTab.url.startsWith("chrome://") && !activeTab.url.startsWith("chrome-extension://")) {
        setTab({
          title: activeTab.title ?? "",
          url: activeTab.url,
          favIconUrl: activeTab.favIconUrl,
        })
        // Only pre-fill title from the current tab if there is no pending capture
        // (pendingCapture sets its own title in its own useEffect, which runs synchronously,
        // but chrome.tabs.query callback is async and fires later — it would overwrite it)
        if (!pendingCapture?.title) {
          setTitle(activeTab.title ?? "")
        }
        setType("link")
      } else {
        setType("task")
      }
    })
  }, [])

  useEffect(() => {
    const inbox = spaces.find((s) => s.isInbox)
    if (inbox && !spaceId) setSpaceId(inbox.id)
  }, [spaces, spaceId])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.close()
    }
    window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [])

  useEffect(() => {
    if (!pendingCapture?.screenshotId) return
    setScreenshotId(pendingCapture.screenshotId)
    // Use the data URL directly from session storage (no signed URL needed in popup)
    if (pendingCapture.previewDataUrl) {
      setScreenshotPreview(pendingCapture.previewDataUrl)
    }
    if (pendingCapture.title) setTitle(pendingCapture.title)
  }, [pendingCapture])

  const [capturing, setCapturing] = useState(false)
  const [captureErrorLocal, setCaptureErrorLocal] = useState<string | null>(captureError ?? null)
  // Raw capture data URL — kept in memory for crop, uploaded on Save
  const [captureDataUrl, setCaptureDataUrl] = useState<string | null>(screenshotPreview)

  const handleCapture = async () => {
    setCapturing(true)
    setCaptureErrorLocal(null)
    try {
      // Capture only — don't upload yet (user may crop first)
      const response = await chrome.runtime.sendMessage({ type: "CAPTURE_ONLY" })
      if (response?.ok) {
        setCaptureDataUrl(response.dataUrl)
        setScreenshotPreview(response.dataUrl)
        setScreenshotId(null) // will be set after upload on Save
      } else {
        setCaptureErrorLocal(response?.error ?? "Capture failed")
      }
    } catch (err) {
      setCaptureErrorLocal((err as Error).message)
    } finally {
      setCapturing(false)
    }
  }

  const handleCrop = (croppedDataUrl: string) => {
    setCaptureDataUrl(croppedDataUrl)
    setScreenshotPreview(croppedDataUrl)
  }

  const handleRemoveScreenshot = () => {
    setScreenshotId(null)
    setScreenshotPreview(null)
    setCaptureDataUrl(null)
  }

  const handleSubmit = async () => {
    if (!title.trim() || !spaceId) return
    setSaving(true)

    // Upload screenshot on save (user may have cropped it)
    let finalScreenshotId = screenshotId
    if (captureDataUrl && !screenshotId) {
      try {
        const uploadResponse = await chrome.runtime.sendMessage({
          type: "UPLOAD_SCREENSHOT",
          dataUrl: captureDataUrl,
        })
        if (uploadResponse?.ok) {
          finalScreenshotId = uploadResponse.screenshotId
        }
      } catch {
        // Screenshot upload failed — save item without it
      }
    }

    await onSave({
      type,
      title: title.trim(),
      spaceId,
      url: type === "link" ? tab?.url : undefined,
      favicon: type === "link" ? tab?.favIconUrl : undefined,
      intent: intent.trim() || undefined,
      scheduledDate,
      screenshotId: finalScreenshotId ?? undefined,
    })
    window.close()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="w-96 space-y-3 bg-bg p-5" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-subtle">
          <Zap size={14} className="text-accent" />
        </div>
        <h1 className="font-display text-sm font-semibold text-text">Launchpad</h1>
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

      {/* Screenshot capture — requires sign-in */}
      {authStatus === "signed_in" ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCapture}
            disabled={capturing}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-text-muted transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-40"
          >
            {capturing ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            {capturing ? "Capturing..." : "Screenshot"}
          </button>
          {/* Remove button only when there's a captured image but no crop UI */}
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
      {captureErrorLocal && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
          {captureErrorLocal === "limit_reached" && "Free screenshot limit reached."}
          {captureErrorLocal === "auth_required" && "Sign in required to capture screenshots."}
          {captureErrorLocal !== "limit_reached" && captureErrorLocal !== "auth_required" && captureErrorLocal}
        </div>
      )}
      {screenshotPreview && (
        <ScreenshotCrop
          dataUrl={screenshotPreview}
          onCrop={handleCrop}
          onRemove={handleRemoveScreenshot}
        />
      )}

      {spaces.length > 0 && (
        <SpaceSelector spaces={spaces} value={spaceId} onChange={setSpaceId} onCreateSpace={onAddSpace} />
      )}

      <DateSelector value={scheduledDate} onChange={setScheduledDate} />

      <button
        onClick={handleSubmit}
        disabled={!title.trim() || !spaceId || saving}
        className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  )
}
