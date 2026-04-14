const isMac = typeof navigator !== "undefined" && navigator.platform.startsWith("Mac")

/**
 * Inline hint showing the keyboard shortcut that opens the extension popup.
 * Matches the command configured in wxt.config.ts (_execute_action).
 */
export const PopupShortcutHint = () => (
  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-text-muted">
    <span>Save items with</span>
    <div className="flex gap-1">
      <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text">
        {isMac ? "⌘" : "Ctrl"}
      </kbd>
      <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text">
        Shift
      </kbd>
      <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text">
        S
      </kbd>
    </div>
  </div>
)
