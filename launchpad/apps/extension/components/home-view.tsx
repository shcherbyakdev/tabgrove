import type { createLaunchpadStore } from "@launchpad/shared"
import { HomeTopBar } from "./home-top-bar"
import { ShortcutsRow } from "./shortcuts-row"
import { ItemsGrid } from "./items-grid"
import { TodayRail } from "./today-rail"

interface HomeViewProps {
  store: ReturnType<typeof createLaunchpadStore>
  onOpen: (url: string) => void
  onSignIn: () => void
  onSignOut: () => void
}

export const HomeView = ({ store, onOpen, onSignIn, onSignOut }: HomeViewProps) => {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <HomeTopBar store={store} onSignIn={onSignIn} onSignOut={onSignOut} />
      <div className="flex flex-1 min-h-0 p-6 gap-6">
        <div className="flex flex-1 flex-col min-w-0 min-h-0 gap-6">
          <ShortcutsRow store={store} />
          <ItemsGrid store={store} onOpen={onOpen} />
        </div>
        {/* Today rail: hidden on narrow viewports so the items area doesn't get squeezed below usable width */}
        <div className="hidden lg:flex">
          <TodayRail store={store} onOpen={onOpen} />
        </div>
      </div>
    </div>
  )
}
