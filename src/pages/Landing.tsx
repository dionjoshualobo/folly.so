import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo, LogoMark } from '../components/ui'
import { isTypingTarget, openCommandPalette, openShortcutsModal } from '../components/KeyboardNav'

const DEMO_OPTIONS = [
  'Nested sidebars that slow down drafting',
  'Response caps behind monthly paywalls',
  'No self-hosting or Postgres ownership',
  'Random URLs instead of readable slugs',
]

const SLASH_SAMPLE = [
  { key: 'short', label: 'Short text', hint: 'Single-line response' },
  { key: 'multiple', label: 'Multiple choice', hint: 'Pick one option with A–Z keys' },
  { key: 'nps', label: 'NPS score', hint: '0–10 promoter scale' },
  { key: 'page', label: 'Page break', hint: 'Split into multi-step flow' },
]

const FAQS = [
  {
    q: 'Is Folly really free to self-host?',
    a: 'Yes. Deploy with Docker Compose on your own server with PostgreSQL. There are no response limits, watermarks, or seat charges.',
  },
  {
    q: 'How does conditional logic work?',
    a: 'Any block can show or hide based on earlier answers, and page breaks can jump respondents straight to a target page or submission.',
  },
  {
    q: 'How does the MCP server connect to AI assistants?',
    a: 'Point Claude Desktop, Cursor, or any stdio MCP client to mcp/index.mjs. Agents can call generate_form, add_blocks, list_submissions, and more.',
  },
  {
    q: 'Does Folly track respondents?',
    a: 'No third-party analytics SDKs, ad pixels, or tracking cookies ship with Folly forms. Drafts stay in the respondent’s browser localStorage.',
  },
]

