import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Block, BlockType, ChoiceOption, FormSettings } from '../types'
import { makeBlock, uid } from '../types'
import { useForms } from '../store'
import { BLOCKS, Icon } from '../blockCatalog'
import { SlashMenu } from '../components/editor/SlashMenu'
import { SettingsPopover } from '../components/editor/SettingsPopover'
import { SelectionToolbar } from '../components/editor/SelectionToolbar'
import { ShareDrawer, ThemeDrawer } from '../components/editor/Drawers'
import { LogicDrawer } from '../components/editor/LogicDrawer'
import { rowLayout, resolveRow, canJoinColumn } from '../lib/layout'
import { embedInfo } from '../lib/embed'
import { LogoMark, themeFont } from '../components/ui'
import { EDITOR_ACTION_EVENT, openCommandPalette, openShortcutsModal, type EditorActionType } from '../components/KeyboardNav'
import { markdownToHtml, htmlToMarkdown } from '../components/richtext'

type Anchor = 'end' | 'start'

function placeCaret(el: HTMLElement, at: Anchor) {
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(at === 'end')
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}

function atEdge(el: HTMLElement, edge: Anchor): boolean {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return false
  const range = sel.getRangeAt(0)
  const node = el.firstChild ?? el
  if (edge === 'start') return range.collapsed && range.startContainer === node && range.startOffset === 0
  const len = node instanceof Text ? (node.data?.length ?? 0) : 0
  return range.collapsed && range.endContainer === node && range.endOffset === len
}

function normalizeText(t: string): string {
  return t
    .replace(/[\u200B-\u200F\u2060]/g, '')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trimEnd()
}

const INPUT_TEXT_TYPES: BlockType[] = ['shortText', 'longText', 'number', 'email', 'phone', 'link', 'time', 'date', 'fileUpload', 'address', 'payment']
const OPTION_TYPES: BlockType[] = ['multipleChoice', 'checkbox', 'dropdown', 'multiSelect', 'ranking']
const SCOREABLE_TYPES: BlockType[] = ['shortText', 'longText', 'number', 'rating', 'csat', 'nps', 'linear', 'multipleChoice', 'checkbox', 'dropdown', 'multiSelect', 'ranking', 'matrix']
const TEXT_HEADINGS: BlockType[] = ['heading', 'heading2', 'heading3', 'label']

function starterOptions(): ChoiceOption[] {
  return ['Option 1', 'Option 2', 'Option 3'].map((label) => ({ id: uid(), label }))
}

