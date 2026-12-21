import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { AnswerValue, Block, Form } from '../types'
import { uid } from '../types'
import { useForms } from '../store'
import { blockVisible, computeScore, computeTotalQuizScore, getPageJumpTarget, getQuestionLabel, pipeText, splitBlocksByPage } from '../lib/logic'
import { rowLayout, resolveRow } from '../lib/layout'
import { embedInfo } from '../lib/embed'
import { FieldControl, getDefaultValue, isFilled } from '../components/fields'
import { RichText } from '../components/richtext'
import { LogoMark, themeFont } from '../components/ui'

const NON_ANSWER_TYPES = ['heading', 'heading2', 'heading3', 'label', 'paragraph', 'image', 'divider', 'embed', 'pageBreak', 'thankYou']

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function notFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-ink">
      <LogoMark className="h-9 w-9 text-sm" />
      <h1 className="text-2xl font-semibold tracking-tight">This form is unavailable</h1>
      <p className="max-w-sm text-[15px] text-ink-muted">
        It may have been deleted, or the link is missing a few characters.
      </p>
      <Link to="/" className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
        ← Back to Folly
      </Link>
    </div>
  )
}

function BlockView({
  form,
  block,
  answers,
  errors,
  onChange,
}: {
  form: Form
  block: Block
  answers: Record<string, AnswerValue>
  errors: Record<string, string>
  onChange: (blockId: string, v: AnswerValue) => void
}) {
  const blockStyle: React.CSSProperties = {
    fontFamily: block.font ? themeFont(block.font) : undefined,
    textAlign: block.textAlign,
    color: block.textColor,
    backgroundColor: block.bgColor,
  }
  const blockCardCls =
    block.cardBorder || block.bgColor ? 'rounded-md border border-line p-4 sm:p-5 my-1' : ''

  const renderContent = () => {
    if (block.type === 'heading' || block.type === 'heading2' || block.type === 'heading3' || block.type === 'label') {
      const cls =
        block.type === 'label'
          ? 'text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted'
          : block.type === 'heading3'
            ? 'text-[18px] font-semibold leading-snug text-ink'
            : block.type === 'heading2'
              ? 'text-[22px] font-semibold leading-snug text-ink'
              : 'text-[26px] font-semibold leading-tight tracking-tight text-ink'
      return (
        <div className={`py-0.5 ${cls}`}>
          <RichText text={pipeText(block.text, answers, form.blocks, form.settings.hiddenFields)} />
        </div>
      )
    }
    if (block.type === 'divider') {
      return <hr className="my-2 h-px w-full border-0 bg-line" />
    }
    if (block.type === 'embed') {
      const info = embedInfo(block.embedUrl)
      if (!info) return null
      return (
        <div className="py-1">
          <div className="aspect-video w-full max-w-xl overflow-hidden rounded-md border border-line">
            <iframe src={info.src} title={block.text || info.provider} className="h-full w-full" allowFullScreen />
          </div>
          {block.text && <p className="mt-2 text-[13px] text-ink-muted">{block.text}</p>}
        </div>
      )
    }
    if (block.type === 'paragraph') {
      return (
        <p className="text-[15px] leading-relaxed text-ink-muted">
          <RichText text={pipeText(block.text, answers, form.blocks, form.settings.hiddenFields)} />
        </p>
      )
    }
    if (block.type === 'image') {
      return (
        <div className="py-1">
          {block.imageUrl ? (
            <div>
              <img src={block.imageUrl} alt={block.text || 'Form image'} className="max-h-[340px] w-auto rounded-md border border-line" />
              {block.imageCaption && <p className="mt-2 text-[13px] text-ink-muted">{block.imageCaption}</p>}
            </div>
          ) : (
            <div className="flex h-28 w-full max-w-md items-center justify-center rounded-md border border-dashed border-line-strong text-sm text-ink-subtle">
              Image
            </div>
          )}
        </div>
      )
    }
    if (block.type === 'pageBreak' || block.type === 'thankYou') return null

    const visibleIndex = (() => {
      let n = -1
      for (const b of form.blocks) {
        const isQ = !NON_ANSWER_TYPES.includes(b.type)
        if (!isQ || !blockVisible(b, answers)) continue
        n += 1
        if (b.id === block.id) return n
      }
      return n
    })()
    const qNum = visibleIndex >= 0 ? visibleIndex + 1 : null
    const inputId = `q-input-${block.id}`
    const errorId = `q-err-${block.id}`
    const errorMsg = errors[block.id]

    const questionCls = [
      'tally-question',
      'q',
      qNum ? `q${qNum} q-${qNum}` : '',
      `q-${block.type}`,
      block.type === 'multipleChoice' ? 'q-multi' : '',
      block.type === 'checkbox' ? 'q-check' : '',
      block.type === 'shortText' ? 'q-short' : '',
      block.type === 'longText' ? 'q-long' : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <div
        className={`${questionCls} py-0.5`}
        data-q={qNum ?? undefined}
        data-block-id={block.id}
        data-block-type={block.type}
      >
        <label htmlFor={inputId} className="mb-2 block text-[16px] font-medium leading-snug text-ink">
          {form.settings.showProgress && qNum && (
            <span className="mr-2 font-mono text-[13px] font-normal tabular-nums text-ink-subtle">
              {qNum}.
            </span>
          )}
          <RichText text={pipeText(block.text || getQuestionLabel(block), answers, form.blocks, form.settings.hiddenFields)} />
          {block.required && (
            <span className="ml-1 text-danger" aria-label="required">
              *
            </span>
          )}
        </label>
        {block.helpText && (
          <p className="mb-2.5 text-[13px] leading-relaxed text-ink-muted">{block.helpText}</p>
        )}
        <div onClick={(e) => e.stopPropagation()}>
          <FieldControl
            block={block}
            inputId={inputId}
            hasError={Boolean(errorMsg)}
            errorId={errorMsg ? errorId : undefined}
            value={block.type === 'score' ? computeScore(block, answers, form.blocks) : (answers[block.id] ?? getDefaultValue(block))}
            onChange={(v) => onChange(block.id, v)}
            formSettings={form.settings}
          />
        </div>
        {errorMsg && (
          <p id={errorId} role="alert" className="mt-1.5 text-[13px] font-medium text-danger">
            {errorMsg}
          </p>
        )}
      </div>
    )
  }

  const content = renderContent()
  if (!content) return null

  if (block.font || block.textAlign || block.textColor || block.bgColor || block.cardBorder) {
    return (
      <div style={blockStyle} className={blockCardCls}>
        {content}
      </div>
    )
  }
  return content
}

