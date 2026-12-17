import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PwaUpdateNotice, PwaUpdateProvider } from '@/components/common/PwaUpdateNotice'

describe('aviso de actualización PWA', () => {
  let root: Root
  let host: HTMLDivElement
  let originalWorker: PropertyDescriptor | undefined
  let worker: EventTarget & { state: string; postMessage: ReturnType<typeof vi.fn> }
  let registration: EventTarget & { waiting: typeof worker | null; installing: typeof worker | null }
  let serviceWorker: EventTarget & { controller: object | null; register: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    vi.stubEnv('PROD', true)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    originalWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker')
    worker = Object.assign(new EventTarget(), { state: 'installing', postMessage: vi.fn() })
    registration = Object.assign(new EventTarget(), { waiting: null, installing: null })
    serviceWorker = Object.assign(new EventTarget(), { controller: null, register: vi.fn().mockResolvedValue(registration) })
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: serviceWorker })
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    if (originalWorker) Object.defineProperty(navigator, 'serviceWorker', originalWorker)
    else Reflect.deleteProperty(navigator, 'serviceWorker')
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  async function renderNotice() {
    await act(async () => {
      root.render(<PwaUpdateProvider><PwaUpdateNotice /></PwaUpdateProvider>)
    })
  }

  it('no avisa en la primera instalación y ofrece una versión posterior sin activarla', async () => {
    await renderNotice()
    expect(host.querySelector('aside')).toBeNull()
    act(() => {
      serviceWorker.controller = {}
      registration.installing = worker
      registration.dispatchEvent(new Event('updatefound'))
      registration.waiting = worker
      worker.state = 'installed'
      worker.dispatchEvent(new Event('statechange'))
    })
    expect(host.textContent).toContain('Hay una actualización de Finly')
    expect(worker.postMessage).not.toHaveBeenCalled()
    const buttons = host.querySelectorAll('button')
    act(() => buttons[0].click())
    expect(host.querySelector('aside')).toBeNull()
  })

  it('activa la versión pendiente solo cuando se confirma', async () => {
    serviceWorker.controller = {}
    registration.waiting = worker
    await renderNotice()
    act(() => host.querySelectorAll('button')[1].click())
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith('SKIP_WAITING')
  })
})
