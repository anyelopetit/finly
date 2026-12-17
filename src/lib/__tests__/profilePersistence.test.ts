import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { readStoredRecovery } from '@/store/workspaceStorage'
import { useCurrencyStore } from '@/store'

describe('perfil y tasa manual persistentes', () => {
  it('confirma la escritura antes de cambiar el perfil o la tasa activa', async () => {
    const { useDataStore, replaceWorkspace, subscribeToRateHistory } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace(createEmptyWorkspace())
    const unsubscribe = subscribeToRateHistory()
    const store = useDataStore.getState
    const originalName = store().profile.display_name
    const originalRate = useCurrencyStore.getState().exchangeRate
    const failWrite = () => vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Sin espacio', 'QuotaExceededError')
    })
    try {
      let put = failWrite()
      try { await expect(store().updateProfile({ display_name: 'Nuevo' })).rejects.toThrow() }
      finally { put.mockRestore() }
      expect(store().profile.display_name).toBe(originalName)
      await store().updateProfile({ display_name: 'Nuevo' })
      put = failWrite()
      try { await expect(store().saveManualRate(919.8227)).rejects.toThrow() }
      finally { put.mockRestore() }
      expect(useCurrencyStore.getState().exchangeRate).toBe(originalRate)
      await store().saveManualRate(919.8227)
      const saved = JSON.parse((await readStoredRecovery())!)
      expect(saved.state.profile.display_name).toBe('Nuevo')
      expect(saved.state.rateHistory[0]).toMatchObject({ source: 'MANUAL', price: 919.8227 })
      expect(useCurrencyStore.getState().exchangeRate).toBe(919.8227)
    } finally { unsubscribe() }
  })
})
