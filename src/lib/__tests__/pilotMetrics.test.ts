import { describe, expect, it } from 'vitest'
import { createPilotTracker } from '../pilotMetrics'

function setup() {
  const data = new Map<string, string>()
  let now = Date.parse('2026-12-01T12:00:00Z')
  let fail = false
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { if (fail) throw new Error('storage'); data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  const tracker = createPilotTracker({ storage: () => storage, now: () => now, randomId: () => '123e4567-e89b-42d3-a456-426614174000' })
  return { tracker, data, advance: (ms: number) => { now += ms }, failWrites: () => { fail = true } }
}

describe('medición local del piloto', () => {
  it('requiere consentimiento y deduplica aperturas y guardados', () => {
    const { tracker, advance } = setup()
    tracker.opened()
    expect(tracker.startCapture()).toBeNull()
    expect(tracker.exportSummary()).toBeNull()
    expect(tracker.setConsent(true)).toBe(true)
    tracker.opened(); tracker.opened()
    tracker.onboardingCompleted(); tracker.onboardingCompleted()
    const finish = tracker.startCapture()!
    advance(4300)
    finish(true, true); finish(true, true); finish(false)
    const day = tracker.exportSummary()!.days['2026-12-01']
    expect(day.counts).toEqual({ app_opened: 1, onboarding_completed: 1, transaction_capture_started: 1,
      transaction_capture_completed: 1, first_transaction_saved: 1 })
    expect(day.durations).toEqual({ under_5s: 1 })
    expect(day.firstCaptureSeconds).toBe(4.3)
  })

  it('cuenta abandono y retorno solo con la ventana completa', () => {
    const { tracker, advance } = setup()
    tracker.setConsent(true); tracker.opened()
    tracker.startCapture()!(true, true)
    tracker.startCapture()!(false)
    advance(7 * 86_400_000); tracker.opened()
    expect(tracker.exportSummary()!.secondWeek.returned).toBeNull()
    advance(7 * 86_400_000)
    expect(tracker.exportSummary()!.secondWeek).toEqual({ activationDay: '2026-12-01', completeWindow: true, returned: true })
    expect(tracker.exportSummary()!.secondWeekCapture).toBe(false)
    expect(tracker.read()!.days['2026-12-01'].counts.transaction_capture_abandoned).toBe(1)
  })

  it('pausa sin afectar el libro y conserva datos inválidos hasta borrado explícito', () => {
    const { tracker, data, failWrites } = setup()
    tracker.setConsent(true)
    const finish = tracker.startCapture()!
    failWrites()
    expect(tracker.setConsent(false)).toBe(false)
    finish(true, true)
    expect(tracker.isEnabled()).toBe(false)
    expect(tracker.read()!.days['2026-12-01'].counts.transaction_capture_completed).toBeUndefined()
    const second = setup()
    second.data.set('finly-pilot-metrics-v1', '{broken')
    expect(second.tracker.setConsent(true)).toBe(false)
    expect(second.data.get('finly-pilot-metrics-v1')).toBe('{broken')
    expect(second.tracker.clear()).toBe(true)
    expect(second.tracker.hasStored()).toBe(false)
  })

  it('mantiene conteos únicos bajo reintentos repetidos', () => {
    const { tracker } = setup()
    tracker.setConsent(true)
    for (let i = 0; i < 500; i++) {
      const finish = tracker.startCapture()!
      finish(true, i === 0)
      finish(true, i === 0)
    }
    expect(tracker.exportSummary()!.days['2026-12-01'].counts).toEqual({
      transaction_capture_started: 500, transaction_capture_completed: 500, first_transaction_saved: 1,
    })
  })
})

it('distingue el segundo registro en semana dos y el umbral exacto de cinco segundos', () => {
  const { tracker, advance } = setup()
  tracker.setConsent(true)
  tracker.startCapture()!(true, true)
  advance(7 * 86_400_000)
  const finish = tracker.startCapture()!
  advance(5000)
  finish(true)
  advance(7 * 86_400_000)
  expect(tracker.exportSummary()?.secondWeekCapture).toBe(true)
  expect(tracker.read()?.days['2026-12-08'].withinFiveSeconds).toBe(1)
})
