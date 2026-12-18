import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { usePrivacyStore, useUIStore } from '@/store'

export function StatusNotice() {
  const notice = useUIStore((state) => state.notice)
  const transactionId = useUIStore((state) => state.noticeTransactionId)
  const hidden = usePrivacyStore((state) => state.isHidden)
  const clear = useUIStore((state) => state.clearNotice)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => {
      if (!ref.current?.contains(document.activeElement)) clear()
    }, transactionId ? 9000 : 4000)
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) clear()
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') clear() }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
    }
  }, [notice, transactionId, clear])
  return <div ref={ref} role="status" aria-live="polite" className={notice
    ? 'fixed bottom-32 left-1/2 z-[60] flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-2xl bg-inverse-surface px-4 py-2 text-sm font-bold text-white shadow-lg'
    : 'sr-only'}>
    <span className="min-w-0 break-words">{hidden && transactionId ? 'Movimiento guardado' : notice}</span>
    {transactionId && <Link to={'/movimientos/' + encodeURIComponent(transactionId)} onClick={clear}
      onBlur={clear} className="grid min-h-12 shrink-0 place-items-center text-secondary-fixed underline">Revisar</Link>}
  </div>
}
