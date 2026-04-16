"use client"

import type { ReactNode } from "react"
import { MotionConfig, motion, type Variants } from "framer-motion"
import { CWS_URL } from "@/lib/cws-url"

/**
 * Landing page.
 *
 * Stylistic north star: the extension's own UI. Outfit at 400–700, subtler
 * borders, rounded-xl cards, rounded-lg controls. Mockups are rendered inline
 * so they reuse the exact same color tokens.
 *
 * Motion:
 * - Hero: staggered fade-up on mount (headline, blurb, CTA, caption) + slower
 *   mockup entrance behind them.
 * - Every subsequent section: fade-up on scroll (once).
 * - Bento/Pricing/FAQ grids: stagger children individually.
 * - <MotionConfig reducedMotion="user"> gates everything on the user's
 *   prefers-reduced-motion setting.
 *
 * Install CTAs are gated by `CWS_URL` (see `lib/cws-url.ts`). Until the extension
 * ships on the Chrome Web Store they render a disabled "Coming soon" state.
 */

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
}

const staggerContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

const viewport = { once: true, margin: "-80px" }

export default function HomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-28 sm:space-y-32">
        <Hero />
        <CapturePreview />
        <BentoFeatures />
        <Pricing />
        <FaqTeaser />
        <Cta />
      </div>
    </MotionConfig>
  )
}

/* ============================================================================
 * HERO
 * ========================================================================== */

const Hero = () => (
  <section className="pt-8 sm:pt-14">
    <motion.div
      className="space-y-6 text-center"
      initial="hidden"
      animate="visible"
      variants={staggerContainer}
    >
      <motion.h1
        variants={fadeUp}
        className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl"
      >
        <span className="glitch-text">Open a tab.</span>
        <br />
        <span className="glitch-text text-text-secondary" style={{ animationDelay: "3s" }}>
          Know what matters today.
        </span>
      </motion.h1>

      <motion.p
        variants={fadeUp}
        className="mx-auto max-w-xl text-base text-text-secondary sm:text-lg"
      >
        Replace your Chrome new tab with a daily command center. Save links, tasks, and notes
        with context — then actually return to them.
      </motion.p>

      <motion.div
        variants={fadeUp}
        className="flex flex-wrap items-center justify-center gap-2.5 pt-1"
      >
        {CWS_URL ? (
          <a
            href={CWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <ChromeLogo />
            Add to Chrome
          </a>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text-muted"
          >
            <ChromeLogo />
            Coming soon on Chrome Web Store
          </span>
        )}
        <a
          href="#how-it-works"
          className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-text-secondary transition-colors hover:border-border-hover hover:text-text"
        >
          See how it works
        </a>
      </motion.div>

      <motion.p variants={fadeUp} className="text-xs text-text-muted">
        Free forever · No account required to start
      </motion.p>
    </motion.div>

    <motion.div
      className="relative mt-16 sm:mt-20"
      aria-hidden="true"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.4, ease: "easeOut" }}
    >
      <div className="overflow-hidden rounded-2xl border border-border bg-bg">
        <NewtabMockup />
      </div>
    </motion.div>
  </section>
)

/* ============================================================================
 * NEWTAB MOCKUP
 * ========================================================================== */