export default function Landing() {
  const navigate = useNavigate()
  const [selectedOption, setSelectedOption] = useState<string>(DEMO_OPTIONS[0])
  const [submitted, setSubmitted] = useState(false)
  const [activeFaq, setActiveFaq] = useState<number | null>(0)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'o') {
        e.preventDefault()
        navigate('/forms')
      } else if (['1', '2', '3', '4'].includes(k)) {
        const idx = Number(k) - 1
        if (DEMO_OPTIONS[idx]) {
          e.preventDefault()
          setSubmitted(false)
          setSelectedOption(DEMO_OPTIONS[idx])
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Logo />

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-ink-muted md:flex">
            <a href="#editor" className="transition-colors hover:text-ink">Editor</a>
            <a href="#self-host" className="transition-colors hover:text-ink">Self-host &amp; MCP</a>
            <a href="#comparison" className="transition-colors hover:text-ink">Comparison</a>
            <a href="#faq" className="transition-colors hover:text-ink">FAQ</a>
            <Link to="/docs" className="transition-colors hover:text-ink">Docs</Link>
          </nav>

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
            <Link
              to="/docs"
              className="rounded-md px-2.5 py-1.5 text-[13px] font-medium text-ink-muted hover:text-ink md:hidden"
            >
              Docs
            </Link>
            <Link
              to="/forms"
              title="Open workspace (O)"
              className="inline-flex min-h-[36px] items-center gap-2 rounded-md bg-ink px-3.5 py-1.5 text-[13px] font-medium text-canvas transition-opacity hover:opacity-90"
            >
              <span>Open workspace</span>
              <kbd className="hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-canvas sm:inline-flex">
                O
              </kbd>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Asymmetric Hero */}
        <section className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-12 lg:gap-14">
          <div className="space-y-6 lg:col-span-6">
            <h1 className="text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[54px]">
              Write forms <br />
              like a <span className="highlight">document.</span>
            </h1>

            <p className="max-w-lg text-[16px] leading-relaxed text-ink-muted sm:text-[17px]">
              An open-source, self-hostable alternative to Tally with PostgreSQL JSONB storage and a built-in MCP server. Draft with keyboard shortcuts, publish clean links, and keep every response.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/forms"
                className="inline-flex min-h-[44px] items-center rounded-md bg-ink px-5 py-2.5 text-[14px] font-medium text-canvas transition-opacity hover:opacity-90"
              >
                Open workspace
              </Link>
              <Link
                to="/docs/self-hosting"
                className="inline-flex min-h-[44px] items-center rounded-md border border-line bg-surface px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
              >
                Self-host guide
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-5 text-[12px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">C</kbd> new form
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">O</kbd> workspace
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">⌘K</kbd> palette
              </span>
              <button
                type="button"
                onClick={openShortcutsModal}
                className="inline-flex items-center gap-1.5 hover:text-ink"
              >
                <kbd className="ui-kbd">?</kbd> shortcuts
              </button>
            </div>
          </div>

          {/* Clean Live Interactive Form Specimen */}
          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-[10px] border border-line bg-surface p-6 sm:p-8">
              <div className="mb-5 flex items-center justify-between border-b border-line pb-3.5 text-[12px]">
                <span className="font-medium text-ink">Try a live response</span>
                <span className="font-mono text-[11px] text-ink-subtle">/r/demo</span>
              </div>

              {submitted ? (
                <div className="py-10 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-subtle text-success">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} className="h-5 w-5" aria-hidden="true">
                      <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <h2 className="text-lg font-semibold text-ink">Response captured</h2>
                  <p className="mt-1 text-[13px] text-ink-muted">
                    You selected: <span className="text-ink">{selectedOption}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-5 rounded-md border border-line bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink hover:bg-subtle"
                  >
                    Reset preview
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    setSubmitted(true)
                  }}
                  className="space-y-4"
                >
                  <p className="text-[16px] font-medium leading-snug text-ink">
                    What slows you down most with form builders today?
                  </p>

                  <div className="space-y-2" role="radiogroup" aria-label="Form builder pain points">
                    {DEMO_OPTIONS.map((opt, i) => {
                      const active = selectedOption === opt
                      return (
                        <label
                          key={opt}
                          className={`flex min-h-[42px] cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2 text-[14px] transition-colors ${
                            active
                              ? 'border-ink bg-subtle font-medium text-ink'
                              : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[11px] ${
                              active ? 'border-ink bg-ink text-canvas' : 'border-line bg-canvas text-ink-subtle'
                            }`}
                          >
                            {String.fromCharCode(65 + i)}
                          </span>
                          <input
                            type="radio"
                            name="hero-demo"
                            className="sr-only"
                            checked={active}
                            onChange={() => setSelectedOption(opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      )
                    })}
                  </div>

                  <div className="flex items-center justify-between border-t border-line pt-4">
                    <span className="text-[12px] text-ink-subtle">No data leaves this page</span>
                    <button
                      type="submit"
                      className="rounded-md bg-ink px-4 py-2 text-[13px] font-medium text-canvas transition-opacity hover:opacity-90"
                    >
                      Submit
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Band 1: Keyboard-first editor */}
        <section id="editor" className="grid items-center gap-10 border-t border-line py-16 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">Editor</div>
            <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
              Draft without touching the mouse
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-muted">
              Every line is editable in place. Type <kbd className="ui-kbd">/</kbd> to summon any of 33 block types, reorder with <kbd className="ui-kbd">Alt+↑↓</kbd>, and split questions into side-by-side columns when needed.
            </p>
            <Link
              to="/docs/how-to-use"
              className="inline-flex items-center text-[13px] font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              Read the editor guide →
            </Link>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
              <div className="border-b border-line bg-canvas px-4 py-2.5 font-mono text-[12px] text-ink-muted">
                /
              </div>
              <div className="divide-y divide-line">
                {SLASH_SAMPLE.map((item, i) => (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-4 border-l-2 px-4 py-3 ${
                      i === 0 ? 'border-l-mark bg-subtle/70' : 'border-l-transparent'
                    }`}
                  >
                    <div>
                      <div className="text-[14px] font-medium text-ink">{item.label}</div>
                      <div className="text-[12px] text-ink-muted">{item.hint}</div>
                    </div>
                    <code className="shrink-0 rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                      /{item.key}
                    </code>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Band 2: Respondent themes */}
        <section className="grid items-center gap-10 border-t border-line py-16 lg:grid-cols-12">
          <div className="order-2 grid min-w-0 grid-cols-3 gap-2.5 sm:gap-3 lg:order-1 lg:col-span-7">
            <div className="rounded-[10px] border border-line bg-white p-4 text-[#171614]">
              <div className="text-[12px] font-medium">Clean</div>
              <div className="mt-2 h-2 w-3/4 rounded bg-black/10" />
              <div className="mt-1.5 h-2 w-1/2 rounded bg-black/10" />
              <div className="mt-4 h-6 w-14 rounded bg-[#171614]" />
            </div>
            <div className="rounded-[10px] border border-line bg-[#faf6ef] p-4 font-serif text-[#171614]">
              <div className="text-[12px] font-medium">Paper</div>
              <div className="mt-2 h-2 w-3/4 rounded bg-black/10" />
              <div className="mt-1.5 h-2 w-1/2 rounded bg-black/10" />
              <div className="mt-4 h-6 w-14 rounded bg-[#1f4d3d]" />
            </div>
            <div className="rounded-[10px] border border-[#2e3038] bg-[#18191d] p-4 text-[#f3f2ef]">
              <div className="text-[12px] font-medium">Midnight</div>
              <div className="mt-2 h-2 w-3/4 rounded bg-white/15" />
              <div className="mt-1.5 h-2 w-1/2 rounded bg-white/15" />
              <div className="mt-4 h-6 w-14 rounded bg-[#f3f2ef]" />
            </div>
          </div>

          <div className="order-1 space-y-4 lg:order-2 lg:col-span-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">Respondents</div>
            <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
              Forms people actually trust
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-muted">
              Every input, choice card, rating scale, and error state respects the theme you pick — light, warm editorial serif, or accessible dark mode — with automatic draft recovery and full keyboard support.
            </p>
          </div>
        </section>

        {/* Band 3: Self-host & MCP */}
        <section id="self-host" className="grid items-center gap-10 border-t border-line py-16 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">Self-host &amp; MCP</div>
            <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
              Own the stack, script it with agents
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-muted">
              Run Folly in one Docker Compose command and connect Claude Desktop or Cursor through the included stdio MCP server to generate forms, inspect schemas, and pull submissions.
            </p>
            <Link
              to="/docs/mcp-agents"
              className="inline-flex items-center text-[13px] font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              View MCP tools →
            </Link>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div className="overflow-hidden rounded-[10px] border border-line bg-[#18191d] text-[#f3f2ef]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 font-mono text-[11px] text-[#a1a09a]">
                <span>claude_desktop_config.json</span>
                <span>stdio</span>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed">{`{
  "mcpServers": {
    "folly": {
      "command": "node",
      "args": ["/path/to/folly.so/mcp/index.mjs"],
      "env": { "FOLLY_API_URL": "http://localhost:3001" }
    }
  }
}`}</pre>
            </div>
          </div>
        </section>

        {/* Comparison */}
        <section id="comparison" className="border-t border-line py-16">
          <div className="mb-6">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">Comparison</div>
            <h2 className="mt-1.5 text-[28px] font-semibold tracking-tight text-ink">
              How Folly compares
            </h2>
          </div>

          <div className="overflow-x-auto rounded-[10px] border border-line bg-surface">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-line bg-canvas text-[12px] font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Feature</th>
                  <th className="px-5 py-3.5 text-ink">Folly</th>
                  <th className="px-5 py-3.5">Tally Free</th>
                  <th className="px-5 py-3.5">Typeform</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="px-5 py-3.5 text-ink-muted">Monthly cost</td>
                  <td className="px-5 py-3.5 font-medium text-ink">$0 (self-hosted)</td>
                  <td className="px-5 py-3.5 text-ink-muted">$0 (Pro $29/mo)</td>
                  <td className="px-5 py-3.5 text-ink-muted">$25–$99/mo</td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 text-ink-muted">Response limit</td>
                  <td className="px-5 py-3.5 font-medium text-ink">Unlimited</td>
                  <td className="px-5 py-3.5 text-ink-muted">Unlimited</td>
                  <td className="px-5 py-3.5 text-ink-muted">10 / mo free</td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 text-ink-muted">Custom CSS &amp; slugs</td>
                  <td className="px-5 py-3.5 font-medium text-ink">Included</td>
                  <td className="px-5 py-3.5 text-ink-muted">Pro tier</td>
                  <td className="px-5 py-3.5 text-ink-muted">Enterprise</td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 text-ink-muted">Data ownership</td>
                  <td className="px-5 py-3.5 font-medium text-ink">Your PostgreSQL DB</td>
                  <td className="px-5 py-3.5 text-ink-muted">Hosted SaaS</td>
                  <td className="px-5 py-3.5 text-ink-muted">Hosted SaaS</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Full-width FAQ */}
        <section id="faq" className="border-t border-line py-16">
          <div className="mb-6">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">FAQ</div>
            <h2 className="mt-1.5 text-[28px] font-semibold tracking-tight text-ink">
              Common questions
            </h2>
          </div>

          <div className="divide-y divide-line overflow-hidden rounded-[10px] border border-line bg-surface">
            {FAQS.map((faq, idx) => {
              const open = activeFaq === idx
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setActiveFaq(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium text-ink transition-colors hover:bg-subtle/50"
                  >
                    <span>{faq.q}</span>
                    <span className="shrink-0 font-mono text-[16px] text-ink-muted" aria-hidden="true">
                      {open ? '−' : '+'}
                    </span>
                  </button>
                  {open && (
                    <div className="border-t border-line bg-canvas px-5 py-4 text-[14px] leading-relaxed text-ink-muted">
                      {faq.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-t border-line py-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-[10px] border border-line bg-surface p-8 sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-[24px] font-semibold tracking-tight text-ink">
                Ready to build your first form?
              </h2>
              <p className="mt-1 text-[14px] text-ink-muted">
                Open the workspace directly or spin it up locally with Docker Compose.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <Link
                to="/forms"
                className="inline-flex min-h-[42px] items-center rounded-md bg-ink px-5 py-2 text-[14px] font-medium text-canvas hover:opacity-90"
              >
                Open workspace
              </Link>
              <Link
                to="/docs"
                className="inline-flex min-h-[42px] items-center rounded-md border border-line bg-surface px-5 py-2 text-[14px] font-medium text-ink hover:bg-subtle"
              >
                Read docs
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface px-4 py-8 text-[12px] text-ink-muted sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <LogoMark className="h-5 w-5 text-[10px]" />
            <span className="font-medium text-ink">folly.so</span>
          </div>
          <div className="flex gap-5">
            <Link to="/forms" className="hover:text-ink">Workspace</Link>
            <Link to="/docs/how-to-use" className="hover:text-ink">Guide</Link>
            <Link to="/docs/mcp-agents" className="hover:text-ink">MCP</Link>
            <Link to="/docs" className="hover:text-ink">Docs</Link>
          </div>
          <span className="text-ink-subtle">© 2026 Folly · Open-source</span>
        </div>
      </footer>
    </div>
  )
}
