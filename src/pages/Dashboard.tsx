import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../components/ui'
import { useForms } from '../store'
import { formatWhen } from '../lib/logic'
import { Icon } from '../blockCatalog'
import { TEMPLATES, type FormTemplate } from '../lib/templates'
import { isTypingTarget, openCommandPalette, openShortcutsModal } from '../components/KeyboardNav'

type SortKey = 'updatedAt' | 'createdAt' | 'responses' | 'name'

export default function Dashboard() {
  const forms = useForms((s) => s.forms)
  const submissions = useForms((s) => s.submissions)
  const createForm = useForms((s) => s.createForm)
  const createFormFromTemplate = useForms((s) => s.createFormFromTemplate)
  const deleteForm = useForms((s) => s.deleteForm)
  const duplicateForm = useForms((s) => s.duplicateForm)
  const ready = useForms((s) => s.ready)
  const error = useForms((s) => s.error)
  const hydrate = useForms((s) => s.hydrate)
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('updatedAt')
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const createNew = () => {
    const f = createForm()
    navigate(`/editor/${f.id}`)
  }

  const applyTemplate = (t: FormTemplate) => {
    const f = createFormFromTemplate(t)
    setTemplateModalOpen(false)
    navigate(`/editor/${f.id}`)
  }

  const responseCount = (formId: string) => submissions.filter((s) => s.formId === formId).length

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = q
      ? forms.filter((f) =>
          (f.settings?.title ?? '').toLowerCase().includes(q) ||
          (f.name ?? '').toLowerCase().includes(q),
        )
      : [...forms]
    switch (sort) {
      case 'name':
        list = list.sort((a, b) => (a.settings?.title ?? '').localeCompare(b.settings?.title ?? ''))
        break
      case 'createdAt':
        list = list.sort((a, b) => b.createdAt - a.createdAt)
        break
      case 'responses':
        list = list.sort((a, b) => responseCount(b.id) - responseCount(a.id))
        break
      default:
        list = list.sort((a, b) => b.updatedAt - a.updatedAt)
    }
    return list
  }, [forms, submissions, search, sort])

  useEffect(() => {
    setSelectedIdx((i) => (filtered.length === 0 ? 0 : Math.min(i, filtered.length - 1)))
  }, [filtered.length])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (templateModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setTemplateModalOpen(false)
        }
        return
      }
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        e.preventDefault()
        searchInputRef.current?.blur()
        return
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (e.key === '/') {
        e.preventDefault()
        requestAnimationFrame(() => searchInputRef.current?.focus())
        return
      }
      if (k === 'n') {
        e.preventDefault()
        createNew()
        return
      }
      if (k === 't') {
        e.preventDefault()
        setTemplateModalOpen(true)
        return
      }
      if (filtered.length === 0) return
      if (k === 'j' || e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIdx((i) => (i + 1) % filtered.length)
      } else if (k === 'k' || e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIdx((i) => (i - 1 + filtered.length) % filtered.length)
      } else if (e.key === 'Enter') {
        const f = filtered[selectedIdx]
        if (f && document.activeElement === document.body) {
          e.preventDefault()
          navigate(`/editor/${f.id}`)
        }
      } else if (k === 'r') {
        const f = filtered[selectedIdx]
        if (f) {
          e.preventDefault()
          navigate(`/forms/${f.id}/submissions`)
        }
      } else if (k === 'o') {
        const f = filtered[selectedIdx]
        if (f) {
          e.preventDefault()
          window.open(`${window.location.origin}${window.location.pathname}#/r/${f.id}`, '_blank', 'noopener,noreferrer')
        }
      } else if (k === 'd') {
        const f = filtered[selectedIdx]
        if (f) {
          e.preventDefault()
          const copy = duplicateForm(f.id)
          if (copy) navigate(`/editor/${copy.id}`)
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        const f = filtered[selectedIdx]
        if (f && window.confirm('Delete this form and all its responses permanently?')) {
          e.preventDefault()
          deleteForm(f.id)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, selectedIdx, templateModalOpen, navigate])

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={openCommandPalette}
              className="hidden min-h-[34px] items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-[12px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink sm:inline-flex"
              title="Command palette (⌘K)"
            >
              <span>Search</span>
              <kbd className="ui-kbd">⌘K</kbd>
            </button>
            <Link
              to="/docs"
              className="rounded-md px-2.5 py-1.5 text-[13px] font-medium text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              Docs
            </Link>
            <button
              type="button"
              onClick={openShortcutsModal}
              className="hidden h-8 w-8 items-center justify-center rounded-md border border-line bg-surface font-mono text-[12px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink sm:inline-flex"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              ?
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {!ready ? (
          <div className="mt-20 flex flex-col items-center text-center">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-line-strong border-t-ink" />
            <p className="mt-3 text-sm text-ink-muted">Loading workspace…</p>
            {error && (
              <p className="mt-3 max-w-sm text-sm text-danger">
                Could not reach the server.{' '}
                <button
                  type="button"
                  onClick={() => hydrate()}
                  className="font-medium text-ink underline underline-offset-2"
                >
                  Retry
                </button>
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-[28px] font-semibold tracking-tight text-ink sm:text-[32px]">
                  Forms
                </h1>
                <p className="mt-1 text-[13px] text-ink-muted tabular-nums">
                  {forms.length} {forms.length === 1 ? 'form' : 'forms'} · {submissions.length} {submissions.length === 1 ? 'response' : 'responses'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
                  title="Browse templates (T)"
                >
                  <span>Templates</span>
                  <kbd className="ui-kbd hidden sm:inline-flex">T</kbd>
                </button>
                <button
                  type="button"
                  onClick={createNew}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-ink px-4 py-2 text-[13px] font-medium text-canvas transition-opacity hover:opacity-90"
                  title="Create new form (N)"
                >
                  <Icon name="plus" className="h-4 w-4" />
                  <span>New form</span>
                  <kbd className="hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-canvas sm:inline-flex">
                    N
                  </kbd>
                </button>
              </div>
            </div>

            {forms.length > 0 && (
              <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="relative w-full sm:max-w-sm">
                  <input
                    ref={searchInputRef}
                    type="search"
                    aria-label="Search forms by title"
                    placeholder="Search forms… (press /)"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="ui-input min-h-[40px] w-full px-3.5 py-2 text-[13px]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[12px] text-ink-subtle">Sort</span>
                  {(['updatedAt', 'createdAt', 'responses', 'name'] as SortKey[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSort(k)}
                      className={`min-h-[34px] rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                        sort === k
                          ? 'border-ink bg-ink text-canvas'
                          : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      {{ updatedAt: 'Modified', createdAt: 'Created', responses: 'Responses', name: 'Title' }[k]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {forms.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-subtle">
                <span className="inline-flex items-center gap-1.5"><kbd className="ui-kbd">J/K</kbd> select card</span>
                <span className="inline-flex items-center gap-1.5"><kbd className="ui-kbd">Enter</kbd> edit selected</span>
                <span className="inline-flex items-center gap-1.5"><kbd className="ui-kbd">R</kbd> selected responses</span>
                <span className="inline-flex items-center gap-1.5"><kbd className="ui-kbd">O</kbd> open selected live</span>
                <span className="inline-flex items-center gap-1.5"><kbd className="ui-kbd">/</kbd> search</span>
              </div>
            )}

            {filtered.length === 0 && forms.length === 0 ? (
              <div className="mt-10 rounded-[10px] border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
                <h2 className="text-lg font-semibold text-ink">No forms yet</h2>
                <p className="mx-auto mt-1.5 max-w-sm text-[14px] text-ink-muted">
                  Start from a blank canvas or pick a template to customize.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={createNew}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-ink px-4 py-2 text-[13px] font-medium text-canvas hover:opacity-90"
                  >
                    Blank form
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateModalOpen(true)}
                    className="inline-flex min-h-[40px] items-center rounded-md border border-line bg-surface px-4 py-2 text-[13px] font-medium text-ink hover:border-line-strong hover:bg-subtle"
                  >
                    Browse templates
                  </button>
                </div>
              </div>
            ) : filtered.length === 0 && search ? (
              <div className="mx-auto mt-14 max-w-md rounded-[10px] border border-line bg-surface p-8 text-center">
                <h2 className="text-base font-semibold text-ink">No forms match “{search}”</h2>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="mt-3 text-[13px] font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((f, idx) => {
                  const count = responseCount(f.id)
                  const isClosed = !!(
                    (f.settings.maxResponses && count >= f.settings.maxResponses) ||
                    (f.settings.closedAt && Date.now() > f.settings.closedAt)
                  )
                  const isSelected = idx === selectedIdx
                  return (
                    <article
                      key={f.id}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      className={`group flex flex-col justify-between rounded-[10px] border border-l-2 bg-surface transition-colors ${
                        isSelected
                          ? 'border-line-strong border-l-mark'
                          : 'border-line border-l-transparent hover:border-line-strong'
                      }`}
                    >
                      <Link
                        to={`/editor/${f.id}`}
                        className="flex-1 rounded-t-[10px] p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="inline-flex items-center gap-1.5 text-ink-muted">
                            <span
                              className={`h-2 w-2 rounded-full ${isClosed ? 'bg-danger' : 'bg-success'}`}
                              aria-hidden="true"
                            />
                            {isClosed ? 'Closed' : 'Open'}
                          </span>
                          <span className="font-mono text-[11px] text-ink-subtle tabular-nums">
                            {formatWhen(f.updatedAt)}
                          </span>
                        </div>
                        <h3 className="mt-3 line-clamp-2 text-[16px] font-semibold leading-snug text-ink">
                          {f.settings.title || 'Untitled form'}
                        </h3>
                        <p className="mt-2 font-mono text-[12px] tabular-nums text-ink-muted">
                          {count} {count === 1 ? 'response' : 'responses'}
                        </p>
                      </Link>

                      <div className="flex items-center justify-between border-t border-line px-4 py-2">
                        <Link
                          to={`/forms/${f.id}/submissions`}
                          className="text-[12px] font-medium text-ink-muted transition-colors hover:text-ink"
                        >
                          Responses
                        </Link>
                        <div className="flex items-center gap-1">
                          <Link
                            to={`/r/${f.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex h-9 w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
                            title="Open live form"
                            aria-label={`Open live form: ${f.settings.title || 'Untitled form'}`}
                          >
                            <Icon name="share" className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = duplicateForm(f.id)
                              if (copy) navigate(`/editor/${copy.id}`)
                            }}
                            className="flex h-9 w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
                            title="Duplicate form"
                            aria-label={`Duplicate ${f.settings.title || 'Untitled form'}`}
                          >
                            <Icon name="duplicate" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Delete this form and all its responses permanently?')) {
                                deleteForm(f.id)
                              }
                            }}
                            className="flex h-9 w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger"
                            title="Delete form"
                            aria-label={`Delete ${f.settings.title || 'Untitled form'}`}
                          >
                            <Icon name="trash" className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}

                <button
                  type="button"
                  onClick={createNew}
                  className="flex min-h-[156px] flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-line-strong bg-transparent p-6 text-ink-muted transition-colors hover:border-ink hover:bg-surface hover:text-ink"
                >
                  <Icon name="plus" className="h-5 w-5" />
                  <span className="text-[13px] font-medium">New form</span>
                </button>
              </div>
            )}

          </>
        )}
      </main>

      {templateModalOpen && (
        <TemplateModal
          onClose={() => setTemplateModalOpen(false)}
          onSelect={applyTemplate}
        />
      )}
    </div>
  )
}

function TemplateModal({
  onClose,
  onSelect,
}: {
  onClose: () => void
  onSelect: (t: FormTemplate) => void
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const categories = ['All', 'Business', 'Feedback', 'Events', 'HR', 'Sales']

  const filtered =
    selectedCategory === 'All'
      ? TEMPLATES
      : TEMPLATES.filter((t) => t.category === selectedCategory)

  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Form templates"
        className="animate-pop relative flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-[10px] border border-line bg-surface shadow-pop"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Templates</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close templates"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-line bg-canvas px-5 py-2.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setSelectedCategory(c)}
              className={`rounded-md px-3 py-1 text-[12px] font-medium transition-colors ${
                selectedCategory === c
                  ? 'bg-ink text-canvas'
                  : 'text-ink-muted hover:bg-subtle hover:text-ink'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-md border border-line bg-canvas p-4 transition-colors hover:border-line-strong"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-ink-subtle">
                    <span>{t.category}</span>
                    <span className="tabular-nums">{t.blocks.length} blocks</span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-ink">{t.title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{t.description}</p>
                </div>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onSelect(t)}
                    className="rounded-md bg-ink px-3 py-1.5 text-[12px] font-medium text-canvas transition-opacity hover:opacity-90"
                  >
                    Use template
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
