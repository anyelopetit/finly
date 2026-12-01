import { motion } from 'framer-motion'
import { ArrowRight, Check, Rocket } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SetupStep {
  id: string
  title: string
  description: string
  done: boolean
  actionLabel: string
  onAction: () => void
}

interface SetupChecklistProps {
  steps: SetupStep[]
}

export function SetupChecklist({ steps }: SetupChecklistProps) {
  const doneCount = steps.filter((step) => step.done).length
  const activeIndex = steps.findIndex((step) => !step.done)
  const progress = Math.round((doneCount / steps.length) * 100)

  if (doneCount === steps.length) return null

  return (
    <div className="rounded-3xl border border-hairline/70 bg-surface-container-lowest p-space-lg shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-secondary-fixed/30 text-on-secondary-container">
            <Rocket className="h-[18px] w-[18px]" />
          </div>
          <div>
            <h2 className="text-headline-sm font-bold text-on-surface">Primeros pasos</h2>
            <p className="text-label-sm text-on-surface-variant">Hacia tu tranquilidad financiera</p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-primary-fixed px-2.5 py-1 text-label-sm font-bold text-on-primary-fixed">
          {doneCount} de {steps.length}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary-fixed/30">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
          className="h-full rounded-full bg-secondary-fixed"
        />
      </div>

      <div className="space-y-2 pt-0.5">
        {steps.map((step, index) => {
          const active = index === activeIndex
          const done = step.done
          return (
            <div
              key={step.id}
              className={cn(
                'flex items-start gap-2.5 rounded-2xl border p-3 transition-colors',
                active
                  ? 'border-secondary-fixed/70 bg-surface-container-low'
                  : 'border-transparent bg-surface-container-low/40'
              )}
            >
              <div
                className={cn(
                  'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-label-md font-bold',
                  done
                    ? 'bg-secondary-fixed text-on-secondary-fixed'
                    : active
                      ? 'bg-primary text-white'
                      : 'bg-surface-container-high text-on-surface-variant'
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className={cn(
                      'text-label-lg font-semibold',
                      done ? 'text-on-surface/60' : 'text-on-surface'
                    )}
                  >
                    {step.title}
                  </h3>
                </div>
                {!done && (
                  <p className="mt-0.5 text-body-sm leading-relaxed text-on-surface-variant">
                    {step.description}
                  </p>
                )}

                {active && (
                  <button
                    type="button"
                    onClick={step.onAction}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-secondary-fixed px-3.5 py-1.5 text-label-sm font-bold text-on-secondary-fixed shadow-fab transition-transform active:scale-95"
                  >
                    {step.actionLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
