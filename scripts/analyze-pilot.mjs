// Analiza archivos entregados voluntariamente en el equipo local. No realiza solicitudes de red.
import process from 'node:process'
import console from 'node:console'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const dayMs = 86_400_000
function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Fecha inválida')
  const time = Date.parse(value + 'T00:00:00Z')
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) throw new Error('Fecha inválida')
  return time / dayMs
}
export function analyzePilot(roster, summaries, asOf) {
  const today = day(asOf)
  if (!Array.isArray(roster) || !Array.isArray(summaries)) throw new Error('Se requieren listas')
  const latest = new Map()
  for (const summary of summaries) {
    if (summary?.version !== 1 || typeof summary.studyId !== 'string' || !summary.days ||
      !Number.isFinite(Date.parse(summary.exportedAt))) throw new Error('Resumen inválido o sin fecha')
    const exported = Date.parse(summary.exportedAt)
    if (exported > (today + 1) * dayMs) throw new Error('Resumen posterior al corte')
    const prior = latest.get(summary.studyId)
    if (!prior || exported > Date.parse(prior.exportedAt)) latest.set(summary.studyId, summary)
    else if (exported === Date.parse(prior.exportedAt) && JSON.stringify(summary.days) !== JSON.stringify(prior.days)) {
      throw new Error('Dos resúmenes incompatibles para el mismo dispositivo')
    }
  }
  const participants = new Set(), devices = new Set(), groups = new Map()
  for (const person of roster) {
    if (!person || typeof person.participantId !== 'string' || !person.participantId ||
      typeof person.cohort !== 'string' || !person.cohort || typeof person.channel !== 'string' ||
      !person.channel || typeof person.consent !== 'boolean' || typeof person.eligible !== 'boolean') throw new Error('Padrón inválido')
    if (participants.has(person.participantId) || (person.studyId && devices.has(person.studyId))) throw new Error('Participante o dispositivo duplicado')
    participants.add(person.participantId)
    if (person.studyId) devices.add(person.studyId)
    if (!person.consent || !person.eligible) continue
    const key = JSON.stringify([person.cohort, person.channel])
    const group = groups.get(key) ?? { cohort: person.cohort, channel: person.channel, eligible: 0, activated: 0,
      completeWindow: 0, pendingWindow: 0, reports: 0, useful: 0, noUseful: 0, unknown: 0, opened: 0, voluntary: 0,
      unassistedFirst: 0, assistedFirst: 0 }
    groups.set(key, group)
    group.eligible++
    if (person.firstAttempt === 'unassisted_success') group.unassistedFirst++
    else if (person.firstAttempt === 'assisted_success') group.assistedFirst++
    if (!person.activatedOn) continue
    const activated = day(person.activatedOn)
    if (activated > today) throw new Error('Activación posterior al corte')
    group.activated++
    if (today - activated < 14) { group.pendingWindow++; continue }
    group.completeWindow++
    const report = latest.get(person.studyId)
    if (!report) { group.unknown++; continue }
    group.reports++
    let useful = false, opened = false
    for (const [date, entry] of Object.entries(report.days)) {
      const offset = day(date) - activated
      if (offset < 7 || offset > 13) continue
      useful ||= (entry?.counts?.transaction_capture_completed ?? 0) > 0
      opened ||= (entry?.counts?.app_opened ?? 0) > 0
    }
    if (opened) group.opened++
    if (useful) group.useful++
    else if (Date.parse(report.exportedAt) >= (activated + 14) * dayMs) group.noUseful++
    else group.unknown++
    // La observación del fundador distingue actividad voluntaria de sesiones asistidas.
    if (useful && person.secondWeekVoluntary === true) group.voluntary++
  }
  return [...groups.values()].map(g => ({ ...g,
    usefulRateBounds: g.completeWindow ? [g.useful / g.completeWindow, (g.useful + g.unknown) / g.completeWindow] : null,
  }))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [rosterPath, summariesPath, asOf] = process.argv.slice(2)
    if (!rosterPath || !summariesPath || !asOf) throw new Error('Uso: node scripts/analyze-pilot.mjs padrón.json resúmenes.json AAAA-MM-DD')
    console.log(JSON.stringify(analyzePilot(JSON.parse(readFileSync(rosterPath, 'utf8')),
      JSON.parse(readFileSync(summariesPath, 'utf8')), asOf), null, 2))
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
