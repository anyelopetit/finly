import { useEffect, useRef } from 'react'

export function useDialogFocus<T extends HTMLElement = HTMLFormElement>(onClose: () => void, enabled = true) {
  const form = useRef<T>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!enabled) return
    const previous = document.activeElement as HTMLElement | null
    const element = form.current
    const controls = () => Array.from(element?.querySelectorAll<HTMLElement>(
      'button, input:not([type="hidden"]), select, textarea, a[href], summary, [contenteditable="true"], [tabindex]'
    ) ?? []).filter((item) => item.tabIndex >= 0 && !item.matches(':disabled') &&
      !item.closest('[inert]') && item.getClientRects().length > 0 && getComputedStyle(item).visibility !== 'hidden')
    controls()[0]?.focus({ preventScroll: true })
    const handleKey = (event: KeyboardEvent) => {
      const activeDialog = document.activeElement?.closest('[role="dialog"][aria-modal="true"]')
      if (activeDialog && activeDialog !== element) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close.current()
      } else if (event.key === 'Tab') {
        const items = controls()
        if (!items.length) return
        if (!element?.contains(document.activeElement)) {
          event.preventDefault()
          const target = event.shiftKey ? items[items.length - 1] : items[0]
          target.focus()
        } else if (event.shiftKey && document.activeElement === items[0]) {
          event.preventDefault()
          items[items.length - 1].focus()
        } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
          event.preventDefault()
          items[0].focus()
        }
      }
    }
    document.addEventListener('keydown', handleKey, true)
    return () => {
      document.removeEventListener('keydown', handleKey, true)
      previous?.focus({ preventScroll: true })
    }
  }, [enabled])
  return form
}
