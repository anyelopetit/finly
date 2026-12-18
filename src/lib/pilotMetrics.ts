import { z } from 'zod'

const KEY = 'finly-pilot-metrics-v1'
const events = ['onboarding_completed', 'first_transaction_saved', 'transaction_capture_started',
  'transaction_capture_completed', 'transaction_capture_abandoned', 'app_opened', 'ocr_completed', 'ocr_corrected'] as const
type PilotEvent = typeof events[number]
const buckets = ['under_5s', '5_to_15s', '15_to_60s', 'over_60s'] as const
type Bucket = typeof buckets[number]
const count = z.number().int().nonnegative().safe()
const daySchema = z.object({
  counts: z.partialRecord(z.enum(events), count),
  durations: z.partialRecord(z.enum(buckets), count),
  withinFiveSeconds: count.optional(),
  firstCaptureSeconds: z.number().nonnegative().finite().optional(),
  ocrConfirmed: count.optional(),
}).strict()
const stateSchema = z.object({
  version: z.literal(1), consent: z.boolean(), studyId: z.string().uuid(),
  startedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), daySchema),
}).strict()
type PilotState = z.infer<typeof stateSchema>
type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createPilotTracker(options: {
  storage: () => StorageLike
  now: () => number
  randomId: () => string
}) {
  let stopped = false
  const date = () => new Date(options.now()).toISOString().slice(0, 10)
  const read = (): PilotState | null => {
    try {
      const raw = options.storage().getItem(KEY)
      if (!raw) return null
      const parsed = stateSchema.safeParse(JSON.parse(raw))
      return parsed.success ? parsed.data : null
    } catch { return null }
  }
  const write = (state: PilotState) => {
    try { options.storage().setItem(KEY, JSON.stringify(state)); return true } catch { return false }
  }
  const setConsent = (consent: boolean) => {
    stopped = true
    const current = read()
    if (!current && !consent) return true
    try {
      if (!current && options.storage().getItem(KEY)) return false
      const saved = write(current ? { ...current, consent } : {
        version: 1, consent, studyId: options.randomId(), startedOn: date(), days: {},
      })
      if (saved && consent) stopped = false
      return saved
    } catch { return false }
  }
  const record = (event: PilotEvent, duration?: Bucket, firstCaptureSeconds?: number, fromOcr = false, withinFive = false) => {
    const state = read()
    if (stopped || !state?.consent || !events.includes(event)) return
    const day = date()
    const entry: PilotState['days'][string] = state.days[day] ?? { counts: {}, durations: {} }
    if (event === 'app_opened' && entry.counts.app_opened) return
    if ((event === 'onboarding_completed' || event === 'first_transaction_saved') &&
      Object.values(state.days).some((d) => d.counts[event])) return
    entry.counts[event] = (entry.counts[event] ?? 0) + 1
    if (duration) entry.durations[duration] = (entry.durations[duration] ?? 0) + 1
    if (firstCaptureSeconds !== undefined) entry.firstCaptureSeconds = firstCaptureSeconds
    if (withinFive) entry.withinFiveSeconds = (entry.withinFiveSeconds ?? 0) + 1
    if (fromOcr) entry.ocrConfirmed = (entry.ocrConfirmed ?? 0) + 1
    state.days[day] = entry
    write(state)
  }
  return {
    read,
    hasStored: () => { try { return Boolean(options.storage().getItem(KEY)) } catch { return false } },
    isEnabled: () => !stopped && Boolean(read()?.consent),
    setConsent,
    opened: () => record('app_opened'),
    onboardingCompleted: () => record('onboarding_completed'),
    ocrCompleted: () => record('ocr_completed'),
    ocrCorrected: () => record('ocr_corrected'),
    startCapture: () => {
      if (stopped || !read()?.consent) return null
      const started = options.now()
      record('transaction_capture_started')
      let finished = false
      return (completed: boolean, first = false, fromOcr = false) => {
        if (finished) return
        finished = true
        if (!completed) { record('transaction_capture_abandoned'); return }
        const seconds = Math.max(0, (options.now() - started) / 1000)
        const bucket: Bucket = seconds < 5 ? 'under_5s' : seconds < 15 ? '5_to_15s' : seconds < 60 ? '15_to_60s' : 'over_60s'
        record('transaction_capture_completed', bucket, undefined, fromOcr, seconds <= 5)
        if (first) record('first_transaction_saved', undefined, Math.round(seconds * 10) / 10)
      }
    },
    exportSummary: () => {
      const state = read()
      if (!state) return null
      const activation = Object.keys(state.days).sort().find((d) => state.days[d].counts.first_transaction_saved) ?? null
      const dayDifference = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000)
      const completeWindow = activation !== null && dayDifference(date(), activation) >= 14
      const returned = (event: PilotEvent) => activation !== null && Object.keys(state.days).some((d) => {
        const difference = dayDifference(d, activation)
        return difference >= 7 && difference <= 13 && Boolean(state.days[d].counts[event])
      })
      return {
        version: 1, exportedAt: new Date(options.now()).toISOString(), studyId: state.studyId, cohortDay: state.startedOn, days: state.days,
        secondWeekCapture: completeWindow ? returned('transaction_capture_completed') : null,
        secondWeek: { activationDay: activation, completeWindow, returned: completeWindow ? returned('app_opened') : null },
      }
    },
    clear: () => {
      stopped = true
      try { options.storage().removeItem(KEY); return true } catch { return false }
    },
  }
}

export const pilotTracker = createPilotTracker({
  storage: () => localStorage, now: Date.now, randomId: () => crypto.randomUUID(),
})
