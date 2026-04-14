import { useState, useEffect } from "react"
import type { AuthStatus, SyncStatus } from "@launchpad/shared"
import { Settings as SettingsIcon, LogOut, User, Palette, Database, Info, CreditCard, RefreshCw, Keyboard, Sun, Moon, Monitor } from "lucide-react"

const THEME_OPTIONS = [
  {
    value: "light" as const,
    label: "Light",
    Icon: Sun,
    preview: { bg: "#ffffff", accent: "#818CF8", text: "#1f2937" },
  },
  {
    value: "dark" as const,
    label: "Dark",
    Icon: Moon,
    preview: { bg: "#09090B", accent: "#818CF8", text: "#FAFAFA" },
  },
  {
    value: "system" as const,
    label: "System",
    Icon: Monitor,
    preview: {
      bg: "linear-gradient(135deg, #ffffff 50%, #09090B 50%)",
      accent: "#818CF8",
      text: "#71717a",
    },
  },
]

const isMac = typeof navigator !== "undefined" && navigator.platform.startsWith("Mac")
const modKey = isMac ? "⌘" : "Ctrl"

const KEYBOARD_SHORTCUTS: { keys: string[]; description: string }[] = [
  { keys: [modKey, "Shift", "S"], description: "Open popup from any page" },
  { keys: ["/"], description: "Search library (from the newtab)" },
  { keys: ["Enter"], description: "Save item (in title/URL field)" },
  { keys: [modKey, "↵"], description: "Save item from any field" },
  { keys: ["Esc"], description: "Close popup" },
  { keys: ["Tab"], description: "Move between fields" },
]

const isValidAvatarUrl = (url?: string): boolean => {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" &&
      (parsed.hostname.endsWith(".googleusercontent.com") || parsed.hostname.endsWith(".google.com"))
  } catch {
    return false
  }
}

interface SettingsViewProps {
  userName?: string
  userTheme: "light" | "dark" | "system"
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncedAt?: number
  userEmail?: string
  userAvatar?: string
  userTier: "free" | "paid"
  itemCount: number
  onSignIn: () => void
  onSignOut: () => void
  onSetUser: (updates: { name?: string; theme?: "light" | "dark" | "system" }) => void
  onUpgrade: (interval: "monthly" | "yearly") => void
  onManageBilling: () => void
  onRefreshTier: () => void
}

const SyncStatusBadge = ({ status }: { status: SyncStatus }) => {
  // Use semantic tokens so colors stay legible in both light and dark themes
  const config = {
    idle: { label: "Synced", className: "text-success" },
    syncing: { label: "Syncing...", className: "text-accent animate-pulse" },
    offline: { label: "Offline — changes will sync later", className: "text-warning" },
    error: { label: "Sync error", className: "text-danger" },
  }
  const { label, className } = config[status]
  return <span className={`text-xs font-mono ${className}`}>{label}</span>
}

