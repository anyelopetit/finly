import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LegalPrivacyModal } from '@/features/profile/components/LegalPrivacyModal'

describe('diálogo legal', () => {
  let host: HTMLDivElement
  let opener: HTMLButtonElement
  let root: Root

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
    opener = document.createElement('button')
    host = document.createElement('div')
    document.body.append(opener, host)
    opener.focus()
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    opener.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('abre la sección solicitada y restaura el foco al cerrar', () => {
    const close = vi.fn()
    act(() => root.render(<LegalPrivacyModal isOpen initialTab="terms" onClose={close} />))
    expect(host.textContent).toContain('1. Uso del servicio')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar modal legal')
    const buttons = host.querySelectorAll('button')
    const last = buttons[buttons.length - 1]
    last.focus()
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    act(() => { last.dispatchEvent(tab) })
    expect(tab.defaultPrevented).toBe(true)
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar modal legal')
    act(() => { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(close).toHaveBeenCalledOnce()
    act(() => root.render(<LegalPrivacyModal isOpen={false} initialTab="terms" onClose={close} />))
    expect(document.activeElement).toBe(opener)
    act(() => root.render(<LegalPrivacyModal isOpen initialTab="disclaimer" onClose={close} />))
    expect(host.textContent).toContain('Orientación educativa')
  })
})
