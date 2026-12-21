import { useEffect, useMemo, useRef, useState } from 'react'
import { BLOCKS, GROUPS, Icon } from '../../blockCatalog'
import type { Block, BlockType, Form } from '../../types'
import { useForms } from '../../store'
import { answerOptionsFor, canHaveLogic, getFormPageLabels, getQuestionLabel, questionOptions, isAnswerBlock } from '../../lib/logic'

const SELECT_CLS = 'ui-input w-full px-2.5 py-1.5 text-[12px]'
const SECTION_LABEL_CLS = 'font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle'

export function SettingsPopover({
  form,
  blockId,
  anchorRect,
  onClose,
  index,
  count,
}: {
  form: Form
  blockId: string
  anchorRect: DOMRect | null
  onClose: () => void
  index: number
  count: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<'type' | 'settings' | 'style'>('settings')
  const formId = form.id
  const block = form.blocks.find((b) => b.id === blockId)
  const updateBlock = useForms((s) => s.updateBlock)
  const updateSettings = useForms((s) => s.updateSettings)
  const removeBlock = useForms((s) => s.removeBlock)
  const duplicateBlock = useForms((s) => s.duplicateBlock)
  const moveBlock = useForms((s) => s.moveBlock)

  useEffect(() => {
    function onMouse(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.altKey && !e.metaKey && !e.ctrlKey) {
        if (e.key === '1') {
          e.preventDefault()
          setTab('settings')
        } else if (e.key === '2') {
          e.preventDefault()
          setTab('type')
        } else if (e.key === '3') {
          e.preventDefault()
          setTab('style')
        }
      }
    }
    document.addEventListener('mousedown', onMouse)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onMouse)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const questions = useMemo(() => questionOptions(form), [form])

  if (!block) return null

  const width = Math.min(330, window.innerWidth - 24)
  const top = anchorRect ? Math.max(12, Math.min(anchorRect.top - 8, window.innerHeight - 500)) : 72
  const left = anchorRect ? Math.max(12, Math.min(anchorRect.left - 240, window.innerWidth - width - 12)) : 12

  const toggleRequired = () => updateBlock(formId, block.id, { required: !block.required })
  const tryType = (type: BlockType) => {
    const patch: Partial<Block> = { type }
    if (['multipleChoice', 'checkbox', 'dropdown', 'multiSelect', 'ranking'].includes(type)) {
      if (!block.options || block.options.length === 0) {
        patch.options = ['Option 1', 'Option 2', 'Option 3'].map((label) => ({
          id: Math.random().toString(36).slice(2),
          label,
        }))
      }
    }
    if (type === 'matrix') {
      patch.matrixRows = block.matrixRows ?? ['Row 1', 'Row 2']
      patch.matrixColumns = block.matrixColumns ?? ['Column 1', 'Column 2']
    }
    if (type === 'rating') patch.ratingMax = block.ratingMax ?? 5
    if (type === 'linear') patch.linearMax = block.linearMax ?? 5
    if (type === 'csat') {
      patch.csatMinLabel = block.csatMinLabel ?? 'Very unsatisfied'
      patch.csatMaxLabel = block.csatMaxLabel ?? 'Very satisfied'
    }
    if (type === 'nps') {
      patch.npsMinLabel = block.npsMinLabel ?? 'Not at all likely'
      patch.npsMaxLabel = block.npsMaxLabel ?? 'Extremely likely'
    }
    updateBlock(formId, block.id, patch)
    setTab('settings')
    onClose()
  }

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Block settings"
      className="animate-pop fixed z-50 overflow-hidden rounded-lg border border-line bg-surface shadow-pop"
      style={{ top, left, width }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-line bg-canvas px-2.5 py-2">
        <div className="flex gap-1">
          {(
            [
              { k: 'settings', label: 'Settings' },
              { k: 'type', label: 'Type' },
              { k: 'style', label: 'Style' },
            ] as const
          ).map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => setTab(item.k)}
              className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
                tab === item.k ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-subtle hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close block settings"
          className="flex h-7 w-7 items-center justify-center rounded text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
        >
          ×
        </button>
      </div>

      <div className="max-h-[420px] overflow-y-auto overscroll-contain p-2.5">
        {tab === 'type' && (
          <div className="space-y-3">
            {GROUPS.map((group) => (
              <div key={group}>
                <div className={`px-1 pb-1.5 ${SECTION_LABEL_CLS}`}>{group}</div>
                <div className="grid grid-cols-2 gap-1">
                  {BLOCKS.filter((b) => b.group === group).map((b) => (
                    <button
                      key={b.type}
                      type="button"
                      onClick={() => tryType(b.type)}
                      className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                        b.type === block.type
                          ? 'border-ink bg-subtle text-ink'
                          : 'border-transparent text-ink-muted hover:border-line hover:bg-subtle/60 hover:text-ink'
                      }`}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center text-ink-muted">
                        <Icon name={b.type} className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate text-[12px] font-medium">{b.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-2">
            {isAnswerBlock(block.type) && (
              <Row label="Required" hint={block.required ? 'Must be answered' : undefined}>
                <Toggle on={!!block.required} onChange={toggleRequired} label="Required" />
              </Row>
            )}

            {isAnswerBlock(block.type) && (
              <div className="px-1 py-1">
                <LabeledInput
                  label="Help text"
                  value={block.helpText ?? ''}
                  onChange={(v) => updateBlock(formId, block.id, { helpText: v })}
                />
              </div>
            )}

            {['shortText', 'longText', 'number', 'email', 'phone', 'link'].includes(block.type) && (
              <div className="px-1 pb-1">
                <LabeledInput
                  label="Placeholder"
                  value={block.placeholder ?? ''}
                  onChange={(v) => updateBlock(formId, block.id, { placeholder: v })}
                />
              </div>
            )}

            {['multipleChoice', 'checkbox'].includes(block.type) && (
              <Row label="Allow multiple answers">
                <Toggle
                  on={!!block.allowMultiple}
                  onChange={() => updateBlock(formId, block.id, { allowMultiple: !block.allowMultiple })}
                  label="Allow multiple answers"
                />
              </Row>
            )}
            {['multipleChoice', 'checkbox', 'multiSelect', 'ranking'].includes(block.type) && (
              <Row label="Allow ‘Other’ option">
                <Toggle
                  on={!!block.allowOther}
                  onChange={() => updateBlock(formId, block.id, { allowOther: !block.allowOther })}
                  label="Allow Other option"
                />
              </Row>
            )}

            {['checkbox', 'multiSelect'].includes(block.type) && (
              <div className="flex gap-2 border-y border-line px-1 py-2">
                <div className="flex-1">
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">Min choices</label>
                  <input
                    type="number"
                    min={0}
                    value={block.minChoices ?? ''}
                    onChange={(e) => updateBlock(formId, block.id, { minChoices: e.target.value ? Number(e.target.value) : undefined })}
                    className={`${SELECT_CLS} tabular-nums`}
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">Max choices</label>
                  <input
                    type="number"
                    min={0}
                    value={block.maxChoices ?? ''}
                    onChange={(e) => updateBlock(formId, block.id, { maxChoices: e.target.value ? Number(e.target.value) : undefined })}
                    className={`${SELECT_CLS} tabular-nums`}
                  />
                </div>
              </div>
            )}

            {['multipleChoice', 'checkbox', 'dropdown', 'multiSelect'].includes(block.type) && (
              <div className="space-y-2 border-t border-line pt-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className={SECTION_LABEL_CLS}>Quiz & points</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const opts = (block.options ?? []).map((o) => ({
                          ...o,
                          isCorrect: true,
                          points: o.points !== undefined && o.points > 0 ? o.points : 1,
                        }))
                        updateBlock(formId, block.id, { options: opts })
                      }}
                      className="rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink hover:border-line-strong"
                    >
                      All +1
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const opts = (block.options ?? []).map((o) => ({
                          ...o,
                          isCorrect: false,
                          points: undefined,
                        }))
                        updateBlock(formId, block.id, { options: opts })
                      }}
                      className="text-[11px] text-ink-muted hover:text-ink"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto px-1">
                  {(block.options ?? []).map((opt) => (
                    <div key={opt.id} className="flex items-center gap-2 rounded border border-line bg-canvas px-2 py-1.5">
                      <input
                        type="checkbox"
                        checked={!!opt.isCorrect}
                        onChange={(e) => {
                          const opts = (block.options ?? []).map((o) =>
                            o.id === opt.id
                              ? { ...o, isCorrect: e.target.checked, points: e.target.checked ? (o.points ?? 1) : undefined }
                              : o,
                          )
                          updateBlock(formId, block.id, { options: opts })
                        }}
                        className="h-3.5 w-3.5 cursor-pointer accent-ink"
                        aria-label={`Mark ${opt.label || 'option'} as correct`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[12px] text-ink">{opt.label || 'Option'}</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Points"
                        value={opt.points !== undefined ? opt.points : opt.isCorrect ? 1 : 0}
                        onChange={(e) => {
                          const val = e.target.value === '' ? 0 : Number(e.target.value)
                          const opts = (block.options ?? []).map((o) =>
                            o.id === opt.id ? { ...o, points: val, isCorrect: val > 0 } : o,
                          )
                          updateBlock(formId, block.id, { options: opts })
                        }}
                        className="ui-input w-12 px-1.5 py-0.5 text-center font-mono text-[11px] tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {block.type === 'rating' && (
              <Row label="Maximum rating">
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={block.ratingMax ?? 5}
                  onChange={(e) => updateBlock(formId, block.id, { ratingMax: Math.max(2, Math.min(10, Number(e.target.value) || 5)) })}
                  className="ui-input w-16 px-2 py-1 text-[12px] tabular-nums"
                />
              </Row>
            )}

            {block.type === 'linear' && (
              <div className="space-y-2 px-1 py-1">
                <Row label="Scale steps">
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={block.linearMax ?? 5}
                    onChange={(e) => updateBlock(formId, block.id, { linearMax: Math.max(3, Math.min(10, Number(e.target.value) || 5)) })}
                    className="ui-input w-16 px-2 py-1 text-[12px] tabular-nums"
                  />
                </Row>
                <LabeledInput label="Min label" value={block.linearMinLabel ?? ''} onChange={(v) => updateBlock(formId, block.id, { linearMinLabel: v })} />
                <LabeledInput label="Max label" value={block.linearMaxLabel ?? ''} onChange={(v) => updateBlock(formId, block.id, { linearMaxLabel: v })} />
              </div>
            )}

            {block.type === 'nps' && (
              <div className="space-y-2 px-1 py-1">
                <LabeledInput label="Min label (0)" value={block.npsMinLabel ?? ''} onChange={(v) => updateBlock(formId, block.id, { npsMinLabel: v })} />
                <LabeledInput label="Max label (10)" value={block.npsMaxLabel ?? ''} onChange={(v) => updateBlock(formId, block.id, { npsMaxLabel: v })} />
              </div>
            )}

            {block.type === 'csat' && (
              <div className="space-y-2 px-1 py-1">
                <LabeledInput label="Min label (1)" value={block.csatMinLabel ?? ''} onChange={(v) => updateBlock(formId, block.id, { csatMinLabel: v })} />
                <LabeledInput label="Max label (5)" value={block.csatMaxLabel ?? ''} onChange={(v) => updateBlock(formId, block.id, { csatMaxLabel: v })} />
              </div>
            )}

            {block.type === 'address' && (
              <div className="space-y-1">
                <Row label="Include Apt / Unit field">
                  <Toggle
                    on={block.addressIncludeApt !== false}
                    onChange={() => updateBlock(formId, block.id, { addressIncludeApt: block.addressIncludeApt === false })}
                    label="Include Apt / Unit field"
                  />
                </Row>
                <Row label="Require country">
                  <Toggle
                    on={!!block.addressRequireCountry}
                    onChange={() => updateBlock(formId, block.id, { addressRequireCountry: !block.addressRequireCountry })}
                    label="Require country"
                  />
                </Row>
              </div>
            )}

            {block.type === 'payment' && (
              <div className="space-y-2.5 px-1 py-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-ink-muted">Provider</span>
                  <div className="inline-flex overflow-hidden rounded border border-line bg-canvas p-0.5 text-[11px] font-medium">
                    {(['stripe', 'razorpay'] as const).map((provider) => {
                      const active = (form.settings.paymentProvider ?? 'stripe') === provider
                      return (
                        <button
                          key={provider}
                          type="button"
                          onClick={() =>
                            updateSettings(formId, {
                              paymentProvider: provider,
                              ...(provider === 'razorpay' && !form.settings.paymentCurrency ? { paymentCurrency: 'inr' } : {}),
                            })
                          }
                          className={`rounded px-2 py-0.5 capitalize transition-colors ${
                            active ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {provider === 'stripe' ? 'Stripe' : 'Razorpay'}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="rounded-md border border-line bg-canvas p-2.5 text-[11px] leading-relaxed text-ink-muted">
                  Payment settings are shared across the form. Live checkout requires a server-side order endpoint.
                </div>
                <Row label="Currency">
                  <select
                    value={form.settings.paymentCurrency?.toLowerCase() || 'usd'}
                    onChange={(e) => updateSettings(formId, { paymentCurrency: e.target.value.toLowerCase() })}
                    className="ui-input px-2 py-1 text-[12px]"
                  >
                    <option value="usd">USD ($)</option>
                    <option value="inr">INR (₹)</option>
                    <option value="eur">EUR (€)</option>
                    <option value="gbp">GBP (£)</option>
                    <option value="cad">CAD ($)</option>
                    <option value="aud">AUD ($)</option>
                    <option value="jpy">JPY (¥)</option>
                    <option value="chf">CHF (Fr)</option>
                    <option value="brl">BRL (R$)</option>
                    <option value="sgd">SGD ($)</option>
                  </select>
                </Row>
                <Row label="Amount">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="10.00"
                    value={typeof form.settings.paymentAmount === 'number' ? form.settings.paymentAmount : ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value)
                      updateSettings(formId, { paymentAmount: isNaN(val) ? undefined : val })
                    }}
                    className="ui-input w-24 px-2 py-1 text-[12px] tabular-nums"
                  />
                </Row>
                <LabeledInput
                  label="Description"
                  value={form.settings.paymentDescription || ''}
                  onChange={(v) => updateSettings(formId, { paymentDescription: v })}
                />
                {(form.settings.paymentProvider ?? 'stripe') === 'razorpay' ? (
                  <LabeledInput
                    label="Razorpay Key ID"
                    value={form.settings.razorpayKeyId || ''}
                    onChange={(v) => updateSettings(formId, { razorpayKeyId: v })}
                    mono
                  />
                ) : (
                  <LabeledInput
                    label="Stripe publishable key"
                    value={form.settings.stripePublishableKey || ''}
                    onChange={(v) => updateSettings(formId, { stripePublishableKey: v })}
                    mono
                  />
                )}
              </div>
            )}

            {block.type === 'embed' && (
              <div className="space-y-2 px-1 py-1">
                <LabeledInput label="Embed URL" value={block.embedUrl ?? ''} onChange={(v) => updateBlock(formId, block.id, { embedUrl: v })} mono />
                <LabeledInput label="Caption / title" value={block.text} onChange={(v) => updateBlock(formId, block.id, { text: v })} />
              </div>
            )}

            {block.type === 'fileUpload' && (
              <Row label="Max file size (MB)">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={block.maxSizeMb ?? 10}
                  onChange={(e) => updateBlock(formId, block.id, { maxSizeMb: Math.max(1, Math.min(100, Number(e.target.value) || 10)) })}
                  className="ui-input w-16 px-2 py-1 text-[12px] tabular-nums"
                />
              </Row>
            )}

            {block.type === 'image' && (
              <div className="space-y-2.5 px-1 py-1">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-canvas px-3 py-2 text-[12px] font-medium text-ink transition-colors hover:bg-subtle">
                  <Icon name="image" className="h-4 w-4 text-ink-muted" />
                  <span>Upload image file</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const reader = new FileReader()
                      reader.onload = (ev) => {
                        const res = ev.target?.result as string
                        if (res) updateBlock(formId, block.id, { imageUrl: res })
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
                <LabeledInput
                  label="Or image URL"
                  value={block.imageUrl ?? ''}
                  onChange={(v) => updateBlock(formId, block.id, { imageUrl: v })}
                  mono
                />
                <LabeledInput label="Alt text / caption" value={block.text} onChange={(v) => updateBlock(formId, block.id, { text: v })} />
              </div>
            )}

            {block.type === 'score' && (
              <div className="space-y-2 border-t border-line pt-2.5">
                <div className={`px-1 ${SECTION_LABEL_CLS}`}>Score sources</div>
                <div className="max-h-36 space-y-1 overflow-y-auto px-1">
                  {questions
                    .filter((q) => q.id !== block.id)
                    .map((q) => (
                      <label key={q.id} className="flex cursor-pointer items-center gap-2 rounded border border-line bg-canvas px-2 py-1.5 hover:bg-subtle">
                        <input
                          type="checkbox"
                          checked={(block.scoreSourceIds ?? []).includes(q.id)}
                          onChange={(e) => {
                            const ids = new Set(block.scoreSourceIds ?? [])
                            if (e.target.checked) ids.add(q.id)
                            else ids.delete(q.id)
                            updateBlock(formId, block.id, { scoreSourceIds: Array.from(ids) })
                          }}
                          className="h-3.5 w-3.5 accent-ink"
                        />
                        <span className="truncate text-[12px] text-ink">{q.label}</span>
                      </label>
                    ))}
                </div>
                <Row label="Show live during form">
                  <Toggle
                    on={!!block.showDuringForm}
                    onChange={() => updateBlock(formId, block.id, { showDuringForm: !block.showDuringForm })}
                    label="Show live during form"
                  />
                </Row>
              </div>
            )}

            {canHaveLogic(block) && (
              <div className="space-y-2 border-t border-line pt-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className={SECTION_LABEL_CLS}>
                    Visibility logic {block.showIf && block.showIf.length > 0 ? `(${block.showIf.length})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const rules = [...(block.showIf ?? [])]
                      const first = questions[0]
                      if (!first) return
                      const tb = form.blocks.find((b) => b.id === first.id)
                      const firstVal = tb ? (answerOptionsFor(tb)[0] ?? '') : ''
                      rules.push({ fieldId: first.id, op: 'equals', value: firstVal })
                      updateBlock(formId, block.id, { showIf: rules })
                    }}
                    className="rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink hover:border-line-strong"
                  >
                    + Condition
                  </button>
                </div>
                {block.showIf && block.showIf.length > 0 ? (
                  <div className="space-y-1.5 px-1">
                    {block.showIf.map((cond, i) => {
                      const target = form.blocks.find((b) => b.id === cond.fieldId)
                      const labels = target ? answerOptionsFor(target) : []
                      return (
                        <div key={i} className="space-y-1 rounded border border-line bg-canvas p-2">
                          <div className="flex items-center gap-1">
                            <select
                              value={cond.fieldId}
                              onChange={(e) => {
                                const rules = [...(block.showIf ?? [])]
                                const tb = form.blocks.find((b) => b.id === e.target.value)
                                rules[i] = { ...rules[i], fieldId: e.target.value, value: tb ? (answerOptionsFor(tb)[0] ?? '') : '' }
                                updateBlock(formId, block.id, { showIf: rules })
                              }}
                              className="ui-input min-w-0 flex-1 truncate px-1.5 py-1 text-[11px]"
                              title={getQuestionLabel(target ?? block)}
                            >
                              <option value="">Question…</option>
                              {questions.map((q) => (
                                <option key={q.id} value={q.id}>
                                  {q.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const rules = (block.showIf ?? []).filter((_, j) => j !== i)
                                updateBlock(formId, block.id, { showIf: rules })
                              }}
                              aria-label="Remove condition"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-subtle hover:text-danger"
                            >
                              ×
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <select
                              value={cond.op}
                              onChange={(e) => {
                                const rules = [...(block.showIf ?? [])]
                                rules[i] = { ...rules[i], op: e.target.value as 'equals' | 'notEquals' | 'contains' | 'notContains' | 'greaterThan' | 'lessThan' }
                                updateBlock(formId, block.id, { showIf: rules })
                              }}
                              className="ui-input px-1.5 py-1 text-[11px]"
                            >
                              <option value="equals">is</option>
                              <option value="notEquals">is not</option>
                              <option value="contains">contains</option>
                              <option value="notContains">not contains</option>
                              <option value="greaterThan">&gt;</option>
                              <option value="lessThan">&lt;</option>
                            </select>
                            {labels.length > 0 ? (
                              <select
                                value={cond.value}
                                onChange={(e) => {
                                  const rules = [...(block.showIf ?? [])]
                                  rules[i] = { ...rules[i], value: e.target.value }
                                  updateBlock(formId, block.id, { showIf: rules })
                                }}
                                className="ui-input min-w-0 flex-1 truncate px-1.5 py-1 text-[11px]"
                              >
                                {labels.map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                value={cond.value}
                                onChange={(e) => {
                                  const rules = [...(block.showIf ?? [])]
                                  rules[i] = { ...rules[i], value: e.target.value }
                                  updateBlock(formId, block.id, { showIf: rules })
                                }}
                                placeholder="Value…"
                                className="ui-input min-w-0 flex-1 px-1.5 py-1 text-[11px]"
                              />
                            )}
                          </div>
                        </div>
                      )
                    })}
                    <button
                      type="button"
                      onClick={() => updateBlock(formId, block.id, { showIf: [] })}
                      className="text-[11px] font-medium text-danger hover:underline"
                    >
                      Clear all conditions
                    </button>
                  </div>
                ) : (
                  <p className="px-1 text-[11px] text-ink-subtle">Always visible.</p>
                )}
              </div>
            )}

            {(block.type === 'pageBreak' || isAnswerBlock(block.type)) && (
              <div className="space-y-2 border-t border-line pt-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className={SECTION_LABEL_CLS}>
                    Page jumps {block.jumpRules && block.jumpRules.length > 0 ? `(${block.jumpRules.length})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const rules = [...(block.jumpRules ?? [])]
                      const first = questions[0]
                      if (!first) return
                      const tb = form.blocks.find((b) => b.id === first.id)
                      const firstVal = tb ? (answerOptionsFor(tb)[0] ?? '') : ''
                      rules.push({
                        id: Math.random().toString(36).slice(2),
                        fieldId: first.id,
                        op: 'equals',
                        value: firstVal,
                        targetPage: 'submit',
                      })
                      updateBlock(formId, block.id, { jumpRules: rules })
                    }}
                    className="rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink hover:border-line-strong"
                  >
                    + Jump
                  </button>
                </div>
                {block.jumpRules && block.jumpRules.length > 0 ? (
                  <div className="space-y-1.5 px-1">
                    {block.jumpRules.map((rule, i) => {
                      const targetBlock = form.blocks.find((b) => b.id === rule.fieldId)
                      const labels = targetBlock ? answerOptionsFor(targetBlock) : []
                      return (
                        <div key={rule.id || i} className="space-y-1.5 rounded border border-line bg-canvas p-2">
                          <div className="flex items-center gap-1">
                            <select
                              value={rule.fieldId}
                              onChange={(e) => {
                                const rules = [...(block.jumpRules ?? [])]
                                const tb = form.blocks.find((b) => b.id === e.target.value)
                                rules[i] = { ...rules[i], fieldId: e.target.value, value: tb ? (answerOptionsFor(tb)[0] ?? '') : '' }
                                updateBlock(formId, block.id, { jumpRules: rules })
                              }}
                              className="ui-input min-w-0 flex-1 truncate px-1.5 py-1 text-[11px]"
                            >
                              {questions.map((q) => (
                                <option key={q.id} value={q.id}>
                                  {q.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const rules = (block.jumpRules ?? []).filter((_, j) => j !== i)
                                updateBlock(formId, block.id, { jumpRules: rules })
                              }}
                              aria-label="Remove jump rule"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-subtle hover:text-danger"
                            >
                              ×
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <select
                              value={rule.op}
                              onChange={(e) => {
                                const rules = [...(block.jumpRules ?? [])]
                                rules[i] = { ...rules[i], op: e.target.value as any }
                                updateBlock(formId, block.id, { jumpRules: rules })
                              }}
                              className="ui-input px-1.5 py-1 text-[11px]"
                            >
                              <option value="equals">is</option>
                              <option value="notEquals">is not</option>
                              <option value="contains">contains</option>
                              <option value="notContains">not contains</option>
                              <option value="greaterThan">&gt;</option>
                              <option value="lessThan">&lt;</option>
                            </select>
                            {labels.length > 0 ? (
                              <select
                                value={rule.value}
                                onChange={(e) => {
                                  const rules = [...(block.jumpRules ?? [])]
                                  rules[i] = { ...rules[i], value: e.target.value }
                                  updateBlock(formId, block.id, { jumpRules: rules })
                                }}
                                className="ui-input min-w-0 flex-1 truncate px-1.5 py-1 text-[11px]"
                              >
                                {labels.map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                value={rule.value}
                                onChange={(e) => {
                                  const rules = [...(block.jumpRules ?? [])]
                                  rules[i] = { ...rules[i], value: e.target.value }
                                  updateBlock(formId, block.id, { jumpRules: rules })
                                }}
                                placeholder="Value…"
                                className="ui-input min-w-0 flex-1 px-1.5 py-1 text-[11px]"
                              />
                            )}
                          </div>
                          <div className="flex items-center gap-2 border-t border-line pt-1.5">
                            <span className="text-[11px] text-ink-subtle">Go to</span>
                            <select
                              value={rule.targetPage === 'submit' ? 'submit' : String(rule.targetPage)}
                              onChange={(e) => {
                                const rules = [...(block.jumpRules ?? [])]
                                const val = e.target.value === 'submit' ? 'submit' : Number(e.target.value)
                                rules[i] = { ...rules[i], targetPage: val }
                                updateBlock(formId, block.id, { jumpRules: rules })
                              }}
                              className="ui-input flex-1 px-2 py-1 text-[11px] font-medium"
                            >
                              {getFormPageLabels(form).map((p) => (
                                <option key={p.pageIndex} value={p.pageIndex}>
                                  {p.label}
                                </option>
                              ))}
                              <option value="submit">Submit form</option>
                            </select>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="px-1 text-[11px] text-ink-subtle">No jump rules configured.</p>
                )}
              </div>
            )}

            <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-line pt-3">
              <ActionBtn disabled={index === 0} onClick={() => moveBlock(form.id, index, index - 1)}>
                ↑ Move up
              </ActionBtn>
              <ActionBtn disabled={index === count - 1} onClick={() => moveBlock(form.id, index, index + 1)}>
                ↓ Move down
              </ActionBtn>
              <ActionBtn onClick={() => duplicateBlock(form.id, block.id)}>Duplicate</ActionBtn>
              {block.colId && (
                <ActionBtn onClick={() => updateBlock(form.id, block.id, { colId: undefined, colWidth: undefined })}>
                  Unstack
                </ActionBtn>
              )}
              <ActionBtn danger onClick={() => removeBlock(form.id, block.id)}>
                Delete
              </ActionBtn>
            </div>
          </div>
        )}

        {tab === 'style' && (
          <div className="space-y-4 px-1">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink">Font override</label>
              <select
                value={block.font || ''}
                onChange={(e) => updateBlock(formId, block.id, { font: e.target.value ? (e.target.value as any) : undefined })}
                className={SELECT_CLS}
              >
                <option value="">Form default ({form.settings.theme.font})</option>
                <option value="system">Modern (Inter)</option>
                <option value="playful">Grotesk (Space Grotesk)</option>
                <option value="serif">Editorial (Fraunces)</option>
                <option value="classic">Classic serif</option>
                <option value="rounded">Rounded</option>
                <option value="geometric">Geometric</option>
                <option value="typewriter">Monospace</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink">Alignment</label>
              <div className="grid grid-cols-3 gap-1">
                {(['left', 'center', 'right'] as const).map((align) => {
                  const active = block.textAlign === align || (!block.textAlign && align === 'left')
                  return (
                    <button
                      key={align}
                      type="button"
                      onClick={() => updateBlock(formId, block.id, { textAlign: block.textAlign === align ? undefined : align })}
                      className={`rounded-md border py-1.5 text-[12px] font-medium capitalize transition-colors ${
                        active ? 'border-ink bg-subtle text-ink' : 'border-line bg-surface text-ink-muted hover:text-ink'
                      }`}
                    >
                      {align}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink">Background</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { name: 'None', color: '' },
                  { name: 'White', color: '#ffffff' },
                  { name: 'Paper', color: '#faf9f5' },
                  { name: 'Marker', color: '#fef6d1' },
                  { name: 'Mint', color: '#eef7f4' },
                  { name: 'Slate', color: '#f1f4f9' },
                  { name: 'Blush', color: '#fdf2f4' },
                  { name: 'Charcoal', color: '#18191d' },
                ].map((c) => {
                  const active = block.bgColor === c.color || (!block.bgColor && !c.color)
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => updateBlock(formId, block.id, { bgColor: c.color || undefined })}
                      style={{ backgroundColor: c.color || 'transparent' }}
                      className={`h-7 w-7 rounded border transition-colors ${active ? 'border-ink ring-1 ring-ink' : 'border-line-strong'}`}
                      title={c.name}
                      aria-label={`Background ${c.name}`}
                    >
                      {!c.color && <span className="text-[11px] text-ink-subtle">×</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-ink">Text color</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { name: 'Default', color: '' },
                  { name: 'Ink', color: '#171614' },
                  { name: 'Muted', color: '#5f5b53' },
                  { name: 'Blue', color: '#1e40af' },
                  { name: 'Forest', color: '#0f766e' },
                  { name: 'Crimson', color: '#be123c' },
                  { name: 'White', color: '#f3f2ef' },
                ].map((c) => {
                  const active = block.textColor === c.color || (!block.textColor && !c.color)
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => updateBlock(formId, block.id, { textColor: c.color || undefined })}
                      style={{ backgroundColor: c.color || 'transparent' }}
                      className={`h-7 w-7 rounded border transition-colors ${active ? 'border-ink ring-1 ring-ink' : 'border-line-strong'}`}
                      title={c.name}
                      aria-label={`Text color ${c.name}`}
                    >
                      {!c.color && <span className="text-[11px] text-ink-subtle">×</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <Row label="Card outline">
                <Toggle
                  on={!!block.cardBorder}
                  onChange={() => updateBlock(formId, block.id, { cardBorder: !block.cardBorder })}
                  label="Card outline"
                />
              </Row>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1.5">
      <div>
        <div className="text-[13px] font-medium text-ink">{label}</div>
        {hint && <div className="text-[11px] text-ink-subtle">{hint}</div>}
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  )
}

function LabeledInput({
  label,
  value,
  onChange,
  mono,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  mono?: boolean
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium text-ink-muted">{label}</label>
      <input
        value={value}
        spellCheck={mono ? false : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`ui-input w-full px-2.5 py-1.5 text-[12px] ${mono ? 'font-mono' : ''}`}
      />
    </div>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors ${
        on ? 'bg-ink' : 'bg-line-strong'
      }`}
      role="switch"
      aria-checked={on}
      aria-label={label}
    >
      <span
        className={`pointer-events-none block h-4 w-4 rounded-full bg-canvas shadow-sm transition-transform ${
          on ? 'translate-x-[16px]' : 'translate-x-[1px]'
        }`}
      />
    </button>
  )
}

function ActionBtn({
  children,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
        disabled
          ? 'cursor-not-allowed border-line bg-canvas text-ink-subtle opacity-50'
          : danger
          ? 'border-danger/30 bg-danger/10 text-danger hover:bg-danger/15'
          : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle'
      }`}
    >
      {children}
    </button>
  )
}
