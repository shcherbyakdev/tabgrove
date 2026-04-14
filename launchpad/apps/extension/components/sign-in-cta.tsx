import { useState } from "react"
import { useStore } from "zustand"
import { Loader2, RefreshCw } from "lucide-react"
import { CTA_ITEMS_THRESHOLD, CTA_DAYS_THRESHOLD } from "@launchpad/shared"
import type { AuthStatus, createLaunchpadStore } from "@launchpad/shared"

interface SignInCtaProps {
  store: ReturnType<typeof createLaunchpadStore>
  authStatus: AuthStatus
  userAvatar?: string
  userEmail?: string
  userName?: string
  onSignIn: () => void
  onSignOut: () => void
}

export const SignInCta = ({
  store,
  authStatus,
  userAvatar,
  userEmail,
  userName,
  onSignIn,
  onSignOut,
}: SignInCtaProps) => {
  const [showDropdown, setShowDropdown] = useState(false)
  const homePrefs = useStore(store, (s) => s.user.home)
  const itemCount = useStore(store, (s) => s.items.length)
  const userTier = useStore(store, (s) => s.userTier)

  // Restoring — show spinner in avatar area
  if (authStatus === "restoring") {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface">
        <Loader2 className="h-4 w-4 animate-spin text-text-muted" />
      </div>
    )
  }

  // Signed in — show avatar + dropdown
  if (authStatus === "signed_in") {
    return (
      <div className="relative">
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="flex items-center gap-2"
        >
          {userAvatar && /^https?:\/\//i.test(userAvatar) ? (
            <img src={userAvatar} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white text-xs font-bold">
              {(userName ?? userEmail ?? "U")[0].toUpperCase()}
            </div>
          )}
          {userName && <span className="text-sm font-medium text-text">{userName}</span>}
        </button>
        {showDropdown && (
          <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-surface p-3 shadow-lg z-50">
            {userEmail && <p className="mb-2 text-xs text-text-muted">{userEmail}</p>}
            <div className="mb-2 flex items-center justify-between rounded-md bg-elevated/50 px-3 py-1.5">
              <span className="text-xs text-text-muted">Plan</span>
              {userTier === "paid" ? (
                <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-400">
                  Pro
                </span>
              ) : (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                  Free
                </span>
              )}
            </div>
            <button
              onClick={() => { onSignOut(); setShowDropdown(false) }}
              className="w-full rounded-md px-3 py-1.5 text-left text-sm text-text hover:bg-elevated"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    )
  }

  // Error — retry button
  if (authStatus === "error") {
    return (
      <button
        onClick={onSignIn}
        className="flex items-center gap-2 rounded-full bg-warning-subtle px-4 py-1.5 text-sm font-semibold text-warning"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Sync issue — Retry
      </button>
    )
  }

  // Signing in — spinner pill
  if (authStatus === "signing_in") {
    return (
      <div className="flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-1.5 text-sm text-white">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Signing in...
      </div>
    )
  }

  // Signed out — check engagement threshold for prominent CTA vs subtle button
  const ctaDismissed = homePrefs?.ctaDismissed ?? false

  // User explicitly dismissed — show non-interactive avatar
  if (ctaDismissed) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-text-muted">
        <span className="text-sm">👤</span>
      </div>
    )
  }

  const installedAt = homePrefs?.installedAt || Date.now()
  const daysSinceInstall = Math.floor((Date.now() - installedAt) / 86_400_000)
  const meetsThreshold = itemCount >= CTA_ITEMS_THRESHOLD || daysSinceInstall >= CTA_DAYS_THRESHOLD

  if (meetsThreshold) {
    // Prominent gradient CTA
    return (
      <button
        onClick={onSignIn}
        className="flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-1.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/30 transition-shadow hover:shadow-lg hover:shadow-indigo-500/40"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
        </svg>
        Sync your items
        <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-xs font-semibold">Sign in</span>
      </button>
    )
  }

  // Subtle sign-in button (below threshold or dismissed)
  return (
    <button
      onClick={onSignIn}
      className="flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs text-text-muted hover:text-text transition-colors"
    >
      <span>👤</span>
      <span>Sign in</span>
    </button>
  )
}
