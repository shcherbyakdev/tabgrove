import { useState, useEffect } from "react"
import type { Item, Space, ViewType, AuthStatus, SyncStatus } from "@launchpad/shared"
import type { AddSpaceInput, createLaunchpadStore } from "@launchpad/shared"
import { Sidebar } from "./sidebar"
import type { SidebarMode } from "./sidebar"
import { HomeView } from "./home-view"
import { TodayView } from "./today-view"
import { UpcomingView } from "./upcoming-view"
import { LibraryView } from "./library-view"
import { SettingsView } from "./settings-view"

interface NewtabLayoutProps {
  store: ReturnType<typeof createLaunchpadStore>
  items: Item[]
  spaces: Space[]
  userName?: string
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: (spaceId?: string) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
  userTheme: "light" | "dark" | "system"
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncedAt?: number
  userEmail?: string
  userAvatar?: string
  userTier: "free" | "paid"
  searchFocusNonce: number
  onSignIn: () => void
  onSignOut: () => void
  onSetUser: (updates: { name?: string; theme?: "light" | "dark" | "system" }) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
  onUpgrade: (interval: "monthly" | "yearly") => void
  onManageBilling: () => void
  onRefreshTier: () => void
}

const loadSidebarMode = (): SidebarMode => {
  try {
    const stored = localStorage.getItem("launchpad-sidebar-mode")
    if (stored === "expanded" || stored === "collapsed" || stored === "hover") return stored
  } catch {}
  return "hover"
}

export const NewtabLayout = ({
  store,
  items,
  spaces,
  userName,
  activeView,
  onViewChange,
  onToggleComplete,
  onOpen,
  onReorder,
  onClearCompleted,
  onAddSpace,
  onUpdateSpace,
  onDeleteSpace,
  userTheme,
  authStatus,
  syncStatus,
  lastSyncedAt,
  userEmail,
  userAvatar,
  userTier,
  searchFocusNonce,
  onSignIn,
  onSignOut,
  onSetUser,
  onDeleteItem,
  onUpdateItem,
  onUpgrade,
  onManageBilling,
  onRefreshTier,
}: NewtabLayoutProps) => {
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(loadSidebarMode)

  useEffect(() => {
    try { localStorage.setItem("launchpad-sidebar-mode", sidebarMode) } catch {}
  }, [sidebarMode])

  return (
    <div className="flex h-full bg-bg">
      <Sidebar
        activeView={activeView}
        onViewChange={onViewChange}
        mode={sidebarMode}
        onModeChange={setSidebarMode}
        authStatus={authStatus}
        userTier={userTier}
      />
      <main className="ml-14 flex flex-1 flex-col overflow-hidden">
        {activeView === "home" ? (
          <HomeView
            store={store}
            onOpen={onOpen}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
          />
        ) : (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col overflow-y-auto p-8">
          {activeView === "today" && (
            <TodayView
              items={items}
              spaces={spaces}
              userName={userName}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              onReorder={onReorder}
              onClearCompleted={onClearCompleted}
              onDeleteItem={onDeleteItem}
              onUpdateItem={onUpdateItem}
            />
          )}
          {activeView === "upcoming" && (
            <UpcomingView
              items={items}
              spaces={spaces}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              onDeleteItem={onDeleteItem}
              onUpdateItem={onUpdateItem}
            />
          )}
          {activeView === "library" && (
            <LibraryView
              items={items}
              spaces={spaces}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              onAddSpace={onAddSpace}
              onUpdateSpace={onUpdateSpace}
              onDeleteSpace={onDeleteSpace}
              onReorder={onReorder}
              onClearCompleted={onClearCompleted}
              onDeleteItem={onDeleteItem}
              onUpdateItem={onUpdateItem}
              searchFocusNonce={searchFocusNonce}
            />
          )}
          {activeView === "settings" && (
            <SettingsView
              userName={userName}
              userTheme={userTheme}
              authStatus={authStatus}
              syncStatus={syncStatus}
              lastSyncedAt={lastSyncedAt}
              userEmail={userEmail}
              userAvatar={userAvatar}
              userTier={userTier}
              itemCount={items.length}
              onSignIn={onSignIn}
              onSignOut={onSignOut}
              onSetUser={onSetUser}
              onUpgrade={onUpgrade}
              onManageBilling={onManageBilling}
              onRefreshTier={onRefreshTier}
            />
          )}
        </div>
        )}
      </main>
    </div>
  )
}
