import { ArrowRight, Rocket } from 'lucide-react'

export interface SetupStep {
  id: string
  title: string
  description: string
  done: boolean
  actionLabel: string
  onAction: () => void
}

export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const next = steps.find((step) => !step.done)
  if (!next) return null
  const completed = steps.filter((step) => step.done).length

  return (
    <section className="space-y-3 rounded-3xl border border-hairline bg-surface-container-lowest p-space-lg shadow-sm">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary-fixed/30 text-on-secondary-fixed">
          <Rocket className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-headline-sm font-bold text-on-surface">Primeros pasos</h2>
          <p className="text-body-sm text-on-surface-variant">{completed} de {steps.length} completados</p>
        </div>
      </div>
      <div className="rounded-2xl bg-surface-container-low p-4">
        <p className="text-body-sm font-semibold text-primary">Siguiente paso</p>
        <h3 className="mt-1 text-headline-sm font-bold text-on-surface">{next.title}</h3>
        <p className="mt-1 text-body-md text-on-surface-variant">{next.description}</p>
        <button type="button" onClick={next.onAction}
          className="mt-3 inline-flex min-h-12 max-w-full items-center gap-2 rounded-full bg-secondary-fixed px-3 text-body-lg font-bold text-on-secondary-fixed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          {next.actionLabel}<ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  )
}
