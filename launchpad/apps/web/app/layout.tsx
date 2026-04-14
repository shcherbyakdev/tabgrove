import "./globals.css"
import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Launchpad — Daily Command Center",
  description:
    "Replace your Chrome new tab with a daily command center. Save links, tasks, and notes with context — then actually return to them.",
  metadataBase: new URL("https://launchpad.app"),
  openGraph: {
    title: "Launchpad — Daily Command Center",
    description: "Open a tab. Know what matters today.",
    type: "website",
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6">
          <SiteHeader />
          <main className="flex-1 py-12 sm:py-16">{children}</main>
          <SiteFooter />
        </div>
      </body>
    </html>
  )
}

const SiteHeader = () => (
  <header className="flex items-center justify-between border-b border-border py-5">
    <a href="/" className="flex items-center gap-2.5">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-subtle">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </div>
      <span className="font-display text-sm font-semibold">Launchpad</span>
    </a>
    <nav className="flex items-center gap-6 text-sm text-text-secondary">
      <a href="/support" className="transition-colors hover:text-text">Support</a>
      <a href="/privacy" className="transition-colors hover:text-text">Privacy</a>
      <a
        href="https://chrome.google.com/webstore/detail/launchpad"
        className="rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
      >
        Install
      </a>
    </nav>
  </header>
)

const SiteFooter = () => (
  <footer className="border-t border-border py-6 text-xs text-text-muted">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span>© {new Date().getFullYear()} Launchpad. All rights reserved.</span>
      <div className="flex gap-5">
        <a href="/privacy" className="hover:text-text-secondary">Privacy</a>
        <a href="/support" className="hover:text-text-secondary">Support</a>
        <a href="mailto:support@launchpad.app" className="hover:text-text-secondary">support@launchpad.app</a>
      </div>
    </div>
  </footer>
)
