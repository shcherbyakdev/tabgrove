import "./globals.css"
import type { Metadata } from "next"
import type { ReactNode } from "react"
import { CWS_URL } from "@/lib/cws-url"

export const metadata: Metadata = {
  title: "Tabgrove — Daily Command Center",
  description:
    "Replace your Chrome new tab with a daily command center. Save links, tasks, and notes with context — then actually return to them.",
  metadataBase: new URL("https://tabgrove.com"),
  icons: {
    icon: [
      { url: "/icon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-128.png", sizes: "128x128", type: "image/png" },
    ],
  },
  openGraph: {
    title: "Tabgrove — Daily Command Center",
    description: "Open a tab. Know what matters today.",
    type: "website",
    url: "https://tabgrove.com",
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6">
          <SiteHeader />
          <main className="flex-1 py-8 sm:py-12">{children}</main>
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
          <path d="M7 20h10" />
          <path d="M10 20c5.5-2.5.8-6.4 3-10" />
          <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
          <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
        </svg>
      </div>
      <span className="font-display text-sm font-semibold">Tabgrove</span>
    </a>
    <nav className="flex items-center gap-6 text-sm text-text-secondary">
      <a href="/support" className="transition-colors hover:text-text">Support</a>
      <a href="/privacy" className="transition-colors hover:text-text">Privacy</a>
      {CWS_URL ? (
        <a
          href={CWS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          Add to Chrome
        </a>
      ) : (
        <a
          href="/#waitlist"
          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          Join waitlist
        </a>
      )}
    </nav>
  </header>
)

const SiteFooter = () => (
  <footer className="border-t border-border py-6 text-xs text-text-muted">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span>© {new Date().getFullYear()} Tabgrove. All rights reserved.</span>
      <div className="flex gap-5">
        <a href="/privacy" className="hover:text-text-secondary">Privacy</a>
        <a href="/terms" className="hover:text-text-secondary">Terms</a>
        <a href="/support" className="hover:text-text-secondary">Support</a>
      </div>
    </div>
  </footer>
)
