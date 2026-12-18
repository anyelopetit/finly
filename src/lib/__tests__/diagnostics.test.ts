// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createDiagnosticReporter, diagnosticEndpoint, hasDiagnosticConsent } from '../diagnostics'

describe('diagnóstico voluntario', () => {
  it('solo admite destinos HTTPS sin credenciales ni parámetros', () => {
    expect(diagnosticEndpoint('https://example.test/events')).toBe('https://example.test/events')
    for (const value of ['http://example.test', 'https://user@example.test', 'https://example.test/?token=x', 'https://example.test/#x', 'invalid']) {
      expect(diagnosticEndpoint(value)).toBeNull()
    }
    expect(hasDiagnosticConsent()).toBe(false)
  })

  it('no envía sin consentimiento y limita los datos y los reintentos repetidos', async () => {
    const send = vi.fn().mockResolvedValue({ ok: true })
    let consent = false
    let now = 120_000
    const report = createDiagnosticReporter({ endpoint: 'https://example.test/events', consent: () => consent, send, now: () => now })
    expect(await report('render_error')).toBe(false)
    expect(send).not.toHaveBeenCalled()
    consent = true
    expect(await report('render_error')).toBe(true)
    expect(send).toHaveBeenCalledWith('https://example.test/events', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer',
      body: JSON.stringify({ schema: 1, code: 'render_error', minute: 2 }),
    })
    expect(await report('render_error')).toBe(false)
    now += 60_000
    expect(await report('render_error')).toBe(true)
    consent = false
    expect(await report('test_alert')).toBe(false)
  })

  it('ignora códigos desconocidos y tolera fallos del servicio', async () => {
    const send = vi.fn().mockRejectedValue(new Error('private details'))
    const report = createDiagnosticReporter({ endpoint: 'https://example.test/events', consent: () => true, send })
    expect(await report('private details' as never)).toBe(false)
    expect(send).not.toHaveBeenCalled()
    expect(await report('test_alert')).toBe(false)
    expect(await report('test_alert')).toBe(false)
    expect(send).toHaveBeenCalledTimes(2)
  })
})