const NewtabMockup = () => (
  <div className="flex h-[460px] sm:h-[540px]">
    <aside className="hidden w-14 flex-col items-center border-r border-border bg-surface py-4 sm:flex">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-subtle">
        <ZapIcon className="h-4 w-4 text-accent" />
      </div>
      <nav className="mt-6 flex flex-col gap-1.5">
        <NavBtn icon={<HomeIcon />} active />
        <NavBtn icon={<ZapIcon />} />
        <NavBtn icon={<CalendarIcon />} />
        <NavBtn icon={<LibraryIcon />} />
      </nav>
      <div className="mt-auto flex flex-col gap-1.5">
        <NavBtn icon={<SettingsIcon />} />
      </div>
    </aside>

    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-border px-6 py-3">
        <p className="text-sm font-bold">Good morning, Andrii</p>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-accent/30 bg-accent-subtle px-2.5 py-0.5 text-[10px] font-semibold text-accent sm:inline-flex">
            ✦ Pro
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
            A
          </div>
        </div>
      </div>

      <div className="flex flex-1 gap-4 p-4 sm:p-6">
        <div className="flex flex-1 min-w-0 flex-col gap-4">
          <div className="flex gap-2 overflow-hidden">
            {["github", "linear", "figma", "notion", "stripe"].map((s) => (
              <div
                key={s}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-surface font-mono text-[10px] text-text-muted"
              >
                {s.slice(0, 2)}
              </div>
            ))}
          </div>

          <div className="flex gap-2 overflow-hidden">
            <FilterPill active>All</FilterPill>
            <FilterPill>Work</FilterPill>
            <FilterPill>Reading</FilterPill>
            <FilterPill>Side</FilterPill>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-3 overflow-hidden sm:grid-cols-2 lg:grid-cols-3">
            <ItemCardMock
              title="Server-side rendering deep dive"
              host="overreacted.io"
              note="for the architecture spike"
              spaceColor="#3B82F6"
              spaceName="Reading"
            />
            <ItemCardMock
              title="Ship the auth refactor"
              host="github.com"
              note="due Friday — review with Sam"
              spaceColor="#22C55E"
              spaceName="Work"
              type="task"
            />
            <ItemCardMock
              title="Postgres advisory locks"
              host="postgresql.org"
              note="solves the trigger race"
              spaceColor="#EAB308"
              spaceName="Notes"
            />
            <ItemCardMock
              title="Color theory basics"
              host="refactoringui.com"
              note="re-read before next mockup"
              spaceColor="#3B82F6"
              spaceName="Reading"
            />
            <ItemCardMock
              title="Plan Q3 launch sequence"
              host=""
              note="three milestones, work back from launch day"
              spaceColor="#22C55E"
              spaceName="Work"
              type="note"
            />
            <ItemCardMock
              title="New Tailwind v4 release notes"
              host="tailwindcss.com"
              note="check breaking changes"
              spaceColor="#EC4899"
              spaceName="Side"
            />
          </div>
        </div>

        <aside className="hidden w-[220px] shrink-0 flex-col gap-3 border-l border-border pl-4 lg:flex">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Today</h3>
            <span className="font-mono text-xs text-text-muted">Apr 14</span>
          </div>
          <p className="text-xs text-text-muted">2 remaining · 3 done</p>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <div className="h-full w-[60%] rounded-full bg-accent" />
            </div>
            <span className="font-mono text-[10px] tabular-nums text-text-muted">60%</span>
          </div>
          <div className="space-y-2">
            <TodayItem title="Review PR #142" />
            <TodayItem title="Send proposal to Stripe" />
          </div>
        </aside>
      </div>
    </div>
  </div>
)

const NavBtn = ({ icon, active }: { icon: ReactNode; active?: boolean }) => (
  <div
    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
      active ? "bg-accent-subtle text-accent" : "text-text-muted"
    }`}
  >
    {icon}
  </div>
)

const FilterPill = ({ children, active }: { children: ReactNode; active?: boolean }) => (
  <div
    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
      active ? "bg-accent text-white" : "bg-surface text-text-muted"
    }`}
  >
    {children}
  </div>
)

