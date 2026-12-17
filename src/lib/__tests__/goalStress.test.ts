import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { workspaceStorage } from '@/store/workspaceStorage'

describe('metas con operaciones rápidas', () => {
  it('conserva el libro ante fallos y deduplica los reintentos', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace(createEmptyWorkspace())
    const store = useDataStore.getState
    const input = { name: 'Meta', target_amount: 12.5, currency: 'USD' as const, emoji: '🎯' }
    const failWrite = () => vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Sin espacio', 'QuotaExceededError')
    })
    let put = failWrite()
    try { await expect(store().addGoal(input, 'goal-1')).rejects.toThrow() }
    finally { put.mockRestore() }
    expect(store().goals).toHaveLength(0)
    const [goal, repeated] = await Promise.all([store().addGoal(input, 'goal-1'), store().addGoal(input, 'goal-1')])
    expect(goal.id).toBe(repeated.id)
    put = failWrite()
    try { await expect(store().addGoalContribution(goal.id, 1.25, '', 'aporte-1')).rejects.toThrow() }
    finally { put.mockRestore() }
    expect(store().goals[0].contributions).toHaveLength(0)
    await Promise.all([store().addGoalContribution(goal.id, 1.25, '', 'aporte-1'),
      store().addGoalContribution(goal.id, 1.25, '', 'aporte-1')])
    put = failWrite()
    try { await expect(store().deleteGoal(goal.id)).rejects.toThrow() }
    finally { put.mockRestore() }
    await useDataStore.persist.rehydrate()
    expect(store().goals[0].target_amount).toBe(1250)
    expect(store().goals[0].contributions?.map((item) => item.amount)).toEqual([125])
    await store().deleteGoal(goal.id)
    await useDataStore.persist.rehydrate()
    expect(store().goals).toHaveLength(0)
  })

  it('conserva identificadores y centavos aunque se creen en el mismo instante', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace(createEmptyWorkspace())
    const clock = vi.spyOn(Date, 'now').mockReturnValue(12345)
    try {
      const store = useDataStore.getState
      const goals = await Promise.all(Array.from({ length: 60 }, (_, i) => store().addGoal({
        name: `Meta ${i}`, target_amount: 500, currency: 'USD', emoji: '🎯',
      })))
      await Promise.all(Array.from({ length: 120 }, () => store().addGoalContribution(goals[0].id, 0.29)))
      await workspaceStorage.setItem('finly-local-storage-data', '')
      await useDataStore.persist.rehydrate()
      expect(new Set(store().goals.map((goal) => goal.id)).size).toBe(60)
      const contributions = store().goals.find((goal) => goal.id === goals[0].id)?.contributions ?? []
      expect(new Set(contributions.map((item) => item.id)).size).toBe(120)
      expect(contributions.reduce((sum, item) => sum + item.amount, 0)).toBe(3480)
    } finally { clock.mockRestore() }
  }, 30000)
})
