import { motion } from 'framer-motion'
import {
  ArrowRight,
  BarChart3,
  Check,
  Lock,
  PieChart,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { useDataStore } from '@/store/dataStore'
import { useUIStore } from '@/store'
import { cn } from '@/lib/utils'

const PREVIEWS = [
  {
    icon: PieChart,
    title: 'Distribución por categoría',
    description: 'Descubre en qué se va tu dinero.',
  },
  {
    icon: BarChart3,
    title: 'Ritmo mensual',
    description: 'Compara ingresos y gastos mes a mes.',
  },
  {
    icon: ShieldCheck,
    title: 'Fondo de emergencia',
    description: 'Calcula cuántos meses estás cubierto.',
  },
]

export function AnalyticsEmptyState() {
  const { accounts, transactions, profile } = useDataStore()
  const { openAddTransaction } = useUIStore()

  const hasAccount = accounts.length > 0
  const movementCount = transactions.length
  const hasMovements = movementCount >= 3
  const isCalibrated = Boolean(profile.is_financial_profile_calibrated)
  const doneCount = [hasAccount, hasMovements, isCalibrated].filter(Boolean).length

  const requirements = [
    {
      id: 'account',
      title: 'Una cuenta con saldo inicial',
      hint: 'Es el punto de partida de tu balance.',
      done: hasAccount,
    },
    {
      id: 'movements',
      title: 'Al menos 3 movimientos',
      hint: `${Math.min(movementCount, 3)} de 3 registrados`,
      done: hasMovements,
    },
    {
      id: 'calibration',
      title: 'Tu contexto mensual',
      hint: 'Ingreso estimado, gastos fijos y prioridad.',
      done: isCalibrated,
    },
  ]

  const nextAction = !hasAccount
    ? { label: 'Configurar mi cuenta', onClick: openAddTransaction }
    : !hasMovements
      ? { label: 'Registrar un movimiento', onClick: openAddTransaction }
      : null

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-hairline/70 bg-surface-container-lowest p-space-lg shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-primary-fixed/40 text-primary">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-headline-sm font-bold text-on-surface">
                Tu diagnóstico empieza con datos
              </h2>
              <p className="text-label-sm text-on-surface-variant">
                Sin números inventados: solo mostramos lo que realmente existe.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-primary-fixed px-2.5 py-1 text-label-sm font-bold text-on-primary-fixed">
            {doneCount} de 3
          </span>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-primary-fixed/30">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(doneCount / 3) * 100}%` }}
            transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            className="h-full rounded-full bg-secondary-fixed"
          />
        </div>

        <div className="mt-4 space-y-2">
          {requirements.map((requirement) => (
            <div
              key={requirement.id}
              className="flex items-start gap-2.5 rounded-2xl bg-surface-container-low/50 p-3"
            >
              <div
                className={cn(
                  'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full',
                  requirement.done
                    ? 'bg-secondary-fixed text-on-secondary-fixed'
                    : 'bg-surface-container-high text-on-surface-variant'
                )}
              >
                {requirement.done ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                ) : (
                  <Wallet className="h-3 w-3" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'text-label-md font-bold',
                    requirement.done ? 'text-on-surface/60' : 'text-on-surface'
                  )}
                >
                  {requirement.title}
                </p>
                <p className="text-label-sm text-on-surface-variant">{requirement.hint}</p>
              </div>
            </div>
          ))}
        </div>

        {nextAction ? (
          <button
            type="button"
            onClick={nextAction.onClick}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-secondary-fixed px-4 py-3 text-label-md font-bold text-on-secondary-fixed shadow-fab transition-transform active:scale-[0.99]"
          >
            {nextAction.label}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <p className="mt-4 rounded-2xl bg-secondary-container/20 p-3 text-center text-label-sm font-semibold text-secondary">
            Ya tienes lo necesario. Completa el diagnóstico de arriba para afinar tus análisis.
          </p>
        )}
      </div>

      <div className="rounded-3xl border border-hairline/60 bg-surface-container-lowest p-space-lg shadow-sm">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-on-surface-variant" />
          <h3 className="text-label-lg font-bold text-on-surface">Lo que vas a desbloquear</h3>
        </div>
        <div className="mt-3 space-y-2">
          {PREVIEWS.map((preview) => {
            const Icon = preview.icon
            return (
              <div
                key={preview.title}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-outline-variant/50 bg-surface-container-low/30 p-3"
              >
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant/70">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-label-md font-semibold text-on-surface/70">{preview.title}</p>
                  <p className="text-label-sm text-on-surface-variant/70">{preview.description}</p>
                </div>
                <Lock className="h-3.5 w-3.5 shrink-0 text-on-surface-variant/40" />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
