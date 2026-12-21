import { useId, useRef, useState } from 'react'
import type { AddressValue, AnswerValue, Block, FilePayload, FormSettings, SignatureData } from '../types'
import { RichText } from './richtext'

export function getDefaultValue(block: Block): AnswerValue {
  switch (block.type) {
    case 'checkbox':
    case 'multiSelect':
    case 'ranking':
      return []
    case 'signature':
      return []
    case 'matrix':
      return {}
    case 'address':
      return { street: '', apt: '', city: '', state: '', zip: '', country: '' } as AddressValue
    case 'rating':
    case 'nps':
    case 'linear':
    case 'csat':
    case 'fileUpload':
    case 'dropdown':
    case 'score':
    case 'payment':
      return null
    default:
      return ''
  }
}

export function isFilled(value: AnswerValue): boolean {
  if (value === undefined || value === null) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object' && 'name' in value) return true
  if (typeof value === 'object' && 'street' in value) {
    const a = value as AddressValue
    return Boolean(a.street?.trim() || a.city?.trim() || a.zip?.trim())
  }
  if (typeof value === 'object') {
    return Object.values(value).some((v) => v !== null && v !== undefined && String(v).trim().length > 0)
  }
  return String(value).trim().length > 0
}

const INPUT_CLS =
  'w-full max-w-xl rounded-md border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink placeholder:text-ink-subtle transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 focus-visible:ring-offset-surface'

function RatingIcon({ kind, filled }: { kind: Block['ratingIcon']; filled: boolean }) {
  const cls = `h-8 w-8 sm:h-9 sm:w-9 transition-transform duration-100 ${
    filled ? '' : 'text-ink-subtle hover:text-ink'
  }`
  if (kind === 'heart')
    return (
      <svg viewBox="0 0 24 24" className={cls} fill={filled ? '#e11d48' : 'none'} stroke={filled ? '#e11d48' : 'currentColor'} strokeWidth={1.6}>
        <path d="M12 20.5 4.2 12.7a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1L12 20.5Z" />
      </svg>
    )
  if (kind === 'thumbs')
    return (
      <svg viewBox="0 0 24 24" className={cls} fill={filled ? '#0f766e' : 'none'} stroke={filled ? '#0f766e' : 'currentColor'} strokeWidth={1.6}>
        <path d="M7 11 11 3a2.3 2.3 0 0 1 2.4 2.6L13 8h5.2a1.8 1.8 0 0 1 1.8 2.3l-1.8 7.2a2 2 0 0 1-2 1.5H7M7 11v9M4 11h3" transform="translate(1 -1)" />
      </svg>
    )
  return (
    <svg viewBox="0 0 24 24" className={cls} fill={filled ? '#eab308' : 'none'} stroke={filled ? '#ca8a04' : 'currentColor'} strokeWidth={1.5}>
      <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L12 3.5Z" />
    </svg>
  )
}

function RatingControl({ block, value, onChange }: { block: Block; value: number | null; onChange: (v: number) => void }) {
  const max = block.ratingMax ?? 5
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={block.text || 'Rating'}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
        const active = value !== null && n <= value
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(n)}
            className="flex h-11 w-11 items-center justify-center rounded-md transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            aria-label={`${n} of ${max}`}
          >
            <RatingIcon kind={block.ratingIcon} filled={active} />
          </button>
        )
      })}
    </div>
  )
}

