import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Logo, LogoMark } from '../components/ui'
import { useForms } from '../store'
import { isTypingTarget, openCommandPalette } from '../components/KeyboardNav'

interface TocItem {
  id: string
  title: string
  depth: 2 | 3
}

interface DocPage {
  id: string
  title: string
  category: string
  desc: string
  badge?: string
  toc: TocItem[]
}

const DOC_PAGES: DocPage[] = [
  {
    id: 'introduction',
    title: 'Introduction',
    category: 'Overview',
    desc: 'What Folly is, how the document-first canvas works, and how it compares to hosted form builders.',
    toc: [
      { id: 'what-is-folly', title: 'What is Folly?', depth: 2 },
      { id: 'core-philosophy', title: 'Core principles', depth: 2 },
      { id: 'unlimited-intake', title: 'No response caps', depth: 3 },
      { id: 'notion-editor', title: 'Document canvas', depth: 3 },
      { id: 'quick-comparison', title: 'Comparison', depth: 2 },
    ],
  },
  {
    id: 'architecture',
    title: 'Architecture',
    category: 'Overview',
    badge: 'Tech',
    desc: 'React SPA, Zustand optimistic state, Express 5 API, and PostgreSQL JSONB storage.',
    toc: [
      { id: 'system-overview', title: 'System topology', depth: 2 },
      { id: 'client-architecture', title: 'Client architecture', depth: 2 },
      { id: 'optimistic-persistence', title: 'Optimistic sync', depth: 3 },
      { id: 'hardened-state-machine', title: 'Form navigation', depth: 3 },
      { id: 'backend-database', title: 'Database schema', depth: 2 },
      { id: 'data-flow-diagram', title: 'Data flow', depth: 2 },
    ],
  },
  {
    id: 'how-to-use',
    title: 'Building forms',
    category: 'User Guide',
    desc: 'Keyboard shortcuts, slash commands, available block types, and multi-column layouts.',
    toc: [
      { id: 'canvas-model', title: 'Document canvas', depth: 2 },
      { id: 'slash-menu', title: 'Slash menu & keys', depth: 2 },
      { id: 'keyboard-navigation', title: 'Keybindings', depth: 3 },
      { id: 'block-palette', title: 'Block types', depth: 2 },
      { id: 'multi-column-splits', title: 'Multi-column rows', depth: 2 },
    ],
  },
  {
    id: 'logic-and-routing',
    title: 'Logic & scoring',
    category: 'User Guide',
    desc: 'Conditional visibility, page jumps, answer piping, and quiz scoring.',
    toc: [
      { id: 'conditional-rules', title: 'Show / hide rules', depth: 2 },
      { id: 'page-jumps', title: 'Page jumps', depth: 2 },
      { id: 'empty-page-skipping', title: 'Empty page skipping', depth: 3 },
      { id: 'history-back-safety', title: 'Back navigation', depth: 3 },
      { id: 'answer-piping', title: 'Answer piping (@)', depth: 2 },
      { id: 'quiz-scoring', title: 'Quiz scoring', depth: 2 },
    ],
  },
  {
    id: 'custom-css',
    title: 'Custom CSS',
    category: 'User Guide',
    desc: 'Style individual questions, option cards, badges, and buttons using deterministic CSS selectors.',
    toc: [
      { id: 'css-architecture', title: 'How CSS applies', depth: 2 },
      { id: 'question-selectors', title: 'Selectors', depth: 2 },
      { id: 'copyable-recipes', title: 'Starter recipes', depth: 2 },
    ],
  },
  {
    id: 'self-hosting',
    title: 'Self-hosting',
    category: 'Operations',
    badge: 'Docker',
    desc: 'Deploy Folly on your own infrastructure with Docker Compose or Node.js + Postgres.',
    toc: [
      { id: 'docker-compose', title: 'Docker Compose', depth: 2 },
      { id: 'local-node-setup', title: 'Local Node.js', depth: 2 },
      { id: 'env-variables', title: 'Environment vars', depth: 2 },
      { id: 'reverse-proxy', title: 'Reverse proxy', depth: 2 },
    ],
  },
  {
    id: 'api-reference',
    title: 'REST API',
    category: 'Developers',
    badge: 'HTTP',
    desc: 'Exact Express 5 endpoints implemented in server/index.mjs and JSONB payloads.',
    toc: [
      { id: 'api-overview', title: 'Overview', depth: 2 },
      { id: 'forms-endpoints', title: 'Forms endpoints', depth: 2 },
      { id: 'form-json-schema', title: 'Block schema', depth: 3 },
      { id: 'submissions-endpoints', title: 'Submissions API', depth: 2 },
      { id: 'submission-payload', title: 'Payload format', depth: 3 },
    ],
  },
  {
    id: 'mcp-agents',
    title: 'MCP server',
    category: 'Developers',
    badge: 'MCP',
    desc: 'Connect Claude, Cursor, or any MCP client to create, inspect, and manage Folly forms.',
    toc: [
      { id: 'mcp-overview', title: 'Overview', depth: 2 },
      { id: 'agent-primitives', title: 'Available tools', depth: 2 },
      { id: 'conversational-flow', title: 'Example workflow', depth: 3 },
      { id: 'connecting-clients', title: 'Client setup', depth: 2 },
    ],
  },
]

