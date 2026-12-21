import { useEffect, useMemo, useRef, useState } from 'react'
import { GROUPS, Icon, searchBlocks } from '../../blockCatalog'
import type { BlockType } from '../../types'

export function SlashMenu({
  query,
  onSelect,
  onClose,
  anchorRect,
}: {
  query: string
  onSelect: (type: BlockType) => void
  onClose: () => void
  anchorRect: DOMRect | null
}) {
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLButtonElement>(null)

  const results = useMemo(() => searchBlocks(query), [query])
  const orderedItems = useMemo(() => {
    return GROUPS.flatMap((group) => results.filter((b) => b.group === group))
  }, [results])

  const [selectedIndex, setSelectedIndex] = useState(0)

  useEffect(() => {
    setSelectedIndex(0)
    if (listRef.current) {
      listRef.current.scrollTop = 0
    }
  }, [query])

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  useEffect(() => {
    function onMouse(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onMouse)
    return () => document.removeEventListener('mousedown', onMouse)
  }, [onClose])

  useEffect(() => {
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (orderedItems.length === 0) {
        if (e.key === 'Escape') {
          e.preventDefault()
          onClose()
        }
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        e.stopPropagation()
        setSelectedIndex((prev) => (prev < orderedItems.length - 1 ? prev + 1 : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        e.stopPropagation()
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : orderedItems.length - 1))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        const target = orderedItems[selectedIndex]
        if (target) onSelect(target.type)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [orderedItems, selectedIndex, onSelect, onClose])

  const width = Math.min(340, window.innerWidth - 24)
  const top = anchorRect ? Math.min(anchorRect.bottom + 6, Math.max(12, window.innerHeight - 360)) : 120
  const left = anchorRect ? Math.max(12, Math.min(anchorRect.left, window.innerWidth - width - 12)) : 12

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label="Insert block"
      className="animate-pop fixed z-50 overflow-hidden rounded-lg border border-line bg-surface shadow-pop"
      style={{ top, left, width }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center justify-between border-b border-line bg-canvas px-3 py-2">
        <div className="flex min-w-0 items-center gap-2 text-xs text-ink-muted">
          <kbd className="ui-kbd">/</kbd>
          <span className="truncate font-medium text-ink">
            {query ? `Filter: ${query}` : 'Insert block'}
          </span>
        </div>
        <div className="hidden shrink-0 items-center gap-1 text-[11px] text-ink-subtle sm:flex">
          <kbd className="ui-kbd">↑↓</kbd>
          <kbd className="ui-kbd">↵</kbd>
        </div>
      </div>

      <div ref={listRef} className="max-h-[300px] overflow-y-auto overscroll-contain p-1.5">
        {orderedItems.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-ink-subtle">
            No blocks match “{query}”.
          </div>
        )}
        {GROUPS.map((group) => {
          const items = orderedItems.filter((b) => b.group === group)
          if (items.length === 0) return null
          return (
            <div key={group} className="mb-1.5 last:mb-0">
              <div className="px-2 pb-1 pt-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
                {group}
              </div>
              <div className="space-y-0.5">
                {items.map((b) => {
                  const itemIndex = orderedItems.findIndex((it) => it.type === b.type)
                  const isSelected = itemIndex === selectedIndex

                  return (
                    <button
                      key={b.type}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      ref={isSelected ? activeRef : undefined}
                      onClick={() => onSelect(b.type)}
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={`flex w-full items-center gap-2.5 rounded-md border-l-2 px-2 py-1.5 text-left transition-colors ${
                        isSelected
                          ? 'border-mark bg-subtle text-ink'
                          : 'border-transparent text-ink hover:bg-subtle/60'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-surface text-ink-muted">
                        <Icon name={b.type} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium leading-tight text-ink">{b.label}</span>
                        <span className="block truncate text-[11px] text-ink-subtle">{b.hint}</span>
                      </span>
                      {b.shortcut && (
                        <code className="shrink-0 font-mono text-[10px] text-ink-subtle">
                          {b.shortcut.trim()}
                        </code>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
