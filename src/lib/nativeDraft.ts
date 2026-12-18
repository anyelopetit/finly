import { Capacitor } from '@capacitor/core'
import { z } from 'zod'

const KEY = 'finly-android-movement-draft-v1'
const schema = z.object({
  version: z.literal(1),
  type: z.enum(['expense', 'income', 'transfer']),
  currency: z.enum(['USD', 'VES', 'USDT', 'EUR']),
  direction: z.union([z.literal(1), z.literal(-1)]),
  entry: z.string().max(100), tokens: z.array(z.string().max(50)).max(100),
  accountId: z.string().max(100), fromAccountId: z.string().max(100), toAccountId: z.string().max(100),
  categoryId: z.string().max(100), subcategory: z.string().max(100).nullable(),
  description: z.string().max(500), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().max(20).nullable(),
  pending: z.boolean(), fee: z.string().max(100), sourceTotal: z.string().max(100),
  fromOcr: z.boolean(),
  transferRates: z.object({ usd: z.string().max(100), usdt: z.string().max(100), eur: z.string().max(100) }),
  customRate: z.number().positive().finite().nullable(),
  requestId: z.string().min(1).max(100), transferRequestId: z.string().min(1).max(100),
})

export type NativeMovementDraft = z.infer<typeof schema>
export const isAndroid = () => Capacitor.getPlatform() === 'android'

export function readNativeDraft(): NativeMovementDraft | null {
  if (!isAndroid()) return null
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const result = schema.safeParse(JSON.parse(raw))
    return result.success ? result.data : null
  } catch { return null }
}

export function saveNativeDraft(draft: NativeMovementDraft): boolean {
  if (!isAndroid()) return false
  try {
    const result = schema.safeParse(draft)
    if (!result.success) return false
    localStorage.setItem(KEY, JSON.stringify(result.data))
    return true
  } catch { return false }
}

export function clearNativeDraft(): void {
  if (!isAndroid()) return
  try { localStorage.removeItem(KEY) } catch { /* Keep the book available if storage is blocked. */ }
}
