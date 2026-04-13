import { useState, useRef, useEffect } from "react"
import type { ViewType, AuthStatus } from "@launchpad/shared"
import { Home, Zap, CalendarDays, Library, PanelLeft, PanelLeftClose, MousePointerClick, Settings, Sparkles } from "lucide-react"

export type SidebarMode = "expanded" | "collapsed" | "hover"

interface SidebarProps {
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  mode: SidebarMode
  onModeChange: (mode: SidebarMode) => void
  authStatus: AuthStatus
  userTier: "free" | "paid"
}

const viewItems: { view: ViewType; label: string; icon: typeof Home }[] = [
  { view: "home", label: "Home", icon: Home },
  { view: "today", label: "Today", icon: Zap },
  { view: "upcoming", label: "Upcoming", icon: CalendarDays },
  { view: "library", label: "Library", icon: Library },
]

const modeOptions: { mode: SidebarMode; label: string; icon: typeof PanelLeft }[] = [
  { mode: "expanded", label: "Expanded", icon: PanelLeft },
  { mode: "collapsed", label: "Collapsed", icon: PanelLeftClose },
  { mode: "hover", label: "Expand on hover", icon: MousePointerClick },
]

export const Sidebar = ({
  activeView,
  onViewChange,
  mode,
  onModeChange,
  authStatus,
  userTier,
}: SidebarProps) => {
  const [showModeMenu, setShowModeMenu] = useState(false)
  const modeMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setShowModeMenu(false)
      }
    }
    if (showModeMenu) document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [showModeMenu])

  const isExpanded = mode === "expanded"
  const isCollapsed = mode === "collapsed"
  const isHover = mode === "hover"

  const widthClass = isExpanded
    ? "w-52"
    : isCollapsed
      ? "w-14"
      : "w-14 hover:w-52"

  const showLabels = isExpanded
    ? "opacity-100"
    : isCollapsed
      ? "opacity-0 pointer-events-none"
      : "opacity-0 group-hover/sidebar:opacity-100"

  return (
    <aside
      className={`group/sidebar fixed left-0 top-0 z-40 flex h-full flex-col border-r border-border bg-surface/80 backdrop-blur-xl py-4 transition-[width] duration-200 ease-in-out ${widthClass} ${isHover ? "hover:shadow-2xl hover:shadow-black/20" : ""} ${isExpanded ? "shadow-2xl shadow-black/20" : ""}`}
    >
      <div className="mb-4 flex items-center gap-2.5 px-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-subtle">
          <Zap size={16} className="text-accent" />
        </div>
        <span className={`truncate font-display text-sm font-semibold text-text transition-opacity duration-200 ${showLabels}`}>
          Launchpad
        </span>
      </div>

      <div className="space-y-0.5 px-2">
        {viewItems.map(({ view, label, icon: Icon }) => (
          <button
            key={view}
            title={!isExpanded ? label : undefined}
            onClick={() => onViewChange(view)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition-all duration-150 ${
              activeView === view
                ? "bg-accent-subtle text-accent"
                : "text-text-muted hover:bg-elevated hover:text-text-secondary"
            }`}
          >
            <Icon size={18} className="shrink-0" />
            <span className={`truncate text-sm font-medium transition-opacity duration-200 ${showLabels}`}>
              {label}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-auto">
        {authStatus === "signed_in" && userTier === "free" && (
          <div className="border-t border-border px-2 pt-2">
            <button
              title={!isExpanded ? "Upgrade to Pro" : undefined}
              onClick={() => onViewChange("settings")}
              className="flex w-full items-center gap-2.5 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 px-2.5 py-2 text-white transition-all duration-150 hover:shadow-lg hover:shadow-indigo-500/30"
            >
              <Sparkles size={18} className="shrink-0" />
              <span className={`truncate text-sm font-semibold transition-opacity duration-200 ${showLabels}`}>
                Upgrade to Pro
              </span>
            </button>
          </div>
        )}

        <div className="border-t border-border px-2 pt-2">
          <button
            title={!isExpanded ? "Settings" : undefined}
            onClick={() => onViewChange("settings")}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition-all duration-150 ${
              activeView === "settings"
                ? "bg-accent-subtle text-accent"
                : "text-text-muted hover:bg-elevated hover:text-text-secondary"
            }`}
          >
            <Settings size={18} className="shrink-0" />
            <span className={`truncate text-sm font-medium transition-opacity duration-200 ${showLabels}`}>
              Settings
            </span>
          </button>
        </div>

        <div className="px-2">
          <div ref={modeMenuRef} className="relative">
            <button
              title={!isExpanded ? "Sidebar control" : undefined}
              onClick={() => setShowModeMenu(!showModeMenu)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition-all duration-150 ${
                showModeMenu
                  ? "bg-elevated text-text"
                  : "text-text-muted hover:bg-elevated hover:text-text-secondary"
              }`}
            >
              {mode === "expanded" && <PanelLeft size={18} className="shrink-0" />}
              {mode === "collapsed" && <PanelLeftClose size={18} className="shrink-0" />}
              {mode === "hover" && <MousePointerClick size={18} className="shrink-0" />}
              <span className={`truncate text-sm font-medium transition-opacity duration-200 ${showLabels}`}>
                Sidebar
              </span>
            </button>

            {showModeMenu && (
              <div className="absolute bottom-full left-0 z-50 mb-1 w-48 rounded-lg border border-border bg-surface p-1 shadow-xl shadow-black/30">
                {modeOptions.map(({ mode: m, label, icon: Icon }) => (
                  <button
                    key={m}
                    onClick={() => {
                      onModeChange(m)
                      setShowModeMenu(false)
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors duration-100 ${
                      mode === m
                        ? "bg-accent-subtle text-accent"
                        : "text-text-secondary hover:bg-elevated hover:text-text"
                    }`}
                  >
                    <Icon size={14} />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
