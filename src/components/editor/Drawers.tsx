import { useEffect, useMemo, useState } from 'react'
import type { Form, FormTheme } from '../../types'
import { useForms } from '../../store'
import { Icon } from '../../blockCatalog'
import { themeFont } from '../ui'

const PRESETS: Array<{ name: string; theme: FormTheme }> = [
  { name: 'Clean', theme: { background: '#ffffff', button: '#171614', buttonText: '#faf9f5', font: 'system', darkMode: false } },
  { name: 'Midnight', theme: { background: '#111214', button: '#f3f2ef', buttonText: '#111214', font: 'system', darkMode: true } },
  { name: 'Paper', theme: { background: '#faf6ef', button: '#1f4d3d', buttonText: '#ffffff', font: 'serif', darkMode: false } },
  { name: 'Blush', theme: { background: '#fdf5f6', button: '#be123c', buttonText: '#ffffff', font: 'system', darkMode: false } },
  { name: 'Mint', theme: { background: '#f2f8f5', button: '#171614', buttonText: '#ffffff', font: 'system', darkMode: false } },
  { name: 'Slate', theme: { background: '#f1f4f9', button: '#1e3a8a', buttonText: '#ffffff', font: 'system', darkMode: false } },
]

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-line bg-surface px-3 py-2 transition-colors hover:border-line-strong">
      <span className="text-[13px] font-medium text-ink">{label}</span>
      <span className="flex items-center gap-2.5">
        <span className="font-mono text-[12px] text-ink-muted">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-8 cursor-pointer rounded border border-line bg-transparent p-0"
        />
      </span>
    </label>
  )
}

