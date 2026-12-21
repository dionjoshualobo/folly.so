import { Link } from 'react-router-dom'
import type { FormTheme } from '../types'

export function LogoMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[5px] border border-[#171614] bg-[#f4d03f] font-mono text-[11px] font-semibold tracking-tight text-[#171614] ${className}`}
      aria-hidden="true"
    >
      f/
    </span>
  )
}

export function Logo({
  to = '/',
  dark = false,
  className = '',
}: {
  to?: string
  dark?: boolean
  className?: string
}) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2 rounded-md ${className}`}>
      <LogoMark />
      <span
        className={`text-[17px] font-semibold tracking-tight ${dark ? 'text-[#f3f2ef]' : 'text-[#171614]'}`}
      >
        folly<span className={dark ? 'text-[#a1a09a]' : 'text-[#76726a]'}>.so</span>
      </span>
    </Link>
  )
}

export function NeoWindowHeader({
  title,
  subtitle,
  actions,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  bgColor?: string
  textColor?: string
}) {
  return (
    <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 text-sm text-ink">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate font-semibold">{title}</span>
        {subtitle && <span className="hidden truncate text-xs text-ink-muted sm:inline">{subtitle}</span>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

export function themeFont(font: FormTheme['font']): string {
  if (font === 'serif') return "'Fraunces', Georgia, 'Times New Roman', serif"
  if (font === 'playful') return "'Space Grotesk', 'Inter', system-ui, sans-serif"
  if (font === 'classic') return "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif"
  if (font === 'rounded') return "'SF Pro Rounded', 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif"
  if (font === 'geometric') return "Futura, 'Century Gothic', 'Avenir Next', 'Trebuchet MS', sans-serif"
  if (font === 'typewriter') return "'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace"
  if (font === 'custom') return '"CustomFont", system-ui, -apple-system, sans-serif'
  return "'Inter', system-ui, -apple-system, sans-serif"
}