const ItemCardMock = ({
  title,
  host,
  note,
  spaceColor,
  spaceName,
  type = "link",
}: {
  title: string
  host: string
  note: string
  spaceColor: string
  spaceName: string
  type?: "link" | "task" | "note"
}) => (
  <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface">
    <div className="h-[3px] w-full" style={{ background: spaceColor }} />
    <div className="flex flex-1 flex-col gap-3 px-3 py-3">
      <div className="flex items-start gap-2">
        {type === "task" && (
          <div className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-accent" />
        )}
        <p className="line-clamp-2 text-xs font-semibold leading-snug">{title}</p>
      </div>
      {host && (
        <div className="flex items-center gap-1.5 text-text-muted">
          <div className="h-3 w-3 rounded-sm bg-text-muted/30" />
          <span className="truncate font-mono text-[10px]">{host}</span>
        </div>
      )}
      <p className="line-clamp-2 text-[11px] leading-relaxed text-text-muted">{note}</p>
    </div>
    <div className="flex items-center gap-2 border-t border-border px-3 py-2">
      <span
        className="rounded-md px-1.5 py-0.5 text-[9px] font-semibold"
        style={{ background: `${spaceColor}22`, color: spaceColor }}
      >
        {spaceName}
      </span>
    </div>
  </div>
)

const TodayItem = ({ title }: { title: string }) => (
  <div className="flex items-start gap-2 rounded-lg border border-border bg-bg p-2">
    <div className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-2 border-accent" />
    <p className="text-[11px] font-medium">{title}</p>
  </div>
)

/* ============================================================================
 * CAPTURE PREVIEW
 * ========================================================================== */

const CapturePreview = () => (
  <motion.section
    id="how-it-works"
    className="space-y-10"
    initial="hidden"
    whileInView="visible"
    viewport={viewport}
    variants={fadeUp}
  >
    <SectionHeader
      eyebrow="How it works"
      title="Save anything in two seconds"
      blurb={
        <>
          Press <Kbd>⌘</Kbd>+<Kbd>Shift</Kbd>+<Kbd>S</Kbd> from any page. The popup opens
          pre-filled with the title. Add intent, pick a space, hit save. Done.
        </>
      }
    />

    <div className="relative mx-auto max-w-3xl" aria-hidden="true">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center gap-1.5 border-b border-border px-3 py-2.5">
          <div className="flex gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-text-muted/30" />
            <span className="h-2.5 w-2.5 rounded-full bg-text-muted/30" />
            <span className="h-2.5 w-2.5 rounded-full bg-text-muted/30" />
          </div>
          <div className="ml-3 flex flex-1 items-center gap-2 rounded-md bg-bg px-3 py-1 text-xs text-text-muted">
            <span className="font-mono text-[10px]">
              https://github.com/tabgrove/tabgrove/pull/142
            </span>
          </div>
        </div>
        <div className="relative h-[320px] overflow-hidden bg-elevated/50 sm:h-[300px]">
          <div className="space-y-3 p-6 opacity-40">
            <div className="h-4 w-2/3 rounded bg-text-muted/30" />
            <div className="h-3 w-full rounded bg-text-muted/20" />
            <div className="h-3 w-5/6 rounded bg-text-muted/20" />
            <div className="h-3 w-4/6 rounded bg-text-muted/20" />
            <div className="h-3 w-full rounded bg-text-muted/20" />
            <div className="h-3 w-2/3 rounded bg-text-muted/20" />
          </div>

          <motion.div
            className="absolute right-3 top-3 w-60 rounded-xl border border-border bg-bg p-4 sm:right-6 sm:top-6 sm:w-72"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={viewport}
            transition={{ duration: 0.45, delay: 0.15, ease: "easeOut" }}
          >
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded-md bg-accent-subtle">
                <ZapIcon className="h-3 w-3 text-accent" />
              </div>
              <span className="text-xs font-semibold">Tabgrove</span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-subtle px-2 py-0.5 text-[9px] font-semibold text-accent">
                ✦ Pro
              </span>
            </div>
            <div className="mt-3 flex gap-1">
              {["link", "task", "note"].map((t, i) => (
                <div
                  key={t}
                  className={`flex-1 rounded-md px-2 py-1 text-[10px] font-medium ${
                    i === 0 ? "bg-accent text-white" : "bg-surface text-text-muted"
                  }`}
                >
                  {t}
                </div>
              ))}
            </div>
            <div className="mt-2 rounded-md border border-border bg-surface px-2 py-1.5 text-xs">
              Ship the auth refactor
            </div>
            <div className="mt-2 rounded-md bg-surface px-2 py-1.5 font-mono text-[10px] text-text-muted">
              github.com
            </div>
            <div className="mt-2 rounded-md border border-border bg-surface px-2 py-1.5 text-[11px] text-text-muted">
              review with Sam before standup
            </div>
            <div className="mt-2 flex gap-1.5">
              <div className="flex flex-1 items-center gap-1.5 rounded-md bg-surface px-2 py-1 text-[10px]">
                <div className="h-1.5 w-1.5 rounded-full bg-success" />
                Work
              </div>
              <div className="rounded-md bg-surface px-2 py-1 text-[10px]">Tomorrow</div>
            </div>
            <button
              type="button"
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md bg-accent py-1.5 text-[11px] font-semibold text-white"
            >
              Save{" "}
              <kbd className="rounded border border-white/20 bg-white/10 px-1 text-[9px]">
                ⌘↵
              </kbd>
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  </motion.section>
)

