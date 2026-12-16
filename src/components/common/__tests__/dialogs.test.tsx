import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmActionDialog } from '../ConfirmActionDialog'
import { HumanDateInput } from '../HumanDateInput'

let root: Root
let container: HTMLDivElement

beforeEach(() => {
  ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

describe('diálogos guiados', () => {
  it('muestra fechas en español y conserva el valor editable', () => {
    act(() => root.render(<HumanDateInput label="Fecha" value="2027-01-31" onChange={() => {}} />))
    expect(container.textContent).toContain('31 ene 2027')
    expect(container.querySelector('input')?.value).toBe('2027-01-31')
  })

  it('permite volver con Escape y conserva el diálogo cuando falla la acción', async () => {
    const close = vi.fn()
    const confirm = vi.fn().mockRejectedValue(new Error('Sin espacio'))
    act(() => root.render(<ConfirmActionDialog title="Deshacer" description="Se ajustará el saldo."
      confirmLabel="Confirmar" onClose={close} onConfirm={confirm} />))
    await act(async () => { container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Sin espacio')
    expect(close).not.toHaveBeenCalled()
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(close).toHaveBeenCalledOnce()
  })
})