const CSS_RECIPES = [
  {
    name: 'Compact underline inputs',
    code: `.q input[type="text"],
.q input[type="email"],
.q textarea {
  border-width: 0 0 1px 0;
  border-radius: 0;
  padding-left: 0;
  background: transparent;
}`,
  },
  {
    name: 'Pill choice options',
    code: `.q-multi .q-option {
  border-radius: 9999px;
  padding: 0.6rem 1.2rem;
}

.q-multi .q-badge {
  border-radius: 9999px;
}`,
  },
  {
    name: 'Highlighter accent on Q1',
    code: `.q1 {
  padding-left: 1rem;
  border-left: 2px solid #f4d03f;
}`,
  },
]

export default function Docs() {
  const { pageId } = useParams<{ pageId?: string }>()
  const navigate = useNavigate()

  const currentPage = useMemo(() => {
    return DOC_PAGES.find((p) => p.id === pageId) || DOC_PAGES[0]
  }, [pageId])

  const [activeHeadingId, setActiveHeadingId] = useState<string>(currentPage.toc[0]?.id || '')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')
  const filterRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setActiveHeadingId(currentPage.toc[0]?.id || '')
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [currentPage.id])

  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY + 130
      for (let i = currentPage.toc.length - 1; i >= 0; i--) {
        const item = currentPage.toc[i]
        const el = document.getElementById(item.id)
        if (el && el.offsetTop <= scrollPos) {
          setActiveHeadingId(item.id)
          break
        }
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [currentPage])

  const scrollToHeading = (id: string) => {
    setActiveHeadingId(id)
    const el = document.getElementById(id)
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 84
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }

  const copySnippet = (code: string, idx: number) => {
    navigator.clipboard.writeText(code)
    setCopiedIndex(idx)
    setTimeout(() => setCopiedIndex(null), 2000)
  }

  const ITEM_HEIGHT = 34
  const pathData = useMemo(() => {
    if (currentPage.toc.length === 0) return ''
    let d = ''
    currentPage.toc.forEach((item, i) => {
      const x = item.depth === 2 ? 8 : 20
      const y = i * ITEM_HEIGHT + 17
      if (i === 0) {
        d += `M ${x} ${y}`
      } else {
        const prevItem = currentPage.toc[i - 1]
        const prevX = prevItem.depth === 2 ? 8 : 20
        const prevY = (i - 1) * ITEM_HEIGHT + 17
        if (prevX === x) {
          d += ` L ${x} ${y}`
        } else {
          const midY = (prevY + y) / 2
          d += ` C ${prevX} ${midY}, ${x} ${midY}, ${x} ${y}`
        }
      }
    })
    return d
  }, [currentPage.toc])

  const activeIndex = Math.max(
    0,
    currentPage.toc.findIndex((t) => t.id === activeHeadingId),
  )
  const activeX = currentPage.toc[activeIndex]?.depth === 2 ? 8 : 20
  const activeY = activeIndex * ITEM_HEIGHT + 17

  const currentIdx = DOC_PAGES.findIndex((p) => p.id === currentPage.id)
  const prevPage = currentIdx > 0 ? DOC_PAGES[currentIdx - 1] : null
  const nextPage = currentIdx < DOC_PAGES.length - 1 ? DOC_PAGES[currentIdx + 1] : null

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        e.preventDefault()
        setMobileMenuOpen(false)
        return
      }
      if (e.key === 'Escape' && document.activeElement === filterRef.current) {
        e.preventDefault()
        filterRef.current?.blur()
        return
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '/') {
        e.preventDefault()
        requestAnimationFrame(() => filterRef.current?.focus())
      } else if (e.key === '[' && prevPage) {
        e.preventDefault()
        navigate(`/docs/${prevPage.id}`)
      } else if (e.key === ']' && nextPage) {
        e.preventDefault()
        navigate(`/docs/${nextPage.id}`)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileMenuOpen, navigate, prevPage, nextPage])

  const categories = useMemo(() => {
    const map: Record<string, DocPage[]> = {}
    DOC_PAGES.forEach((p) => {
      if (!map[p.category]) map[p.category] = []
      map[p.category].push(p)
    })
    return map
  }, [])

  const startNewForm = () => {
    const f = useForms.getState().createForm()
    navigate(`/editor/${f.id}`)
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Logo />
            <span className="hidden rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-muted sm:inline-block">
              Docs
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCommandPalette}
              className="hidden min-h-[36px] items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-[12px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink sm:inline-flex"
              title="Command palette (⌘K)"
            >
              <span>Search</span>
              <kbd className="ui-kbd">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex min-h-[36px] items-center rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-subtle lg:hidden"
            >
              Menu
            </button>
            <Link
              to="/forms"
              className="hidden min-h-[36px] items-center rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle sm:inline-flex"
            >
              Workspace
            </Link>
            <button
              type="button"
              onClick={startNewForm}
              title="Create new form (C)"
              className="inline-flex min-h-[36px] items-center gap-2 rounded-md bg-ink px-3.5 py-1.5 text-[12px] font-medium text-canvas transition-opacity hover:opacity-90"
            >
              <span>New form</span>
              <kbd className="hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-canvas sm:inline-flex">
                C
              </kbd>
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="animate-fade fixed inset-0 z-50 flex bg-black/30 lg:hidden">
          <div className="flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto overscroll-contain border-r border-line bg-surface p-5">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <span className="text-sm font-semibold text-ink">Documentation</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close docs menu"
                className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink"
              >
                ×
              </button>
            </div>
            <nav className="space-y-5">
              {Object.entries(categories).map(([cat, pages]) => (
                <div key={cat} className="space-y-1">
                  <div className="px-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                    {cat}
                  </div>
                  {pages.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        navigate(`/docs/${p.id}`)
                        setMobileMenuOpen(false)
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors ${
                        currentPage.id === p.id
                          ? 'bg-subtle font-medium text-ink'
                          : 'text-ink-muted hover:bg-subtle/60 hover:text-ink'
                      }`}
                    >
                      <span>{p.title}</span>
                      {p.badge && (
                        <span className="shrink-0 rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle">
                          {p.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_220px] xl:gap-12">
          {/* Left sidebar */}
          <aside className="hidden lg:block sticky top-20 space-y-5">
            <input
              ref={filterRef}
              type="search"
              aria-label="Filter documentation topics"
              placeholder="Filter topics… (/)"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="ui-input w-full px-3 py-1.5 text-[13px]"
            />

            <nav className="space-y-5">
              {Object.entries(categories).map(([category, pages]) => {
                const filtered = pages.filter((p) =>
                  p.title.toLowerCase().includes(searchFilter.toLowerCase()),
                )
                if (filtered.length === 0) return null
                return (
                  <div key={category} className="space-y-1">
                    <div className="px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                      {category}
                    </div>
                    <div className="space-y-0.5">
                      {filtered.map((p) => {
                        const isActive = currentPage.id === p.id
                        return (
                          <Link
                            key={p.id}
                            to={`/docs/${p.id}`}
                            className={`flex items-center justify-between gap-2 rounded-md border-l-2 px-2.5 py-1.5 text-[13px] transition-colors ${
                              isActive
                                ? 'border-mark bg-subtle font-medium text-ink'
                                : 'border-transparent text-ink-muted hover:bg-subtle/60 hover:text-ink'
                            }`}
                          >
                            <span className="leading-snug">{p.title}</span>
                            {p.badge && (
                              <span className="shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle">
                                {p.badge}
                              </span>
                            )}
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </nav>

            <div className="border-t border-line pt-4">
              <a
                href="https://github.com/dionjoshualobo/folly.so"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between px-2.5 text-[12px] text-ink-muted hover:text-ink"
              >
                <span>GitHub repository</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </aside>

          {/* Main article */}
          <main className="min-w-0 max-w-3xl space-y-10">
            <div className="border-b border-line pb-6">
              <div className="mb-2.5 flex items-center gap-2 font-mono text-[11px] text-ink-subtle">
                <span className="uppercase tracking-[0.06em]">{currentPage.category}</span>
                {currentPage.badge && (
                  <span className="rounded border border-line bg-surface px-1.5 py-0.5 text-ink-muted">
                    {currentPage.badge}
                  </span>
                )}
              </div>
              <h1 className="text-[32px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">
                {currentPage.title}
              </h1>
              <p className="mt-2.5 text-[16px] leading-relaxed text-ink-muted">
                {currentPage.desc}
              </p>
            </div>

            {currentPage.id === 'introduction' && <IntroductionDoc />}
            {currentPage.id === 'architecture' && <ArchitectureDoc />}
            {currentPage.id === 'how-to-use' && <HowToUseDoc />}
            {currentPage.id === 'logic-and-routing' && <LogicAndRoutingDoc />}
            {currentPage.id === 'custom-css' && <CustomCssDoc onCopy={copySnippet} copiedIdx={copiedIndex} />}
            {currentPage.id === 'self-hosting' && <SelfHostingDoc />}
            {currentPage.id === 'api-reference' && <ApiReferenceDoc />}
            {currentPage.id === 'mcp-agents' && <McpAgentsDoc />}

            <div className="grid grid-cols-1 gap-3 border-t border-line pt-8 sm:grid-cols-2">
              {prevPage ? (
                <Link
                  to={`/docs/${prevPage.id}`}
                  className="rounded-md border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong"
                >
                  <div className="font-mono text-[11px] text-ink-subtle">← Previous</div>
                  <div className="mt-1 text-[14px] font-medium text-ink">{prevPage.title}</div>
                </Link>
              ) : (
                <div />
              )}
              {nextPage && (
                <Link
                  to={`/docs/${nextPage.id}`}
                  className="rounded-md border border-line bg-surface p-4 text-right transition-colors hover:border-line-strong"
                >
                  <div className="font-mono text-[11px] text-ink-subtle">Next →</div>
                  <div className="mt-1 text-[14px] font-medium text-ink">{nextPage.title}</div>
                </Link>
              )}
            </div>
          </main>

          {/* Right TOC rail */}
          <aside className="hidden xl:block sticky top-20">
            <div className="mb-3 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
              On this page
            </div>
            <div className="relative" style={{ minHeight: currentPage.toc.length * ITEM_HEIGHT }}>
              <svg className="pointer-events-none absolute left-0 top-0 h-full w-8" style={{ overflow: 'visible' }} aria-hidden="true">
                <path d={pathData} fill="none" stroke="var(--border-strong)" strokeWidth="1.25" strokeLinecap="round" />
                <g
                  style={{
                    transform: `translate(${activeX}px, ${activeY}px)`,
                    transition: 'transform 0.18s ease-out',
                  }}
                >
                  <circle r="4" fill="#f4d03f" stroke="#171614" strokeWidth="1.25" />
                </g>
              </svg>

              <div className="relative flex flex-col">
                {currentPage.toc.map((item) => {
                  const isActive = activeHeadingId === item.id
                  const isSub = item.depth === 3
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToHeading(item.id)}
                      className={`flex items-center text-left text-[12px] leading-snug transition-colors ${
                        isSub ? 'pl-8' : 'pl-5'
                      } ${
                        isActive ? 'font-medium text-ink' : 'text-ink-subtle hover:text-ink'
                      }`}
                      style={{ minHeight: ITEM_HEIGHT }}
                    >
                      <span>{item.title}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>

      <footer className="mt-16 border-t border-line bg-surface px-6 py-8 text-[12px] text-ink-muted">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <LogoMark className="h-5 w-5 text-[10px]" />
            <span className="font-medium text-ink">folly.so</span>
          </div>
          <div className="flex gap-5">
            <Link to="/" className="hover:text-ink">Home</Link>
            <Link to="/forms" className="hover:text-ink">Workspace</Link>
            <a href="https://github.com/dionjoshualobo/folly.so" target="_blank" rel="noreferrer" className="hover:text-ink">GitHub</a>
          </div>
          <span className="text-ink-subtle">Open-source form builder</span>
        </div>
      </footer>
    </div>
  )
}

/* =========================================================================
   Sub-page components
   ========================================================================= */

const H2_CLS = 'text-[22px] font-semibold tracking-tight text-ink scroll-mt-24'
const H3_CLS = 'text-[16px] font-semibold text-ink scroll-mt-24'
const P_CLS = 'text-[15px] leading-relaxed text-ink-muted'
const CODE_BLOCK_CLS =
  'overflow-x-auto rounded-md border border-line bg-[#18191d] p-4 font-mono text-[12px] leading-relaxed text-[#f3f2ef]'
const INLINE_CODE_CLS = 'rounded bg-subtle px-1.5 py-0.5 font-mono text-[12px] text-ink'
const TABLE_WRAP_CLS = 'overflow-x-auto rounded-md border border-line bg-surface'

function IntroductionDoc() {
  return (
    <div className="space-y-10">
      <section id="what-is-folly" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>What is Folly?</h2>
        <p className={P_CLS}>
          Folly is an open-source, self-hostable form builder designed around a calm document canvas. Instead of dragging widgets out of nested sidebars, you write questions like a Notion page, press <kbd className="ui-kbd">/</kbd> to insert fields, and publish straight to your own Postgres database.
        </p>
      </section>

      <section id="core-philosophy" className="space-y-4 scroll-mt-24">
        <h2 className={H2_CLS}>Core principles</h2>
        <div id="unlimited-intake" className="rounded-md border border-line bg-surface p-5 scroll-mt-24">
          <h3 className={H3_CLS}>No response caps</h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink-muted">
            Self-hosted on your own PostgreSQL instance with no paywalls, response limits, or third-party tracking pixels.
          </p>
        </div>
        <div id="notion-editor" className="rounded-md border border-line bg-surface p-5 scroll-mt-24">
          <h3 className={H3_CLS}>Keyboard-first document canvas</h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink-muted">
            Type <code className={INLINE_CODE_CLS}>/</code> at the start of any line to insert inputs, choices, ratings, or page breaks. Reorder with <kbd className="ui-kbd">Alt+↑↓</kbd> and duplicate with <kbd className="ui-kbd">⌘D</kbd>.
          </p>
        </div>
      </section>

      <section id="quick-comparison" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Comparison</h2>
        <div className={TABLE_WRAP_CLS}>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-canvas text-[12px] font-medium text-ink-muted">
              <tr>
                <th className="p-3">Capability</th>
                <th className="p-3 text-ink">Folly</th>
                <th className="p-3">Typeform</th>
                <th className="p-3">Tally Free</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="p-3 text-ink-muted">Responses</td>
                <td className="p-3 font-medium text-ink">Unlimited (self-hosted)</td>
                <td className="p-3 text-ink-muted">10 / month</td>
                <td className="p-3 text-ink-muted">Unlimited</td>
              </tr>
              <tr>
                <td className="p-3 text-ink-muted">Custom CSS</td>
                <td className="p-3 font-medium text-ink">Included</td>
                <td className="p-3 text-ink-muted">Enterprise</td>
                <td className="p-3 text-ink-muted">Pro</td>
              </tr>
              <tr>
                <td className="p-3 text-ink-muted">Self-hostable</td>
                <td className="p-3 font-medium text-ink">Yes (Docker Compose)</td>
                <td className="p-3 text-ink-muted">No</td>
                <td className="p-3 text-ink-muted">No</td>
              </tr>
              <tr>
                <td className="p-3 text-ink-muted">MCP server</td>
                <td className="p-3 font-medium text-ink">Built in</td>
                <td className="p-3 text-ink-muted">No</td>
                <td className="p-3 text-ink-muted">No</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function ArchitectureDoc() {
  return (
    <div className="space-y-10">
      <section id="system-overview" className="space-y-4 scroll-mt-24">
        <h2 className={H2_CLS}>System topology</h2>
        <p className={P_CLS}>
          Folly keeps the architecture intentionally small: a React SPA holding optimistic state in Zustand, backed by an Express 5 API persisting JSONB documents in PostgreSQL.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-line bg-surface p-4">
            <div className="font-mono text-[11px] text-ink-subtle">Frontend</div>
            <div className="mt-1 text-[14px] font-semibold text-ink">React 18 + Vite</div>
            <div className="mt-1 text-[12px] text-ink-muted">Zustand store with optimistic updates</div>
          </div>
          <div className="rounded-md border border-line bg-surface p-4">
            <div className="font-mono text-[11px] text-ink-subtle">API</div>
            <div className="mt-1 text-[14px] font-semibold text-ink">Express 5</div>
            <div className="mt-1 text-[12px] text-ink-muted">REST + static SPA delivery on :3001</div>
          </div>
          <div className="rounded-md border border-line bg-surface p-4">
            <div className="font-mono text-[11px] text-ink-subtle">Storage</div>
            <div className="mt-1 text-[14px] font-semibold text-ink">PostgreSQL 16</div>
            <div className="mt-1 text-[12px] text-ink-muted">JSONB forms & submissions on :5440</div>
          </div>
        </div>
      </section>

      <section id="client-architecture" className="space-y-5 scroll-mt-24">
        <h2 className={H2_CLS}>Client architecture</h2>
        <div id="optimistic-persistence" className="space-y-2 scroll-mt-24">
          <h3 className={H3_CLS}>Optimistic sync</h3>
          <p className={P_CLS}>
            Edits apply immediately to the in-memory store (<code className={INLINE_CODE_CLS}>src/store.ts</code>) and flush to <code className={INLINE_CODE_CLS}>PATCH /api/forms/:id</code> on a 350ms debounce.
          </p>
        </div>
        <div id="hardened-state-machine" className="space-y-2 scroll-mt-24">
          <h3 className={H3_CLS}>Form navigation</h3>
          <p className={P_CLS}>
            Public forms split pages canonically via <code className={INLINE_CODE_CLS}>splitBlocksByPage()</code>, skip intermediate pages whose questions are all hidden by logic, and track jumps in a history stack so Back always returns to the page the respondent actually visited.
          </p>
        </div>
      </section>

      <section id="backend-database" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Database schema</h2>
        <div className={CODE_BLOCK_CLS}>
          <pre>{`CREATE TABLE IF NOT EXISTS forms (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submissions (
  id text PRIMARY KEY,
  form_id text NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);`}</pre>
        </div>
      </section>

      <section id="data-flow-diagram" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Data flow</h2>
        <div className="space-y-3 rounded-md border border-line bg-surface p-4 font-mono text-[12px] text-ink-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-subtle px-2 py-0.5 text-ink">Creator</span> →
            <span>Editor</span> →
            <span className="rounded bg-subtle px-2 py-0.5 text-ink">PATCH /api/forms/:id</span> →
            <span>Postgres JSONB</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <span className="rounded bg-subtle px-2 py-0.5 text-ink">Respondent</span> →
            <span>PublicForm (/r/:id)</span> →
            <span className="rounded bg-subtle px-2 py-0.5 text-ink">POST /api/forms/:id/submissions</span> →
            <span>Postgres JSONB</span>
          </div>
        </div>
      </section>
    </div>
  )
}

function HowToUseDoc() {
  return (
    <div className="space-y-10">
      <section id="canvas-model" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Document canvas</h2>
        <p className={P_CLS}>
          Click any line to write a question directly. Type <kbd className="ui-kbd">/</kbd> at the start of a line (or after a space) to insert a block. Regular slashes inside URLs or phrases like <code className={INLINE_CODE_CLS}>and/or</code> do not open the menu.
        </p>
      </section>

      <section id="slash-menu" className="space-y-4 scroll-mt-24">
        <h2 className={H2_CLS}>Slash menu & keys</h2>
        <div id="keyboard-navigation" className={TABLE_WRAP_CLS}>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-canvas text-[12px] font-medium text-ink-muted">
              <tr>
                <th className="p-3">Shortcut</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr><td className="p-3"><kbd className="ui-kbd">/</kbd></td><td className="p-3 text-ink-muted">Open block picker</td></tr>
              <tr><td className="p-3"><kbd className="ui-kbd">Enter</kbd></td><td className="p-3 text-ink-muted">Insert next block below</td></tr>
              <tr><td className="p-3"><kbd className="ui-kbd">Backspace</kbd></td><td className="p-3 text-ink-muted">Remove empty block</td></tr>
              <tr><td className="p-3"><kbd className="ui-kbd">Alt+↑ / ↓</kbd></td><td className="p-3 text-ink-muted">Move active block up or down</td></tr>
              <tr><td className="p-3"><kbd className="ui-kbd">⌘D</kbd></td><td className="p-3 text-ink-muted">Duplicate active block</td></tr>
              <tr><td className="p-3"><kbd className="ui-kbd">⌘Z / ⌘⇧Z</kbd></td><td className="p-3 text-ink-muted">Undo / redo</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="block-palette" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Block types</h2>
        <ul className="space-y-2 text-[14px] leading-relaxed text-ink-muted">
          <li><strong className="font-medium text-ink">Inputs:</strong> Short text, Long text, Number, Email, Phone, Link, Date, Time, File upload, Address, Signature, Payment.</li>
          <li><strong className="font-medium text-ink">Choices:</strong> Multiple choice, Checkbox, Dropdown, Multi-select, Ranking, Matrix.</li>
          <li><strong className="font-medium text-ink">Scales:</strong> Rating, CSAT (1–5), Linear scale, NPS (0–10), Score calculation.</li>
          <li><strong className="font-medium text-ink">Structure:</strong> Headings (H1–H3), Label, Text, Divider, Image, Embed, Page break, Thank-you page.</li>
        </ul>
      </section>

      <section id="multi-column-splits" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Multi-column rows</h2>
        <p className={P_CLS}>
          Drag a block’s grip handle toward the left or right edge of another block until the vertical marker appears. Columns collapse to a single stack automatically below <code className={INLINE_CODE_CLS}>576px</code>.
        </p>
      </section>
    </div>
  )
}

function LogicAndRoutingDoc() {
  return (
    <div className="space-y-10">
      <section id="conditional-rules" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Show / hide rules</h2>
        <p className={P_CLS}>
          Open any block’s settings gear to add visibility conditions. Multiple conditions combine with logical AND; review all active rules inside the <strong className="font-medium text-ink">Logic</strong> drawer.
        </p>
      </section>
      <section id="page-jumps" className="space-y-4 scroll-mt-24">
        <h2 className={H2_CLS}>Page jumps</h2>
        <div id="empty-page-skipping" className="space-y-1.5 scroll-mt-24">
          <h3 className={H3_CLS}>Empty page skipping</h3>
          <p className={P_CLS}>If conditions hide every question on an intermediate page, the form skips straight to the next visible page or submits.</p>
        </div>
        <div id="history-back-safety" className="space-y-1.5 scroll-mt-24">
          <h3 className={H3_CLS}>Back navigation</h3>
          <p className={P_CLS}>Clicking Back pops the exact previously visited page from a history stack rather than decrementing blindly.</p>
        </div>
      </section>
      <section id="answer-piping" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Answer piping (@)</h2>
        <p className={P_CLS}>Reference prior answers or hidden URL parameters in headings, questions, or the thank-you screen using <code className={INLINE_CODE_CLS}>@FieldName</code>.</p>
      </section>
      <section id="quiz-scoring" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Quiz scoring</h2>
        <p className={P_CLS}>Mark correct options and point values in block settings, or insert a Score block to sum earlier numeric and rated answers.</p>
      </section>
    </div>
  )
}

function CustomCssDoc({ onCopy, copiedIdx }: { onCopy: (code: string, idx: number) => void; copiedIdx: number | null }) {
  return (
    <div className="space-y-10">
      <section id="css-architecture" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>How CSS applies</h2>
        <p className={P_CLS}>
          Paste rules into <strong className="font-medium text-ink">Design → CSS</strong> inside the editor. Changes autosave and inject directly into the public form runner.
        </p>
      </section>

      <section id="question-selectors" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Selectors</h2>
        <div className={TABLE_WRAP_CLS}>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-canvas text-[12px] font-medium text-ink-muted">
              <tr>
                <th className="p-3">Selector</th>
                <th className="p-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr><td className="p-3"><code className={INLINE_CODE_CLS}>.q</code> / <code className={INLINE_CODE_CLS}>.tally-question</code></td><td className="p-3 text-ink-muted">Every visible question block</td></tr>
              <tr><td className="p-3"><code className={INLINE_CODE_CLS}>.q1</code>, <code className={INLINE_CODE_CLS}>.q2</code>…</td><td className="p-3 text-ink-muted">Visible question by index</td></tr>
              <tr><td className="p-3"><code className={INLINE_CODE_CLS}>.q-option</code> / <code className={INLINE_CODE_CLS}>.q-badge</code></td><td className="p-3 text-ink-muted">Choice rows and letter keycaps</td></tr>
              <tr><td className="p-3"><code className={INLINE_CODE_CLS}>.tally-form-title</code></td><td className="p-3 text-ink-muted">Title and description header</td></tr>
              <tr><td className="p-3"><code className={INLINE_CODE_CLS}>.tally-submit-button</code></td><td className="p-3 text-ink-muted">Next / Submit button</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="copyable-recipes" className="space-y-4 scroll-mt-24">
        <h2 className={H2_CLS}>Starter recipes</h2>
        {CSS_RECIPES.map((recipe, idx) => (
          <div key={recipe.name} className="overflow-hidden rounded-md border border-line bg-[#18191d]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
              <span className="text-[12px] font-medium text-[#f3f2ef]">{recipe.name}</span>
              <button
                type="button"
                onClick={() => onCopy(recipe.code, idx)}
                className="rounded border border-white/20 px-2.5 py-0.5 font-mono text-[11px] text-[#f3f2ef] hover:bg-white/10"
              >
                {copiedIdx === idx ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-[#f3f2ef]">{recipe.code}</pre>
          </div>
        ))}
      </section>
    </div>
  )
}

function SelfHostingDoc() {
  return (
    <div className="space-y-10">
      <section id="docker-compose" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Docker Compose</h2>
        <div className={CODE_BLOCK_CLS}>
          <pre>{`git clone https://github.com/dionjoshualobo/folly.so.git
cd folly.so
docker compose up -d --build`}</pre>
        </div>
        <p className={P_CLS}>Serves the app and API on <code className={INLINE_CODE_CLS}>http://localhost:3001</code> and Postgres on port <code className={INLINE_CODE_CLS}>5440</code>.</p>
      </section>

      <section id="local-node-setup" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Local Node.js</h2>
        <div className={CODE_BLOCK_CLS}>
          <pre>{`npm install
cp .env.example .env
npm run dev   # Postgres :5440, API :3001, Vite :5173`}</pre>
        </div>
      </section>

      <section id="env-variables" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Environment variables</h2>
        <div className={TABLE_WRAP_CLS}>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-canvas text-[12px] font-medium text-ink-muted">
              <tr>
                <th className="p-3">Variable</th>
                <th className="p-3">Default</th>
                <th className="p-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="p-3 font-mono text-[12px] text-ink">DATABASE_URL</td>
                <td className="p-3 font-mono text-[12px] text-ink-muted">postgres://folly:folly@localhost:5440/folly</td>
                <td className="p-3 text-ink-muted">PostgreSQL connection string</td>
              </tr>
              <tr>
                <td className="p-3 font-mono text-[12px] text-ink">PORT</td>
                <td className="p-3 font-mono text-[12px] text-ink-muted">3001</td>
                <td className="p-3 text-ink-muted">Express API & static port</td>
              </tr>
              <tr>
                <td className="p-3 font-mono text-[12px] text-ink">SEED_DEMO</td>
                <td className="p-3 font-mono text-[12px] text-ink-muted">true</td>
                <td className="p-3 text-ink-muted">Seed sample forms when empty</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="reverse-proxy" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Reverse proxy</h2>
        <p className={P_CLS}>Forward HTTPS traffic from Nginx, Caddy, or Cloudflare Tunnel to port <code className={INLINE_CODE_CLS}>3001</code>.</p>
      </section>
    </div>
  )
}

function ApiReferenceDoc() {
  const endpoints = [
    { method: 'GET', path: '/api/health', desc: 'Database connectivity check.' },
    { method: 'GET', path: '/api/forms', desc: 'List all forms with submission counts.' },
    { method: 'POST', path: '/api/forms', desc: 'Create or upsert a form JSONB document.' },
    { method: 'GET', path: '/api/forms/:id', desc: 'Fetch a form by ID or custom slug.' },
    { method: 'PATCH', path: '/api/forms/:id', desc: 'Replace/update a matching form document.' },
    { method: 'DELETE', path: '/api/forms/:id', desc: 'Delete a form and cascade its submissions.' },
  ]
  const subEndpoints = [
    { method: 'GET', path: '/api/forms/:id/submissions', desc: 'List submissions ordered by submittedAt descending.' },
    { method: 'POST', path: '/api/forms/:id/submissions', desc: 'Record a submission (idempotent on client-generated submission.id).' },
    { method: 'DELETE', path: '/api/submissions/:id', desc: 'Delete a single submission by ID.' },
    { method: 'POST', path: '/api/test-webhook', desc: 'Send a test JSON payload to a configured webhook URL.' },
  ]

  return (
    <div className="space-y-10">
      <section id="api-overview" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Overview</h2>
        <p className={P_CLS}>
          All endpoints live under <code className={INLINE_CODE_CLS}>/api</code> in <code className={INLINE_CODE_CLS}>server/index.mjs</code> and operate directly on JSONB documents.
        </p>
      </section>

      <section id="forms-endpoints" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Forms endpoints</h2>
        <div className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
          {endpoints.map((ep) => (
            <div key={`${ep.method}-${ep.path}`} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
              <code className="w-16 shrink-0 rounded bg-subtle px-2 py-0.5 text-center font-mono text-[11px] font-semibold text-ink">
                {ep.method}
              </code>
              <code className="shrink-0 font-mono text-[12px] font-medium text-ink">{ep.path}</code>
              <span className="text-[13px] text-ink-muted">{ep.desc}</span>
            </div>
          ))}
        </div>

        <div id="form-json-schema" className="mt-6 space-y-2 scroll-mt-24">
          <h3 className={H3_CLS}>Block schema</h3>
          <div className={CODE_BLOCK_CLS}>
            <pre>{`{
  "id": "block_8f3a1",
  "type": "multipleChoice",
  "text": "What is your preferred deployment?",
  "required": true,
  "options": [
    { "id": "opt_1", "label": "Docker Compose" },
    { "id": "opt_2", "label": "Node.js + Postgres" }
  ],
  "showIf": [
    { "fieldId": "block_prev", "op": "equals", "value": "Yes" }
  ]
}`}</pre>
          </div>
        </div>
      </section>

      <section id="submissions-endpoints" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Submissions API</h2>
        <div className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
          {subEndpoints.map((ep) => (
            <div key={`${ep.method}-${ep.path}`} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
              <code className="w-16 shrink-0 rounded bg-subtle px-2 py-0.5 text-center font-mono text-[11px] font-semibold text-ink">
                {ep.method}
              </code>
              <code className="shrink-0 font-mono text-[12px] font-medium text-ink">{ep.path}</code>
              <span className="text-[13px] text-ink-muted">{ep.desc}</span>
            </div>
          ))}
        </div>

        <div id="submission-payload" className="mt-6 space-y-2 scroll-mt-24">
          <h3 className={H3_CLS}>Payload format</h3>
          <div className={CODE_BLOCK_CLS}>
            <pre>{`{
  "submission": {
    "id": "sub_1a2b3c",
    "formId": "demo-feedback",
    "submittedAt": 1773412995000,
    "answers": {
      "block_name": "Priya Sharma",
      "block_choice": "Docker Compose"
    }
  }
}`}</pre>
          </div>
        </div>
      </section>
    </div>
  )
}

function McpAgentsDoc() {
  const tools = [
    { name: 'list_forms', desc: 'List forms with IDs, slugs, and response counts.' },
    { name: 'get_form', desc: 'Inspect a form document and its blocks by ID or slug.' },
    { name: 'create_form', desc: 'Initialize a new form with title, description, and optional slug.' },
    { name: 'add_blocks', desc: 'Append one or more typed question or layout blocks.' },
    { name: 'generate_form', desc: 'Create a complete form with blocks and theme in one call.' },
    { name: 'update_form_settings', desc: 'Update theme, thank-you settings, limits, or custom CSS.' },
    { name: 'list_submissions', desc: 'Retrieve recorded answers for a form.' },
    { name: 'delete_form', desc: 'Remove a form and its submissions permanently.' },
  ]

  return (
    <div className="space-y-10">
      <section id="mcp-overview" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Overview</h2>
        <p className={P_CLS}>
          Folly ships a stdio Model Context Protocol server at <code className={INLINE_CODE_CLS}>mcp/index.mjs</code> so assistants like Claude Desktop, Cursor, and Gemini CLI can create, update, and inspect forms directly against the API or Postgres fallback.
        </p>
      </section>

      <section id="agent-primitives" className="space-y-4 scroll-mt-24">
        <h2 className={H2_CLS}>Available tools</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {tools.map((tool) => (
            <div key={tool.name} className="rounded-md border border-line bg-surface p-3.5">
              <code className="font-mono text-[12px] font-semibold text-ink">{tool.name}</code>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{tool.desc}</p>
            </div>
          ))}
        </div>

        <div id="conversational-flow" className="mt-4 space-y-2 scroll-mt-24">
          <h3 className={H3_CLS}>Example workflow</h3>
          <div className="space-y-2 rounded-md border border-line bg-surface p-4 text-[13px]">
            <p className="text-ink">“Build a 3-question customer onboarding survey with an NPS scale and warm serif theme.”</p>
            <p className="font-mono text-[12px] text-ink-muted">
              → Calls <code>generate_form</code> and returns <code>/#/r/customer-onboarding</code>
            </p>
          </div>
        </div>
      </section>

      <section id="connecting-clients" className="space-y-3 scroll-mt-24">
        <h2 className={H2_CLS}>Client setup</h2>
        <div className={CODE_BLOCK_CLS}>
          <pre>{`{
  "mcpServers": {
    "folly": {
      "command": "node",
      "args": ["/path/to/folly.so/mcp/index.mjs"],
      "env": {
        "FOLLY_API_URL": "http://localhost:3001"
      }
    }
  }
}`}</pre>
        </div>
      </section>
    </div>
  )
}
