import { useEffect } from 'react'
import { useUIStore } from '@/store'

export function StatusNotice() {
  const notice = useUIStore((state) => state.notice)
  const clear = useUIStore((state) => state.clearNotice)
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(clear, 4000)
    window.addEventListener('pointerdown', clear, { once: true })
    window.addEventListener('keydown', clear, { once: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', clear)
      window.removeEventListener('keydown', clear)
    }
  }, [notice, clear])
  return <div role="status" aria-live="polite" className={notice
    ? 'fixed bottom-24 left-1/2 z-[60] w-max max-w-[90vw] -translate-x-1/2 rounded-2xl bg-ink px-4 py-3 text-sm font-bold text-white shadow-lg'
    : 'sr-only'}>{notice}</div>
}
