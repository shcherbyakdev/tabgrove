"use client"

import { useState } from "react"
import { createClient } from "@supabase/supabase-js"

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""

const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null

type FormState = "idle" | "loading" | "success" | "error" | "duplicate"

interface WaitlistFormProps {
  /** Compact mode for inline placement (e.g. pricing card) */
  compact?: boolean
}

export const WaitlistForm = ({ compact }: WaitlistFormProps) => {
  const [email, setEmail] = useState("")
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<FormState>("idle")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !consent || !supabase) return

    setState("loading")

    const { error } = await supabase
      .from("waitlist")
      .insert({ email: email.trim().toLowerCase(), consent_version: "v2" })

    if (error) {
      // Unique constraint violation = already signed up
      if (error.code === "23505") {
        setState("duplicate")
      } else {
        console.error("[Waitlist] Insert failed:", error)
        setState("error")
      }
      return
    }

    setState("success")
  }

  if (state === "success") {
    return (
      <div className={`flex items-center gap-2 ${compact ? "text-sm" : ""}`}>
        <span className="text-accent">✓</span>
        <span className="text-text-secondary">You're on the list. We'll email you when Pro is ready.</span>
      </div>
    )
  }

  if (state === "duplicate") {
    return (
      <div className={`flex items-center gap-2 ${compact ? "text-sm" : ""}`}>
        <span className="text-accent">✓</span>
        <span className="text-text-secondary">You're already on the list!</span>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-3 ${compact ? "w-full" : "mx-auto max-w-md w-full"}`}>
      <div className="flex gap-2">
        <input
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 rounded-lg border border-border bg-bg px-4 py-2.5 text-sm text-text placeholder:text-text-muted outline-none transition-colors focus:border-accent"
        />
        <button
          type="submit"
          disabled={state === "loading" || !consent}
          className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          {state === "loading" ? "..." : "Notify me"}
        </button>
      </div>

      <label className="flex items-start gap-2 text-xs text-text-muted cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 accent-accent"
        />
        <span>
          I agree to receive a notification when Tabgrove Pro launches. You can
          unsubscribe at any time by emailing{" "}
          <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a>.{" "}
          <a href="/privacy" className="text-accent hover:underline">Privacy Policy</a>.
        </span>
      </label>

      {state === "error" && (
        <p className="text-xs text-warning">Something went wrong. Please try again.</p>
      )}
    </form>
  )
}
