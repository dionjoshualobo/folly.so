import { useEffect, useRef, useState } from 'react'

export function SelectionToolbar({ containerRef }: { containerRef: React.RefObject<HTMLElement | null> }) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null)
  const savedRangeRef = useRef<Range | null>(null)
  const [hasSelection, setHasSelection] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('https://')
  const linkInputRef = useRef<HTMLInputElement>(null)

  const updatePosition = () => {
    if (linkOpen) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      setCoords(null)
      setHasSelection(false)
      return
    }
    const text = sel.toString().trim()
    if (!text) {
      setCoords(null)
      setHasSelection(false)
      return
    }
    const range = sel.getRangeAt(0)
    const container = containerRef.current
    if (!container || !container.contains(range.commonAncestorContainer)) {
      setCoords(null)
      setHasSelection(false)
      return
    }
    let node: Node | null = range.startContainer
    let isEditable = false
    while (node && node !== container) {
      if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).isContentEditable) {
        isEditable = true
        break
      }
      node = node.parentNode
    }
    if (!isEditable) {
      setCoords(null)
      setHasSelection(false)
      return
    }
    const rect = range.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) {
      setCoords(null)
      setHasSelection(false)
      return
    }
    savedRangeRef.current = range.cloneRange()
    setHasSelection(true)
    setCoords({
      top: Math.max(10, rect.top - 48),
      left: Math.max(140, Math.min(window.innerWidth - 140, rect.left + rect.width / 2)),
    })
  }

  useEffect(() => {
    document.addEventListener('selectionchange', updatePosition)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      document.removeEventListener('selectionchange', updatePosition)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [containerRef, linkOpen])

  useEffect(() => {
    if (linkOpen) {
      requestAnimationFrame(() => linkInputRef.current?.select())
    }
  }, [linkOpen])

  const dispatchInput = (range: Range | null) => {
    let targetEl: HTMLElement | null = (range?.commonAncestorContainer as HTMLElement) ?? null
    if (targetEl && targetEl.nodeType === Node.TEXT_NODE) targetEl = targetEl.parentElement
    while (targetEl && !targetEl.isContentEditable && targetEl !== document.body) {
      targetEl = targetEl.parentElement
    }
    if (targetEl) {
      targetEl.dispatchEvent(new Event('input', { bubbles: true }))
      targetEl.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }

  const execCmd = (cmd: string, val?: string) => {
    let range = savedRangeRef.current
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      range = sel.getRangeAt(0)
    }
    if (!range) return
    if (sel) {
      sel.removeAllRanges()
      sel.addRange(range)
    }
    document.execCommand(cmd, false, val)
    dispatchInput(range)
    updatePosition()
  }

  const toggleWrap = (tagName: string, className?: string) => {
    let range = savedRangeRef.current
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      range = sel.getRangeAt(0)
    }
    if (!range || range.collapsed) return
    if (sel) {
      sel.removeAllRanges()
      sel.addRange(range)
    }
    let parent = range.commonAncestorContainer as HTMLElement | null
    if (parent && parent.nodeType === Node.TEXT_NODE) parent = parent.parentElement
    let existingTag: HTMLElement | null = null
    while (parent && parent.isContentEditable) {
      if (parent.tagName.toLowerCase() === tagName.toLowerCase()) {
        existingTag = parent
        break
      }
      parent = parent.parentElement
    }
    if (existingTag) {
      existingTag.outerHTML = existingTag.innerHTML
    } else {
      const el = document.createElement(tagName)
      if (className) el.className = className
      try {
        range.surroundContents(el)
      } catch {
        const frag = range.extractContents()
        el.appendChild(frag)
        range.insertNode(el)
      }
    }
    dispatchInput(range)
    updatePosition()
  }

  const applyLink = () => {
    const url = linkUrl.trim()
    const range = savedRangeRef.current
    if (!range || !url || url === 'https://') {
      setLinkOpen(false)
      return
    }
    const sel = window.getSelection()
    if (sel) {
      sel.removeAllRanges()
      sel.addRange(range)
    }
    document.execCommand('createLink', false, url)
    let targetEl: HTMLElement | null = range.commonAncestorContainer as HTMLElement
    if (targetEl && targetEl.nodeType === Node.TEXT_NODE) targetEl = targetEl.parentElement
    while (targetEl && !targetEl.isContentEditable && targetEl !== document.body) {
      targetEl = targetEl.parentElement
    }
    if (targetEl) {
      targetEl.querySelectorAll('a').forEach((a) => {
        a.setAttribute('target', '_blank')
        a.setAttribute('rel', 'noopener noreferrer')
        a.className = 'font-medium underline decoration-line-strong underline-offset-2 hover:decoration-ink'
      })
      dispatchInput(range)
    }
    setLinkOpen(false)
    setLinkUrl('https://')
    updatePosition()
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const container = containerRef.current
      if (!container) return
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed || !sel.rangeCount) return
      const range = sel.getRangeAt(0)
      if (!container.contains(range.commonAncestorContainer)) return
      if (e.metaKey || e.ctrlKey) {
        const key = e.key.toLowerCase()
        if (key === 'b') {
          e.preventDefault()
          execCmd('bold')
        } else if (key === 'i') {
          e.preventDefault()
          execCmd('italic')
        } else if (key === 'u') {
          e.preventDefault()
          execCmd('underline')
        } else if (key === 'k') {
          e.preventDefault()
          savedRangeRef.current = range.cloneRange()
          setLinkOpen(true)
        } else if (key === 'e') {
          e.preventDefault()
          toggleWrap('code', 'rounded bg-subtle px-1 py-0.5 font-mono text-[0.88em] text-ink')
        } else if (key === 'h') {
          e.preventDefault()
          toggleWrap('mark', 'rounded-[3px] bg-mark px-1 text-[#171614]')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (!coords || (!hasSelection && !linkOpen)) return null

  const btnCls =
    'flex h-7 min-w-[28px] items-center justify-center rounded px-1.5 text-xs font-medium text-ink transition-colors hover:bg-subtle'

  return (
    <div
      className="animate-pop fixed z-50 -translate-x-1/2 rounded-md border border-line bg-surface p-1 text-ink shadow-pop"
      style={{ top: coords.top, left: coords.left }}
      onMouseDown={(e) => {
        if (e.target !== linkInputRef.current) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
    >
      {linkOpen ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            applyLink()
          }}
          className="flex items-center gap-1.5 px-1"
        >
          <input
            ref={linkInputRef}
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                setLinkOpen(false)
              }
            }}
            placeholder="https://example.com"
            aria-label="Link URL"
            className="w-48 rounded border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink outline-none focus:border-line-strong"
          />
          <button
            type="submit"
            className="rounded bg-ink px-2 py-1 text-xs font-medium text-canvas hover:opacity-90"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkOpen(false)}
            aria-label="Cancel link"
            className="flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => execCmd('bold')} className={`${btnCls} font-semibold`} title="Bold (⌘B)" aria-label="Bold">
            B
          </button>
          <button type="button" onClick={() => execCmd('italic')} className={`${btnCls} italic font-serif`} title="Italic (⌘I)" aria-label="Italic">
            I
          </button>
          <button type="button" onClick={() => execCmd('underline')} className={`${btnCls} underline`} title="Underline (⌘U)" aria-label="Underline">
            U
          </button>
          <button type="button" onClick={() => execCmd('strikeThrough')} className={`${btnCls} line-through`} title="Strikethrough" aria-label="Strikethrough">
            S
          </button>
          <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            onClick={() => toggleWrap('mark', 'rounded-[3px] bg-mark px-1 text-[#171614]')}
            className={`${btnCls} bg-mark-wash text-[#171614]`}
            title="Highlight (⌘H)"
            aria-label="Highlight"
          >
            H
          </button>
          <button
            type="button"
            onClick={() => toggleWrap('code', 'rounded bg-subtle px-1 py-0.5 font-mono text-[0.88em] text-ink')}
            className={`${btnCls} font-mono text-[11px]`}
            title="Inline code (⌘E)"
            aria-label="Inline code"
          >
            {'</>'}
          </button>
          <button
            type="button"
            onClick={() => {
              const sel = window.getSelection()
              if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
                savedRangeRef.current = sel.getRangeAt(0).cloneRange()
              }
              setLinkOpen(true)
            }}
            className={btnCls}
            title="Insert link (⌘K)"
            aria-label="Insert link"
          >
            Link
          </button>
        </div>
      )}
    </div>
  )
}