function NpsControl({ block, value, onChange }: { block: Block; value: number | null; onChange: (v: number) => void }) {
  const nums = Array.from({ length: 11 }, (_, i) => i)
  return (
    <div className="max-w-xl">
      <div className="grid grid-cols-11 gap-1 sm:gap-1.5" role="radiogroup" aria-label={block.text || 'NPS score'}>
        {nums.map((n) => {
          const selected = value === n
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(n)}
              className={`min-h-[40px] rounded-md border text-[13px] font-medium tabular-nums transition-colors ${
                selected
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle'
              }`}
            >
              {n}
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between gap-4 text-[12px] text-ink-muted">
        <span>{block.npsMinLabel || 'Not at all likely'}</span>
        <span className="text-right">{block.npsMaxLabel || 'Extremely likely'}</span>
      </div>
    </div>
  )
}

function LinearControl({ block, value, onChange }: { block: Block; value: number | null; onChange: (v: number) => void }) {
  const max = block.linearMax ?? 5
  const nums = Array.from({ length: max }, (_, i) => i + 1)
  return (
    <div className="max-w-xl">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(36px,1fr))] gap-1.5" role="radiogroup" aria-label={block.text || 'Linear scale'}>
        {nums.map((n) => {
          const selected = value === n
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(n)}
              className={`aspect-square min-h-[40px] rounded-md border text-[14px] font-medium tabular-nums transition-colors ${
                selected
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle'
              }`}
            >
              {n}
            </button>
          )
        })}
      </div>
      {(block.linearMinLabel || block.linearMaxLabel) && (
        <div className="mt-2 flex justify-between gap-4 text-[12px] text-ink-muted">
          <span>{block.linearMinLabel}</span>
          <span className="text-right">{block.linearMaxLabel}</span>
        </div>
      )}
    </div>
  )
}

