import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForms } from '../store'
import { formatAnswer, formatWhen, getQuestionLabel } from '../lib/logic'
import { csvCell } from '../lib/csv'
import { Icon } from '../blockCatalog'
import { LogoMark } from '../components/ui'
import { isTypingTarget } from '../components/KeyboardNav'
import type { AnswerValue, Block, Submission } from '../types'

function average(nums: number[]): string | null {
  if (nums.length === 0) return null
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length
  return avg.toFixed(1)
}

export default function Submissions() {
  const { formId = '' } = useParams()
  const navigate = useNavigate()
  const ready = useForms((s) => s.ready)
  const form = useForms((s) =>
    s.forms.find(
      (f) =>
        f.id === formId ||
        (f.settings?.slug && f.settings.slug.trim().toLowerCase() === formId.trim().toLowerCase()),
    ),
  )
  const allSubmissions = useForms((s) => s.submissions)
  const deleteSubmission = useForms((s) => s.deleteSubmission)
  const submissions = useMemo(
    () => allSubmissions.filter((x) => x.formId === (form?.id || formId)),
    [allSubmissions, form?.id, formId],
  )

  useEffect(() => {
    if (!form && formId) {
      useForms.getState().ensureForm(formId)
    }
  }, [form, formId])

  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [activeRowIdx, setActiveRowIdx] = useState(0)

  useEffect(() => {
    setActiveRowIdx((i) => (submissions.length === 0 ? 0 : Math.min(i, submissions.length - 1)))
  }, [submissions.length])

  useEffect(() => {
    if (!form) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedSubmission || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'e') {
        e.preventDefault()
        navigate(`/editor/${form.id}`)
      } else if (k === 'o') {
        e.preventDefault()
        window.open(`${window.location.origin}${window.location.pathname}#/r/${form.id}`, '_blank', 'noopener,noreferrer')
      } else if (submissions.length > 0) {
        if (k === 'j' || e.key === 'ArrowDown') {
          e.preventDefault()
          setActiveRowIdx((i) => (i + 1) % submissions.length)
        } else if (k === 'k' || e.key === 'ArrowUp') {
          e.preventDefault()
          setActiveRowIdx((i) => (i - 1 + submissions.length) % submissions.length)
        } else if (e.key === 'Enter' && document.activeElement === document.body) {
          e.preventDefault()
          setSelectedSubmission(submissions[activeRowIdx])
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [form, submissions, activeRowIdx, selectedSubmission, navigate])

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
        Loading responses…
      </div>
    )
  }

  if (!form) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-ink">
        <LogoMark className="h-9 w-9 text-sm" />
        <h1 className="text-2xl font-semibold tracking-tight">Form not found</h1>
        <Link to="/forms" className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          ← Back to forms
        </Link>
      </div>
    )
  }

  const questions = form.blocks.filter(
    (b) => !['heading', 'heading2', 'heading3', 'label', 'paragraph', 'image', 'pageBreak', 'thankYou', 'divider'].includes(b.type),
  )

  const ratingVals = (qid: string) =>
    submissions
      .map((s) => (typeof s.answers[qid] === 'number' ? (s.answers[qid] as number) : null))
      .filter((v): v is number => v !== null && v !== undefined)

  const ratingBlock = form.blocks.find((b) => b.type === 'rating')
  const npsBlock = form.blocks.find((b) => b.type === 'nps')
  const scoreBlock = form.blocks.find((b) => b.type === 'score')
  const ratingAvg = ratingBlock ? average(ratingVals(ratingBlock.id)) : null
  const npsAvg = npsBlock ? average(ratingVals(npsBlock.id)) : null
  const scoreAvg = scoreBlock ? average(ratingVals(scoreBlock.id)) : null

  const exportToCSV = () => {
    if (submissions.length === 0) return
    const hiddenFields = form.settings.hiddenFields ?? []
    const headers = ['Submission ID', 'Submitted At', ...questions.map((q) => getQuestionLabel(q)), ...hiddenFields]
    const rows = submissions.map((s) => [
      s.id,
      new Date(s.submittedAt).toISOString(),
      ...questions.map((q) => {
        const val = s.answers[q.id]
        if (val === undefined || val === null) return ''
        if (Array.isArray(val)) {
          if (val.length > 0 && typeof val[0] !== 'string') {
            const sig = val as Array<{ points: unknown[] }>
            const n = sig.filter((x) => x.points.length > 1).length
            return `Signature (${n} stroke${n === 1 ? '' : 's'})`
          }
          return val.join('; ')
        }
        if (typeof val === 'object' && 'name' in val && 'size' in val) {
          const f = val as { name: string; size: number }
          return `${f.name} (${(f.size / 1024).toFixed(1)} KB)`
        }
        if (typeof val === 'object' && 'street' in val) {
          const a = val as { street?: string; apt?: string; city?: string; state?: string; zip?: string; country?: string }
          return [a.street, a.apt, a.city, a.state, a.zip, a.country].filter(Boolean).join(', ')
        }
        if (typeof val === 'object') {
          return Object.entries(val)
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        }
        return String(val)
      }),
      ...hiddenFields.map((field) => {
        const val = s.answers[field]
        return val === undefined || val === null ? '' : String(val)
      }),
    ])

    const csvContent = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n')
    const blob = new Blob([String.fromCharCode(0xfeff) + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `folly_submissions_${form.id}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const exportToJSON = () => {
    if (submissions.length === 0) return
    const blob = new Blob([JSON.stringify(submissions, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `folly_submissions_${form.id}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const stats = [
    { label: 'Responses', value: String(submissions.length) },
    ...(ratingAvg ? [{ label: 'Avg. rating', value: `${ratingAvg} / ${ratingBlock?.ratingMax ?? 5}` }] : []),
    ...(npsAvg ? [{ label: 'Avg. NPS', value: `${npsAvg} / 10` }] : []),
    ...(scoreAvg ? [{ label: 'Avg. score', value: String(scoreAvg) }] : []),
    { label: 'Questions', value: String(questions.length) },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to={`/editor/${form.id}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink"
              aria-label="Back to editor"
              title="Back to editor"
            >
              <Icon name="back" className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold text-ink">
                {form.settings.title || 'Untitled form'}
              </h1>
              <p className="text-[11px] text-ink-subtle">Responses</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {submissions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={exportToCSV}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
                  title="Download CSV"
                >
                  <Icon name="download" className="h-3.5 w-3.5 text-ink-muted" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={exportToJSON}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle"
                  title="Download JSON"
                >
                  <Icon name="download" className="h-3.5 w-3.5 text-ink-muted" />
                  <span>JSON</span>
                </button>
              </>
            )}
            <Link
              to={`/r/${form.id}`}
              target="_blank"
              className="hidden min-h-[36px] items-center rounded-md border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-subtle sm:inline-flex"
            >
              Open form
            </Link>
            <Link
              to={`/editor/${form.id}`}
              className="inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-md bg-ink px-3.5 py-1.5 text-[12px] font-medium text-canvas transition-opacity hover:opacity-90"
            >
              Edit form
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-[10px] border border-line bg-surface p-4 sm:p-5">
              <div className="text-[12px] text-ink-muted">{s.label}</div>
              <div className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-ink sm:text-3xl">
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {submissions.length === 0 ? (
          <div className="mx-auto mt-12 max-w-md rounded-[10px] border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
            <h2 className="text-base font-semibold text-ink">No responses yet</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
              Share your form link or submit a test response to see entries appear here.
            </p>
            <Link
              to={`/r/${form.id}`}
              target="_blank"
              className="mt-5 inline-flex min-h-[38px] items-center rounded-md bg-ink px-4 py-2 text-[13px] font-medium text-canvas hover:opacity-90"
            >
              Open live form
            </Link>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-[10px] border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="text-[12px] font-medium text-ink">Submissions</span>
              <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                {submissions.length} {submissions.length === 1 ? 'row' : 'rows'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line bg-canvas text-[11px] font-medium text-ink-muted">
                  <tr>
                    <th className="sticky left-0 z-10 whitespace-nowrap bg-canvas px-4 py-2.5">Date</th>
                    <th className="whitespace-nowrap px-4 py-2.5">ID</th>
                    {questions.map((q) => (
                      <th key={q.id} className="max-w-[240px] px-4 py-2.5" title={getQuestionLabel(q)}>
                        <span className="line-clamp-2 leading-snug">{getQuestionLabel(q)}</span>
                      </th>
                    ))}
                    {(form.settings.hiddenFields ?? []).map((field) => (
                      <th key={field} className="whitespace-nowrap px-4 py-2.5 font-mono text-ink-subtle">
                        {field}
                      </th>
                    ))}
                    <th className="whitespace-nowrap px-4 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {submissions.map((s, idx) => (
                    <tr
                      key={s.id}
                      onMouseEnter={() => setActiveRowIdx(idx)}
                      onClick={() => setSelectedSubmission(s)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setSelectedSubmission(s)
                        }
                      }}
                      tabIndex={0}
                      className={`cursor-pointer border-l-2 transition-colors focus-visible:bg-subtle focus-visible:outline-none ${
                        idx === activeRowIdx
                          ? 'border-l-mark bg-subtle/50'
                          : 'border-l-transparent hover:bg-subtle/60'
                      }`}
                    >
                      <td className="sticky left-0 z-10 whitespace-nowrap bg-surface px-4 py-3 font-medium tabular-nums text-ink">
                        {formatWhen(s.submittedAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] text-ink-subtle">
                        {s.id.slice(0, 8)}
                      </td>
                      {questions.map((q) => {
                        const value = s.answers[q.id] as AnswerValue | undefined
                        const hasValue =
                          value !== undefined &&
                          value !== null &&
                          value !== '' &&
                          !(Array.isArray(value) && value.length === 0)
                        return (
                          <td
                            key={q.id}
                            className={`max-w-[260px] truncate px-4 py-3 ${hasValue ? 'text-ink' : 'text-ink-subtle'}`}
                          >
                            {hasValue ? formatAnswer(value) : '—'}
                          </td>
                        )
                      })}
                      {(form.settings.hiddenFields ?? []).map((field) => {
                        const value = s.answers[field] as AnswerValue | undefined
                        const hasValue = value !== undefined && value !== null && value !== ''
                        return (
                          <td key={field} className="max-w-[200px] truncate px-4 py-3 font-mono text-[12px] text-ink-muted">
                            {hasValue ? formatAnswer(value) : '—'}
                          </td>
                        )
                      })}
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <span className="text-[12px] font-medium text-ink-muted">View →</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {selectedSubmission && (
        <SubmissionDetailModal
          submission={selectedSubmission}
          formTitle={form.settings.title}
          questions={questions}
          hiddenFields={form.settings.hiddenFields ?? []}
          onClose={() => setSelectedSubmission(null)}
          onDelete={() => {
            if (window.confirm('Delete this submission permanently?')) {
              deleteSubmission(selectedSubmission.id)
              setSelectedSubmission(null)
            }
          }}
        />
      )}
    </div>
  )
}

function SubmissionDetailModal({
  submission,
  formTitle,
  questions,
  hiddenFields,
  onClose,
  onDelete,
}: {
  submission: Submission
  formTitle: string
  questions: Block[]
  hiddenFields: string[]
  onClose: () => void
  onDelete: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Response details"
        className="animate-pop relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[10px] border border-line bg-surface shadow-pop"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-ink">
              Response <code className="ml-1 font-mono text-[12px] font-normal text-ink-muted">{submission.id.slice(0, 8)}</code>
            </h2>
            <p className="text-[11px] text-ink-subtle tabular-nums">
              {formTitle || 'Untitled form'} · {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(submission.submittedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close response details"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-5">
          {questions.map((q) => {
            const val = submission.answers[q.id]
            const hasVal = val !== undefined && val !== null && val !== ''
            return (
              <div key={q.id} className="py-4">
                <div className="text-[12px] font-medium text-ink-muted">{getQuestionLabel(q)}</div>
                <div className={`mt-1 text-[14px] leading-relaxed ${hasVal ? 'text-ink' : 'italic text-ink-subtle'}`}>
                  {hasVal ? formatAnswer(val) : 'No answer provided'}
                </div>
              </div>
            )
          })}

          {hiddenFields.length > 0 && (
            <div className="py-4">
              <div className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                Hidden URL parameters
              </div>
              <div className="grid grid-cols-2 gap-2">
                {hiddenFields.map((h) => (
                  <div key={h} className="rounded-md border border-line bg-canvas px-3 py-2">
                    <div className="font-mono text-[11px] text-ink-subtle">{h}</div>
                    <div className="mt-0.5 text-[13px] text-ink">{String(submission.answers[h] ?? '—')}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-canvas px-5 py-3">
          <button
            type="button"
            onClick={onDelete}
            className="rounded-md border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/15"
          >
            Delete response
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:border-line-strong hover:bg-subtle"
          >
            Print / PDF
          </button>
        </div>
      </div>
    </div>
  )
}
