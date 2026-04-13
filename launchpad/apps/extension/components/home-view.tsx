import { useStore } from "zustand"
import type { createLaunchpadStore } from "@launchpad/shared"
import { HomeTopBar } from "./home-top-bar"
import { ShortcutsRow } from "./shortcuts-row"
import { ItemsGrid } from "./items-grid"
import { TodayRail } from "./today-rail"
import { ScreenshotContext } from "../lib/screenshot-context"

interface HomeViewProps {
  store: ReturnType<typeof createLaunchpadStore>
  onOpen: (url: string) => void
  onSignIn: () => void
  onSignOut: () => void
}

export const HomeView = ({ store, onOpen, onSignIn, onSignOut }: HomeViewProps) => {
  const getScreenshot = useStore(store, (s) => s.getScreenshot)

  return (
    <ScreenshotContext.Provider value={getScreenshot}>
      <div className="flex h-full flex-col">
        <HomeTopBar store={store} onSignIn={onSignIn} onSignOut={onSignOut} />
        <div className="flex flex-1 overflow-hidden p-6 gap-6">
          <div className="flex flex-1 flex-col min-w-0 gap-4">
            <ShortcutsRow store={store} />
            <ItemsGrid store={store} onOpen={onOpen} />
          </div>
          <TodayRail store={store} onOpen={onOpen} />
        </div>
      </div>
    </ScreenshotContext.Provider>
  )
}