function ChoiceControl({
  block,
  value,
  onChange,
  preview,
}: {
  block: Block
  value: string | string[]
  onChange: (v: string | string[]) => void
  preview?: boolean
}) {
  const options = block.options ?? []
  const multiple = block.type === 'checkbox' || block.allowMultiple

  const toggle = (label: string) => {
    if (multiple) {
      const arr = (Array.isArray(value) ? value : []) as string[]
      const next = arr.includes(label) ? arr.filter((x) => x !== label) : [...arr, label]
      onChange(next)
    } else {
      onChange(label)
    }
  }

  const isChecked = (label: string) =>
    multiple ? (Array.isArray(value) ? (value as string[]).includes(label) : false) : value === label

  const otherIndex = options.findIndex((o) => o.label === '__other__')
  const list = otherIndex >= 0 ? options.filter((_, i) => i !== otherIndex) : options
  const otherLetter = String.fromCharCode(65 + list.length)
  const otherActive = Array.isArray(value) ? false : value === '__other__'

  return (
    <div className="q-options max-w-xl space-y-2">
      {list.map((o, idx) => {
        const letter = String.fromCharCode(65 + idx)
        const checked = isChecked(o.label)
        return (
          <label
            key={o.id}
            className={`q-option ${multiple ? 'q-check-option' : 'q-multi-option'} flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2.5 text-[15px] transition-colors focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-1 focus-within:ring-offset-surface ${
              checked
                ? 'border-ink bg-subtle font-medium text-ink'
                : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle/60'
            }`}
            onClick={(e) => {
              if (preview) e.preventDefault()
            }}
          >
            <span
              className={`q-badge flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[11px] font-medium transition-colors ${
                checked
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-line bg-canvas text-ink-muted'
              }`}
              aria-hidden="true"
            >
              {letter}
            </span>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={multiple ? undefined : block.id}
              className="sr-only"
              checked={checked}
              onChange={() => (multiple ? toggle(o.label) : onChange(o.label))}
              disabled={preview}
            />
            <span className="q-label min-w-0 flex-1 leading-snug">
              <RichText text={o.label} />
            </span>
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                multiple ? 'rounded-[3px]' : 'rounded-full'
              } ${checked ? 'border-ink bg-ink text-canvas' : 'border-line-strong bg-transparent'}`}
              aria-hidden="true"
            >
              {checked &&
                (multiple ? (
                  <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M2.5 6.2 4.9 8.6 9.5 3.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-canvas" />
                ))}
            </span>
          </label>
        )
      })}
      {block.allowOther && (
        <div
          className={`flex min-h-[44px] w-full items-center gap-3 rounded-md border px-3.5 py-2 transition-colors focus-within:border-ink focus-within:ring-2 focus-within:ring-ink focus-within:ring-offset-1 focus-within:ring-offset-surface ${
            otherActive ? 'border-ink bg-subtle' : 'border-line bg-surface hover:border-line-strong'
          }`}
        >
          <span
            className="q-badge flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line bg-canvas font-mono text-[11px] font-medium text-ink-muted"
            aria-hidden="true"
          >
            {otherLetter}
          </span>
          <input
            type="text"
            aria-label="Other option"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-subtle"
            placeholder="Other…"
            onChange={(e) => {
              if (multiple) {
                const base = (Array.isArray(value) ? value : []).filter((v) => list.some((o) => o.label === v))
                const v = e.target.value.trim()
                onChange(v ? [...base, v] : base)
              } else {
                onChange(e.target.value)
              }
            }}
            disabled={preview}
          />
        </div>
      )}
    </div>
  )
}

function DropdownControl({
  block,
  value,
  onChange,
}: {
  block: Block
  value: string | null
  onChange: (v: string) => void
}) {
  const id = useId()
  return (
    <div className="relative w-full max-w-xl">
      <select
        id={id}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT_CLS} cursor-pointer appearance-none pr-10`}
      >
        <option value="" disabled>
          Select an option…
        </option>
        {(block.options ?? []).map((o) => (
          <option key={o.id} value={o.label}>
            {o.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden="true">
        <svg viewBox="0 0 16 16" className="h-4 w-4">
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  )
}

function FileControl({
  block,
  value,
  onChange,
}: {
  block: Block
  value: FilePayload | null
  onChange: (v: FilePayload | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const maxMb = block.maxSizeMb ?? 10
  const [tooBig, setTooBig] = useState(false)

  return (
    <div className="max-w-xl">
      {value ? (
        <div className="flex items-center gap-3 rounded-md border border-line bg-subtle/60 px-3.5 py-2.5">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{value.name}</span>
          <span className="shrink-0 font-mono text-[12px] text-ink-muted tabular-nums">
            {(value.size / 1024).toFixed(1)} KB
          </span>
          <button
            type="button"
            onClick={() => {
              if (inputRef.current) inputRef.current.value = ''
              onChange(null)
            }}
            className="text-[13px] font-medium text-danger hover:underline"
          >
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-surface px-4 py-3 text-[14px] font-medium text-ink-muted transition-colors hover:border-ink hover:bg-subtle/60 hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
            <path d="M12 15V5m0 0L8 9m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Upload a file
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={block.fileTypes?.join(',')}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (!f) return
          if (f.size > maxMb * 1024 * 1024) {
            setTooBig(true)
            onChange(null)
            return
          }
          setTooBig(false)
          onChange({ name: f.name, size: f.size })
        }}
      />
      <p className="mt-1.5 text-[12px] text-ink-subtle">
        {block.fileTypes?.slice(0, 4).join(', ')} · Up to {maxMb} MB
      </p>
      {tooBig && (
        <p className="mt-1 text-[12px] font-medium text-danger" role="alert">
          File exceeds the {maxMb} MB limit.
        </p>
      )}
    </div>
  )
}

function SignatureControl({
  value,
  onChange,
}: {
  block: Block
  value: SignatureData | null
  onChange: (v: SignatureData) => void
}) {
  const padRef = useRef<HTMLDivElement>(null)
  const [drawing, setDrawing] = useState(false)
  const [live, setLive] = useState<Array<[number, number]> | null>(null)
  const current = useRef<Array<[number, number]>>([])
  const strokes = value ?? []
  const visible = live ? [...strokes, { points: live }] : strokes

  const pointFrom = (clientX: number, clientY: number): [number, number] => {
    const rect = padRef.current!.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
    return [x, y]
  }

  return (
    <div className="max-w-xl">
      <div
        ref={padRef}
        className={`relative h-40 w-full touch-none select-none cursor-crosshair overflow-hidden rounded-md border bg-surface text-ink transition-colors ${
          drawing ? 'border-ink' : 'border-line hover:border-line-strong'
        }`}
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrawing(true)
          current.current = [pointFrom(e.clientX, e.clientY)]
          setLive(current.current)
        }}
        onPointerMove={(e) => {
          if (!drawing) return
          current.current.push(pointFrom(e.clientX, e.clientY))
          setLive(current.current.slice())
        }}
        onPointerUp={() => {
          if (current.current.length > 1) onChange([...strokes, { points: current.current.slice() }])
          setLive(null)
          setDrawing(false)
          current.current = []
        }}
        onPointerCancel={() => {
          setLive(null)
          setDrawing(false)
          current.current = []
        }}
      >
        {visible.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-ink-subtle">
            Sign here with mouse or touch
          </div>
        )}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-ink">
          {visible.map((s, i) => (
            <polyline
              key={i}
              fill="none"
              stroke="currentColor"
              strokeWidth="0.45"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={s.points.map((p) => `${(p[0] * 100).toFixed(2)},${(p[1] * 100).toFixed(2)}`).join(' ')}
            />
          ))}
        </svg>
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[12px] text-ink-subtle">
        <span>
          {visible.length === 0 ? 'Draw your signature above' : `${visible.length} stroke${visible.length === 1 ? '' : 's'}`}
        </span>
        {strokes.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="font-medium text-danger hover:underline">
            Clear
          </button>
        )}
      </div>
    </div>
  )
}

function ScoreControl({ value, count }: { value: number; count: number }) {
  return (
    <div className="inline-flex items-center gap-4 rounded-md border border-line bg-subtle/60 px-4 py-2.5">
      <span className="text-3xl font-semibold tabular-nums text-ink">{value}</span>
      <span className="text-[13px] leading-tight text-ink-muted">
        {count === 0 ? 'No source questions' : count === 1 ? 'Based on 1 answer' : `Based on ${count} answers`}
      </span>
    </div>
  )
}

function CsatControl({ block, value, onChange }: { block: Block; value: number | null; onChange: (v: number) => void }) {
  const nums = [1, 2, 3, 4, 5]
  return (
    <div className="max-w-xl">
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={block.text || 'Customer satisfaction'}>
        {nums.map((n) => {
          const selected = value === n
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(n)}
              className={`min-h-[42px] rounded-md border text-[14px] font-medium tabular-nums transition-colors ${
                selected
                  ? 'border-ink bg-ink text-canvas'
                  : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle'
              }`}
            >
              {n}
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-ink-muted">
        <span>{block.csatMinLabel || 'Very unsatisfied'}</span>
        <span>{block.csatMaxLabel || 'Very satisfied'}</span>
      </div>
    </div>
  )
}

function MultiSelectControl({
  block,
  value,
  onChange,
}: {
  block: Block
  value: string[]
  onChange: (v: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const options = block.options ?? []
  const selected = Array.isArray(value) ? value : []
  const filtered = options.filter((o) => o.label.trim().toLowerCase().includes(query.trim().toLowerCase()))

  const toggle = (label: string) => {
    onChange(selected.includes(label) ? selected.filter((x) => x !== label) : [...selected, label])
  }

  return (
    <div className="relative max-w-xl" ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v)
          setQuery('')
        }}
        className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-line-strong"
      >
        {selected.length === 0 ? (
          <span className="text-[15px] text-ink-subtle">Select options…</span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            {selected.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1 rounded border border-line bg-subtle px-2 py-0.5 text-[12px] font-medium text-ink"
              >
                {s}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle(s)
                  }}
                  className="text-ink-muted hover:text-ink"
                  aria-label={`Remove ${s}`}
                >
                  ×
                </button>
              </span>
            ))}
          </span>
        )}
        <svg
          viewBox="0 0 16 16"
          className={`ml-auto h-4 w-4 shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="animate-pop absolute left-0 right-0 top-full z-20 mt-1.5 overflow-hidden rounded-md border border-line bg-surface shadow-pop">
          <div className="border-b border-line p-2">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter options…"
              className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 text-[13px] text-ink outline-none placeholder:text-ink-subtle focus-visible:border-line-strong focus-visible:ring-1 focus-visible:ring-ink"
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 && (
              <div className="px-3 py-4 text-center text-[12px] text-ink-subtle">No options match.</div>
            )}
            {filtered.map((o) => (
              <label
                key={o.id}
                className="flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded px-2.5 py-1.5 transition-colors hover:bg-subtle"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-line-strong accent-ink"
                  checked={selected.includes(o.label)}
                  onChange={() => toggle(o.label)}
                />
                <span className="text-[14px] text-ink">
                  <RichText text={o.label} />
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function RankingControl({
  block,
  value,
  onChange,
}: {
  block: Block
  value: string[]
  onChange: (v: string[]) => void
}) {
  const options = (block.options ?? []).filter((o) => o.label.trim())
  const order = Array.isArray(value) ? value.filter((v) => options.some((o) => o.label === v)) : []

  const move = (i: number, dir: -1 | 1) => {
    const next = [...order]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  const select = (label: string) => {
    const next = order.filter((x) => x !== label)
    next.push(label)
    onChange(next)
  }

  const rankOf = (label: string) => {
    const idx = order.indexOf(label)
    return idx === -1 ? null : idx + 1
  }

  return (
    <div className="max-w-xl space-y-1.5">
      {options.map((o) => {
        const rank = rankOf(o.label)
        const placed = rank !== null
        return (
          <div
            key={o.id}
            className={`flex min-h-[44px] items-center gap-3 rounded-md border px-3 py-2 transition-colors ${
              placed ? 'border-line-strong bg-subtle/60' : 'border-line bg-surface hover:border-line-strong'
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-[12px] font-medium tabular-nums ${
                placed ? 'border-ink bg-ink text-canvas' : 'border-line bg-canvas text-ink-subtle'
              }`}
            >
              {rank ?? '·'}
            </span>
            <span className="min-w-0 flex-1 text-[15px] text-ink">
              <RichText text={o.label} />
            </span>
            <button
              type="button"
              disabled={!placed}
              onClick={() => move(order.indexOf(o.label), -1)}
              className="flex h-8 w-8 items-center justify-center rounded text-ink-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-25"
              aria-label={`Move ${o.label} up`}
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => select(o.label)}
              className={`rounded border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                placed
                  ? 'border-line bg-surface text-ink-muted hover:text-ink'
                  : 'border-ink bg-ink text-canvas hover:opacity-90'
              }`}
            >
              {placed ? 'To end' : 'Rank'}
            </button>
          </div>
        )
      })}
    </div>
  )
}

function MatrixControl({
  block,
  value,
  onChange,
}: {
  block: Block
  value: Record<string, string>
  onChange: (v: Record<string, string>) => void
}) {
  const rows = block.matrixRows ?? []
  const columns = block.matrixColumns ?? []
  if (rows.length === 0 || columns.length === 0) return null
  const current = value && typeof value === 'object' ? value : {}

  return (
    <div className="max-w-xl overflow-x-auto rounded-md border border-line bg-surface">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line bg-subtle/60">
            <th className="p-2.5" />
            {columns.map((c) => (
              <th key={c} className="p-2.5 text-center text-[12px] font-medium text-ink-muted">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row}>
              <td className="p-2.5 text-[14px] text-ink">{row}</td>
              {columns.map((col) => (
                <td key={col} className="p-2.5 text-center">
                  <input
                    type="radio"
                    name={`matrix-${block.id}-${row}`}
                    aria-label={`${row}: ${col}`}
                    className="h-4 w-4 cursor-pointer accent-ink"
                    checked={current[row] === col}
                    onChange={() => onChange({ ...current, [row]: col })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function FieldControl({
  block,
  value,
  onChange,
  preview = false,
  formSettings,
  inputId,
  hasError,
  errorId,
}: {
  block: Block
  value: AnswerValue
  onChange: (v: AnswerValue) => void
  preview?: boolean
  formSettings?: FormSettings
  inputId?: string
  hasError?: boolean
  errorId?: string
}) {
  const errProps = hasError ? { 'aria-invalid': true as const, 'aria-describedby': errorId } : {}

  switch (block.type) {
    case 'shortText':
    case 'email':
    case 'phone':
    case 'link':
      return (
        <input
          id={inputId}
          type={block.type === 'email' ? 'email' : block.type === 'phone' ? 'tel' : block.type === 'link' ? 'url' : 'text'}
          spellCheck={block.type === 'email' || block.type === 'link' ? false : undefined}
          autoComplete={block.type === 'email' ? 'email' : block.type === 'phone' ? 'tel' : block.type === 'link' ? 'url' : 'off'}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={block.placeholder ?? (block.type === 'email' ? 'you@example.com' : block.type === 'link' ? 'https://…' : 'Your answer…')}
          disabled={preview}
          className={`${INPUT_CLS} ${hasError ? 'border-danger' : ''}`}
          {...errProps}
        />
      )
    case 'number':
      return (
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          value={value === null || value === undefined ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
          placeholder={block.placeholder ?? '0'}
          className={`${INPUT_CLS} tabular-nums ${hasError ? 'border-danger' : ''}`}
          {...errProps}
        />
      )
    case 'date':
    case 'time':
      return (
        <input
          id={inputId}
          type={block.type}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={`${INPUT_CLS} tabular-nums ${hasError ? 'border-danger' : ''}`}
          {...errProps}
        />
      )
    case 'longText':
      return (
        <textarea
          id={inputId}
          rows={value ? Math.max(3, Math.min(8, String(value).split('\n').length + 1)) : 3}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={block.placeholder ?? 'Write your answer…'}
          disabled={preview}
          className={`${INPUT_CLS} leading-relaxed ${hasError ? 'border-danger' : ''}`}
          {...errProps}
        />
      )
    case 'rating':
      return <RatingControl block={block} value={typeof value === 'number' ? value : null} onChange={(v) => onChange(v)} />
    case 'csat':
      return <CsatControl block={block} value={typeof value === 'number' ? value : null} onChange={(v) => onChange(v)} />
    case 'nps':
      return <NpsControl block={block} value={typeof value === 'number' ? value : null} onChange={(v) => onChange(v)} />
    case 'linear':
      return <LinearControl block={block} value={typeof value === 'number' ? value : null} onChange={(v) => onChange(v)} />
    case 'multipleChoice':
    case 'checkbox':
      return (
        <ChoiceControl
          block={block}
          value={value as string | string[]}
          onChange={(v) => onChange(v)}
          preview={preview}
        />
      )
    case 'dropdown':
      return <DropdownControl block={block} value={value as string | null} onChange={(v) => onChange(v)} />
    case 'multiSelect':
      return <MultiSelectControl block={block} value={(value as string[]) ?? []} onChange={(v) => onChange(v)} />
    case 'ranking':
      return <RankingControl block={block} value={(value as string[]) ?? []} onChange={(v) => onChange(v)} />
    case 'matrix':
      return <MatrixControl block={block} value={(value as Record<string, string>) ?? {}} onChange={(v) => onChange(v)} />
    case 'fileUpload':
      return <FileControl block={block} value={value as FilePayload | null} onChange={(v) => onChange(v)} />
    case 'signature':
      return <SignatureControl block={block} value={(value as SignatureData) ?? []} onChange={(v) => onChange(v)} />
    case 'score':
      return (
        <ScoreControl
          value={typeof value === 'number' && !isNaN(value) ? value : 0}
          count={(block.scoreSourceIds ?? []).length}
        />
      )
    case 'address':
      return <AddressControl block={block} value={value as AddressValue | null} onChange={(v) => onChange(v)} />
    case 'payment':
      return (
        <PaymentControl
          block={block}
          formSettings={formSettings}
        />
      )
    default:
      return null
  }
}

const COUNTRIES = [
  'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'India',
  'Japan', 'Brazil', 'Mexico', 'South Korea', 'Netherlands', 'Switzerland', 'Sweden',
  'Norway', 'Denmark', 'Finland', 'Singapore', 'New Zealand', 'South Africa', 'Other',
]

function AddressControl({
  block,
  value,
  onChange,
}: {
  block: Block
  value: AddressValue | null
  onChange: (v: AddressValue) => void
}) {
  const addr: AddressValue = value ?? { street: '', apt: '', city: '', state: '', zip: '', country: '' }
  const set = (patch: Partial<AddressValue>) => onChange({ ...addr, ...patch })
  return (
    <div className="flex max-w-xl flex-col gap-2">
      <input
        type="text"
        autoComplete="street-address"
        placeholder="Street address"
        value={addr.street}
        onChange={(e) => set({ street: e.target.value })}
        className={INPUT_CLS}
      />
      {block.addressIncludeApt !== false && (
        <input
          type="text"
          placeholder="Apt, suite, or unit (optional)"
          value={addr.apt ?? ''}
          onChange={(e) => set({ apt: e.target.value })}
          className={INPUT_CLS}
        />
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          autoComplete="address-level2"
          placeholder="City"
          value={addr.city}
          onChange={(e) => set({ city: e.target.value })}
          className={INPUT_CLS}
        />
        <input
          type="text"
          autoComplete="address-level1"
          placeholder="State / Province"
          value={addr.state}
          onChange={(e) => set({ state: e.target.value })}
          className={INPUT_CLS}
        />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          autoComplete="postal-code"
          placeholder="Postal code"
          value={addr.zip}
          onChange={(e) => set({ zip: e.target.value })}
          className={INPUT_CLS}
        />
        <select
          value={addr.country}
          autoComplete="country-name"
          onChange={(e) => set({ country: e.target.value })}
          className={`${INPUT_CLS} cursor-pointer`}
        >
          <option value="">Country</option>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

function PaymentControl({
  block,
  formSettings,
}: {
  block: Block
  formSettings?: FormSettings
}) {
  const provider = formSettings?.paymentProvider === 'razorpay' ? 'razorpay' : 'stripe'
  const providerLabel = provider === 'razorpay' ? 'Razorpay' : 'Stripe'
  const hasKey =
    provider === 'razorpay'
      ? Boolean(formSettings?.razorpayKeyId?.trim())
      : Boolean(formSettings?.stripePublishableKey?.trim())
  const amountStr =
    typeof formSettings?.paymentAmount === 'number'
      ? `${Number(formSettings.paymentAmount).toFixed(2)} ${(formSettings.paymentCurrency ?? (provider === 'razorpay' ? 'INR' : 'USD')).toUpperCase()}`
      : null

  return (
    <div className="max-w-xl rounded-md border border-line bg-subtle/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-muted">
            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="1.75" />
              <path d="M2 10h20" stroke="currentColor" strokeWidth="1.75" />
            </svg>
          </span>
          <div>
            <div className="text-[14px] font-medium text-ink">{block.text || 'Payment'}</div>
            <div className="text-[12px] text-ink-muted">
              {formSettings?.paymentDescription || `One-time payment via ${providerLabel}`}
            </div>
          </div>
        </div>
        {amountStr && (
          <span className="shrink-0 rounded border border-line bg-surface px-2.5 py-1 font-mono text-[12px] font-medium tabular-nums text-ink">
            {amountStr}
          </span>
        )}
      </div>

      <div className="mt-3 rounded border border-line bg-surface px-3 py-2.5 text-[12px] leading-relaxed text-ink-muted">
        {hasKey
          ? `Payment collection requires a connected ${providerLabel} order/checkout backend endpoint. No card is charged in this preview.`
          : `${providerLabel} is not configured for this form yet. Add your ${provider === 'razorpay' ? 'Razorpay Key ID' : 'Stripe publishable key'} in Design → Integrations.`}
      </div>
    </div>
  )
}