/* ============================================================================
 * BENTO FEATURES
 * ========================================================================== */

const BentoFeatures = () => (
  <section className="space-y-10">
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={fadeUp}
    >
      <SectionHeader
        eyebrow="A real planner, not a widget"
        title="Built for getting things done"
      />
    </motion.div>

    <motion.div
      className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5"
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={staggerContainer}
    >
      {/* Today rail — large */}
      <motion.div
        variants={fadeUp}
        className="overflow-hidden rounded-2xl border border-border bg-surface p-6 sm:col-span-2 sm:row-span-2"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-display text-xl font-bold">Today, at a glance</h3>
            <p className="mt-1 text-sm text-text-secondary">
              See what&apos;s due, track progress, celebrate when it&apos;s done.
            </p>
          </div>
          <span className="rounded-full border border-success/30 bg-success-subtle px-2 py-0.5 text-[10px] font-semibold text-success">
            100%
          </span>
        </div>
        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <div className="h-full w-full rounded-full bg-success" />
            </div>
            <span className="font-mono text-xs tabular-nums text-success">100%</span>
          </div>
          <div className="rounded-xl border border-success/30 bg-success-subtle p-4 text-center">
            <div className="text-2xl">🎉</div>
            <p className="mt-1 text-sm font-medium text-success">All done for today!</p>
            <p className="mt-0.5 text-xs text-text-muted">5 items completed</p>
          </div>
        </div>
      </motion.div>

      {/* Search */}
      <motion.div variants={fadeUp} className="rounded-2xl border border-border bg-surface p-6">
        <h3 className="font-display text-base font-bold">Find anything</h3>
        <p className="mt-1 text-sm text-text-secondary">
          Press <Kbd>/</Kbd> from any view. Searches title, intent, and URL.
        </p>
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-accent bg-bg px-3 py-2.5">
          <SearchIcon className="h-4 w-4 text-text-muted" />
          <span className="text-sm">authentication</span>
          <span className="ml-auto h-3.5 w-px animate-pulse bg-accent motion-reduce:hidden" />
        </div>
        <p className="mt-2 text-[11px] text-text-muted">12 matches across 4 spaces</p>
      </motion.div>

      {/* Theme */}
      <motion.div variants={fadeUp} className="rounded-2xl border border-border bg-surface p-6">
        <h3 className="font-display text-base font-bold">Light or dark</h3>
        <p className="mt-1 text-sm text-text-secondary">Tracks your system. Or pin one.</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ThemeMini bg="#FAFAFA" accent="#6366F1" text="#1f2937" label="Light" />
          <ThemeMini bg="#09090B" accent="#818CF8" text="#FAFAFA" label="Dark" active />
          <ThemeMini
            bg="linear-gradient(135deg, #FAFAFA 50%, #09090B 50%)"
            accent="#818CF8"
            text="#71717a"
            label="System"
          />
        </div>
      </motion.div>

      {/* Spaces */}
      <motion.div
        variants={fadeUp}
        className="rounded-2xl border border-border bg-surface p-6 sm:col-span-2"
      >
        <h3 className="font-display text-base font-bold">Organize with spaces</h3>
        <p className="mt-1 text-sm text-text-secondary">
          Project, topic, life area — name them, color them. Drag items between.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { name: "Inbox", color: "#6B7280" },
            { name: "Work", color: "#22C55E" },
            { name: "Reading", color: "#3B82F6" },
            { name: "Side projects", color: "#EC4899" },
            { name: "Health", color: "#EF4444" },
            { name: "Notes", color: "#EAB308" },
            { name: "Travel", color: "#06B6D4" },
            { name: "Ideas", color: "#8B5CF6" },
            { name: "+ new", color: "#71717A" },
          ].map((s) => (
            <div
              key={s.name}
              className="flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-1.5"
            >
              <div className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              <span className="text-xs font-medium">{s.name}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Sync */}
      <motion.div variants={fadeUp} className="rounded-2xl border border-border bg-surface p-6">
        <h3 className="font-display text-base font-bold">Sync everywhere</h3>
        <p className="mt-1 text-sm text-text-secondary">
          Pro adds cross-device sync. Sign in once.
        </p>
        <div className="mt-4 flex items-center justify-center gap-3 rounded-xl border border-border bg-bg p-4">
          <DeviceMini icon="💻" />
          <DotsLine />
          <CloudIcon />
          <DotsLine />
          <DeviceMini icon="📱" />
        </div>
      </motion.div>

      {/* Privacy */}
      <motion.div
        variants={fadeUp}
        className="rounded-2xl border border-border bg-surface p-6 sm:col-span-2"
      >
        <h3 className="font-display text-base font-bold">Local-first by default</h3>
        <p className="mt-1 text-sm text-text-secondary">
          Free users&apos; data never leaves their browser. No analytics, no tracking, no ads.
          Sign in only when you want sync.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <Pill>🔒 No tracking</Pill>
          <Pill>🚫 No ads</Pill>
          <Pill>📊 No analytics</Pill>
        </div>
      </motion.div>
    </motion.div>
  </section>
)

