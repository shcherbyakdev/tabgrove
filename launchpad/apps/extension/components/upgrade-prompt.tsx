import { useState } from "react"
import { Sparkles } from "lucide-react"

interface UpgradePromptProps {
  reason: "item_limit" | "screenshot_limit"
  isSignedIn: boolean
  onUpgrade: (interval: "monthly" | "yearly") => void
  onSignIn: () => void
}

const MESSAGES: Record<UpgradePromptProps["reason"], { title: string; detail: string }> = {
  item_limit: {
    title: "Item limit reached",
    detail: "Free plan allows 30 items. Upgrade to Pro for unlimited items and cloud sync.",
  },
  screenshot_limit: {
    title: "Screenshot limit reached",
    detail: "Free plan allows 10 screenshots. Upgrade to Pro for 500 screenshots.",
  },
}

export const UpgradePrompt = ({ reason, isSignedIn, onUpgrade, onSignIn }: UpgradePromptProps) => {
  const [interval, setInterval] = useState<"monthly" | "yearly">("yearly")
  const { title, detail } = MESSAGES[reason]

  return (
    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles size={16} className="text-indigo-400" />
        <span className="text-sm font-semibold text-text">{title}</span>
      </div>
      <p className="text-xs text-text-secondary">{detail}</p>

      {isSignedIn ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInterval("yearly")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                interval === "yearly"
                  ? "bg-indigo-500 text-white"
                  : "bg-surface text-text-muted hover:text-text"
              }`}
            >
              $28/year ($2.33/mo)
            </button>
            <button
              type="button"
              onClick={() => setInterval("monthly")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                interval === "monthly"
                  ? "bg-indigo-500 text-white"
                  : "bg-surface text-text-muted hover:text-text"
              }`}
            >
              $3/month
            </button>
          </div>
          <button
            type="button"
            onClick={() => onUpgrade(interval)}
            className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 py-2 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
          >
            Upgrade to Pro
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 py-2 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-indigo-500/30"
        >
          Sign in to upgrade
        </button>
      )}
    </div>
  )
}
