import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, Crown, KeyRound, Sparkles, X } from 'lucide-react'
import { useUIStore, useEntitlementsStore } from '@/store'
import { cn } from '@/lib/utils'

const BENEFITS = [
  {
    title: 'USDT y tasa de mercado',
    description: 'Lleva tus stablecoins junto a tus cuentas en dólares y bolívares.',
  },
  {
    title: 'Cuentas ilimitadas',
    description: 'El plan gratis incluye 3 cuentas. Plus quita el límite.',
  },
  {
    title: 'Respaldo y segundo dispositivo',
    description: 'Próximamente: sincroniza tu espacio sin depender de una nube ajena.',
  },
  {
    title: 'El resto sigue gratis',
    description: 'Registrar, editar, transferir y exportar tus datos nunca se cobra.',
  },
]

export function PlusSheet() {
  const { isPlusSheetOpen, closePlusSheet, plusSheetContext } = useUIStore()
  const plan = useEntitlementsStore((state) => state.plan)
  const activate = useEntitlementsStore((state) => state.activate)
  const deactivate = useEntitlementsStore((state) => state.deactivate)

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const isPlus = plan === 'plus'

  const handleActivate = () => {
    const result = activate(code)
    if (!result.ok) {
      setError(result.error ?? 'Código inválido')
      return
    }
    setError('')
    setSuccess(true)
  }

  return (
    <AnimatePresence>
      {isPlusSheetOpen && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closePlusSheet}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-hairline bg-surface-container-lowest shadow-2xl sm:rounded-[28px]"
          >
            {/* Header */}
            <div className="relative overflow-hidden bg-inverse-surface px-6 pb-6 pt-5 text-inverse-on-surface">
              <div className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-secondary-fixed/20 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-fixed/20 px-2.5 py-1 text-[0.875rem] font-bold uppercase tracking-wider text-secondary-fixed">
                    <Crown className="h-3.5 w-3.5" />
                    Finly Plus
                  </span>
                  <h2 className="mt-3 text-title-lg font-extrabold leading-tight text-white">
                    {isPlus
                      ? 'Tu plan Plus está activo'
                      : plusSheetContext === 'usdt'
                        ? 'USDT es parte de Plus'
                        : plusSheetContext === 'accounts'
                          ? 'Sigue sumando cuentas'
                          : plusSheetContext === 'goals'
                            ? 'Ordena tu dinero por metas'
                            : 'Un poco más de Finly'}
                  </h2>
                  <p className="mt-1 text-body-sm text-surface-container-high">
                    Lo esencial es gratis para siempre: registrar, editar, transferir y exportar
                    tus datos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closePlusSheet}
                  className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <ul className="space-y-3">
                {BENEFITS.map((benefit) => (
                  <li key={benefit.title} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-6 w-6 flex-shrink-0 place-items-center rounded-full bg-secondary-fixed/25 text-secondary-fixed-variant">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <div>
                      <p className="text-label-md font-bold text-on-surface">{benefit.title}</p>
                      <p className="text-body-sm text-on-surface-variant">{benefit.description}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {isPlus ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-2xl border border-secondary-fixed/40 bg-secondary-fixed/10 px-4 py-3 text-label-md font-semibold text-secondary-fixed-variant">
                    <Sparkles className="h-4 w-4" />
                    Plus activo en este dispositivo
                  </div>
                  <button
                    type="button"
                    onClick={deactivate}
                    className="w-full rounded-2xl border border-hairline px-4 py-2.5 text-label-md font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low"
                  >
                    Desactivar Plus en este dispositivo
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <label className="flex items-center gap-1.5 text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant">
                    <KeyRound className="h-3.5 w-3.5" />
                    Código de activación
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={code}
                      onChange={(event) => {
                        setCode(event.target.value)
                        setError('')
                      }}
                      placeholder="FINLY-PLUS-..."
                      autoCapitalize="characters"
                      className={cn(
                        'h-11 flex-1 rounded-2xl border bg-surface-container-low px-4 text-label-md font-semibold uppercase tracking-wide text-on-surface outline-none transition-colors placeholder:normal-case placeholder:tracking-normal placeholder:text-on-surface-variant/60 focus:border-primary',
                        error ? 'border-error' : 'border-hairline'
                      )}
                    />
                    <button
                      type="button"
                      onClick={handleActivate}
                      disabled={!code.trim()}
                      className="h-11 rounded-2xl bg-primary px-5 text-label-md font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40"
                    >
                      Activar
                    </button>
                  </div>
                  {error && <p className="text-[0.875rem] font-medium text-error">{error}</p>}
                  {success && (
                    <p className="text-[0.875rem] font-medium text-secondary-fixed-variant">
                      ¡Listo! Plus quedó activo en este dispositivo.
                    </p>
                  )}
                  <p className="text-[0.875rem] leading-4 text-on-surface-variant/80">
                    La activación es local y sin cuentas: el código se valida en tu teléfono. No
                    enviamos tus datos a ningún servidor.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
