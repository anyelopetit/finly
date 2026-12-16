import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { workspaceStorage } from '@/store/workspaceStorage'

describe('metas con operaciones rápidas', () => {
  it('conserva identificadores y centavos aunque se creen en el mismo instante', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace(createEmptyWorkspace())
    const clock = vi.spyOn(Date, 'now').mockReturnValue(12345)
    try {
      const store = useDataStore.getState
      const goals = Array.from({ length: 60 }, (_, i) => store().addGoal({
        name: `Meta ${i}`, target_amount: 500, currency: 'USD', emoji: '🎯',
      }))
      for (let i = 0; i < 120; i++) store().addGoalContribution(goals[0].id, 0.29)
      await workspaceStorage.setItem('finly-local-storage-data', '')
      await useDataStore.persist.rehydrate()
      expect(new Set(store().goals.map((goal) => goal.id)).size).toBe(60)
      const contributions = store().goals.find((goal) => goal.id === goals[0].id)?.contributions ?? []
      expect(new Set(contributions.map((item) => item.id)).size).toBe(120)
      expect(contributions.reduce((sum, item) => sum + item.amount, 0)).toBe(3480)
    } finally { clock.mockRestore() }
  })
})
