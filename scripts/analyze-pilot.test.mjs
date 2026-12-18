import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzePilot } from './analyze-pilot.mjs'

const person = (id, extra = {}) => ({ participantId: id, studyId: id, cohort: 'A', channel: 'referido',
  consent: true, eligible: true, activatedOn: '2026-12-01', ...extra })
const report = (id, counts, exportedAt = '2026-12-16T12:00:00Z') => ({
  version: 1, studyId: id, exportedAt, days: { '2026-12-08': { counts } },
})
test('incluye ausentes, separa aperturas y actividad y deduplica entregas', () => {
  const [g] = analyzePilot([person('a', { secondWeekVoluntary: true }), person('b'), person('c'), person('d', { consent: false })],
    [report('a', { transaction_capture_completed: 1, app_opened: 1 }), report('b', { app_opened: 1 }),
      report('a', {}, '2026-12-15T12:00:00Z')], '2026-12-16')
  assert.equal(g.eligible, 3)
  assert.equal(g.useful, 1)
  assert.equal(g.voluntary, 1)
  assert.equal(g.opened, 2)
  assert.equal(g.unknown, 1)
  assert.deepEqual(g.usefulRateBounds, [1 / 3, 2 / 3])
})
test('rechaza duplicados y fechas imposibles y conserva ventanas incompletas', () => {
  assert.throws(() => analyzePilot([person('a'), person('a')], [], '2026-12-16'))
  assert.throws(() => analyzePilot([person('a', { activatedOn: '2026-02-30' })], [], '2026-12-16'))
  assert.equal(analyzePilot([person('a')], [], '2026-12-05')[0].pendingWindow, 1)
})