export function ThemeDrawer({ form, onClose }: { form: Form; onClose: () => void }) {
  const updateTheme = useForms((s) => s.updateTheme)
  const updateSettings = useForms((s) => s.updateSettings)
  const [tab, setTab] = useState<'theme' | 'form' | 'css' | 'integrations' | 'limits'>('theme')
  const [webhookTesting, setWebhookTesting] = useState(false)
  const [webhookResult, setWebhookResult] = useState<'ok' | 'err' | null>(null)
  const t = form.settings.theme

  useEffect(() => {
    const tabs = ['theme', 'form', 'css', 'integrations', 'limits'] as const
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const idx = Number(e.key) - 1
        if (idx >= 0 && idx < tabs.length) {
          e.preventDefault()
          setTab(tabs[idx])
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const preview = useMemo(
    () => (
      <div
        className="overflow-hidden rounded-md border border-line p-4"
        style={{ background: t.background, fontFamily: themeFont(t.font) }}
      >
        <div style={{ color: t.darkMode ? '#f3f2ef' : '#171614' }}>
          <div className="text-[15px] font-semibold">Sample question?</div>
          <div
            className="mt-2 h-2 w-2/3 rounded"
            style={{ background: t.darkMode ? 'rgba(255,255,255,0.16)' : 'rgba(23,22,20,0.10)' }}
          />
          <div
            className="mt-1.5 h-2 w-1/2 rounded"
            style={{ background: t.darkMode ? 'rgba(255,255,255,0.16)' : 'rgba(23,22,20,0.10)' }}
          />
          <div className="mt-4 flex justify-end">
            <span
              className="rounded-md px-3.5 py-1.5 text-[12px] font-medium"
              style={{ background: t.button, color: t.buttonText }}
            >
              Submit
            </span>
          </div>
        </div>
      </div>
    ),
    [t],
  )

  const fieldCls = 'ui-input w-full px-3 py-2 text-[13px]'
  const labelCls = 'mb-1.5 block text-[12px] font-medium text-ink'
  const sectionLabelCls = 'mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-subtle'

  return (
    <div className="animate-fade fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Theme and form settings"
        className="animate-pop absolute right-0 top-0 flex h-full w-full max-w-[400px] flex-col border-l border-line bg-surface shadow-pop"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Design & settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings drawer"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex gap-1 border-b border-line bg-canvas px-3 py-2 overflow-x-auto">
          {(
            [
              { k: 'theme', label: 'Theme' },
              { k: 'form', label: 'Settings' },
              { k: 'css', label: 'CSS' },
              { k: 'integrations', label: 'Integrations' },
              { k: 'limits', label: 'Limits' },
            ] as const
          ).map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => setTab(item.k)}
              className={`shrink-0 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                tab === item.k
                  ? 'bg-ink text-canvas'
                  : 'text-ink-muted hover:bg-subtle hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          {tab === 'theme' && (
            <div className="space-y-6">
              {preview}

              <div>
                <div className={sectionLabelCls}>Presets</div>
                <div className="grid grid-cols-3 gap-2">
                  {PRESETS.map((p) => {
                    const active =
                      t.background === p.theme.background &&
                      t.button === p.theme.button &&
                      t.darkMode === p.theme.darkMode
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          const { font: _presetFont, ...restTheme } = p.theme
                          updateTheme(form.id, {
                            ...restTheme,
                            font: t.font,
                            customFontBase64: t.customFontBase64,
                            customFontName: t.customFontName,
                          })
                        }}
                        className={`overflow-hidden rounded-md border text-center transition-colors ${
                          active ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-line-strong'
                        }`}
                      >
                        <span className="flex h-9 w-full items-center justify-center" style={{ background: p.theme.background }}>
                          <span className="h-2.5 w-8 rounded-sm" style={{ background: p.theme.button }} />
                        </span>
                        <span className="block border-t border-line bg-surface py-1.5 text-[12px] font-medium text-ink">
                          {p.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className={sectionLabelCls}>Colors</div>
                <ColorField label="Background" value={t.background} onChange={(v) => updateTheme(form.id, { background: v })} />
                <ColorField label="Button" value={t.button} onChange={(v) => updateTheme(form.id, { button: v })} />
                <ColorField label="Button text" value={t.buttonText} onChange={(v) => updateTheme(form.id, { buttonText: v })} />
              </div>

              <div>
                <div className={sectionLabelCls}>Typography</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { k: 'system', label: 'Modern (Inter)', cls: 'font-sans' },
                      { k: 'serif', label: 'Editorial (Fraunces)', cls: 'font-serif' },
                      { k: 'playful', label: 'Grotesk', cls: 'font-grotesk' },
                      { k: 'classic', label: 'Classic serif', cls: 'font-classic' },
                      { k: 'rounded', label: 'Rounded', cls: 'font-rounded' },
                      { k: 'geometric', label: 'Geometric', cls: 'font-geometric' },
                      { k: 'typewriter', label: 'Monospace', cls: 'font-mono' },
                      { k: 'custom', label: 'Custom font', cls: 'font-sans' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => updateTheme(form.id, { font: f.k })}
                      className={`truncate rounded-md border px-2.5 py-2 text-left text-[12px] font-medium transition-colors ${f.cls} ${
                        t.font === f.k
                          ? 'border-ink bg-subtle text-ink'
                          : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {t.font === 'custom' && (
                  <div className="mt-3 rounded-md border border-line bg-canvas p-3.5">
                    <div className="mb-1 text-[12px] font-medium text-ink">Upload font file</div>
                    <p className="mb-2.5 text-[11px] text-ink-muted">
                      TTF, OTF, WOFF, or WOFF2 applied to all questions and text.
                    </p>
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        const reader = new FileReader()
                        reader.onload = () => {
                          updateTheme(form.id, {
                            font: 'custom',
                            customFontBase64: reader.result as string,
                            customFontName: file.name,
                          })
                        }
                        reader.readAsDataURL(file)
                      }}
                      className="w-full text-[12px] text-ink-muted file:mr-2 file:cursor-pointer file:rounded file:border file:border-line file:bg-surface file:px-2.5 file:py-1 file:text-[11px] file:font-medium file:text-ink hover:file:bg-subtle"
                    />
                    {t.customFontBase64 && (
                      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-[11px]">
                        <span className="truncate font-medium text-success">Active: {t.customFontName || 'custom font'}</span>
                        <button
                          type="button"
                          onClick={() => updateTheme(form.id, { customFontBase64: undefined, customFontName: undefined, font: 'system' })}
                          className="shrink-0 font-medium text-danger hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-line pt-5">
                <div className={sectionLabelCls}>Header media</div>
                <div>
                  <label className={labelCls}>Logo URL</label>
                  <input
                    type="url"
                    spellCheck={false}
                    placeholder="https://example.com/logo.png"
                    value={form.settings.logoUrl ?? ''}
                    onChange={(e) => updateSettings(form.id, { logoUrl: e.target.value })}
                    className={`${fieldCls} font-mono text-[12px]`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Cover image URL</label>
                  <input
                    type="url"
                    spellCheck={false}
                    placeholder="https://example.com/cover.jpg"
                    value={form.settings.coverImageUrl ?? ''}
                    onChange={(e) => updateSettings(form.id, { coverImageUrl: e.target.value })}
                    className={`${fieldCls} font-mono text-[12px]`}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'form' && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Thank-you message</label>
                <textarea
                  rows={3}
                  value={form.settings.thankYouMessage}
                  onChange={(e) => updateSettings(form.id, { thankYouMessage: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>Redirect URL after submit</label>
                <input
                  type="url"
                  spellCheck={false}
                  placeholder="https://example.com/thanks"
                  value={form.settings.thankYouRedirectUrl ?? ''}
                  onChange={(e) => updateSettings(form.id, { thankYouRedirectUrl: e.target.value })}
                  className={`${fieldCls} font-mono text-[12px]`}
                />
                <p className="mt-1 text-[11px] text-ink-subtle">Optional. Redirects immediately after saving.</p>
              </div>
              <div className="space-y-3 border-t border-line pt-4">
                <div className={sectionLabelCls}>Thank-you button</div>
                <div>
                  <label className={labelCls}>Button label</label>
                  <input
                    type="text"
                    placeholder="Visit our website"
                    value={form.settings.thankYouButtonText ?? ''}
                    onChange={(e) => updateSettings(form.id, { thankYouButtonText: e.target.value })}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Button URL</label>
                  <input
                    type="url"
                    spellCheck={false}
                    placeholder="https://example.com"
                    value={form.settings.thankYouButtonUrl ?? ''}
                    onChange={(e) => updateSettings(form.id, { thankYouButtonUrl: e.target.value })}
                    className={`${fieldCls} font-mono text-[12px]`}
                  />
                </div>
              </div>
              <div className="border-t border-line pt-4">
                <label className={labelCls}>Access password</label>
                <input
                  type="text"
                  autoComplete="off"
                  placeholder="Leave blank for public access"
                  value={form.settings.password ?? ''}
                  onChange={(e) => updateSettings(form.id, { password: e.target.value.trim() || undefined })}
                  className={fieldCls}
                />
              </div>
              <div className="border-t border-line pt-4">
                <label className={labelCls}>Hidden URL fields</label>
                <input
                  type="text"
                  spellCheck={false}
                  placeholder="utm_source, userId, referral"
                  value={(form.settings.hiddenFields ?? []).join(', ')}
                  onChange={(e) => {
                    const list = e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter((s) => s.length > 0)
                    updateSettings(form.id, { hiddenFields: list })
                  }}
                  className={`${fieldCls} font-mono text-[12px]`}
                />
                <p className="mt-1 text-[11px] text-ink-subtle">Comma-separated query parameters captured on load.</p>
              </div>
              <div className="space-y-2 border-t border-line pt-4">
                <ToggleRow
                  label="Show progress & question numbers"
                  on={!!form.settings.showProgress}
                  onChange={(v) => updateSettings(form.id, { showProgress: v })}
                />
                <ToggleRow
                  label="Show ‘Powered by Folly’ badge"
                  on={!!form.settings.poweredBy}
                  onChange={(v) => updateSettings(form.id, { poweredBy: v })}
                />
              </div>
            </div>
          )}

          {tab === 'integrations' && (
            <div className="space-y-5">
              <div>
                <label className={labelCls}>Webhook URL</label>
                <p className="mb-2 text-[12px] text-ink-muted">
                  POSTs the submission JSON payload on every new response.
                </p>
                <input
                  type="url"
                  spellCheck={false}
                  placeholder="https://hooks.example.com/form"
                  value={form.settings.webhookUrl ?? ''}
                  onChange={(e) => updateSettings(form.id, { webhookUrl: e.target.value })}
                  className={`${fieldCls} font-mono text-[12px]`}
                />
                {form.settings.webhookUrl && (
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={webhookTesting}
                      onClick={async () => {
                        setWebhookTesting(true)
                        setWebhookResult(null)
                        try {
                          const payload = { test: true, formId: form.id, formTitle: form.settings.title, timestamp: Date.now() }
                          const res = await fetch('/api/test-webhook', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ url: form.settings.webhookUrl, payload }),
                          }).catch(() => null)
                          if (res && res.ok) {
                            const json = await res.json()
                            setWebhookResult(json.ok ? 'ok' : 'err')
                            return
                          }
                          const direct = await fetch(form.settings.webhookUrl!, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload),
                          })
                          setWebhookResult(direct.ok ? 'ok' : 'err')
                        } catch {
                          setWebhookResult('err')
                        } finally {
                          setWebhookTesting(false)
                        }
                      }}
                      className="rounded-md border border-line bg-subtle px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-line-strong disabled:opacity-50"
                    >
                      {webhookTesting ? 'Sending…' : 'Send test payload'}
                    </button>
                    {webhookResult === 'ok' && <span className="text-xs font-medium text-success">Delivered</span>}
                    {webhookResult === 'err' && <span className="text-xs font-medium text-danger">Delivery failed</span>}
                  </div>
                )}
              </div>

              <div className="border-t border-line pt-5">
                <label className={labelCls}>Email notifications</label>
                <p className="mb-2 text-[12px] text-ink-muted">
                  Requires server SMTP configuration.
                </p>
                <input
                  type="email"
                  spellCheck={false}
                  placeholder="you@example.com"
                  value={form.settings.emailNotifyTo ?? ''}
                  onChange={(e) => updateSettings(form.id, { emailNotifyTo: e.target.value })}
                  className={fieldCls}
                />
              </div>

              <div className="space-y-3 border-t border-line pt-5">
                <div className="flex items-center justify-between">
                  <div className={sectionLabelCls}>Payments</div>
                  <div className="inline-flex overflow-hidden rounded-md border border-line bg-canvas p-0.5 text-[11px] font-medium">
                    {(['stripe', 'razorpay'] as const).map((provider) => {
                      const active = (form.settings.paymentProvider ?? 'stripe') === provider
                      return (
                        <button
                          key={provider}
                          type="button"
                          onClick={() =>
                            updateSettings(form.id, {
                              paymentProvider: provider,
                              ...(provider === 'razorpay' && !form.settings.paymentCurrency ? { paymentCurrency: 'inr' } : {}),
                            })
                          }
                          className={`rounded px-2.5 py-1 capitalize transition-colors ${
                            active ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {provider === 'stripe' ? 'Stripe' : 'Razorpay'}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {(form.settings.paymentProvider ?? 'stripe') === 'razorpay' ? (
                  <div>
                    <label className={labelCls}>Razorpay Key ID</label>
                    <input
                      type="text"
                      spellCheck={false}
                      placeholder="rzp_live_… or rzp_test_…"
                      value={form.settings.razorpayKeyId ?? ''}
                      onChange={(e) => updateSettings(form.id, { razorpayKeyId: e.target.value })}
                      className={`${fieldCls} font-mono text-[12px]`}
                    />
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Stripe publishable key</label>
                    <input
                      type="text"
                      spellCheck={false}
                      placeholder="pk_live_… or pk_test_…"
                      value={form.settings.stripePublishableKey ?? ''}
                      onChange={(e) => updateSettings(form.id, { stripePublishableKey: e.target.value })}
                      className={`${fieldCls} font-mono text-[12px]`}
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelCls}>Amount</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="10.00"
                      value={typeof form.settings.paymentAmount === 'number' ? form.settings.paymentAmount : ''}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value)
                        updateSettings(form.id, { paymentAmount: isNaN(val) ? undefined : val })
                      }}
                      className={`${fieldCls} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Currency</label>
                    <select
                      value={['usd', 'eur', 'gbp', 'inr', 'cad', 'aud', 'jpy', 'chf', 'brl', 'sgd'].includes(form.settings.paymentCurrency?.toLowerCase() ?? '') ? form.settings.paymentCurrency?.toLowerCase() : 'other'}
                      onChange={(e) => {
                        if (e.target.value !== 'other') {
                          updateSettings(form.id, { paymentCurrency: e.target.value })
                        }
                      }}
                      className={fieldCls}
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
                      <option value="other">Custom ISO…</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Description</label>
                  <input
                    type="text"
                    placeholder="Payment for order #123"
                    value={form.settings.paymentDescription ?? ''}
                    onChange={(e) => updateSettings(form.id, { paymentDescription: e.target.value })}
                    className={fieldCls}
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-ink-subtle">
                  Live checkout requires a server-side order endpoint for {(form.settings.paymentProvider ?? 'stripe') === 'razorpay' ? 'Razorpay' : 'Stripe'}.
                </p>
              </div>
            </div>
          )}

          {tab === 'limits' && (
            <div className="space-y-5">
              <div>
                <label className={labelCls}>Response limit</label>
                <p className="mb-2 text-[12px] text-ink-muted">
                  Close the form automatically after this many submissions. Leave blank for unlimited.
                </p>
                <input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={form.settings.maxResponses || ''}
                  onChange={(e) => updateSettings(form.id, { maxResponses: e.target.value ? Number(e.target.value) : undefined })}
                  className={`${fieldCls} tabular-nums`}
                />
              </div>
              <div className="border-t border-line pt-5">
                <label className={labelCls}>Closing date & time</label>
                <p className="mb-2 text-[12px] text-ink-muted">
                  Reject new responses after this timestamp.
                </p>
                <input
                  type="datetime-local"
                  value={form.settings.closedAt ? new Date(form.settings.closedAt).toISOString().slice(0, 16) : ''}
                  onChange={(e) => {
                    const val = e.target.value
                    updateSettings(form.id, { closedAt: val ? new Date(val).getTime() : undefined })
                  }}
                  className={fieldCls}
                />
              </div>
              {(form.settings.maxResponses || form.settings.closedAt) && (
                <button
                  type="button"
                  onClick={() => updateSettings(form.id, { maxResponses: undefined, closedAt: undefined })}
                  className="rounded-md border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/15"
                >
                  Clear all limits
                </button>
              )}
            </div>
          )}

          {tab === 'css' && (
            <div>
              <label className={labelCls}>Custom CSS</label>
              <p className="mb-3 text-[12px] leading-relaxed text-ink-muted">
                Target <code className="rounded bg-subtle px-1 font-mono text-[11px] text-ink">.q</code>,{' '}
                <code className="rounded bg-subtle px-1 font-mono text-[11px] text-ink">.q1</code>,{' '}
                <code className="rounded bg-subtle px-1 font-mono text-[11px] text-ink">.q-option</code>,{' '}
                <code className="rounded bg-subtle px-1 font-mono text-[11px] text-ink">.tally-form-title</code>, or{' '}
                <code className="rounded bg-subtle px-1 font-mono text-[11px] text-ink">.tally-submit-button</code>. Changes autosave.
              </p>
              <textarea
                rows={16}
                spellCheck={false}
                value={form.settings.customCss ?? ''}
                onChange={(e) => updateSettings(form.id, { customCss: e.target.value })}
                placeholder={`.q1 {\n  padding: 1rem;\n  border-left: 2px solid #f4d03f;\n}`}
                className="w-full rounded-md border border-line bg-[#18191d] p-3 font-mono text-[12px] leading-relaxed text-[#f3f2ef] outline-none placeholder:text-[#8e8d87] focus-visible:ring-2 focus-visible:ring-ink"
              />
              <button
                type="button"
                onClick={() => updateSettings(form.id, { customCss: '' })}
                className="mt-2.5 text-xs font-medium text-ink-muted hover:text-danger"
              >
                Clear CSS
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function ShareDrawer({ form, onClose }: { form: Form; onClose: () => void }) {
  const updateSettings = useForms((s) => s.updateSettings)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedEmbed, setCopiedEmbed] = useState(false)
  const [embedTab, setEmbedTab] = useState<'standard' | 'popup' | 'sidetab'>('standard')

  const formSlug = form.settings.slug ? form.settings.slug : form.id
  const publicUrl = `${window.location.origin}${window.location.pathname}#/r/${formSlug}`
  const formTitle = form.settings.title || 'Form'

  const standardEmbed = `<iframe src="${publicUrl}" id="folly-embed-${form.id}" width="100%" height="600" frameborder="0" title="${formTitle}"></iframe>
<script>
  window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'folly-resize' && e.data.formId === '${form.id}') {
      var el = document.getElementById('folly-embed-${form.id}');
      if (el) el.style.height = e.data.height + 'px';
    }
  });
</script>`

  const popupEmbed = `<button onclick="document.getElementById('folly-modal-${form.id}').style.display='flex'" style="border:1px solid #171614;border-radius:6px;background:#171614;color:#faf9f5;padding:10px 18px;font-family:system-ui,sans-serif;font-weight:500;font-size:14px;cursor:pointer;">
  ${formTitle}
</button>
<div id="folly-modal-${form.id}" style="display:none;position:fixed;inset:0;background:rgba(23,22,20,0.45);z-index:99999;align-items:center;justify-content:center;padding:16px;">
  <div style="position:relative;width:100%;max-width:680px;height:85vh;background:#fff;border:1px solid #e5e1d8;border-radius:10px;display:flex;flex-direction:column;overflow:hidden;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e5e1d8;padding:10px 14px;font-family:system-ui,sans-serif;font-weight:600;font-size:14px;">
      <span>${formTitle}</span>
      <button onclick="document.getElementById('folly-modal-${form.id}').style.display='none'" style="border:none;background:transparent;font-size:18px;cursor:pointer;">×</button>
    </div>
    <iframe src="${publicUrl}" style="flex:1;border:none;width:100%;height:100%;"></iframe>
  </div>
</div>`

  const sidetabEmbed = `<div id="folly-sidetab-${form.id}" style="position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:99999;">
  <button onclick="var p=document.getElementById('folly-sidepane-${form.id}');p.style.transform=p.style.transform==='translateX(0%)'?'translateX(100%)':'translateX(0%)'" style="border:1px solid #171614;border-right:none;border-radius:6px 0 0 6px;background:#171614;color:#faf9f5;font-family:system-ui,sans-serif;font-weight:500;font-size:13px;padding:14px 8px;cursor:pointer;writing-mode:vertical-rl;">
    ${formTitle}
  </button>
  <div id="folly-sidepane-${form.id}" style="position:fixed;right:0;top:0;width:440px;max-width:92vw;height:100vh;background:#fff;border-left:1px solid #e5e1d8;transform:translateX(100%);transition:transform 0.2s ease;display:flex;flex-direction:column;">
    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #e5e1d8;font-family:system-ui,sans-serif;font-weight:600;font-size:14px;">
      <span>${formTitle}</span>
      <button onclick="document.getElementById('folly-sidepane-${form.id}').style.transform='translateX(100%)'" style="cursor:pointer;border:none;background:transparent;font-size:18px;">×</button>
    </div>
    <iframe src="${publicUrl}" style="flex:1;border:none;width:100%;"></iframe>
  </div>
</div>`

  const activeSnippet = embedTab === 'standard' ? standardEmbed : embedTab === 'popup' ? popupEmbed : sidetabEmbed

  const copy = async (text: string, which: 'link' | 'embed') => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    if (which === 'link') setCopiedLink(true)
    else setCopiedEmbed(true)
    setTimeout(() => {
      setCopiedLink(false)
      setCopiedEmbed(false)
    }, 1800)
  }

  return (
    <div className="animate-fade fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share and embed"
        className="animate-pop absolute right-0 top-0 flex h-full w-full max-w-[460px] flex-col border-l border-line bg-surface shadow-pop"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Share & embed</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share drawer"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink">Direct link</label>
            <div className="flex items-center gap-2 rounded-md border border-line bg-canvas p-1.5 pl-3">
              <span className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] text-ink">
                {publicUrl}
              </span>
              <a
                href={publicUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Open live form"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                title="Open live form"
              >
                <Icon name="share" className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => copy(publicUrl, 'link')}
                className="shrink-0 rounded bg-ink px-3 py-1.5 text-xs font-medium text-canvas transition-opacity hover:opacity-90"
              >
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="border-t border-line pt-5">
            <label className="mb-1 block text-[12px] font-medium text-ink">Custom slug</label>
            <p className="mb-2 text-[12px] text-ink-muted">
              Optional readable path (also reachable at <code className="font-mono text-[11px]">/f/{formSlug}</code>).
            </p>
            <div className="flex items-center overflow-hidden rounded-md border border-line bg-surface focus-within:ring-2 focus-within:ring-ink">
              <span className="border-r border-line bg-canvas px-3 py-2 font-mono text-[12px] text-ink-muted">/r/</span>
              <input
                type="text"
                spellCheck={false}
                placeholder={form.id.slice(0, 8)}
                value={form.settings.slug ?? ''}
                onChange={(e) => {
                  const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '')
                  updateSettings(form.id, { slug: cleaned || undefined })
                }}
                className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-[12px] text-ink outline-none"
              />
            </div>
          </div>

          <div className="border-t border-line pt-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12px] font-medium text-ink">Embed snippet</span>
              <div className="flex gap-1">
                {(['standard', 'popup', 'sidetab'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setEmbedTab(tab)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      embedTab === tab ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    {tab === 'standard' ? 'Inline' : tab === 'popup' ? 'Popup' : 'Side tab'}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-md border border-line bg-[#18191d]">
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                <span className="font-mono text-[11px] text-[#a1a09a]">
                  {embedTab === 'standard'
                    ? 'Auto-resizing iframe'
                    : embedTab === 'popup'
                    ? 'Button + modal overlay'
                    : 'Floating side panel'}
                </span>
                <button
                  type="button"
                  onClick={() => copy(activeSnippet, 'embed')}
                  className="rounded border border-white/20 px-2.5 py-1 font-mono text-[11px] font-medium text-[#f3f2ef] hover:bg-white/10"
                >
                  {copiedEmbed ? 'Copied' : 'Copy'}
                </button>
              </div>
              <textarea
                readOnly
                value={activeSnippet}
                rows={6}
                className="w-full resize-none bg-transparent p-3 font-mono text-[11px] leading-relaxed text-[#f3f2ef] outline-none select-all"
                onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              />
            </div>
          </div>

          <div className="rounded-md border border-line bg-canvas p-3.5">
            <div className="text-[12px] font-medium text-ink">URL prefill</div>
            <p className="mt-1 text-[12px] text-ink-muted">
              Append query parameters matching question labels or hidden field names:
            </p>
            <div className="mt-2 overflow-x-auto whitespace-nowrap rounded border border-line bg-surface px-2.5 py-2 font-mono text-[11px] text-ink-muted">
              {publicUrl}?utm_source=newsletter&amp;email=user@example.com
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ToggleRow({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-3 py-2.5">
      <span className="text-[13px] text-ink">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!on)}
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
    </div>
  )
}
