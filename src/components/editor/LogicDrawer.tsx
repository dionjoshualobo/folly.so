import type { Form } from '../../types'
import { getQuestionLabel, questionOptions } from '../../lib/logic'

const OP_LABEL: Record<string, string> = {
  equals: 'is',
  notEquals: 'is not',
  contains: 'contains',
  notContains: 'does not contain',
  greaterThan: '>',
  lessThan: '<',
}

export function LogicDrawer({
  form,
  onClose,
  onOpenSettings,
}: {
  form: Form
  onClose: () => void
  onOpenSettings: (blockId: string) => void
}) {
  const questions = questionOptions(form)
  const logicBlocks = form.blocks.filter((b) => b.showIf && b.showIf.length > 0)
  const jumpBlocks = form.blocks.filter((b) => b.jumpRules && b.jumpRules.length > 0)
  const totalRules = logicBlocks.length + jumpBlocks.length

  return (
    <div className="animate-fade fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Logic rules"
        className="animate-pop absolute right-0 top-0 flex h-full w-full max-w-[400px] flex-col border-l border-line bg-surface shadow-pop"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">Logic rules</h2>
            {totalRules > 0 && (
              <span className="rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ink-muted">
                {totalRules}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close logic drawer"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
          {totalRules === 0 ? (
            <div className="rounded-md border border-dashed border-line-strong bg-canvas px-4 py-10 text-center">
              <p className="text-sm font-medium text-ink">No logic rules yet</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Open any block’s settings gear to add show/hide conditions or page jumps.
              </p>
            </div>
          ) : (
            <>
              {logicBlocks.length > 0 && (
                <div>
                  <h3 className="mb-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                    Visibility ({logicBlocks.length})
                  </h3>
                  <div className="space-y-2.5">
                    {logicBlocks.map((block) => (
                      <div key={block.id} className="rounded-md border border-line bg-canvas p-3.5">
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <div className="min-w-0 text-[13px] font-medium text-ink">
                            {getQuestionLabel(block)}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose()
                              onOpenSettings(block.id)
                            }}
                            className="shrink-0 rounded border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {block.showIf?.map((cond, i) => {
                            const target = questions.find((q) => q.id === cond.fieldId)
                            const missingTarget = !cond.fieldId || !target
                            return (
                              <div
                                key={i}
                                className="flex flex-wrap items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1.5 text-[12px]"
                              >
                                <span className="text-ink-subtle">Show if</span>
                                <span className={missingTarget ? 'italic text-danger' : 'font-medium text-ink'}>
                                  {missingTarget ? 'Unset question' : target.label}
                                </span>
                                <span className="text-ink-muted">{OP_LABEL[cond.op] ?? cond.op}</span>
                                <code className="rounded bg-mark-wash px-1.5 py-0.5 font-mono text-[11px] text-[#171614]">
                                  {cond.value || '""'}
                                </code>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {jumpBlocks.length > 0 && (
                <div>
                  <h3 className="mb-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                    Page jumps ({jumpBlocks.length})
                  </h3>
                  <div className="space-y-2.5">
                    {jumpBlocks.map((block) => (
                      <div key={block.id} className="rounded-md border border-line bg-canvas p-3.5">
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <div className="min-w-0 text-[13px] font-medium text-ink">
                            {block.type === 'pageBreak' ? 'Page break' : getQuestionLabel(block)}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose()
                              onOpenSettings(block.id)
                            }}
                            className="shrink-0 rounded border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {block.jumpRules?.map((rule, i) => {
                            const target = questions.find((q) => q.id === rule.fieldId)
                            const destLabel = rule.targetPage === 'submit' ? 'Submit form' : `Page ${Number(rule.targetPage) + 1}`
                            return (
                              <div key={i} className="space-y-1 rounded border border-line bg-surface px-2.5 py-2 text-[12px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-ink-subtle">If</span>
                                  <span className={!target ? 'italic text-danger' : 'font-medium text-ink'}>
                                    {target?.label ?? 'Unset question'}
                                  </span>
                                  <span className="text-ink-muted">{OP_LABEL[rule.op] ?? rule.op}</span>
                                  <code className="rounded bg-mark-wash px-1.5 py-0.5 font-mono text-[11px] text-[#171614]">
                                    {rule.value || '""'}
                                  </code>
                                </div>
                                <div className="text-[11px] text-ink-muted">
                                  Jump to <span className="font-medium text-ink">{destLabel}</span>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