export default function Editor() {
  const { formId = '' } = useParams()
  const navigate = useNavigate()
  const storeReady = useForms((s) => s.ready)
  const form = useForms((s) =>
    s.forms.find(
      (f) =>
        f.id === formId ||
        (f.settings?.slug && f.settings.slug.trim().toLowerCase() === formId.trim().toLowerCase())
    )
  )
  const createForm = useForms((s) => s.createForm)
  const updateBlock = useForms((s) => s.updateBlock)
  const addBlock = useForms((s) => s.addBlock)
  const removeBlock = useForms((s) => s.removeBlock)
  const moveBlock = useForms((s) => s.moveBlock)
  const duplicateBlock = useForms((s) => s.duplicateBlock)
  const updateForm = useForms((s) => s.updateForm)
  const updateSettings = useForms((s) => s.updateSettings)
  const submissions = useForms((s) => s.submissions)

  const [ready, setReady] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const focusTick = useRef<Record<string, number>>({})
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map())
  const [slash, setSlash] = useState<{ blockId: string; query: string; textBefore: string; rect: DOMRect | null } | null>(null)
  const [settingsFor, setSettingsFor] = useState<string | null>(null)
  const [themeOpen, setThemeOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [logicOpen, setLogicOpen] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [colZone, setColZone] = useState<{ blockId: string; side: 'left' | 'right' } | null>(null)
  const [focusDescTick, setFocusDescTick] = useState(0)
  const [focusTitleTick, setFocusTitleTick] = useState(0)
  const [imageModal, setImageModal] = useState<{
    field: 'coverImageUrl' | 'logoUrl'
    title: string
  } | null>(null)
  const editorCanvasRef = useRef<HTMLElement>(null)
  const coverBtnRef = useRef<HTMLButtonElement>(null)
  const logoBtnRef = useRef<HTMLButtonElement>(null)
  const titleAutoFocusedRef = useRef<string | null>(null)

  const historyRef = useRef<Block[][]>([])
  const redoRef = useRef<Block[][]>([])
  const isUndoRedoAction = useRef(false)
  const lastBlocksRef = useRef<Block[] | null>(null)

  useEffect(() => {
    if (!form) return
    if (isUndoRedoAction.current) {
      isUndoRedoAction.current = false
      lastBlocksRef.current = form.blocks
      return
    }
    if (lastBlocksRef.current && JSON.stringify(lastBlocksRef.current) !== JSON.stringify(form.blocks)) {
      historyRef.current.push(lastBlocksRef.current)
      if (historyRef.current.length > 50) historyRef.current.shift()
      redoRef.current = []
    }
    lastBlocksRef.current = form.blocks
  }, [form?.blocks])

  // Auto-focus form heading when opening a form in the editor
  useEffect(() => {
    if (!form) return
    if (titleAutoFocusedRef.current === form.id) return
    titleAutoFocusedRef.current = form.id
    requestAnimationFrame(() => {
      setFocusTitleTick((t) => t + 1)
    })
  }, [form?.id])

  // Focus Add cover / Add logo header controls via ↑ from Title
  const focusHeaderMedia = useCallback((preferred: 'cover' | 'logo' = 'cover') => {
    const first = preferred === 'logo' ? logoBtnRef.current : coverBtnRef.current
    const fallback = preferred === 'logo' ? coverBtnRef.current : logoBtnRef.current
    ;(first || fallback)?.focus()
  }, [])

  // Handle Alt+… editor shortcuts & Command Palette dispatched actions
  useEffect(() => {
    if (!form) return
    const runAction = (action: EditorActionType) => {
      switch (action) {
        case 'logic':
          setThemeOpen(false)
          setShareOpen(false)
          setLogicOpen((v) => !v)
          break
        case 'design':
          setLogicOpen(false)
          setShareOpen(false)
          setThemeOpen((v) => !v)
          break
        case 'share':
          setLogicOpen(false)
          setThemeOpen(false)
          setShareOpen((v) => !v)
          break
        case 'responses':
          navigate(`/forms/${form.id}/submissions`)
          break
        case 'preview':
          window.open(`${window.location.origin}${window.location.pathname}#/r/${form.settings.slug || form.id}`, '_blank', 'noopener,noreferrer')
          break
        case 'guide':
          navigate('/docs/how-to-use')
          break
        case 'back':
          navigate('/forms')
          break
        case 'cover':
          setImageModal({ field: 'coverImageUrl', title: 'Cover image' })
          break
        case 'logo':
          setImageModal({ field: 'logoUrl', title: 'Logo image' })
          break
        case 'title':
          setFocusTitleTick((t) => t + 1)
          break
        case 'block-settings': {
          const targetId = activeId || form.blocks[0]?.id
          if (targetId) setSettingsFor((prev) => (prev === targetId ? null : targetId))
          break
        }
        case 'new-block':
          insertNewBlock(form.blocks.length, 'shortText')
          break
      }
    }

    const onActionEvent = (e: Event) => {
      runAction((e as CustomEvent<EditorActionType>).detail)
    }

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (imageModal) {
          e.preventDefault()
          setImageModal(null)
          return
        }
        if (logicOpen) {
          e.preventDefault()
          setLogicOpen(false)
          return
        }
        if (themeOpen) {
          e.preventDefault()
          setThemeOpen(false)
          return
        }
        if (shareOpen) {
          e.preventDefault()
          setShareOpen(false)
          return
        }
      }

      // Alt+<key> shortcuts work even while typing inside contentEditable
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const k = e.key.toLowerCase()
        const map: Record<string, EditorActionType> = {
          l: 'logic',
          d: 'design',
          s: 'share',
          r: 'responses',
          p: 'preview',
          o: 'block-settings',
          t: 'title',
          b: 'back',
          g: 'guide',
        }
        if (map[k]) {
          e.preventDefault()
          runAction(map[k])
        }
      }
    }

    window.addEventListener(EDITOR_ACTION_EVENT, onActionEvent)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener(EDITOR_ACTION_EVENT, onActionEvent)
      window.removeEventListener('keydown', onKeyDown)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form?.id, form?.settings.slug, form?.blocks, activeId, imageModal, logicOpen, themeOpen, shareOpen, navigate])

  useEffect(() => {
    const handleUndoRedo = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (!form) return
        if (e.shiftKey) {
          if (redoRef.current.length > 0) {
            e.preventDefault()
            const next = redoRef.current.pop()!
            historyRef.current.push(form.blocks)
            isUndoRedoAction.current = true
            updateForm(form.id, { blocks: next })
          }
        } else {
          if (historyRef.current.length > 0) {
            e.preventDefault()
            const prev = historyRef.current.pop()!
            redoRef.current.push(form.blocks)
            isUndoRedoAction.current = true
            updateForm(form.id, { blocks: prev })
          }
        }
      }
    }
    window.addEventListener('keydown', handleUndoRedo)
    return () => window.removeEventListener('keydown', handleUndoRedo)
  }, [form, updateForm])

  const fetchedIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (!ready && formId === 'new') {
      const f = createForm()
      navigate(`/editor/${f.id}`, { replace: true })
    } else if (formId && formId !== 'new' && !form && fetchedIdRef.current !== formId) {
      fetchedIdRef.current = formId
      useForms.getState().ensureForm(formId)
    }
    setReady(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formId, form])

  const doFocus = useCallback((id: string, at: Anchor) => {
    focusTick.current[id] = (focusTick.current[id] ?? 0) + 1
    setActiveId(id)
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(id)
      if (el) {
        el.focus()
        placeCaret(el, at)
      }
    })
  }, [])

  const handleUploadImageFile = (file: File, field: 'coverImageUrl' | 'logoUrl') => {
    if (!form) return
    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, SVG, WebP, GIF).')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      alert('Image size exceeds 8MB. Please choose a smaller image.')
      return
    }
    const reader = new FileReader()
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string
      if (dataUrl) {
        updateSettings(form.id, { [field]: dataUrl })
        setImageModal(null)
      }
    }
    reader.readAsDataURL(file)
  }

  const insertNewBlock = (index: number, type: BlockType, text = '') => {
    if (!form) return
    // A new question inherits the column of the block it was entered from, but
    // page breaks and thank-you pages always take the full width.
    const colId = canJoinColumn(type) ? form.blocks[index]?.colId : undefined
    const block = makeBlock({
      ...(OPTION_TYPES.includes(type) ? { options: starterOptions() } : {}),
      type,
      text,
      colId,
    })
    addBlock(form.id, block, index + 1)
    doFocus(block.id, 'end')
  }

  const convertBlock = (block: Block, type: BlockType, text: string) => {
    if (!form) return
    const patch: Partial<Block> = { type, text }
    if (OPTION_TYPES.includes(type)) patch.options = starterOptions()
    if (type === 'matrix') {
      patch.matrixRows = patch.matrixRows ?? block.matrixRows ?? ['Row 1', 'Row 2']
      patch.matrixColumns = patch.matrixColumns ?? block.matrixColumns ?? ['Column 1', 'Column 2']
    }
    updateBlock(form.id, block.id, patch)
    requestAnimationFrame(() => {
      const el = rowRefs.current.get(block.id)
      if (el) {
        el.textContent = text
        el.focus()
        placeCaret(el, 'end')
      }
    })
  }

  const onEnterInBlock = (block: Block, index: number) => {
    if (slash && slash.blockId === block.id) {
      const q = slash.query.trim().toLowerCase()
      const hit = BLOCKS.find(
        (b) => (b.shortcut?.toLowerCase() ?? '') === q || b.label.toLowerCase().includes(q),
      )
      convertBlock(block, hit?.type ?? 'shortText', slash.textBefore)
      setSlash(null)
      return
    }
    const preferred = INPUT_TEXT_TYPES.includes(block.type) ? block.type : 'shortText'
    insertNewBlock(index, TEXT_HEADINGS.includes(block.type) ? 'paragraph' : preferred)
  }

  const onRemoveAt = (index: number) => {
    if (!form) return
    const cur = form.blocks[index]
    const prev = form.blocks[index - 1]
    const next = form.blocks[index + 1]
    rowRefs.current.delete(cur.id)
    removeBlock(form.id, cur.id)
    if (prev) doFocus(prev.id, 'end')
    else if (next) doFocus(next.id, 'start')
    else setActiveId(null)
  }

  const onBlockKeyDown = (e: KeyboardEvent<HTMLDivElement>, block: Block, index: number) => {
    const el = e.currentTarget
    if (e.altKey && e.key === 'ArrowUp') {
      e.preventDefault()
      if (index > 0) {
        moveBlock(form!.id, index, index - 1)
        requestAnimationFrame(() => doFocus(block.id, 'end'))
      }
      return
    }
    if (e.altKey && e.key === 'ArrowDown') {
      e.preventDefault()
      if (index < form!.blocks.length - 1) {
        moveBlock(form!.id, index, index + 1)
        requestAnimationFrame(() => doFocus(block.id, 'end'))
      }
      return
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault()
      duplicateBlock(form!.id, block.id)
      return
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onEnterInBlock(block, index)
      return
    }
    if (e.key === 'Backspace' && (el.textContent ?? '').trim() === '' && atEdge(el, 'start')) {
      e.preventDefault()
      onRemoveAt(index)
      return
    }
    if (e.key === 'ArrowUp' && atEdge(el, 'start')) {
      const prev = form?.blocks[index - 1]
      if (prev) {
        e.preventDefault()
        doFocus(prev.id, 'end')
      } else {
        e.preventDefault()
        if (form?.settings.description) {
          setFocusDescTick((t) => t + 1)
        } else {
          setFocusTitleTick((t) => t + 1)
        }
      }
      return
    }
    if (e.key === 'ArrowDown' && atEdge(el, 'end')) {
      const next = form?.blocks[index + 1]
      if (next) {
        e.preventDefault()
        doFocus(next.id, 'start')
      }
      return
    }
    if (e.key === 'Escape') {
      setSlash(null)
      setSettingsFor(null)
      el.blur()
      setActiveId(null)
    }
  }

  const onQuestionInput = (blockId: string, text: string, el: HTMLElement) => {
    updateBlock(form?.id ?? '', blockId, { text: normalizeText(text) })
    const match = text.match(/(^|\s)\/([^\s]*)$/)
    if (!match) {
      if (slash && slash.blockId === blockId) setSlash(null)
      return
    }
    const query = match[2] ?? ''
    const cutAt = text.length - query.length - 1
    setSlash({
      blockId,
      query,
      textBefore: text.slice(0, cutAt).trimEnd(),
      rect: el.getBoundingClientRect(),
    })
  }

  const moveFromDrag = (targetIndex: number) => {
    if (!form || !dragId) return
    const fromIndex = form.blocks.findIndex((b) => b.id === dragId)
    if (fromIndex === -1 || fromIndex === targetIndex) return
    moveBlock(form.id, fromIndex, targetIndex)
  }

  const colJoin = (dragId: string, targetId: string, side: 'left' | 'right') => {
    if (!form) return
    const blocks = form.blocks
    const dragIdx = blocks.findIndex((b) => b.id === dragId)
    const targetIdx = blocks.findIndex((b) => b.id === targetId)
    if (dragIdx === -1 || targetIdx === -1 || dragIdx === targetIdx) return
    // Page breaks and thank-you pages own a whole row — a page break wedged
    // into a column cuts the row in half and orphans the rest of the column.
    if (!canJoinColumn(blocks[dragIdx].type) || !canJoinColumn(blocks[targetIdx].type)) return
    let colId = blocks[targetIdx].colId
    if (!colId) colId = uid()
    const drag = { ...blocks[dragIdx], colId }
    const target = { ...blocks[targetIdx], colId }
    const rest = blocks
      .filter((b) => b.id !== dragId)
      .map((b) => (b.id === targetId ? target : b))
    const at = rest.findIndex((b) => b.id === targetId)
    rest.splice(side === 'right' ? at + 1 : at, 0, drag)
    updateForm(form.id, { blocks: rest })
  }

  /** Sets every member of a column to the same width, like Tally's drag-the-edge resize. */
  const colResize = (colId: string, widths: number[]) => {
    if (!form) return
    const colBlocks = form.blocks.filter((b) => b.colId === colId)
    const widthFor = new Map(colBlocks.map((b, at) => [b.id, widths[at]]))
    updateForm(form.id, {
      blocks: form.blocks.map((b) => {
        const w = widthFor.get(b.id)
        return typeof w === 'number' ? { ...b, colWidth: Math.round(w * 100) / 100 } : b
      }),
    })
  }

  const onBlockDragOver = (e: React.DragEvent, block: Block) => {
    e.preventDefault()
    if (!form) return
    e.dataTransfer.dropEffect = 'move'
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const x = e.clientX
    const edge = Math.max(28, rect.width * 0.18)
    if (dragId && dragId !== block.id && x < rect.left + edge) {
      setColZone({ blockId: block.id, side: 'left' })
      setOverIndex(null)
      return
    }
    if (dragId && dragId !== block.id && x > rect.right - edge) {
      setColZone({ blockId: block.id, side: 'right' })
      setOverIndex(null)
      return
    }
    setColZone(null)
    setOverIndex(form.blocks.findIndex((b) => b.id === block.id))
  }

  const onBlockDrop = (e: React.DragEvent, block: Block, index: number) => {
    e.preventDefault()
    if (colZone?.blockId === block.id && dragId && dragId !== block.id) {
      colJoin(dragId, block.id, colZone.side)
    } else {
      moveFromDrag(index)
    }
    setColZone(null)
    setOverIndex(null)
  }

  useEffect(() => {
    let injectedCss = ''
    if (form?.settings.theme.customFontBase64 && form?.settings.theme.font === 'custom') {
      injectedCss += `@font-face { font-family: "CustomFont"; src: url("${form.settings.theme.customFontBase64}"); }\n`
    }
    if (!injectedCss) return
    const el = document.createElement('style')
    el.setAttribute('data-folly-custom-font', '')
    el.textContent = injectedCss
    document.head.appendChild(el)
    return () => {
      document.head.removeChild(el)
    }
  }, [form?.settings.theme.customFontBase64, form?.settings.theme.font])

  if (!storeReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
        Loading…
      </div>
    )
  }

  if (!form) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-ink">
        <LogoMark className="h-9 w-9 text-sm" />
        <h1 className="text-2xl font-semibold tracking-tight">This form is unavailable</h1>
        <p className="max-w-sm text-[15px] text-ink-muted">
          It may have been deleted, or the link is missing a few characters.
        </p>
        <Link to="/forms" className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          ← Back to forms
        </Link>
      </div>
    )
  }

  const responseCount = submissions.filter((s) => s.formId === form.id).length

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <TopBar
        form={form}
        responseCount={responseCount}
        onRename={(title) => {
          updateSettings(form.id, { title })
          updateForm(form.id, { name: title })
        }}
        onOpenLogic={() => setLogicOpen(true)}
        onOpenTheme={() => setThemeOpen(true)}
        onOpenShare={() => setShareOpen(true)}
      />

      <main
        ref={editorCanvasRef}
        className={`editor-canvas flex-1 overflow-y-auto ${form.settings.theme.darkMode ? 'dark' : ''}`}
        style={{
          background: form.settings.theme.background || (form.settings.theme.darkMode ? '#111214' : '#faf9f5'),
          fontFamily: themeFont(form.settings.theme.font),
        }}
      >
        <SelectionToolbar containerRef={editorCanvasRef} />
        {form.settings.coverImageUrl ? (
          <div className="group relative h-[180px] w-full overflow-hidden border-b border-line bg-subtle sm:h-[220px]">
            <img src={form.settings.coverImageUrl} alt="Cover" className="h-full w-full object-cover" />
            <div className="absolute right-4 top-4 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={() => setImageModal({ field: 'coverImageUrl', title: 'Cover image' })}
                className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-pop hover:bg-subtle"
              >
                Change cover
              </button>
              <button
                type="button"
                onClick={() => updateSettings(form.id, { coverImageUrl: undefined })}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-xs text-ink-muted shadow-pop hover:text-danger"
                aria-label="Remove cover"
                title="Remove cover"
              >
                ×
              </button>
            </div>
          </div>
        ) : (
          <div className="h-2 w-full sm:h-6" />
        )}
        <div className="relative mx-auto my-4 w-full max-w-[700px] rounded-[10px] border border-line bg-surface px-5 py-8 text-ink sm:my-6 sm:px-10 sm:py-10">
          {form.settings.logoUrl && (
            <div
              className={`group relative h-16 w-16 overflow-hidden rounded-md border border-line bg-surface sm:h-20 sm:w-20 ${
                form.settings.coverImageUrl ? '-mt-14 mb-6 z-10' : 'mb-6'
              }`}
            >
              <img src={form.settings.logoUrl} alt="Logo" className="h-full w-full object-cover" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 p-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => setImageModal({ field: 'logoUrl', title: 'Logo image' })}
                  className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-[#171614]"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings(form.id, { logoUrl: undefined })}
                  className="rounded bg-[#be123c] px-2 py-0.5 text-[10px] font-medium text-white"
                >
                  Remove
                </button>
              </div>
            </div>
          )}

          <div
            className={`flex items-center gap-2 transition-opacity ${
              !form.settings.coverImageUrl || !form.settings.logoUrl
                ? 'mb-4 opacity-100'
                : 'mb-2 opacity-60 focus-within:opacity-100 hover:opacity-100'
            }`}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setFocusTitleTick((t) => t + 1)
              } else if (e.key === 'ArrowRight') {
                e.preventDefault()
                if (document.activeElement === coverBtnRef.current) logoBtnRef.current?.focus()
                else coverBtnRef.current?.focus()
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault()
                if (document.activeElement === logoBtnRef.current) coverBtnRef.current?.focus()
                else logoBtnRef.current?.focus()
              }
            }}
          >
            <button
              ref={coverBtnRef}
              type="button"
              onClick={() => setImageModal({ field: 'coverImageUrl', title: 'Cover image' })}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <Icon name="image" className="h-3.5 w-3.5" />
              {form.settings.coverImageUrl ? 'Change cover' : 'Add cover'}
            </button>
            <button
              ref={logoBtnRef}
              type="button"
              onClick={() => setImageModal({ field: 'logoUrl', title: 'Logo image' })}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <Icon name="image" className="h-3.5 w-3.5" />
              {form.settings.logoUrl ? 'Change logo' : 'Add logo'}
            </button>
          </div>
          <TitleEditor
            title={form.settings.title}
            onChange={(t) => updateSettings(form.id, { title: t })}
            onGoToDescription={() => setFocusDescTick((t) => t + 1)}
            onGoToMedia={() => focusHeaderMedia('cover')}
            focusTick={focusTitleTick}
          />
          <DescriptionEditor
            description={form.settings.description}
            onChange={(d) => updateSettings(form.id, { description: d })}
            focusTick={focusDescTick}
            onGoToTitle={() => setFocusTitleTick((t) => t + 1)}
            onGoToNext={() => {
              if (form.blocks.length > 0) {
                doFocus(form.blocks[0].id, 'start')
              } else {
                insertNewBlock(0, 'shortText')
              }
            }}
          />

          <div className="mt-8 space-y-1 pb-24">
            {rowLayout(form.blocks).map((row) => {
              const resolved = resolveRow(row)
              const renderBlock = (block: Block) => {
                const index = form.blocks.findIndex((b) => b.id === block.id)
                return (
                  <BlockRow
                    key={block.id}
                    formId={form.id}
                    formSettings={form.settings}
                    block={block}
                    index={index}
                    active={activeId === block.id}
                    focusTick={focusTick.current[block.id] ?? 0}
                    onRegister={(el) => {
                      if (el) rowRefs.current.set(block.id, el)
                      else rowRefs.current.delete(block.id)
                    }}
                    onText={(t) => updateBlock(form.id, block.id, { text: normalizeText(t) })}
                    onInput={(text, el) => onQuestionInput(block.id, text, el)}
                    onKeyDown={onBlockKeyDown}
                    onFocusBlock={() => {
                      setActiveId(block.id)
                      if (slash) setSlash(null)
                    }}
                    onOpenSettings={() => setSettingsFor(block.id)}
                    onDragStart={() => {
                      setDragId(block.id)
                      setColZone(null)
                    }}
                    onDragEnd={() => {
                      setDragId(null)
                      setOverIndex(null)
                      setColZone(null)
                    }}
                    onDragZone={(e) => onBlockDragOver(e, block)}
                    onDropBlock={(e) => onBlockDrop(e, block, index)}
                    overIndex={overIndex === index}
                    colZoneSide={colZone?.blockId === block.id ? colZone.side : null}
                    formBlocks={form.blocks}
                  />
                )
              }
              if (!resolved.template) return renderBlock(row.blocks[0])
              return (
                <div
                  key={row.key}
                  className="col-split group/col relative"
                  style={{ gridTemplateColumns: resolved.template }}
                  data-col-id={row.id}
                >
                  {row.blocks.map(renderBlock)}
                  {resolved.widths.slice(0, -1).map((_, i) => (
                    <ColResizeHandle
                      key={i}
                      colId={row.id}
                      index={i}
                      leftPct={resolved.widths.slice(0, i + 1).reduce((a, b) => a + b, 0)}
                      widths={resolved.widths}
                      onResize={colResize}
                    />
                  ))}
                </div>
              )
            })}

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertNewBlock(form.blocks.length, 'shortText')}
              className="mt-4 flex min-h-[40px] items-center gap-2 rounded-md px-3 py-2 text-[14px] text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <Icon name="plus" className="h-4 w-4" />
              <span>Add a block or type</span>
              <kbd className="ui-kbd">/</kbd>
            </button>

            <div className="mt-8 hidden flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-[11px] text-ink-subtle sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">/</kbd> blocks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">Alt+L/D/S</kbd> panels
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">Alt+O</kbd> block settings
              </span>
              <span className="inline-flex items-center gap-1.5">
                <kbd className="ui-kbd">Alt+↑↓</kbd> reorder
              </span>
              <button
                type="button"
                onClick={openShortcutsModal}
                className="ml-auto inline-flex items-center gap-1.5 text-ink-muted hover:text-ink"
              >
                <kbd className="ui-kbd">?</kbd> all shortcuts
              </button>
            </div>
          </div>
        </div>
      </main>

      {slash && (
        <SlashMenu
          query={slash.query}
          anchorRect={slash.rect}
          onClose={() => setSlash(null)}
          onSelect={(type) => {
            const block = form.blocks.find((b) => b.id === slash.blockId)
            if (block) {
              convertBlock(block, type, slash.textBefore)
              setSlash(null)
            }
          }}
        />
      )}

      {settingsFor && (
        <SettingsPopover
          form={form}
          blockId={settingsFor}
          index={form.blocks.findIndex((b) => b.id === settingsFor)}
          count={form.blocks.length}
          anchorRect={rowRefs.current.get(settingsFor)?.getBoundingClientRect() ?? null}
          onClose={() => setSettingsFor(null)}
        />
      )}

      {logicOpen && <LogicDrawer form={form} onClose={() => setLogicOpen(false)} onOpenSettings={(id) => { setLogicOpen(false); setSettingsFor(id); requestAnimationFrame(() => doFocus(id, 'end')); }} />}
      {themeOpen && <ThemeDrawer form={form} onClose={() => setThemeOpen(false)} />}
      {shareOpen && <ShareDrawer form={form} onClose={() => setShareOpen(false)} />}

      {imageModal && (
        <ImageUploadModal
          title={imageModal.title}
          currentUrl={form.settings[imageModal.field]}
          onUploadFile={(file) => handleUploadImageFile(file, imageModal.field)}
          onSetUrl={(url) => {
            updateSettings(form.id, { [imageModal.field]: url })
            setImageModal(null)
          }}
          onRemove={
            form.settings[imageModal.field]
              ? () => {
                  updateSettings(form.id, { [imageModal.field]: undefined })
                  setImageModal(null)
                }
              : undefined
          }
          onClose={() => setImageModal(null)}
        />
      )}
    </div>
  )
}

