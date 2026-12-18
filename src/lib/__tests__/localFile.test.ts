// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
const native = vi.hoisted(() => ({ platform: 'android', save: vi.fn() }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => native.platform },
  registerPlugin: () => ({ save: native.save }),
}))
import { saveLocalFile } from '../csv'

describe('exportación local', () => {
  beforeEach(() => { native.platform = 'android'; native.save.mockReset() })
  it('confirma la escritura nativa y transmite el contenido íntegro', async () => {
    native.save.mockResolvedValue({ saved: true })
    expect(await saveLocalFile('finly-respaldo-2026-12-18.json', '{"x":1}', 'application/json')).toContain('guardado')
    expect(native.save).toHaveBeenCalledWith({ filename: 'finly-respaldo-2026-12-18.json', content: '{"x":1}' })
  })
  it('distingue cancelación y error y añade BOM solo al CSV', async () => {
    native.save.mockResolvedValue({ saved: false })
    expect(await saveLocalFile('finly-cuentas.csv', 'Cuenta')).toContain('Cancelaste')
    expect(native.save).toHaveBeenCalledWith({ filename: 'finly-cuentas.csv', content: '\uFEFFCuenta' })
    native.save.mockRejectedValue(new Error('storage'))
    await expect(saveLocalFile('finly-cuentas.csv', 'Cuenta')).rejects.toThrow('storage')
  })
})
