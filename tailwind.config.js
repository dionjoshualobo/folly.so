/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'selector',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
        grotesk: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
        classic: ['Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Georgia', 'serif'],
        rounded: ['SF Pro Rounded', 'Segoe UI Variable Display', 'Segoe UI', 'system-ui', 'sans-serif'],
        geometric: ['Futura', 'Century Gothic', 'Avenir Next', 'Trebuchet MS', 'sans-serif'],
        typewriter: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        line: 'var(--border)',
        'line-strong': 'var(--border-strong)',
        ink: 'var(--text-primary)',
        'ink-muted': 'var(--text-muted)',
        'ink-subtle': 'var(--text-subtle)',
        mark: 'var(--accent-mark)',
        'mark-wash': 'var(--accent-mark-wash)',
        danger: 'var(--danger)',
        success: 'var(--success)',
        brand: {
          50: '#fff1f2',
          100: '#ffe4e6',
          200: '#fecdd3',
          300: '#fda4af',
          400: '#fb7185',
          500: '#e11d48',
          600: '#be123c',
          700: '#9f1239',
        },
      },
      boxShadow: {
        card: 'none',
        pop: '0 8px 24px rgba(23, 22, 20, 0.08), 0 1px 2px rgba(23, 22, 20, 0.04)',
      },
    },
  },
  plugins: [],
}
