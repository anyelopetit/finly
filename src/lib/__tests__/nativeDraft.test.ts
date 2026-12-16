// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearNativeDraft, readNativeDraft, saveNativeDraft, type NativeMovementDraft } from '../nativeDraft'

const platform = vi.hoisted(() => ({ value: 'android' }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => platform.value } }))

const draft: NativeMovementDraft = {
  version: 1, type: 'expense', currency: 'VES', direction: 1, entry: '8.50', tokens: [],
  accountId: 'a', fromAccountId: 'a', toAccountId: '', categoryId: '', subcategory: null,
  description: 'Prueba', date: '2026-12-16', time: null, pending: false, fee: '', sourceTotal: '',
  transferRates: { usd: '930', usdt: '1066', eur: '1100' }, customRate: null, fromOcr: false,
  requestId: 'tx-test', transferRequestId: 'tr-test',
}

describe('borrador Android', () => {
  beforeEach(() => { platform.value = 'android'; localStorage.clear() })
  it('conserva los datos y los identificadores de reintento al reabrir', () => {
    expect(saveNativeDraft(draft)).toBe(true)
    expect(readNativeDraft()).toEqual(draft)
    clearNativeDraft()
    expect(readNativeDraft()).toBeNull()
  })
  it('no escribe en web y conserva un borrador inválido para recuperación', () => {
    platform.value = 'web'
    expect(saveNativeDraft(draft)).toBe(false)
    expect(readNativeDraft()).toBeNull()
    platform.value = 'android'
    localStorage.setItem('finly-android-movement-draft-v1', '{broken')
    expect(readNativeDraft()).toBeNull()
    expect(localStorage.getItem('finly-android-movement-draft-v1')).toBe('{broken')
  })
})
