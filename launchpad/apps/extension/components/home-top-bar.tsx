import { useStore } from "zustand"
import { Sparkles } from "lucide-react"
import { getGreeting } from "@launchpad/shared"
import { SignInCta } from "./sign-in-cta"
import type { createLaunchpadStore } from "@launchpad/shared"

interface HomeTopBarProps {
  store: ReturnType<typeof createLaunchpadStore>
  onSignIn: () => void
  onSignOut: () => void
}

export const HomeTopBar = ({ store, onSignIn, onSignOut }: HomeTopBarProps) => {
  const userName = useStore(store, (s) => s.user.name)
  const authStatus = useStore(store, (s) => s.authStatus)
  const userAvatar = useStore(store, (s) => s.userAvatar)
  const userEmail = useStore(store, (s) => s.userEmail)
  const userTier = useStore(store, (s) => s.userTier)
  const setView = useStore(store, (s) => s.setView)

  return (
    <div className="sticky top-0 z-20 flex shrink-0 items-center gap-3 border-b border-border bg-bg/95 backdrop-blur-sm px-6 py-3">
      <h1 className="text-base font-bold text-text">{getGreeting(userName)}</h1>
      <div className="flex-1" />
      {authStatus === "signed_in" && userTier === "free" && (
        <button
          onClick={() => setView("settings")}
          className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-3 py-1.5 text-xs font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
        >
          <Sparkles size={12} />
          Go Pro
        </button>
      )}
      {authStatus === "signed_in" && userTier === "paid" && (
        <button
          onClick={() => setView("settings")}
          className="flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-400 transition-colors hover:bg-indigo-500/20"
          title="You're on the Pro plan"
        >
          <Sparkles size={12} />
          Pro
        </button>
      )}
      <SignInCta
        store={store}
        authStatus={authStatus}
        userAvatar={userAvatar}
        userEmail={userEmail}
        userName={userName}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
      />
    </div>
  )
}
