import { type ReactNode } from 'react'
import { useDialogFocus } from '@/components/common/useDialogFocus'

export function ObligationDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useDialogFocus<HTMLElement>(onClose)
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <section ref={dialog} role="dialog" aria-modal="true" aria-label={title}
        className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain scroll-pt-24 bg-surface-container-lowest rounded-3xl shadow-2xl">
        <h2 className="sticky top-0 z-10 bg-surface-container-lowest px-6 pt-6 pb-4 text-headline-sm font-bold text-on-surface">{title}</h2>
        <div className="px-6 pt-2 pb-6">{children}</div>
      </section>
    </div>
  )
}

export const selectClass = 'w-full rounded-DEFAULT bg-surface-container-low px-4 py-3 text-on-surface'