function getUrlQueryParams(): Record<string, string> {
  const params: Record<string, string> = {}
  try {
    const fullSearch = window.location.search
    const hashParts = window.location.hash.split('?')
    const hashSearch = hashParts[1]
    const searchParams = new URLSearchParams(fullSearch || '')
    searchParams.forEach((val, key) => {
      params[key] = val
    })
    if (hashSearch) {
      const hashParams = new URLSearchParams(`?${hashSearch}`)
      hashParams.forEach((val, key) => {
        params[key] = val
      })
    }
  } catch (err) {
    console.error('Error parsing query params:', err)
  }
  return params
}

export default function PublicForm() {
  const { formId = '' } = useParams()
  const form = useForms((s) =>
    s.forms.find(
      (f) =>
        f.id === formId ||
        (f.settings?.slug && f.settings.slug.trim().toLowerCase() === formId.trim().toLowerCase()),
    ),
  )
  const addSubmission = useForms((s) => s.addSubmission)
  const ensureForm = useForms((s) => s.ensureForm)

  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [currentPage, setCurrentPage] = useState(0)
  const [pageHistory, setPageHistory] = useState<number[]>([0])
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const attemptRef = useRef<{ id: string; key: string } | null>(null)
  const lockRef = useRef(false)
  const activeFormRef = useRef(formId)
  activeFormRef.current = formId
  const [formFailed, setFormFailed] = useState(false)
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordError, setPasswordError] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let mounted = true
    if (!form) {
      setFormFailed(false)
      ensureForm(formId).then((ok) => {
        if (mounted) setFormFailed(!ok)
      })
    } else {
      setFormFailed(false)
    }
    return () => {
      mounted = false
    }
  }, [formId, form, ensureForm])

  const pages = useMemo(() => (form ? splitBlocksByPage(form.blocks) : []), [form])
  const safePage = Math.min(currentPage, Math.max(0, pages.length - 1))
  const visibleHere = (pages[safePage] ?? []).filter((b) => {
    if (b.type === 'score' && !b.showDuringForm) return false
    return b.type === 'pageBreak' || b.type === 'thankYou' || blockVisible(b, answers)
  })

  useEffect(() => {
    const qParams = getUrlQueryParams()
    let initialAnswers: Record<string, AnswerValue> = {}

    try {
      const draftKey = form?.id || formId
      const draft = localStorage.getItem(`folly_draft_${draftKey}`) || localStorage.getItem(`folly_draft_${formId}`)
      if (draft) {
        const parsed = JSON.parse(draft)
        if (parsed && typeof parsed === 'object') {
          initialAnswers = { ...parsed }
        }
      }
    } catch {}

    if (form?.settings.hiddenFields) {
      for (const field of form.settings.hiddenFields) {
        if (qParams[field] !== undefined) {
          initialAnswers[field] = qParams[field]
        }
      }
    }

    for (const [key, val] of Object.entries(qParams)) {
      if (initialAnswers[key] === undefined) {
        initialAnswers[key] = val
      }
    }

    if (form?.blocks) {
      for (const [key, val] of Object.entries(qParams)) {
        const normalizedKey = slugify(key)
        for (const block of form.blocks) {
          if (NON_ANSWER_TYPES.includes(block.type)) continue
          const isIdMatch = block.id === key
          const isTypeMatch = block.type.toLowerCase() === key.toLowerCase()
          const blockSlug = slugify(block.text || getQuestionLabel(block))
          const isTextMatch = blockSlug === normalizedKey || (normalizedKey === 'name' && blockSlug.includes('name'))
          if (isIdMatch || isTypeMatch || isTextMatch) {
            if (block.type === 'checkbox' || block.allowMultiple) {
              initialAnswers[block.id] = val.split(',').map((s) => s.trim())
            } else {
              initialAnswers[block.id] = val
            }
          }
        }
      }
    }
    setAnswers(initialAnswers)
    setErrors({})
    setCurrentPage(0)
    setPageHistory([0])
    setSubmitted(false)
    setSubmitting(false)
    setSubmitError('')
    attemptRef.current = null
    lockRef.current = false
  }, [formId, form?.id, form?.settings.hiddenFields])

  useEffect(() => {
    const draftKey = form?.id || formId
    if (submitted || !draftKey || Object.keys(answers).length === 0) return
    try {
      localStorage.setItem(`folly_draft_${draftKey}`, JSON.stringify(answers))
    } catch {}
  }, [answers, submitted, form?.id, formId])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const sendHeight = () => {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'folly-resize',
            height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, 400),
            formId: form?.id,
          },
          '*',
        )
      }
    }
    sendHeight()
    window.addEventListener('resize', sendHeight)
    const observer = new MutationObserver(sendHeight)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true })
    return () => {
      window.removeEventListener('resize', sendHeight)
      observer.disconnect()
    }
  }, [form?.id, currentPage, answers, submitted])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        if (currentPage < pages.length - 1) goNext()
        else submit()
        return
      }

      const activeTag = (document.activeElement?.tagName || '').toLowerCase()
      const isInput =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        document.activeElement?.getAttribute('contenteditable') === 'true'
      if (isInput) return

      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const charCode = e.key.toUpperCase().charCodeAt(0) - 65
        const curBlocks = (pages[currentPage] ?? []).filter((b) => b.type === 'multipleChoice' || b.type === 'checkbox')
        if (curBlocks.length > 0) {
          const firstChoiceBlock = curBlocks[0]
          const opts = firstChoiceBlock.options ?? []
          if (charCode >= 0 && charCode < opts.length) {
            e.preventDefault()
            const opt = opts[charCode]
            if (firstChoiceBlock.type === 'checkbox' || firstChoiceBlock.allowMultiple) {
              const curAns = (Array.isArray(answers[firstChoiceBlock.id]) ? answers[firstChoiceBlock.id] : []) as string[]
              const next = curAns.includes(opt.label) ? curAns.filter((x) => x !== opt.label) : [...curAns, opt.label]
              changeAnswer(firstChoiceBlock.id, next)
            } else {
              changeAnswer(firstChoiceBlock.id, opt.label)
            }
          }
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentPage, pages, answers])

  useEffect(() => {
    let injectedCss = ''
    if (form?.settings.theme.customFontBase64 && form?.settings.theme.font === 'custom') {
      injectedCss += `@font-face { font-family: "CustomFont"; src: url("${form.settings.theme.customFontBase64}"); }\n`
    }
    const css = form?.settings.customCss?.trim()
    if (css) injectedCss += css
    if (!injectedCss) return
    const el = document.createElement('style')
    el.setAttribute('data-folly-custom-css', '')
    el.textContent = injectedCss
    document.head.appendChild(el)
    return () => {
      document.head.removeChild(el)
    }
  }, [form?.settings.customCss, form?.settings.theme.customFontBase64, form?.settings.theme.font])

  if (formFailed) return notFound()

  if (!form) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
        Loading…
      </div>
    )
  }

  const theme = form.settings.theme
  const font = themeFont(theme.font)
  const dark = theme.darkMode

  const isClosedByDate = Boolean(form.settings.closedAt && Date.now() > form.settings.closedAt)
  const isClosedByLimit = Boolean(
    form.settings.maxResponses &&
      form.settings.maxResponses > 0 &&
      (form.submissionCount !== undefined ? form.submissionCount >= form.settings.maxResponses : false),
  )
  const isClosed = isClosedByDate || isClosedByLimit

  const pageShellStyle: React.CSSProperties = {
    background: theme.background || (dark ? '#111214' : '#faf9f5'),
    fontFamily: font,
  }

  if (isClosed) {
    return (
      <div className={`tally-app flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center text-ink ${dark ? 'dark' : ''}`} style={pageShellStyle}>
        <div className="w-full max-w-md rounded-[10px] border border-line bg-surface p-8">
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-md border border-line bg-subtle text-ink-muted">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">This form is closed</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
            {isClosedByDate
              ? 'This form has reached its closing date and is no longer accepting responses.'
              : 'This form has reached its response limit and is no longer accepting submissions.'}
          </p>
        </div>
        {form.settings.poweredBy && <PoweredBy font={font} />}
      </div>
    )
  }

  const isPasswordProtected = Boolean(form.settings.password && form.settings.password.trim().length > 0)
  const isLocked = isPasswordProtected && !unlocked

  if (isLocked) {
    return (
      <div className={`tally-app flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center text-ink ${dark ? 'dark' : ''}`} style={pageShellStyle}>
        <div className="w-full max-w-sm rounded-[10px] border border-line bg-surface p-8">
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-md border border-line bg-subtle text-ink-muted">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">{form.settings.title}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
            This form is password protected. Enter the access code to continue.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (passwordInput === form.settings.password) {
                setUnlocked(true)
                setPasswordError(false)
              } else {
                setPasswordError(true)
              }
            }}
            className="mt-6 space-y-3"
          >
            <input
              type="password"
              aria-label="Access code"
              placeholder="Enter access code"
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value)
                setPasswordError(false)
              }}
              className="ui-input w-full px-3.5 py-2.5 text-[15px]"
            />
            {passwordError && (
              <p role="alert" className="text-[12px] font-medium text-danger">
                Incorrect access code. Please try again.
              </p>
            )}
            <button
              type="submit"
              className="w-full rounded-md py-2.5 text-[14px] font-medium transition-opacity hover:opacity-90"
              style={{ background: theme.button || 'var(--btn-primary-bg)', color: theme.buttonText || 'var(--btn-primary-text)' }}
            >
              Unlock form
            </button>
          </form>
        </div>
        {form.settings.poweredBy && <PoweredBy font={font} />}
      </div>
    )
  }

  const pageCount = pages.length

  const isPageVisible = (pageIdx: number): boolean => {
    const pageBlocks = pages[pageIdx] ?? []
    return pageBlocks.some(
      (b) => b.type !== 'pageBreak' && b.type !== 'thankYou' && (b.type !== 'score' || b.showDuringForm) && blockVisible(b, answers),
    )
  }

  const findNextVisiblePage = (fromPage: number): number | 'submit' => {
    for (let p = fromPage + 1; p < pageCount; p++) {
      if (isPageVisible(p)) return p
    }
    return 'submit'
  }

  const findPrevVisiblePage = (fromPage: number): number => {
    for (let p = fromPage - 1; p >= 0; p--) {
      if (isPageVisible(p)) return p
    }
    return 0
  }

  const nextVisibleAfterCurrent = findNextVisiblePage(safePage)
  const isLastPage = nextVisibleAfterCurrent === 'submit'

  const changeAnswer = (blockId: string, v: AnswerValue) => {
    if (lockRef.current) return
    setAnswers((prev) => ({ ...prev, [blockId]: v }))
    setErrors((e) => ({ ...e, [blockId]: '' }))
  }

  const focusFirstError = (errs: Record<string, string>) => {
    const firstId = Object.keys(errs)[0]
    if (!firstId) return
    requestAnimationFrame(() => {
      const target =
        document.getElementById(`q-input-${firstId}`) ||
        document.querySelector(`[data-block-id="${firstId}"]`)
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' })
        target.focus?.()
      }
    })
  }

  const validateVisible = (scopePage?: number): boolean => {
    const errs: Record<string, string> = {}
    const scope =
      scopePage === undefined
        ? form.blocks
        : (pages[scopePage] ?? []).flatMap((b) => (b.type === 'pageBreak' ? [] : [b]))
    for (const block of scope) {
      if (block.type === 'thankYou') continue
      if (!blockVisible(block, answers)) continue
      if (!block.required) continue
      if (!isFilled(answers[block.id])) {
        errs[block.id] = 'This field is required.'
      }
    }
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      focusFirstError(errs)
      return false
    }
    return true
  }

  const goNext = () => {
    if (!validateVisible(safePage)) return
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

    const jumpTarget = getPageJumpTarget(form, safePage, answers)
    if (jumpTarget === 'submit') {
      submit()
      return
    }
    if (typeof jumpTarget === 'number') {
      const target = Math.max(0, Math.min(jumpTarget, pageCount - 1))
      if (isPageVisible(target)) {
        if (target !== safePage) {
          setPageHistory((prev) => [...prev, target])
          setCurrentPage(target)
          return
        }
      } else {
        const nextVis = findNextVisiblePage(target)
        if (nextVis === 'submit') {
          submit()
          return
        }
        if (nextVis !== safePage) {
          setPageHistory((prev) => [...prev, nextVis])
          setCurrentPage(nextVis)
          return
        }
      }
    }

    const nextVis = findNextVisiblePage(safePage)
    if (nextVis === 'submit') {
      submit()
      return
    }
    setPageHistory((prev) => [...prev, nextVis])
    setCurrentPage(nextVis)
  }

  const submit = async () => {
    if (isClosed || lockRef.current) return
    if (!validateVisible()) return
    lockRef.current = true
    const scorePatch: Record<string, number> = {}
    for (const b of form.blocks) {
      if (b.type !== 'score') continue
      const seen = new Set(b.scoreSourceIds ?? [])
      if (seen.has(b.id)) continue
      scorePatch[b.id] = computeScore(b, answers, form.blocks)
    }
    const collected: Record<string, AnswerValue> = { ...scorePatch }
    for (const b of form.blocks) {
      if (NON_ANSWER_TYPES.includes(b.type) || b.type === 'score') continue
      const v = answers[b.id]
      collected[b.id] = Array.isArray(v) && v.length === 0 ? null : (v ?? null)
    }
    if (form.settings.hiddenFields) {
      for (const field of form.settings.hiddenFields) {
        const v = answers[field]
        if (v !== undefined && v !== null) collected[field] = v
      }
    }
    const key = JSON.stringify(collected)
    if (attemptRef.current?.key !== key) attemptRef.current = { id: uid(), key }
    const startedFor = formId

    setSubmitting(true)
    setSubmitError('')
    let saved = false
    try {
      await addSubmission(form.id, collected, attemptRef.current.id)
      saved = true
    } catch (err) {
      console.error('[folly] failed to save submission', err)
    }
    if (activeFormRef.current !== startedFor) return
    setSubmitting(false)
    if (!saved) {
      lockRef.current = false
      setSubmitError('We couldn’t save your response. Check your connection and try again.')
      return
    }
    attemptRef.current = null
    setAnswers((a) => ({ ...a, ...scorePatch }))

    if (form.settings.thankYouRedirectUrl && form.settings.thankYouRedirectUrl.trim() !== '') {
      const redirectUrl = sanitizeUrl(form.settings.thankYouRedirectUrl)
      if (redirectUrl) {
        window.location.replace(redirectUrl)
        return
      }
    }

    try {
      localStorage.removeItem(`folly_draft_${form.id}`)
      if (form.settings.slug) localStorage.removeItem(`folly_draft_${form.settings.slug}`)
    } catch {}

    setSubmitted(true)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (submitted) {
    const ctaText = form.settings.thankYouButtonText?.trim()
    const ctaUrl = form.settings.thankYouButtonUrl?.trim()
    const quizResult = computeTotalQuizScore(form.blocks, answers)

    return (
      <div className={`tally-app flex min-h-screen flex-col text-ink ${dark ? 'dark' : ''}`} style={pageShellStyle}>
        {form.settings.coverImageUrl && (
          <div className="relative h-[180px] w-full overflow-hidden sm:h-[220px]">
            <img src={form.settings.coverImageUrl} alt="Cover" className="h-full w-full object-cover" />
          </div>
        )}
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-16 pt-12 text-center sm:px-6">
          <div className="my-auto flex w-full flex-col items-center">
            {form.settings.logoUrl && (
              <div className="mb-6 h-16 w-16 overflow-hidden rounded-md border border-line bg-surface sm:h-20 sm:w-20">
                <img src={form.settings.logoUrl} alt="Logo" className="h-full w-full object-cover" />
              </div>
            )}
            <div className="flex w-full max-w-lg flex-col items-center rounded-[10px] border border-line bg-surface p-8 sm:p-10">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-subtle text-success">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                  <path d="m5 13 4 4L19 7" />
                </svg>
              </div>
              <h1 className="text-2xl font-semibold leading-snug tracking-tight text-ink">
                {pipeText(form.settings.thankYouMessage, answers, form.blocks, form.settings.hiddenFields)}
              </h1>

              {quizResult.hasQuiz && (
                <div className="mt-6 w-full rounded-md border border-line bg-subtle/60 p-5 text-center">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                    Score
                  </p>
                  <div className="mt-1.5 text-4xl font-semibold tabular-nums tracking-tight text-ink">
                    {quizResult.totalScore}
                    {quizResult.maxScore > 0 && (
                      <span className="ml-1 text-xl font-normal text-ink-muted">/ {quizResult.maxScore}</span>
                    )}
                    <span className="ml-1.5 text-sm font-normal text-ink-muted">pts</span>
                  </div>
                  {quizResult.maxScore > 0 && (
                    <div className="mt-2 font-mono text-[12px] text-success">
                      {Math.round((quizResult.totalScore / quizResult.maxScore) * 100)}% accuracy
                    </div>
                  )}
                </div>
              )}

              {ctaText && ctaUrl && (
                <div className="mt-7">
                  <a
                    href={sanitizeUrl(ctaUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      backgroundColor: theme.button || 'var(--btn-primary-bg)',
                      color: theme.buttonText || 'var(--btn-primary-text)',
                    }}
                    className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                  >
                    <span>{ctaText}</span>
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              )}
            </div>
            {form.settings.poweredBy && <PoweredBy font={font} />}
          </div>
        </main>
      </div>
    )
  }

  const progress = (pageCount > 1 ? (safePage + 1) / pageCount : 1) * 100

  return (
    <div ref={topRef} className={`tally-app flex min-h-screen flex-col text-ink ${dark ? 'dark' : ''}`} style={pageShellStyle}>
      {form.settings.showProgress !== false && (
        <div className="sticky top-0 z-50 h-[3px] w-full bg-subtle">
          <div
            className="h-full transition-[width] duration-200 ease-out"
            style={{ width: `${progress}%`, backgroundColor: theme.button || 'var(--btn-primary-bg)' }}
          />
        </div>
      )}

      {form.settings.coverImageUrl && (
        <div className="relative h-[180px] w-full overflow-hidden border-b border-line sm:h-[220px]">
          <img src={form.settings.coverImageUrl} alt="Cover" className="h-full w-full object-cover" />
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col px-4 pb-12 pt-8 sm:px-6 sm:pt-12">
        {pageCount > 1 && (
          <div className="mb-3 flex justify-end">
            <span className="rounded border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ink-muted">
              Page {safePage + 1} of {pageCount}
            </span>
          </div>
        )}

        <div className="w-full rounded-[10px] border border-line bg-surface p-5 sm:p-10">
          {form.settings.logoUrl && (
            <div className="mb-6 h-14 w-14 overflow-hidden rounded-md border border-line bg-surface sm:h-16 sm:w-16">
              <img src={form.settings.logoUrl} alt="Logo" className="h-full w-full object-cover" />
            </div>
          )}

          <div className="tally-form-title mb-8 border-b border-line pb-6">
            <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
              <RichText text={pipeText(form.settings.title, answers, form.blocks, form.settings.hiddenFields)} />
            </h1>
            {form.settings.description && (
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
                <RichText text={pipeText(form.settings.description, answers, form.blocks, form.settings.hiddenFields)} />
              </p>
            )}
          </div>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (!isLastPage) goNext()
              else submit()
            }}
            className="tally-form space-y-7"
          >
            <fieldset disabled={submitting} className="min-w-0 space-y-7 disabled:opacity-60">
              {rowLayout(visibleHere).map((row) => {
                const resolved = resolveRow(row)
                const rendered = row.blocks.map((block) => (
                  <div key={block.id} className="tally-block">
                    <BlockView form={form} block={block} answers={answers} errors={errors} onChange={changeAnswer} />
                  </div>
                ))
                if (!resolved.template) return rendered[0]
                return (
                  <div key={row.key} className="col-split" style={{ gridTemplateColumns: resolved.template }}>
                    {rendered}
                  </div>
                )
              })}
            </fieldset>

            <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
              {safePage > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (pageHistory.length > 1) {
                      const nextHistory = [...pageHistory]
                      nextHistory.pop()
                      const prev = nextHistory[nextHistory.length - 1] ?? 0
                      setPageHistory(nextHistory)
                      setCurrentPage(prev)
                    } else {
                      setCurrentPage(findPrevVisiblePage(safePage))
                    }
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
                >
                  <span aria-hidden="true">←</span>
                  <span>Back</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                style={{
                  backgroundColor: theme.button || 'var(--btn-primary-bg)',
                  color: theme.buttonText || 'var(--btn-primary-text)',
                }}
                className="tally-submit-button inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
              >
                {submitting ? (
                  <span>Submitting…</span>
                ) : !isLastPage ? (
                  <>
                    <span>Next</span>
                    <span aria-hidden="true">→</span>
                  </>
                ) : (
                  <>
                    <span>Submit</span>
                    <span className="hidden rounded bg-black/15 px-1.5 py-0.5 font-mono text-[11px] opacity-80 sm:inline-block">
                      ⌘ Enter
                    </span>
                  </>
                )}
              </button>
            </div>
            {submitError && (
              <div role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
                {submitError}
              </div>
            )}
          </form>
        </div>
      </main>

      {form.settings.poweredBy && <PoweredBy font={font} />}
    </div>
  )
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed
  }
  return `https://${trimmed}`
}

function PoweredBy({ font }: { font: string }) {
  return (
    <footer className="flex w-full items-center justify-center py-6">
      <a
        href="https://folly.so"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 text-xs text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
        style={{ fontFamily: font }}
      >
        <LogoMark className="h-4 w-4 text-[9px]" />
        <span>Powered by Folly</span>
      </a>
    </footer>
  )
}