function ImageUploadModal({
  title,
  currentUrl,
  onUploadFile,
  onSetUrl,
  onRemove,
  onClose,
}: {
  title: string
  currentUrl?: string
  onUploadFile: (file: File) => void
  onSetUrl: (url: string) => void
  onRemove?: () => void
  onClose: () => void
}) {
  const [urlInput, setUrlInput] = useState(currentUrl || '')
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className="animate-pop w-full max-w-md overflow-hidden rounded-[10px] border border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div>
            <span className="mb-2 block text-[12px] font-medium text-ink">Upload from device</span>
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                const f = e.dataTransfer.files?.[0]
                if (f) onUploadFile(f)
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed p-6 text-center transition-colors ${
                isDragging ? 'border-ink bg-subtle' : 'border-line-strong bg-canvas hover:bg-subtle/60'
              }`}
            >
              <Icon name="image" className="mb-2 h-6 w-6 text-ink-muted" />
              <span className="text-sm font-medium text-ink">Click to browse or drop an image</span>
              <span className="mt-1 text-[11px] text-ink-subtle">PNG, JPG, WebP, SVG, GIF · up to 8 MB</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onUploadFile(f)
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-ink-subtle">
            <span className="h-px flex-1 bg-line" />
            <span>or paste URL</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink">Image URL</label>
            <div className="flex gap-2">
              <input
                type="url"
                spellCheck={false}
                placeholder="https://images.unsplash.com/…"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && urlInput.trim()) {
                    e.preventDefault()
                    onSetUrl(urlInput.trim())
                  }
                }}
                className="ui-input min-w-0 flex-1 px-3 py-2 font-mono text-[12px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (urlInput.trim()) onSetUrl(urlInput.trim())
                }}
                className="shrink-0 rounded-md bg-ink px-4 py-2 text-xs font-medium text-canvas hover:opacity-90"
              >
                Apply
              </button>
            </div>
          </div>

          {currentUrl && (
            <div className="flex items-center justify-between border-t border-line pt-3">
              <div className="flex items-center gap-2.5">
                <img src={currentUrl} alt="Current image preview" className="h-10 w-10 rounded border border-line object-cover" />
                <span className="text-[12px] text-ink-muted">Current image</span>
              </div>
              {onRemove && (
                <button
                  type="button"
                  onClick={onRemove}
                  className="rounded-md border border-danger/30 bg-danger/10 px-3 py-1 text-xs font-medium text-danger hover:bg-danger/15"
                >
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function TopBar({
  form,
  responseCount,
  onRename,
  onOpenLogic,
  onOpenTheme,
  onOpenShare,
}: {
  form: { id: string; settings: { title: string } }
  responseCount: number
  onRename: (title: string) => void
  onOpenLogic: () => void
  onOpenTheme: () => void
  onOpenShare: () => void
}) {
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState(form.settings.title || '')
  const titleInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editingTitle) setDraftTitle(form.settings.title || '')
  }, [form.settings.title, editingTitle])

  useEffect(() => {
    if (editingTitle) {
      requestAnimationFrame(() => titleInputRef.current?.select())
    }
  }, [editingTitle])

  const commitTitle = () => {
    const next = draftTitle.trim() || 'Untitled form'
    setEditingTitle(false)
    if (next !== form.settings.title) onRename(next)
  }

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          to="/forms"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink"
          aria-label="Back to dashboard"
          title="Back to dashboard (Alt+B)"
        >
          <Icon name="back" className="h-4 w-4" />
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/"
            aria-label="Go to home"
            title="Go to home (G H)"
            className="hidden shrink-0 rounded-[5px] sm:inline-flex"
          >
            <LogoMark className="h-6 w-6" />
          </Link>
          {editingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              aria-label="Edit form name"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitTitle()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setDraftTitle(form.settings.title || '')
                  setEditingTitle(false)
                }
              }}
              className="ui-input min-w-[140px] max-w-[260px] px-2 py-0.5 text-[14px] font-semibold"
            />
          ) : (
            <span
              onDoubleClick={() => {
                setDraftTitle(form.settings.title || '')
                setEditingTitle(true)
              }}
              title="Double-click to rename"
              className="cursor-text truncate rounded px-1 py-0.5 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
            >
              {form.settings.title || 'Untitled form'}
            </span>
          )}
          <span className="hidden shrink-0 items-center gap-1 rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] text-success sm:inline-flex">
            Saved
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={openCommandPalette}
          className="hidden min-h-[34px] items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-[12px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink lg:inline-flex"
          title="Command palette (⌘K)"
        >
          <span>Search</span>
          <kbd className="ui-kbd">⌘K</kbd>
        </button>
        <Link
          to="/docs/how-to-use"
          target="_blank"
          rel="noreferrer"
          className="hidden min-h-[34px] items-center rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink xl:inline-flex"
          title="Open guide (Alt+G)"
        >
          Guide
        </Link>
        <Link
          to={`/forms/${form.id}/submissions`}
          className="inline-flex min-h-[38px] sm:min-h-[34px] items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
          aria-label={`Responses (${responseCount})`}
          title="Responses (Alt+R)"
        >
          <span className="hidden sm:inline">Responses</span>
          <span className="font-mono text-[11px] tabular-nums text-ink-muted sm:rounded sm:bg-subtle sm:px-1.5 sm:py-0.5">
            {responseCount}
          </span>
          <kbd className="ui-kbd hidden xl:inline-flex">Alt+R</kbd>
        </Link>
        <button
          type="button"
          onClick={onOpenLogic}
          className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
          aria-label="Logic rules (Alt+L)"
          title="Logic rules (Alt+L)"
        >
          <Icon name="link" className="h-3.5 w-3.5 text-ink-muted" />
          <span className="hidden sm:inline">Logic</span>
          <kbd className="ui-kbd hidden xl:inline-flex">Alt+L</kbd>
        </button>
        <button
          type="button"
          onClick={onOpenTheme}
          className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
          aria-label="Theme and settings (Alt+D)"
          title="Theme & settings (Alt+D)"
        >
          <Icon name="theme" className="h-3.5 w-3.5 text-ink-muted" />
          <span className="hidden sm:inline">Design</span>
          <kbd className="ui-kbd hidden xl:inline-flex">Alt+D</kbd>
        </button>
        <button
          type="button"
          onClick={onOpenShare}
          title="Share & embed (Alt+S)"
          className="inline-flex min-h-[38px] sm:min-h-[34px] items-center gap-1.5 rounded-md bg-ink px-3.5 py-1.5 text-[12px] font-medium text-canvas transition-opacity hover:opacity-90"
        >
          <span>Share</span>
          <kbd className="hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-canvas xl:inline-flex">
            Alt+S
          </kbd>
        </button>
      </div>
    </header>
  )
}

function TitleEditor({
  title,
  onChange,
  onGoToDescription,
  onGoToMedia,
  focusTick,
}: {
  title: string
  onChange: (t: string) => void
  onGoToDescription?: () => void
  onGoToMedia?: () => void
  focusTick?: number
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el && el.textContent !== title) {
      el.textContent = title
    }
  }, [title])

  useEffect(() => {
    if (focusTick && focusTick > 0 && ref.current) {
      ref.current.focus()
      placeCaret(ref.current, 'end')
    }
  }, [focusTick])

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      aria-label="Form title"
      onBlur={() => onChange((ref.current?.textContent ?? '').replace(/\n/g, ' ').trim())}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') {
          const text = ref.current?.textContent ?? ''
          if (!text || atEdge(e.currentTarget, 'start') || atEdge(e.currentTarget, 'end')) {
            e.preventDefault()
            onChange(text.replace(/\n/g, ' ').trim())
            onGoToMedia?.()
            return
          }
          // Also jump when selection is on the first visual line / start offset
          const sel = window.getSelection()
          if (sel && sel.rangeCount > 0) {
            const rect = sel.getRangeAt(0).getBoundingClientRect()
            const box = e.currentTarget.getBoundingClientRect()
            if (rect.top - box.top < 28) {
              e.preventDefault()
              onChange(text.replace(/\n/g, ' ').trim())
              onGoToMedia?.()
              return
            }
          }
        }
        if (e.key === 'Enter' || e.key === 'ArrowDown') {
          e.preventDefault()
          onChange((ref.current?.textContent ?? '').replace(/\n/g, ' ').trim())
          onGoToDescription?.()
          return
        }
        if (e.key === 'Escape') (e.currentTarget as HTMLElement).blur()
      }}
      data-placeholder="Untitled form"
      className="empty-placeholder w-full cursor-text text-[32px] font-semibold leading-[1.15] tracking-tight text-ink outline-none sm:text-[38px]"
    />
  )
}

function DescriptionEditor({
  description,
  onChange,
  onGoToNext,
  onGoToTitle,
  focusTick,
}: {
  description?: string
  onChange: (d: string) => void
  onGoToNext?: () => void
  onGoToTitle?: () => void
  focusTick?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(!!description && description.trim().length > 0)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el) {
      const curMd = htmlToMarkdown(el).trim()
      const targetMd = (description ?? '').trim()
      if (curMd !== targetMd) {
        el.innerHTML = markdownToHtml(description ?? '')
      }
    }
  }, [description])

  useEffect(() => {
    if (focusTick && focusTick > 0) {
      setOpen(true)
      requestAnimationFrame(() => {
        if (ref.current) {
          ref.current.focus()
          placeCaret(ref.current, 'end')
        }
      })
    }
  }, [focusTick])

  useEffect(() => {
    if (focused && ref.current && document.activeElement !== ref.current) {
      ref.current.focus()
    }
  }, [focused])

  const commit = () => onChange(ref.current ? htmlToMarkdown(ref.current).trim() : '')

  const applyFormat = (pre: string, post: string) => {
    const el = ref.current
    if (!el) return
    const text = el.textContent ?? ''
    const sel = window.getSelection()
    let start = text.length
    let end = text.length
    if (sel && sel.rangeCount > 0 && sel.containsNode(el, true)) {
      const range = sel.getRangeAt(0)
      const before = range.cloneRange()
      before.selectNodeContents(el)
      before.setEnd(range.startContainer, range.startOffset)
      start = before.toString().length
      end = start + range.toString().length
    }
    const piece = text.slice(start, end)
    const next = text.slice(0, start) + pre + piece + post + text.slice(end)
    el.textContent = next
    onChange(next.trim())
    const caret = start + piece.length + pre.length + post.length
    requestAnimationFrame(() => {
      const node = (el.firstChild ?? el) as Node
      const r = document.createRange()
      r.setStart(node, Math.min(caret, node.textContent?.length ?? 0))
      r.collapse(true)
      const s = window.getSelection()
      s?.removeAllRanges()
      s?.addRange(r)
      el.focus()
    })
  }

  if (!open) {
    return (
      <button
        onClick={() => {
          setOpen(true)
          setFocused(true)
        }}
        className="mt-2 flex cursor-text items-center gap-1.5 text-[14px] font-medium text-ink/35 transition hover:text-ink/60"
      >
        <Icon name="plus" className="flex h-3.5 w-3.5 items-center" />
        Add a description
      </button>
    )
  }

  return (
    <div className="mt-1">
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onBlur={() => {
          setFocused(false)
          commit()
        }}
        onFocus={() => setFocused(true)}
        onInput={() => onChange(ref.current ? htmlToMarkdown(ref.current) : '')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            commit()
            onGoToNext?.()
            return
          }
          if (e.key === 'ArrowDown' && atEdge(e.currentTarget, 'end')) {
            e.preventDefault()
            commit()
            onGoToNext?.()
            return
          }
          if (e.key === 'ArrowUp' && atEdge(e.currentTarget, 'start')) {
            e.preventDefault()
            commit()
            onGoToTitle?.()
            return
          }
          if (e.key === 'Escape') {
            setOpen(false)
            ;(e.currentTarget as HTMLElement).blur()
          }
        }}
        data-placeholder="Add a description or subtitle"
        className="empty-placeholder w-full cursor-text text-[15px] leading-relaxed text-ink-muted outline-none"
      />
      {focused && (
        <div className="mt-1.5 flex items-center gap-0.5">
          <button
            onMouseDown={(e) => {
              e.preventDefault()
              applyFormat('**', '**')
            }}
            title="Bold"
            className="flex h-6 w-6 items-center justify-center rounded text-[12px] font-bold text-ink/45 transition hover:bg-ink/[0.05] hover:text-ink"
          >
            B
          </button>
          <button
            onMouseDown={(e) => {
              e.preventDefault()
              applyFormat('*', '*')
            }}
            title="Italic"
            className="flex h-6 w-6 items-center justify-center rounded text-[12px] italic text-ink/45 transition hover:bg-ink/[0.05] hover:text-ink"
          >
            I
          </button>
          <span className="mx-1 h-4 w-px bg-ink/10" />
          <button
            onMouseDown={(e) => {
              e.preventDefault()
            }}
            onClick={() => {
              onChange('')
              setOpen(false)
            }}
            title="Remove description"
            className="flex h-6 w-6 items-center justify-center rounded text-ink/45 transition hover:bg-brand-50 hover:text-brand-600"
          >
            <Icon name="trash" />
          </button>
        </div>
      )}
    </div>
  )
}

function InsertLine() {
  return <div className="absolute -top-[2px] left-0 right-0 z-10 h-[2px] rounded-full bg-mark" />
}

function ColEdgeLine({ side }: { side: 'left' | 'right' }) {
  return (
    <div
      className={`pointer-events-none absolute inset-y-0 z-10 w-[2px] rounded-full bg-mark ${
        side === 'left' ? '-left-1.5' : '-right-1.5'
      }`}
    />
  )
}

/**
 * Draggable gutter between two columns, mirroring Tally's "hover the edge they
 * share and drag the grey line" resize. Dragging shifts the boundary between
 * this column and the next, never below the minimum width.
 */
function ColResizeHandle({
  colId,
  index,
  leftPct,
  widths,
  onResize,
}: {
  colId: string
  index: number
  leftPct: number
  widths: number[]
  onResize: (colId: string, widths: number[]) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) return
    const onMove = (e: MouseEvent) => {
      const row = ref.current?.closest('.col-split') as HTMLElement | null
      if (!row) return
      const rect = row.getBoundingClientRect()
      if (rect.width === 0) return
      const boundaryPct = ((e.clientX - rect.left) / rect.width) * 100
      const min = widths.length <= 4 ? 15 : 8
      // The pointer is at a cumulative boundary; convert to this column's width.
      const before = widths.slice(0, index).reduce((a, b) => a + b, 0)
      const pairTotal = widths[index] + widths[index + 1]
      const wanted = boundaryPct - before
      // Clamp the width itself rather than a delta, so repeated mousemove
      // events can never walk a column below its minimum.
      const left = Math.max(min, Math.min(pairTotal - min, wanted))
      const next = [...widths]
      next[index] = Math.round(left * 100) / 100
      next[index + 1] = Math.round((pairTotal - left) * 100) / 100
      onResize(colId, next)
    }
    const onUp = () => setDragging(false)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [dragging, widths, index, colId, onResize])

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize column"
      title="Drag to resize"
      onMouseDown={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setDragging(true)
      }}
      style={{ left: `${leftPct}%` }}
      className={`absolute inset-y-0 z-20 -ml-1.5 w-3 cursor-col-resize ${
        dragging ? 'opacity-100' : 'opacity-0 group-hover/col:opacity-100'
      } transition-opacity`}
    >
      <div className="mx-auto h-full w-0.5 rounded-full bg-ink/25" />
    </div>
  )
}

function Rail({
  active,
  onOpenSettings,
  onDragStart,
  onDragEnd,
}: {
  active?: boolean
  onOpenSettings: () => void
  onDragStart: () => void
  onDragEnd: () => void
}) {
  return (
    <div
      className={`absolute left-1 top-2 z-10 flex flex-col items-center gap-1 transition-opacity sm:left-1.5 ${
        active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
      }`}
    >
      <span
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          onDragStart()
        }}
        onDragEnd={onDragEnd}
        className="flex h-6 w-6 cursor-grab items-center justify-center rounded border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink active:cursor-grabbing"
        title="Drag to reorder"
        aria-label="Drag to reorder"
      >
        <Icon name="dots" className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onOpenSettings()
        }}
        className="flex h-6 w-6 items-center justify-center rounded border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink"
        title="Block settings"
        aria-label="Block settings"
      >
        <Icon name="gear" className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

function BlockRow({
  formId,
  formSettings,
  block,
  index,
  active,
  focusTick,
  onRegister,
  onText,
  onInput,
  onKeyDown,
  onFocusBlock,
  onOpenSettings,
  onDragStart,
  onDragEnd,
  onDragZone,
  onDropBlock,
  overIndex,
  colZoneSide,
  formBlocks,
}: {
  formId: string
  formSettings?: FormSettings
  block: Block
  index: number
  active: boolean
  focusTick: number
  onRegister: (el: HTMLElement | null) => void
  onText: (t: string) => void
  onInput: (t: string, el: HTMLElement) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>, block: Block, index: number) => void
  onFocusBlock: () => void
  onOpenSettings: () => void
  onDragStart: () => void
  onDragEnd: () => void
  onDragZone: (e: React.DragEvent) => void
  onDropBlock: (e: React.DragEvent) => void
  overIndex: boolean
  colZoneSide: 'left' | 'right' | null
  formBlocks: Block[]
}) {
  const questionRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<Map<string, HTMLSpanElement>>(new Map())
  const updateBlock = useForms((s) => s.updateBlock)
  const updateSettings = useForms((s) => s.updateSettings)

  useEffect(() => {
    onRegister(questionRef.current)
    return () => onRegister(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id])

  useEffect(() => {
    const el = questionRef.current
    if (el && el !== document.activeElement) {
      const curMd = htmlToMarkdown(el).trim()
      const targetMd = (block.text ?? '').trim()
      if (curMd !== targetMd) {
        el.innerHTML = markdownToHtml(block.text ?? '')
      }
    }
  }, [block.text])

  useEffect(() => {
    const el = questionRef.current
    if (el && el === document.activeElement && focusTick > 0) {
      placeCaret(el, 'end')
    }
  }, [focusTick])

  // keep options in the DOM in sync with the store, unless being edited
  useEffect(() => {
    for (const o of block.options ?? []) {
      const el = optionRefs.current.get(o.id)
      if (el && el !== document.activeElement && el.textContent !== o.label) {
        el.textContent = o.label
      }
    }
  }, [block.options])

  const isChoice = OPTION_TYPES.includes(block.type) || block.type === 'matrix'

  const handleQuestionInput = () => {
    const el = questionRef.current
    if (!el) return
    const md = htmlToMarkdown(el)
    onText(md)
    onInput(md, el)
  }

  const updateOption = (id: string, label: string) => {
    const options = (block.options ?? []).map((o) => (o.id === id ? { ...o, label } : o))
    updateBlock(formId, block.id, { options })
  }

  const removeOption = (id: string) => {
    const options = (block.options ?? []).filter((o) => o.id !== id)
    if (options.length === 0) return
    optionRefs.current.delete(id)
    updateBlock(formId, block.id, { options })
  }

  const addOption = (afterId?: string) => {
    const newOpt = { id: uid(), label: '' }
    const options = [...(block.options ?? [])]
    const insertAt = afterId ? options.findIndex((o) => o.id === afterId) : options.length - 1
    options.splice(insertAt + 1, 0, newOpt)
    updateBlock(formId, block.id, { options })
    requestAnimationFrame(() => {
      const el = optionRefs.current.get(newOpt.id)
      if (el) {
        el.focus()
        placeCaret(el, 'end')
      }
    })
  }

  const moveOption = (id: string, dir: -1 | 1) => {
    const options = [...(block.options ?? [])]
    const i = options.findIndex((o) => o.id === id)
    const j = i + dir
    if (i === -1 || j < 0 || j >= options.length) return
    const next = [...options]
    next[i] = options[j]
    next[j] = options[i]
    updateBlock(formId, block.id, { options: next })
  }

  const onOptionKeyDown = (e: React.KeyboardEvent<HTMLSpanElement>, id: string, oi: number) => {
    const el = e.currentTarget
    const options = block.options ?? []
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      addOption(id)
      return
    }
    if (e.key === 'Backspace' && (el.textContent ?? '').trim() === '' && atEdge(el, 'start')) {
      e.preventDefault()
      if (oi === 0) {
        if (questionRef.current) {
          questionRef.current.focus()
          placeCaret(questionRef.current, 'end')
        }
        return
      }
      const prev = options[oi - 1]
      removeOption(id)
      requestAnimationFrame(() => {
        const pel = optionRefs.current.get(prev.id)
        if (pel) {
          pel.textContent = prev.label
          pel.focus()
          placeCaret(pel, 'end')
        }
      })
    }
  }

  const blockInlineStyle: React.CSSProperties = {
    fontFamily: block.font ? themeFont(block.font) : undefined,
    textAlign: block.textAlign,
    color: block.textColor,
    backgroundColor: block.bgColor,
  }
  const cardBorderCls = block.cardBorder
    ? 'border border-line bg-subtle/40 my-2 !p-3 !pl-10 sm:!pl-11'
    : block.bgColor
      ? 'border border-line my-1 !p-2 !pl-10 sm:!pl-11'
      : ''

  const wrapperCls = `group relative rounded-md border-l-2 pl-9 pr-2 transition-colors sm:pl-10 ${cardBorderCls} ${
    active
      ? 'border-l-mark bg-subtle/60'
      : 'border-l-transparent hover:bg-subtle/35 focus-within:border-l-mark focus-within:bg-subtle/50'
  }`

  const headingConfig: Partial<Record<BlockType, { placeholder: string; className: string }>> = {
    heading: { placeholder: 'Heading', className: 'text-[30px] font-semibold leading-snug text-ink' },
    heading2: { placeholder: 'Heading 2', className: 'text-[24px] font-semibold leading-snug text-ink' },
    heading3: { placeholder: 'Heading 3', className: 'text-[19px] font-semibold leading-snug text-ink' },
    label: { placeholder: 'Label', className: 'text-[13px] font-bold uppercase tracking-wide text-ink/55' },
  }

  if (headingConfig[block.type]) {
    const cfg = headingConfig[block.type]!
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-2`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder={cfg.placeholder}
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className={`empty-placeholder w-full cursor-text leading-snug outline-none ${cfg.className}`}
        />
      </div>
    )
  }

  if (block.type === 'divider') {
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-2`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div className="flex items-center gap-3 py-2">
          <span className="h-px flex-1 bg-ink/20" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink/30">Divider</span>
          <span className="h-px flex-1 bg-ink/20" />
        </div>
      </div>
    )
  }

  if (block.type === 'embed') {
    const info = embedInfo(block.embedUrl)
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1.5`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        {info ? (
          <div>
            <div className="aspect-video w-full max-w-xl overflow-hidden rounded-2xl border border-black/10 bg-black/[0.03]">
              <iframe src={info.src} title={block.text || info.provider} className="h-full w-full" allowFullScreen />
            </div>
            <div className="mt-1.5 text-[12px] text-ink/40">{info.provider} embed</div>
          </div>
        ) : (
          <div className="flex h-36 w-full cursor-pointer items-center justify-center rounded-2xl border border-dashed border-ink/25 bg-white/70 px-4 text-center text-[14px] text-ink/40 transition hover:border-ink/50 hover:text-ink/70">
            Open block settings (<span className="mx-1 font-semibold">⋮⋮</span>) to paste a YouTube, Vimeo, Spotify, SoundCloud or Maps link
          </div>
        )}
      </div>
    )
  }

  if (block.type === 'paragraph') {
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1.5`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Paragraph text"
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className="empty-placeholder w-full cursor-text text-[17px] leading-relaxed text-ink/75 outline-none"
        />
      </div>
    )
  }

  if (block.type === 'pageBreak') {
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div className="flex items-center gap-3 py-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04] text-ink/40">
            <Icon name="pageBreak" />
          </span>
          <div className="flex-1 text-[14px] font-semibold text-ink/45">New page starts here</div>
          {block.jumpRules && block.jumpRules.length > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-600">
              ↳ {block.jumpRules.length} {block.jumpRules.length === 1 ? 'jump rule' : 'jump rules'}
            </span>
          )}
          <span className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] font-semibold text-ink/40">Page break</span>
        </div>
      </div>
    )
  }

  if (block.type === 'thankYou') {
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
            <Icon name="thankYou" />
          </span>
          <div className="flex-1">
            <div className="text-[14px] font-bold text-emerald-800">Thank you page</div>
            <div className="text-[12px] text-emerald-600/70">Respondents arrive here after submitting</div>
          </div>
        </div>
      </div>
    )
  }

  if (block.type === 'image') {
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1.5`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        {block.imageUrl ? (
          <img src={block.imageUrl} alt={block.text} className="max-h-[320px] w-fit rounded-2xl border border-black/5" />
        ) : (
          <div className="flex h-36 w-full cursor-pointer items-center justify-center rounded-2xl border border-dashed border-ink/25 bg-white/70 text-[14px] text-ink/40 transition hover:border-ink/50 hover:text-ink/70">
            Open block settings (<span className="mx-1 font-semibold">⋮⋮</span>) to paste an image URL
          </div>
        )}
      </div>
    )
  }

  if (block.type === 'ranking') {
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1.5`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Your question"
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className="empty-placeholder w-full cursor-text text-[18px] font-medium leading-snug text-ink outline-none"
        />
        <div className="mt-3 space-y-2 pl-1">
          {(block.options ?? []).map((o, oi) => (
            <div key={o.id} className="group/opt flex w-fit items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-ink/[0.06] text-[12px] font-semibold text-ink/50">
                {oi + 1}
              </span>
              <span
                ref={(el) => {
                  if (el) optionRefs.current.set(o.id, el)
                  else optionRefs.current.delete(o.id)
                }}
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Option"
                onInput={() => {
                  const el = optionRefs.current.get(o.id)
                  if (el) updateOption(o.id, normalizeText(el.textContent ?? ''))
                }}
                onKeyDown={(e) => onOptionKeyDown(e, o.id, oi)}
                className="empty-placeholder min-w-[80px] cursor-text rounded-md px-1.5 py-0.5 text-[15px] text-ink outline-none transition hover:bg-white"
              >
                {o.label}
              </span>
              {(o.isCorrect || (o.points !== undefined && o.points > 0)) && (
                <span className="inline-flex items-center gap-1 rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-success">
                  ✓ {o.points !== undefined ? `${o.points} pt${o.points === 1 ? '' : 's'}` : 'Correct'}
                </span>
              )}
              <span className="hidden shrink-0 items-center gap-0.5 text-ink/30 group-hover/opt:flex">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const options = (block.options ?? []).map((opt) =>
                      opt.id === o.id
                        ? {
                            ...opt,
                            isCorrect: !opt.isCorrect,
                            points: !opt.isCorrect ? (opt.points ?? 1) : undefined,
                          }
                        : opt,
                    )
                    updateBlock(formId, block.id, { options })
                  }}
                  className={`flex h-6 w-6 items-center justify-center rounded border text-xs font-semibold transition-colors ${
                    o.isCorrect
                      ? 'border-line-strong bg-subtle text-success'
                      : 'border-transparent text-ink-subtle hover:border-line hover:bg-surface hover:text-ink'
                  }`}
                  title={o.isCorrect ? 'Remove correct mark' : 'Mark as correct (+1 pt)'}
                >
                  ✓
                </button>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => moveOption(o.id, -1)}
                  disabled={oi === 0}
                  className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-white hover:text-ink/70 disabled:opacity-25"
                  title="Move up"
                >
                  ↑
                </button>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => moveOption(o.id, 1)}
                  disabled={oi === (block.options ?? []).length - 1}
                  className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-white hover:text-ink/70 disabled:opacity-25"
                  title="Move down"
                >
                  ↓
                </button>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => removeOption(o.id)}
                  className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-brand-50 hover:text-brand-600"
                  title="Remove option"
                >
                  ✕
                </button>
              </span>
            </div>
          ))}
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => addOption()}
            className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[13px] font-medium text-ink/40 transition hover:bg-white hover:text-ink/70"
          >
            + Add option
          </button>
        </div>
      </div>
    )
  }

  if (block.type === 'matrix') {
    const rows = block.matrixRows ?? []
    const cols = block.matrixColumns ?? []
    const updateCell = (key: 'matrixRows' | 'matrixColumns', i: number, value: string) => {
      const list = [...(block[key] ?? [])]
      list[i] = value
      updateBlock(formId, block.id, { [key]: list })
    }
    const addCell = (key: 'matrixRows' | 'matrixColumns') => {
      const list = [...(block[key] ?? [])]
      list.push(key === 'matrixRows' ? `Row ${list.length + 1}` : `Column ${list.length + 1}`)
      updateBlock(formId, block.id, { [key]: list })
    }
    const removeCell = (key: 'matrixRows' | 'matrixColumns', i: number) => {
      const list = [...(block[key] ?? [])]
      if (list.length <= 1) return
      list.splice(i, 1)
      updateBlock(formId, block.id, { [key]: list })
    }
    const cellList = (
      key: 'matrixRows' | 'matrixColumns',
      title: string,
      items: string[],
      placeholder: string,
    ) => (
      <div>
        <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink/40">{title}</div>
        <div className="space-y-1.5">
          {items.map((item, i) => (
            <div key={i} className="group/cell flex w-fit items-center gap-2">
              <span
                contentEditable
                suppressContentEditableWarning
                data-placeholder={placeholder}
                onInput={(e) => updateCell(key, i, normalizeText(e.currentTarget.textContent ?? ''))}
                className="empty-placeholder min-w-[90px] cursor-text rounded-md border border-ink/10 bg-white px-2 py-1 text-[14px] text-ink outline-none focus:border-ink/30"
              >
                {item}
              </span>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => removeCell(key, i)}
                className="hidden h-6 w-6 items-center justify-center rounded-md text-ink/30 hover:bg-brand-50 hover:text-brand-600 group-hover/cell:flex"
                title="Remove"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => addCell(key)}
            className="flex items-center gap-1 rounded-lg px-1 py-0.5 text-[12px] font-medium text-ink/40 transition hover:bg-white hover:text-ink/70"
          >
            + Add {key === 'matrixRows' ? 'row' : 'column'}
          </button>
        </div>
      </div>
    )
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1.5`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Your question"
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className="empty-placeholder w-full cursor-text text-[18px] font-medium leading-snug text-ink outline-none"
        />
        <div className="mt-3 flex flex-wrap gap-6 pl-1">
          {cellList('matrixRows', 'Rows', rows, 'Row')}
          {cellList('matrixColumns', 'Columns', cols, 'Column')}
        </div>
        <div className="pointer-events-none mt-4 overflow-hidden rounded-xl border border-ink/10">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="border-b border-ink/10 bg-ink/[0.02]" />
                {cols.map((c, i) => (
                  <th key={i} className="border-b border-l border-ink/10 bg-ink/[0.02] px-3 py-2 text-center font-medium text-ink/50">
                    {c || '—'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  <td className="border-b border-ink/10 px-3 py-2 text-ink/60">{r || '—'}</td>
                  {cols.map((_, ci) => (
                    <td key={ci} className="border-b border-l border-ink/10 px-3 py-2 text-center">
                      <span className="mx-auto flex h-4 w-4 items-center justify-center rounded-full border border-ink/25" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  if (block.type === 'signature') {
    return (
      <div onDragOver={onDragZone} onDrop={onDropBlock} className={`${wrapperCls} py-1.5`} style={blockInlineStyle}>
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Your question"
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className="empty-placeholder w-full cursor-text text-[19px] font-medium leading-snug text-ink outline-none"
        />
        <div className="pointer-events-none mt-3 pl-1">
          <div className="flex h-36 w-full max-w-xl items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 bg-white">
            <span className="flex items-center gap-2 text-[14px] text-ink/35">
              <Icon name="signature" /> Signature
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (block.type === 'score') {
    const sources = formBlocks.filter((b) => b.id !== block.id && SCOREABLE_TYPES.includes(b.type))
    const selected = block.scoreSourceIds ?? []
    const toggleSource = (id: string) => {
      const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
      updateBlock(formId, block.id, { scoreSourceIds: next })
    }
    const count = sources.filter((b) => selected.includes(b.id)).length
    return (
      <div onDragOver={onDragZone} onDrop={onDropBlock} className={`${wrapperCls} py-1.5`} style={blockInlineStyle}>
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Your question"
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className="empty-placeholder w-full cursor-text text-[19px] font-medium leading-snug text-ink outline-none"
        />
        <div className="mt-3 space-y-3 pl-1">
          <div className="flex flex-wrap gap-1.5">
            {sources.length === 0 ? (
              <span className="text-[13px] text-ink/35">Add a rated or numeric question above to sum its value.</span>
            ) : (
              sources.map((s) => {
                const on = selected.includes(s.id)
                return (
                  <button
                    key={s.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => toggleSource(s.id)}
                    className={`rounded-full border px-3 py-1 text-[12px] font-medium transition ${
                      on ? 'border-ink bg-ink text-white' : 'border-ink/15 bg-white text-ink/55 hover:border-ink/40'
                    }`}
                  >
                    {s.text.trim() || BLOCKS.find((d) => d.type === s.type)?.label || '—'}
                  </button>
                )
              })
            )}
          </div>
          <div className="pointer-events-none flex w-fit items-center gap-4 rounded-2xl border border-ink/15 bg-white px-5 py-3">
            <span className="text-3xl font-bold tabular-nums text-ink">0</span>
            <span className="text-[13px] leading-tight text-ink/45">
              {count === 0 ? 'No questions selected' : count === 1 ? 'Sums 1 answer' : `Sums ${count} answers`}
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (isChoice) {
    const multiple = block.allowMultiple || block.type === 'checkbox' || block.type === 'multiSelect'
    return (
      <div
        onDragOver={onDragZone}
        onDrop={onDropBlock}
        className={`${wrapperCls} py-1.5`}
        style={blockInlineStyle}
      >
        {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
        <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
        <div
          ref={questionRef}
          contentEditable
          suppressContentEditableWarning
          data-placeholder="Your question"
          onInput={handleQuestionInput}
          onKeyDown={(e) => onKeyDown(e, block, index)}
          onFocus={onFocusBlock}
          className="empty-placeholder w-full cursor-text text-[18px] font-medium leading-snug text-ink outline-none"
        />

        <div className="mt-3 space-y-2 pl-1">
          {(block.options ?? []).map((o, oi) => (
            <div key={o.id} className="group/opt flex w-fit items-center gap-2.5">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center border border-ink/30 transition group-hover/opt:border-ink/50 ${
                  multiple ? 'rounded-md' : 'rounded-full'
                }`}
              >
                <span className={multiple ? 'h-2 w-2 rounded-[3px] bg-ink/30' : 'h-2 w-2 rounded-full bg-ink/30'} />
              </span>
              <span
                ref={(el) => {
                  if (el) optionRefs.current.set(o.id, el)
                  else optionRefs.current.delete(o.id)
                }}
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Option"
                onInput={() => {
                  const el = optionRefs.current.get(o.id)
                  if (el) updateOption(o.id, normalizeText(el.textContent ?? ''))
                }}
                onKeyDown={(e) => onOptionKeyDown(e, o.id, oi)}
                className="empty-placeholder min-w-[80px] cursor-text rounded-md px-1.5 py-0.5 text-[15px] text-ink outline-none transition hover:bg-white"
              >
                {o.label}
              </span>
              {(o.isCorrect || (o.points !== undefined && o.points > 0)) && (
                <span className="inline-flex items-center gap-1 rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-success">
                  ✓ {o.points !== undefined ? `${o.points} pt${o.points === 1 ? '' : 's'}` : 'Correct'}
                </span>
              )}
              <span
                onMouseDown={(e) => e.preventDefault()}
                className="hidden shrink-0 items-center gap-0.5 text-ink/30 transition group-hover/opt:opacity-100 lg:flex lg:opacity-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    const options = (block.options ?? []).map((opt) =>
                      opt.id === o.id
                        ? {
                            ...opt,
                            isCorrect: !opt.isCorrect,
                            points: !opt.isCorrect ? (opt.points ?? 1) : undefined,
                          }
                        : opt,
                    )
                    updateBlock(formId, block.id, { options })
                  }}
                  className={`flex h-6 w-6 items-center justify-center rounded border text-xs font-semibold transition-colors ${
                    o.isCorrect
                      ? 'border-line-strong bg-subtle text-success'
                      : 'border-transparent text-ink-subtle hover:border-line hover:bg-surface hover:text-ink'
                  }`}
                  title={o.isCorrect ? 'Remove correct mark' : 'Mark as correct (+1 pt)'}
                >
                  ✓
                </button>
                <button
                  onClick={() => removeOption(o.id)}
                  className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-brand-50 hover:text-brand-600"
                  title="Remove option"
                >
                  ✕
                </button>
              </span>
            </div>
          ))}

          {block.allowOther && (
            <div className="flex w-fit items-center gap-2.5">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center border border-ink/30 ${multiple ? 'rounded-md' : 'rounded-full'}`}
              />
              <span className="select-none text-[15px] text-ink/40">Other…</span>
            </div>
          )}

          <div className="flex items-center gap-4 pt-1">
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addOption()}
              className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[13px] font-medium text-ink/40 transition hover:bg-white hover:text-ink/70"
            >
              + Add option
            </button>
            {(block.type === 'multipleChoice' || block.type === 'checkbox') && (
              <label className="flex cursor-pointer select-none items-center gap-1.5 text-[12px] text-ink/40 transition hover:text-ink/70">
                <input
                  type="checkbox"
                  checked={!!multiple}
                  onChange={() => updateBlock(formId, block.id, { allowMultiple: !multiple })}
                  className="h-3.5 w-3.5 accent-ink"
                />
                Allow multiple answers
              </label>
            )}
          </div>
        </div>
      </div>
    )
  }

  // question blocks with an inline preview below the editable label
  return (
    <div
      onDragOver={onDragZone}
      onDrop={onDropBlock}
      className={`${wrapperCls} py-1.5`}
      style={blockInlineStyle}
    >
      {overIndex && <InsertLine />}
        {colZoneSide && <ColEdgeLine side={colZoneSide} />}
      <Rail active={active} onOpenSettings={onOpenSettings} onDragStart={onDragStart} onDragEnd={onDragEnd} />
      <div
        ref={questionRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Your question"
        onInput={handleQuestionInput}
        onKeyDown={(e) => onKeyDown(e, block, index)}
        onFocus={onFocusBlock}
        className="empty-placeholder w-full cursor-text text-[19px] font-medium leading-snug text-ink outline-none"
      />
      <div className="pointer-events-none mt-2.5 pl-1">
        {block.type === 'shortText' || block.type === 'number' || block.type === 'email' || block.type === 'phone' || block.type === 'date' || block.type === 'link' || block.type === 'time' ? (
          <PreviewBox
            content={
              block.type === 'shortText'
                ? block.placeholder?.trim()
                  ? block.placeholder
                  : 'your answer…'
                : block.type === 'email'
                  ? 'you@example.com'
                  : block.type === 'phone'
                    ? 'Phone number'
                    : block.type === 'number'
                      ? '0'
                      : block.type === 'link'
                        ? 'https://…'
                        : block.type === 'time'
                          ? 'HH:MM'
                          : 'Pick a date'
            }
          />
        ) : block.type === 'longText' ? (
          <div className="w-full max-w-xl rounded-2xl border border-ink/15 bg-white px-4 py-3.5">
            <div className="h-3.5 w-44 rounded-md bg-ink/[0.07]" />
            <div className="mt-2.5 h-3.5 w-28 rounded-md bg-ink/[0.07]" />
          </div>
        ) : block.type === 'fileUpload' ? (
          <div className="flex w-fit items-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 px-5 py-3 text-[14px] text-ink/35">
            <Icon name="fileUpload" /> Upload a file
          </div>
        ) : block.type === 'rating' ? (
          <div className="flex gap-1 text-[22px] text-amber-400">
            {Array.from({ length: block.ratingMax ?? 5 }).map((_, i) => (
              <span key={i}>★</span>
            ))}
          </div>
        ) : block.type === 'nps' ? (
          <div className="flex gap-1">
            {Array.from({ length: 11 }).map((_, i) => (
              <span key={i} className="flex h-7 w-7 items-center justify-center rounded-md bg-ink/[0.06] text-[11px] font-semibold text-ink/50">
                {i}
              </span>
            ))}
          </div>
        ) : block.type === 'linear' ? (
          <div className="flex gap-1">
            {Array.from({ length: block.linearMax ?? 5 }).map((_, i) => (
              <span key={i} className="flex h-7 w-7 items-center justify-center rounded-md bg-ink/[0.06] text-[11px] font-semibold text-ink/50">
                {i + 1}
              </span>
            ))}
          </div>
        ) : block.type === 'csat' ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-ink/40">{block.csatMinLabel ?? 'Very unsatisfied'}</span>
            <div className="flex gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-ink/[0.06] text-[11px] font-semibold text-ink/50"
                >
                  {i + 1}
                </span>
              ))}
            </div>
            <span className="text-[12px] text-ink/40">{block.csatMaxLabel ?? 'Very satisfied'}</span>
          </div>
        ) : block.type === 'address' ? (
          <div className="flex max-w-xl flex-col gap-2 opacity-65">
            <div className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-[13px] text-ink/40">Street address</div>
            {block.addressIncludeApt !== false && (
              <div className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-[13px] text-ink/40">Apt, suite, unit (optional)</div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-[13px] text-ink/40">City</div>
              <div className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-[13px] text-ink/40">State / Province</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-[13px] text-ink/40">Zip / Postal code</div>
              <div className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-[13px] text-ink/40">Country</div>
            </div>
          </div>
        ) : block.type === 'payment' ? (
          <div className="pointer-events-auto max-w-xl rounded-md border border-line bg-subtle/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-ink-muted">
                  <Icon name="payment" />
                </span>
                <div>
                  <div className="text-[13px] font-semibold text-ink">
                    {formSettings?.paymentProvider === 'razorpay' ? 'Razorpay payment' : 'Stripe payment'}
                  </div>
                  <div className="text-[12px] text-ink-muted">
                    {formSettings?.paymentDescription || 'One-time payment collection'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenSettings()
                }}
                className="rounded-md border border-line bg-surface px-2.5 py-1 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
              >
                Settings
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] text-ink-muted">Currency</span>
                <select
                  value={formSettings?.paymentCurrency?.toLowerCase() || 'usd'}
                  onChange={(e) => updateSettings(formId, { paymentCurrency: e.target.value.toLowerCase() })}
                  className="ui-input cursor-pointer px-2 py-1 text-[12px]"
                >
                  <option value="usd">USD ($)</option>
                  <option value="eur">EUR (€)</option>
                  <option value="gbp">GBP (£)</option>
                  <option value="inr">INR (₹)</option>
                  <option value="cad">CAD ($)</option>
                  <option value="aud">AUD ($)</option>
                  <option value="jpy">JPY (¥)</option>
                  <option value="chf">CHF (Fr)</option>
                  <option value="brl">BRL (R$)</option>
                  <option value="sgd">SGD ($)</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[12px] text-ink-muted">Amount</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="10.00"
                  value={typeof formSettings?.paymentAmount === 'number' ? formSettings.paymentAmount : ''}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value)
                    updateSettings(formId, { paymentAmount: isNaN(val) ? undefined : val })
                  }}
                  className="ui-input w-24 px-2 py-1 text-[12px] tabular-nums"
                />
              </div>

              <div className="ml-auto rounded border border-line bg-surface px-2 py-1 font-mono text-[12px] font-medium tabular-nums text-ink">
                {typeof formSettings?.paymentAmount === 'number'
                  ? `${Number(formSettings.paymentAmount).toFixed(2)} ${(formSettings?.paymentCurrency ?? 'USD').toUpperCase()}`
                  : 'Not set'}
              </div>
            </div>
          </div>
        ) : (
          <PreviewBox content="Your answer" />
        )}
      </div>
    </div>
  )
}

function PreviewBox({ content }: { content: string }) {
  return (
    <div className="w-full max-w-xl rounded-md border border-line bg-surface px-3.5 py-2.5 text-[14px] text-ink-subtle">
      {content}
    </div>
  )
}