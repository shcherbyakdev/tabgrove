import { useStore } from "zustand"
import { getGreeting } from "@tabgrove/shared"
import { SignInCta } from "./sign-in-cta"
import type { createTabgroveStore } from "@tabgrove/shared"

interface HomeTopBarProps {
  store: ReturnType<typeof createTabgroveStore>
  onSignIn: () => void
  onSignOut: () => void
}

export const HomeTopBar = ({ store, onSignIn, onSignOut }: HomeTopBarProps) => {
  const userName = useStore(store, (s) => s.user.name)
  const authStatus = useStore(store, (s) => s.authStatus)
  const userAvatar = useStore(store, (s) => s.userAvatar)
  const userEmail = useStore(store, (s) => s.userEmail)

  return (
    <div className="sticky top-0 z-20 flex shrink-0 items-center gap-3 border-b border-border bg-bg/95 backdrop-blur-sm px-6 py-3">
      <h1 className="text-base font-bold text-text">{getGreeting(userName)}</h1>
      <div className="flex-1" />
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
