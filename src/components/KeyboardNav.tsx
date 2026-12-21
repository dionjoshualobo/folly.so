import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useForms } from '../store'

export const EDITOR_ACTION_EVENT = 'folly:editor-action'

export type EditorActionType =
  | 'logic'
  | 'design'
  | 'share'
  | 'responses'
  | 'preview'
  | 'guide'
  | 'back'
  | 'cover'
  | 'logo'
  | 'title'
  | 'block-settings'
  | 'new-block'

export function dispatchEditorAction(action: EditorActionType) {
  window.dispatchEvent(new CustomEvent(EDITOR_ACTION_EVENT, { detail: action }))
}

export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if (el.isContentEditable) return true
  return false
}

export function openCommandPalette() {
  window.dispatchEvent(new CustomEvent('folly:open-palette'))
}

export function openShortcutsModal() {
  window.dispatchEvent(new CustomEvent('folly:open-shortcuts'))
}

interface PaletteItem {
  id: string
  group: string
  label: string
  hint?: string
  shortcut?: string
  run: () => void
}

export function KeyboardNav() {
  const navigate = useNavigate()
  const location = useLocation()
  const forms = useForms((s) => s.forms)
  const createForm = useForms((s) => s.createForm)

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const gPrefixRef = useRef<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeItemRef = useRef<HTMLButtonElement>(null)

  const inEditor = location.pathname.startsWith('/editor/')
  const currentEditorFormId = inEditor ? location.pathname.split('/')[2] : null

  // Close overlays on route change
  useEffect(() => {
    setPaletteOpen(false)
    setQuery('')
  }, [location.pathname])

  // Listen to programmatic open events
  useEffect(() => {
    const onPalette = () => {
      setShortcutsOpen(false)
      setQuery('')
      setActiveIndex(0)
      setPaletteOpen(true)
    }
    const onShortcuts = () => {
      setPaletteOpen(false)
      setShortcutsOpen((v) => !v)
    }
    window.addEventListener('folly:open-palette', onPalette)
    window.addEventListener('folly:open-shortcuts', onShortcuts)
    return () => {
      window.removeEventListener('folly:open-palette', onPalette)
      window.removeEventListener('folly:open-shortcuts', onShortcuts)
    }
  }, [])

  // Focus palette input when opened
  useEffect(() => {
    if (paletteOpen) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [paletteOpen])

  // Scroll highlighted palette item into view
  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  // Global keyboard listener (⌘K, ?, G+chords, C)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Close shortcuts modal on Escape
      if (e.key === 'Escape' && shortcutsOpen) {
        e.preventDefault()
        setShortcutsOpen(false)
        return
      }

      // ⌘K / Ctrl+K toggles Command Palette (unless user has non-empty text selected inside contentEditable for link formatting)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        const sel = window.getSelection()
        const target = e.target as HTMLElement | null
        const hasEditableSelection =
          Boolean(target?.isContentEditable) && Boolean(sel && !sel.isCollapsed && sel.toString().trim().length > 0)
        if (hasEditableSelection) return
        e.preventDefault()
        setShortcutsOpen(false)
        setPaletteOpen((prev) => {
          if (!prev) {
            setQuery('')
            setActiveIndex(0)
          }
          return !prev
        })
        return
      }

      // Don't hijack typing inside inputs or contentEditable
      if (isTypingTarget(e.target)) return
      if (paletteOpen || shortcutsOpen) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      // ? opens keyboard shortcuts sheet
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setShortcutsOpen(true)
        return
      }

      const key = e.key.toLowerCase()

      // Handle G-chords (within 900ms)
      if (gPrefixRef.current !== null) {
        const elapsed = Date.now() - gPrefixRef.current
        gPrefixRef.current = null
        if (elapsed < 900) {
          if (key === 'w' || key === 'f') {
            e.preventDefault()
            navigate('/forms')
            return
          }
          if (key === 'h') {
            e.preventDefault()
            navigate('/')
            return
          }
          if (key === 'd') {
            e.preventDefault()
            navigate('/docs')
            return
          }
          if (key === 'm') {
            e.preventDefault()
            navigate('/docs/mcp-agents')
            return
          }
          if (key === 'g') {
            e.preventDefault()
            navigate('/docs/how-to-use')
            return
          }
        }
      }

      if (key === 'g') {
        gPrefixRef.current = Date.now()
        return
      }

      // C creates a new form from anywhere outside inputs
      if (key === 'c') {
        e.preventDefault()
        const f = createForm()
        navigate(`/editor/${f.id}`)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [createForm, navigate, paletteOpen, shortcutsOpen])

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = []

    if (inEditor && currentEditorFormId) {
      list.push(
        { id: 'ed-title', group: 'Editor', label: 'Focus form title', shortcut: 'Alt+T', run: () => dispatchEditorAction('title') },
        { id: 'ed-cover', group: 'Editor', label: 'Add / change cover image', run: () => dispatchEditorAction('cover') },
        { id: 'ed-logo', group: 'Editor', label: 'Add / change logo image', run: () => dispatchEditorAction('logo') },
        { id: 'ed-new-block', group: 'Editor', label: 'Insert new question block', run: () => dispatchEditorAction('new-block') },
        { id: 'ed-block-settings', group: 'Editor', label: 'Open active block settings', shortcut: 'Alt+O', run: () => dispatchEditorAction('block-settings') },
        { id: 'ed-logic', group: 'Editor', label: 'Open Logic rules drawer', shortcut: 'Alt+L', run: () => dispatchEditorAction('logic') },
        { id: 'ed-design', group: 'Editor', label: 'Open Design & settings drawer', shortcut: 'Alt+D', run: () => dispatchEditorAction('design') },
        { id: 'ed-share', group: 'Editor', label: 'Open Share & embed drawer', shortcut: 'Alt+S', run: () => dispatchEditorAction('share') },
        { id: 'ed-responses', group: 'Editor', label: 'View responses', shortcut: 'Alt+R', run: () => dispatchEditorAction('responses') },
        { id: 'ed-preview', group: 'Editor', label: 'Open live form preview', shortcut: 'Alt+P', run: () => dispatchEditorAction('preview') },
      )
    }

    list.push(
      {
        id: 'act-new',
        group: 'Actions',
        label: 'New form',
        hint: 'Creates a form and focuses its title',
        shortcut: 'C',
        run: () => {
          const f = createForm()
          navigate(`/editor/${f.id}`)
        },
      },
      { id: 'nav-workspace', group: 'Navigation', label: 'Open workspace', hint: '/forms', shortcut: 'G W', run: () => navigate('/forms') },
      { id: 'nav-home', group: 'Navigation', label: 'Home / Landing page', hint: '/', shortcut: 'G H', run: () => navigate('/') },
      { id: 'nav-docs', group: 'Navigation', label: 'Documentation', hint: '/docs', shortcut: 'G D', run: () => navigate('/docs') },
      { id: 'nav-guide', group: 'Navigation', label: 'Editor keyboard guide', hint: '/docs/how-to-use', shortcut: 'G G', run: () => navigate('/docs/how-to-use') },
      { id: 'nav-mcp', group: 'Navigation', label: 'MCP server docs', hint: '/docs/mcp-agents', shortcut: 'G M', run: () => navigate('/docs/mcp-agents') },
      { id: 'help-shortcuts', group: 'Help', label: 'Keyboard shortcuts', shortcut: '?', run: () => setShortcutsOpen(true) },
    )

    for (const f of forms.slice(0, 12)) {
      const title = f.settings.title || 'Untitled form'
      list.push({
        id: `form-edit-${f.id}`,
        group: 'Forms',
        label: `Edit: ${title}`,
        hint: `/editor/${f.id}`,
        run: () => navigate(`/editor/${f.id}`),
      })
      list.push({
        id: `form-resp-${f.id}`,
        group: 'Forms',
        label: `Responses: ${title}`,
        hint: `/forms/${f.id}/submissions`,
        run: () => navigate(`/forms/${f.id}/submissions`),
      })
    }

    return list
  }, [createForm, currentEditorFormId, forms, inEditor, navigate])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q)),
    )
  }, [items, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const runItem = (item: PaletteItem | undefined) => {
    if (!item) return
    setPaletteOpen(false)
    setQuery('')
    item.run()
  }

  return (
    <>
      {paletteOpen && (
        <div className="animate-fade fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]">
          <div className="absolute inset-0 bg-black/30" onClick={() => setPaletteOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="animate-pop relative flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-[10px] border border-line bg-surface shadow-pop"
          >
            <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
              <kbd className="ui-kbd shrink-0">⌘K</kbd>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    setPaletteOpen(false)
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActiveIndex((i) => (filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length))
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    runItem(filtered[activeIndex])
                  }
                }}
                placeholder="Jump to a form, page, or editor action…"
                aria-label="Search commands"
                className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-subtle"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="ui-kbd hover:text-ink"
                aria-label="Close command palette"
              >
                Esc
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-1.5">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13px] text-ink-subtle">
                  No commands match “{query}”.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const showGroup = idx === 0 || filtered[idx - 1].group !== item.group
                  const active = idx === activeIndex
                  return (
                    <div key={item.id}>
                      {showGroup && (
                        <div className="px-2.5 pb-1 pt-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                          {item.group}
                        </div>
                      )}
                      <button
                        ref={active ? activeItemRef : undefined}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => runItem(item)}
                        className={`flex w-full items-center justify-between gap-3 rounded-md border-l-2 px-2.5 py-2 text-left text-[13px] transition-colors ${
                          active
                            ? 'border-l-mark bg-subtle text-ink'
                            : 'border-l-transparent text-ink-muted hover:bg-subtle/60 hover:text-ink'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className={`truncate ${active ? 'font-medium text-ink' : ''}`}>{item.label}</div>
                          {item.hint && <div className="truncate font-mono text-[11px] text-ink-subtle">{item.hint}</div>}
                        </div>
                        {item.shortcut && (
                          <kbd className="ui-kbd shrink-0">{item.shortcut}</kbd>
                        )}
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {shortcutsOpen && (
        <ShortcutsModal onClose={() => setShortcutsOpen(false)} />
      )}
    </>
  )
}

function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const sections = [
    {
      title: 'Global',
      rows: [
        ['⌘K / Ctrl+K', 'Command palette'],
        ['C', 'Create new form (opens title)'],
        ['G then W', 'Open workspace (/forms)'],
        ['G then H', 'Home page (/)'],
        ['G then D', 'Documentation (/docs)'],
        ['G then M', 'MCP server docs'],
        ['?', 'Toggle this shortcuts sheet'],
      ],
    },
    {
      title: 'Editor',
      rows: [
        ['/', 'Insert block menu'],
        ['↑ / ↓', 'Move across cover/logo, title, description, blocks'],
        ['Alt+L / Alt+D / Alt+S', 'Toggle Logic / Design / Share drawer'],
        ['Alt+R / Alt+P / Alt+B', 'Responses / Live preview / Workspace'],
        ['Alt+O', 'Open active block settings'],
        ['Alt+T', 'Focus form title'],
        ['Alt+↑ / ↓', 'Reorder active block'],
        ['⌘D / ⌘Z', 'Duplicate / Undo block edit'],
      ],
    },
    {
      title: 'Workspace & Responses',
      rows: [
        ['/', 'Focus search / filter input'],
        ['J / K or ↑ / ↓', 'Move selection between cards or rows'],
        ['Enter', 'Edit selected form / view response'],
        ['N / T', 'New form / Templates modal (Workspace)'],
        ['R / O / D', 'Responses / Live form / Duplicate (Workspace)'],
        ['E / O', 'Edit form / Live form (Responses)'],
      ],
    },
  ]

  return (
    <div className="animate-fade fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        className="animate-pop relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-[10px] border border-line bg-surface shadow-pop"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Keyboard shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
          {sections.map((section) => (
            <div key={section.title}>
              <h3 className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                {section.title}
              </h3>
              <div className="divide-y divide-line rounded-md border border-line bg-canvas">
                {section.rows.map(([keys, desc]) => (
                  <div key={keys} className="flex items-center justify-between gap-4 px-3.5 py-2 text-[13px]">
                    <span className="text-ink-muted">{desc}</span>
                    <kbd className="ui-kbd shrink-0">{keys}</kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
