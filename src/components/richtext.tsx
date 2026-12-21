import { Fragment, type ReactNode } from 'react'
export { markdownToHtml, htmlToMarkdown } from '../lib/richtext.ts'

export function RichText({ text }: { text: string }) {
  if (!text) return null

  const regex = /(\[[^\]]+\]\([^)]+\)|<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>|\*\*[^*]+\*\*|<b\b[^>]*>[\s\S]*?<\/b>|<strong\b[^>]*>[\s\S]*?<\/strong>|~~[^~]+~~|<s\b[^>]*>[\s\S]*?<\/s>|<del\b[^>]*>[\s\S]*?<\/del>|<strike\b[^>]*>[\s\S]*?<\/strike>|`[^`]+`|<code\b[^>]*>[\s\S]*?<\/code>|<u\b[^>]*>[\s\S]*?<\/u>|__[^_]+__|==[^=]+==|<mark\b[^>]*>[\s\S]*?<\/mark>|\*[^*]+\*|<i\b[^>]*>[\s\S]*?<\/i>|<em\b[^>]*>[\s\S]*?<\/em>)/gi
  const parts: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  let key = 0

  const getInner = (str: string) => {
    const start = str.indexOf('>')
    const end = str.lastIndexOf('<')
    if (start !== -1 && end !== -1 && end > start) {
      return str.slice(start + 1, end)
    }
    return str
  }

  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(<Fragment key={key++}>{text.slice(last, m.index)}</Fragment>)
    }
    const token = m[0]
    const lower = token.toLowerCase()

    if (token.startsWith('[') && token.includes('](')) {
      const closeBracket = token.indexOf('](')
      const label = token.slice(1, closeBracket)
      const url = token.slice(closeBracket + 2, -1)
      parts.push(
        <a
          key={key++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="font-medium underline decoration-line-strong underline-offset-2 transition-colors hover:decoration-ink"
        >
          {label}
        </a>,
      )
    } else if (lower.startsWith('<a') && lower.endsWith('</a>')) {
      const hrefMatch = token.match(/href=["']([^"']*)["']/i)
      const url = hrefMatch ? hrefMatch[1] : '#'
      const label = getInner(token) || url
      parts.push(
        <a
          key={key++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="font-medium underline decoration-line-strong underline-offset-2 transition-colors hover:decoration-ink"
        >
          {label}
        </a>,
      )
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-current">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if ((lower.startsWith('<b') && lower.endsWith('</b>')) || (lower.startsWith('<strong') && lower.endsWith('</strong>'))) {
      parts.push(
        <strong key={key++} className="font-semibold text-current">
          {getInner(token)}
        </strong>,
      )
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      parts.push(
        <span key={key++} className="line-through opacity-70">
          {token.slice(2, -2)}
        </span>,
      )
    } else if (lower.startsWith('<s') || lower.startsWith('<del') || lower.startsWith('<strike')) {
      parts.push(
        <span key={key++} className="line-through opacity-70">
          {getInner(token)}
        </span>,
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-ink">
          {token.slice(1, -1)}
        </code>,
      )
    } else if (lower.startsWith('<code') && lower.endsWith('</code>')) {
      parts.push(
        <code key={key++} className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-ink">
          {getInner(token)}
        </code>,
      )
    } else if (lower.startsWith('<u') && lower.endsWith('</u>')) {
      parts.push(
        <u key={key++} className="underline underline-offset-2">
          {getInner(token)}
        </u>,
      )
    } else if (token.startsWith('__') && token.endsWith('__')) {
      parts.push(
        <u key={key++} className="underline underline-offset-2">
          {token.slice(2, -2)}
        </u>,
      )
    } else if (lower.startsWith('<mark') && lower.endsWith('</mark>')) {
      parts.push(
        <mark key={key++} className="rounded-[3px] bg-mark px-1 text-[#171614]">
          {getInner(token)}
        </mark>,
      )
    } else if (token.startsWith('==') && token.endsWith('==')) {
      parts.push(
        <mark key={key++} className="rounded-[3px] bg-mark px-1 text-[#171614]">
          {token.slice(2, -2)}
        </mark>,
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>,
      )
    } else if ((lower.startsWith('<i') && lower.endsWith('</i>')) || (lower.startsWith('<em') && lower.endsWith('</em>'))) {
      parts.push(
        <em key={key++} className="italic">
          {getInner(token)}
        </em>,
      )
    }
    last = m.index + token.length
  }

  if (last < text.length) {
    parts.push(<Fragment key={key++}>{text.slice(last)}</Fragment>)
  }

  return <>{parts}</>
}