const ThemeMini = ({
  bg,
  accent,
  text,
  label,
  active,
}: {
  bg: string
  accent: string
  text: string
  label: string
  active?: boolean
}) => (
  <div
    className={`overflow-hidden rounded-lg border ${
      active ? "border-accent" : "border-border"
    }`}
  >
    <div className="relative h-12" style={{ background: bg }}>
      <div
        className="absolute left-1.5 top-1.5 h-1.5 w-6 rounded-full"
        style={{ background: accent }}
      />
      <div
        className="absolute left-1.5 top-4 h-1 w-4 rounded-full opacity-60"
        style={{ background: text }}
      />
    </div>
    <div className="px-2 py-1 text-center text-[10px] font-medium text-text-secondary">
      {label}
    </div>
  </div>
)

const DeviceMini = ({ icon }: { icon: string }) => (
  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-lg">
    {icon}
  </div>
)

const DotsLine = () => (
  <div className="flex gap-1">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className="h-1 w-1 rounded-full bg-accent opacity-60"
        style={{ animation: `pulse 1.5s ${i * 0.15}s ease-in-out infinite` }}
      />
    ))}
  </div>
)

const CloudIcon = () => (
  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-subtle text-accent">
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.5 19a4.5 4.5 0 1 0-1-8.9A6 6 0 0 0 5 13.5 5 5 0 0 0 7 19h10.5z" />
    </svg>
  </div>
)

const Pill = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full border border-border bg-bg px-3 py-1.5 text-text-secondary">
    {children}
  </span>
)

/* ============================================================================
 * PRICING
 * ========================================================================== */

