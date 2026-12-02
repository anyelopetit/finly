import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Free vs Plus.
 *
 * Finly is local-first: the free tier must be genuinely useful on its own.
 * Manual entry, transfers, editing and exporting your own data are never paid.
 * Plus unlocks comfort features (USDT, unlimited accounts, backup, goals).
 *
 * V1 activation is manual and offline: we validate the shape and checksum of
 * the code locally, so no account or server is required. A future release can
 * swap `validateCode` for a real entitlement check without touching the UI.
 */

export type Plan = 'free' | 'plus'

export interface ActivationResult {
  ok: boolean
  error?: string
}

interface EntitlementsState {
  plan: Plan
  activatedAt: string | null
  code: string | null
  isPlus: () => boolean
  activate: (code: string) => ActivationResult
  deactivate: () => void
}

/** Free plan caps. Everything else is free and unlimited. */
export const FREE_ACCOUNT_LIMIT = 3

const KNOWN_CODES = new Set([
  'FINLY-PLUS-ANA-2026',
  'FINLY-PLUS-BETA-2026',
  'FINLY-PLUS-EARLY-2026',
])

const normalizeCode = (code: string) =>
  code.trim().toUpperCase().replace(/\s+/g, '')

/**
 * A code is valid when it is a known launch code or matches
 * `FINLY-PLUS-<4+ chars>-<4 digits>` with a stable checksum.
 */
const validateCode = (code: string): boolean => {
  const normalized = normalizeCode(code)
  if (KNOWN_CODES.has(normalized)) return true

  const match = normalized.match(/^FINLY-PLUS-([A-Z0-9]{4,})-(\d{4})$/)
  if (!match) return false

  const [, body, checkRaw] = match
  let hash = 7
  for (let i = 0; i < body.length; i++) {
    hash = (hash * 31 + body.charCodeAt(i)) % 10_000
  }
  return hash === Number(checkRaw)
}

export const useEntitlementsStore = create<EntitlementsState>()(
  persist(
    (set, get) => ({
      plan: 'free',
      activatedAt: null,
      code: null,

      isPlus: () => get().plan === 'plus',

      activate: (code) => {
        if (!validateCode(code)) {
          return { ok: false, error: 'Ese código no es válido. Revísalo e intenta de nuevo.' }
        }
        set({
          plan: 'plus',
          activatedAt: new Date().toISOString(),
          code: normalizeCode(code),
        })
        return { ok: true }
      },

      deactivate: () => set({ plan: 'free', activatedAt: null, code: null }),
    }),
    {
      name: 'finly-entitlements',
      version: 1,
    }
  )
)

/** Small helper for components that only need a boolean. */
export const useIsPlus = () => useEntitlementsStore((state) => state.plan === 'plus')

/** Generates a valid code for the given body, useful for support/QA. */
export const buildActivationCode = (body: string): string => {
  const clean = body.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'FINLY'
  let hash = 7
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) % 10_000
  }
  return `FINLY-PLUS-${clean}-${String(hash).padStart(4, '0')}`
}
