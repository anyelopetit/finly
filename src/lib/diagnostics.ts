export const DIAGNOSTIC_CODES = ['render_error', 'runtime_error', 'unhandled_rejection', 'book_save_failed', 'test_alert'] as const
export type DiagnosticCode = typeof DIAGNOSTIC_CODES[number]

const CONSENT_KEY = 'finly-diagnostics-consent'

export function diagnosticEndpoint(value: string | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash ? url.href : null
  } catch { return null }
}

export const diagnosticsEndpoint = diagnosticEndpoint(import.meta.env.VITE_DIAGNOSTICS_ENDPOINT)
let consentOverride: boolean | undefined

export function hasDiagnosticConsent(): boolean {
  if (consentOverride !== undefined) return consentOverride
  try { return Boolean(diagnosticsEndpoint && localStorage.getItem(CONSENT_KEY) === diagnosticsEndpoint) } catch { return false }
}

export function setDiagnosticConsent(enabled: boolean): boolean {
  consentOverride = false
  if (enabled && !diagnosticsEndpoint) return false
  try {
    localStorage.setItem(CONSENT_KEY, enabled ? diagnosticsEndpoint! : 'no')
    consentOverride = undefined
    return true
  } catch { return false }
}

// Accept only known codes. Error objects, URLs and book contents never enter the payload.
export function createDiagnosticReporter(options: {
  endpoint: string | null
  consent: () => boolean
  send: typeof fetch
  now?: () => number
}) {
  const lastSent = new Map<DiagnosticCode, number>()
  return async (code: DiagnosticCode): Promise<boolean> => {
    if (!options.endpoint || !options.consent() || !DIAGNOSTIC_CODES.includes(code)) return false
    const now = (options.now ?? Date.now)()
    const previous = lastSent.get(code)
    if (code !== 'test_alert' && previous !== undefined && now - previous < 60_000) return false
    lastSent.set(code, now)
    try {
      const response = await options.send(options.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ schema: 1, code, minute: Math.floor(now / 60_000) }),
      })
      return response.ok
    } catch { return false }
  }
}

export const reportDiagnostic = createDiagnosticReporter({
  endpoint: diagnosticsEndpoint,
  consent: hasDiagnosticConsent,
  send: (...args) => fetch(...args),
})

export function installDiagnosticListeners(): () => void {
  const runtime = () => { void reportDiagnostic('runtime_error') }
  const rejection = () => { void reportDiagnostic('unhandled_rejection') }
  const save = () => { void reportDiagnostic('book_save_failed') }
  window.addEventListener('error', runtime)
  window.addEventListener('unhandledrejection', rejection)
  window.addEventListener('finly-book-save-failed', save)
  return () => {
    window.removeEventListener('error', runtime)
    window.removeEventListener('unhandledrejection', rejection)
    window.removeEventListener('finly-book-save-failed', save)
  }
}