const Pricing = () => (
  <section className="space-y-10">
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={fadeUp}
    >
      <SectionHeader eyebrow="Pricing" title="Free to start. Pro when you sync." />
    </motion.div>

    <motion.div
      className="mx-auto grid max-w-4xl gap-5 sm:grid-cols-2"
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={staggerContainer}
    >
      <PlanCard
        name="Free"
        price="$0"
        priceSub="forever"
        blurb="Everything you need locally"
        bullets={[
          "All core features",
          "Up to 30 items",
          "Up to 20 spaces",
          "10 screenshots",
          "Light + dark themes",
          "⌘+Shift+S quick capture",
        ]}
        cta="Install free"
      />
      <PlanCard
        name="Pro"
        price="$3"
        priceSub="/month"
        priceAlt="or $28/year"
        blurb="Cross-device sync"
        accent
        bullets={[
          "Cross-device cloud sync",
          "Unlimited items",
          "500 screenshots",
          "Priority support",
          "Founder rate $18/yr (first 100)",
          "Everything in Free",
        ]}
        cta="Start free → upgrade in app"
      />
    </motion.div>
  </section>
)

const PlanCard = ({
  name,
  price,
  priceSub,
  priceAlt,
  blurb,
  bullets,
  accent,
  cta,
}: {
  name: string
  price: string
  priceSub?: string
  priceAlt?: string
  blurb: string
  bullets: string[]
  accent?: boolean
  cta: string
}) => (
  <motion.div
    variants={fadeUp}
    className={`flex flex-col gap-6 rounded-2xl border p-7 ${
      accent ? "border-accent/30 bg-accent-subtle" : "border-border bg-surface"
    }`}
  >
    <div>
      <div className="flex items-center gap-2">
        <p className="font-mono text-xs uppercase tracking-widest text-text-muted">{name}</p>
        {accent && (
          <span className="rounded-md border border-accent/30 bg-accent-subtle px-1.5 py-0.5 text-[10px] font-semibold text-accent">
            Recommended
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-4xl font-bold">
        {price}
        {priceSub && (
          <span className="ml-1 text-base font-normal text-text-muted">{priceSub}</span>
        )}
      </p>
      {priceAlt && <p className="mt-1 text-sm text-text-muted">{priceAlt}</p>}
      <p className="mt-3 text-sm text-text-secondary">{blurb}</p>
    </div>
    <ul className="space-y-2.5 text-sm">
      {bullets.map((b) => (
        <li key={b} className="flex items-start gap-2.5">
          <Check />
          <span className="text-text-secondary">{b}</span>
        </li>
      ))}
    </ul>
    {CWS_URL ? (
      <a
        href={CWS_URL}
        target="_blank"
        rel="noopener"
        className={`mt-auto rounded-lg py-2.5 text-center text-sm font-semibold transition-colors ${
          accent
            ? "bg-accent text-white hover:bg-accent-hover"
            : "border border-border bg-bg text-text hover:border-border-hover"
        }`}
      >
        {cta}
      </a>
    ) : (
      <span
        aria-disabled="true"
        className="mt-auto rounded-lg border border-border bg-bg py-2.5 text-center text-sm font-semibold text-text-muted"
      >
        Coming soon
      </span>
    )}
  </motion.div>
)

/* ============================================================================
 * FAQ TEASER
 * ========================================================================== */

const FaqTeaser = () => (
  <section className="mx-auto max-w-3xl space-y-8">
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={fadeUp}
    >
      <SectionHeader eyebrow="Common questions" title="Before you install" />
    </motion.div>

    <motion.div
      className="space-y-3"
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={staggerContainer}
    >
      <FaqItem
        q="Does Tabgrove read my browsing history?"
        a="No. Tabgrove only accesses the title and URL of a tab when you explicitly trigger the save popup. The optional history permission (off by default) lets you surface your most-visited sites locally — nothing leaves your device."
      />
      <FaqItem
        q="What happens when I uninstall?"
        a="Local data is removed with the extension. If you signed in for Pro sync, your Supabase data stays in your account until you request deletion via support."
      />
      <FaqItem
        q="Is my data encrypted?"
        a="Yes. Free-tier data lives in Chrome's encrypted storage. Pro sync uses Supabase with TLS in transit and at rest."
      />
      <FaqItem
        q="Can I cancel Pro anytime?"
        a="Yes. Manage Subscription in Settings opens the Stripe billing portal. Cancellation takes effect at period end; no retention games."
      />
    </motion.div>
    <div className="text-center">
      <a href="/support" className="text-sm text-accent hover:underline">
        See all FAQ →
      </a>
    </div>
  </section>
)

const FaqItem = ({ q, a }: { q: ReactNode; a: ReactNode }) => (
  <motion.details
    variants={fadeUp}
    className="group rounded-xl border border-border bg-surface p-5 [&_summary::-webkit-details-marker]:hidden"
  >
    <summary className="flex cursor-pointer items-center justify-between font-semibold">
      <span>{q}</span>
      <ChevronIcon />
    </summary>
    <p className="mt-3 text-sm leading-relaxed text-text-secondary">{a}</p>
  </motion.details>
)

/* ============================================================================
 * CLOSING CTA
 * ========================================================================== */

const Cta = () => (
  <motion.section
    initial="hidden"
    whileInView="visible"
    viewport={viewport}
    variants={fadeUp}
  >
    <div className="rounded-2xl border border-border bg-surface p-10 text-center sm:p-14">
      <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        Reclaim your new tab.
      </h2>
      <p className="mx-auto mt-4 max-w-lg text-text-secondary">
        Free, takes 10 seconds to install, works immediately. Sign in later if you want sync.
      </p>
      {CWS_URL ? (
        <a
          href={CWS_URL}
          target="_blank"
          rel="noopener"
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          <ChromeLogo />
          Add to Chrome
        </a>
      ) : (
        <span
          aria-disabled="true"
          className="mt-7 inline-flex items-center gap-2 rounded-lg border border-border bg-bg px-5 py-2.5 text-sm font-semibold text-text-muted"
        >
          <ChromeLogo />
          Coming soon on Chrome Web Store
        </span>
      )}
    </div>
  </motion.section>
)

/* ============================================================================
 * Shared primitives + icons
 * ========================================================================== */

const SectionHeader = ({
  eyebrow,
  title,
  blurb,
}: {
  eyebrow: string
  title: string
  blurb?: ReactNode
}) => (
  <div className="text-center">
    <p className="font-mono text-xs uppercase tracking-widest text-text-muted">{eyebrow}</p>
    <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
    {blurb && <p className="mx-auto mt-4 max-w-xl text-text-secondary">{blurb}</p>}
  </div>
)

const Check = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="mt-0.5 shrink-0 text-accent"
    aria-hidden="true"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const ZapIcon = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
  </svg>
)

const HomeIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
)

const CalendarIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

const LibraryIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m16 6 4 14" />
    <path d="M12 6v14" />
    <path d="M8 8v12" />
    <path d="M4 4v16" />
  </svg>
)

const SettingsIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const SearchIcon = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

const ChevronIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="text-text-muted transition-transform group-open:rotate-180"
    aria-hidden="true"
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
)

const ChromeLogo = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0a12 12 0 0 1 10.392 6L13.07 6c-2.32-.06-4.27 1.39-5.18 3.45L4.6 4.55A11.94 11.94 0 0 1 12 0zM1.6 6.83l3.85 6.67a4.96 4.96 0 0 0 4.43 2.5l-3.43 5.96A12 12 0 0 1 1.6 6.83zm22.4 5.17a12 12 0 0 1-13.32 11.94l4.66-7.96a4.97 4.97 0 0 0 2.96-4.81L23.31 6c.45 1.85.69 3.86.69 6zm-12-3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />
  </svg>
)

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="mx-0.5 rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-text">
    {children}
  </kbd>
)
