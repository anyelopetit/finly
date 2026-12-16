import { useEffect, type ReactNode } from 'react'

export function ObligationDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={title}
        className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-surface-container-lowest rounded-3xl p-6 shadow-2xl space-y-4">
        <h2 className="text-headline-sm font-bold text-on-surface">{title}</h2>
        {children}
      </section>
    </div>
  )
}

export const selectClass = 'w-full rounded-DEFAULT bg-surface-container-low px-4 py-3 text-on-surface'