export const SettingsView = ({
  userName,
  userTheme,
  authStatus,
  syncStatus,
  lastSyncedAt,
  userEmail,
  userAvatar,
  userTier,
  itemCount,
  onSignIn,
  onSignOut,
  onSetUser,
  onUpgrade,
  onManageBilling,
  onRefreshTier,
}: SettingsViewProps) => {
  const [localName, setLocalName] = useState(userName ?? "")

  useEffect(() => {
    setLocalName(userName ?? "")
  }, [userName])

  useEffect(() => {
    const timer = setTimeout(() => {
      const newName = localName || undefined
      if (newName !== userName) {
        onSetUser({ name: newName })
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [localName])

  return (
    <div>
      <div className="mb-8 flex items-center gap-3">
        <SettingsIcon size={24} className="text-text-muted" />
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Settings</h1>
      </div>

      <div className="space-y-6">
        {/* Account Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <User size={14} />
            Account
          </h2>

          {authStatus === "signed_in" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {isValidAvatarUrl(userAvatar) ? (
                  <img src={userAvatar} alt="" className="h-10 w-10 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-subtle text-accent text-sm font-medium">
                    {userEmail?.charAt(0).toUpperCase() ?? "?"}
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-text">{userEmail}</p>
                  <SyncStatusBadge status={syncStatus} />
                </div>
              </div>
              <button
                onClick={onSignOut}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-elevated hover:text-text-secondary"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary">
                Sign in with Google to sync your data across devices.
              </p>
              <button
                onClick={onSignIn}
                disabled={authStatus === "signing_in"}
                className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-50"
              >
                {authStatus === "signing_in" ? "Signing in..." : "Sign in with Google"}
              </button>
              {authStatus === "error" && (
                <p className="text-xs text-red-400">Sign-in failed. Please try again.</p>
              )}
            </div>
          )}
        </section>

        {/* Plan & Billing */}
        {authStatus === "signed_in" && (
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
              <CreditCard size={14} />
              Plan & Billing
              {import.meta.env.MODE !== "production" &&
                import.meta.env.VITE_DEV_MOCK_PAYMENTS === "true" && (
                  <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-mono font-semibold text-amber-400">
                    DEV MOCK
                  </span>
                )}
            </h2>

            {userTier === "paid" ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-accent-subtle px-2.5 py-0.5 text-xs font-semibold text-accent">Pro</span>
                  <span className="text-sm text-text-secondary">Your plan</span>
                </div>
                <button
                  onClick={onManageBilling}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-elevated hover:text-text-secondary"
                >
                  <CreditCard size={14} />
                  Manage subscription
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-text-muted">Free</span>
                  <span className="text-sm text-text-secondary">Your plan</span>
                </div>
                <p className="text-xs text-text-muted">
                  {itemCount} of 30 items used
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => onUpgrade("yearly")}
                    className="rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-2 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
                  >
                    Upgrade — $28/year
                  </button>
                  <button
                    onClick={() => onUpgrade("monthly")}
                    className="rounded-lg border border-border px-4 py-2 text-sm text-text-muted transition-colors hover:border-accent hover:text-text"
                  >
                    $3/mo
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={onRefreshTier}
              className="mt-3 flex items-center gap-1.5 text-xs text-text-muted hover:text-text-secondary transition-colors"
            >
              <RefreshCw size={12} />
              Refresh subscription status
            </button>
          </section>
        )}

        {/* Appearance Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Palette size={14} />
            Appearance
          </h2>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm text-text-secondary">Display name</label>
              <input
                type="text"
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                placeholder="Your name"
                className="w-full max-w-xs rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm text-text-secondary">Theme</label>
              <div className="grid grid-cols-3 gap-2 max-w-md">
                {THEME_OPTIONS.map(({ value, label, Icon, preview }) => {
                  const active = userTheme === value
                  return (
                    <button
                      key={value}
                      onClick={() => onSetUser({ theme: value })}
                      className={`group flex flex-col items-stretch gap-2 rounded-lg border p-3 text-left transition-all ${
                        active
                          ? "border-accent bg-accent-subtle"
                          : "border-border bg-bg hover:border-border-hover"
                      }`}
                    >
                      <div
                        className="relative h-14 overflow-hidden rounded-md border border-border"
                        style={{ background: preview.bg }}
                      >
                        <div
                          className="absolute left-2 top-2 h-2 w-10 rounded-full"
                          style={{ background: preview.accent }}
                        />
                        <div
                          className="absolute left-2 top-6 h-1 w-8 rounded-full opacity-60"
                          style={{ background: preview.text }}
                        />
                        <div
                          className="absolute left-2 top-9 h-1 w-6 rounded-full opacity-40"
                          style={{ background: preview.text }}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        <Icon size={12} className={active ? "text-accent" : "text-text-muted"} />
                        <span className={active ? "font-medium text-accent" : "text-text-secondary"}>
                          {label}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Data Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Database size={14} />
            Data
          </h2>

          {authStatus === "signed_in" ? (
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">Your data is synced to the cloud.</p>
              {lastSyncedAt && (
                <p className="text-xs text-text-muted">
                  Last synced: {new Date(lastSyncedAt).toLocaleString()}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-secondary">
              Your data is stored locally in this browser.
            </p>
          )}
        </section>

        {/* Keyboard Shortcuts */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Keyboard size={14} />
            Keyboard shortcuts
          </h2>
          <div className="space-y-2">
            {KEYBOARD_SHORTCUTS.map(({ keys, description }) => (
              <div key={description} className="flex items-center justify-between gap-4">
                <span className="text-sm text-text-secondary">{description}</span>
                <div className="flex gap-1">
                  {keys.map((key, i) => (
                    <kbd
                      key={i}
                      className="rounded border border-border bg-elevated px-2 py-0.5 font-mono text-[11px] text-text"
                    >
                      {key}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* About Section */}
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
            <Info size={14} />
            About
          </h2>
          <p className="text-sm text-text-secondary">
            Launchpad v{chrome.runtime.getManifest().version}
          </p>
        </section>
      </div>
    </div>
  )
}
