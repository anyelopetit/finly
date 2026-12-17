import { useState } from 'react'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'
import { Button } from '@/components/ui/Button'
import { Database, RotateCcw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { hasMigrationBackup, restoreMigrationBackup } from '@/store/dataStore'

interface DemoDataSectionProps {
  isDemoMode: boolean
  onToggleDemo: () => void
  onClearAll: () => void
}

export function DemoDataSection({
  isDemoMode,
  onToggleDemo,
  onClearAll,
}: DemoDataSectionProps) {
  const [confirmRestore, setConfirmRestore] = useState(false)
  const recoveryKeys = Object.keys(window.localStorage).filter((key) => key.startsWith('finly-storage-recovery-'))

  return (
    <div className="bg-surface-container-lowest rounded-3xl p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="w-8 h-8 shrink-0 rounded-full bg-primary-fixed/40 text-primary flex items-center justify-center">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-label-lg font-bold text-on-surface">Datos de Desarrollo</h3>
            <p className="text-body-sm text-on-surface-variant">
              Alterna entre datos de ejemplo y empty states
            </p>
          </div>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-label-sm font-bold',
            isDemoMode
              ? 'bg-secondary-container/40 text-secondary'
              : 'bg-surface-container-low text-on-surface-variant'
          )}
        >
          {isDemoMode ? 'Demo' : 'Real'}
        </span>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-2xl bg-surface-container-low/60 p-3.5">
        <div className="min-w-0">
          <p className="text-label-md font-bold text-on-surface">Datos de prueba</p>
          <p className="mt-0.5 text-body-sm text-on-surface-variant leading-relaxed">
            {isDemoMode
              ? 'Estás viendo Finly con información de ejemplo. Tus datos reales quedan guardados.'
              : 'Estás en tu espacio real. Cada cuenta, movimiento y meta que cargues se guarda en este navegador.'}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 text-label-sm font-semibold text-on-surface-variant">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isDemoMode ? 'bg-secondary' : 'bg-primary'
              )}
            />
            {isDemoMode ? 'Mostrando datos de ejemplo' : 'Mostrando datos reales'}
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isDemoMode}
          aria-label="Activar o desactivar datos de prueba"
          onClick={onToggleDemo}
          className={cn(
            'relative mt-0.5 h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-200',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2',
            isDemoMode ? 'bg-primary' : 'bg-surface-container-high'
          )}
        >
          <span
            className={cn(
              'block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
              isDemoMode ? 'translate-x-5' : 'translate-x-0'
            )}
          />
        </button>
      </div>

      <p className="text-[0.875rem] leading-4 text-on-surface-variant/80">
        Al desactivar los datos de prueba vuelves a tu espacio real. Al activarlos, tu espacio real se
        conserva en este navegador y se restaura al apagarlos.
      </p>

      {recoveryKeys.map((key) => (
        <Button key={key} variant="outline" fullWidth onClick={() => {
          const url = URL.createObjectURL(new Blob([localStorage.getItem(key) || ''], { type: 'application/json' }))
          const link = document.createElement('a')
          link.href = url
          link.download = `${key}.json`
          link.click()
          URL.revokeObjectURL(url)
        }}>
          Descargar datos locales de recuperación
        </Button>
      ))}
      {hasMigrationBackup() && (
        <Button
          variant="outline"
          fullWidth
          onClick={() => setConfirmRestore(true)}
        >
          <RotateCcw className="w-4.5 h-4.5 mr-1" />
          Restaurar copia previa a la actualización
        </Button>
      )}

      <Button
        variant="outline"
        fullWidth
        onClick={onClearAll}
        className="text-error border-error/20 hover:bg-error-container/20"
      >
        <Trash2 className="w-4.5 h-4.5 mr-1" />
        Borrar datos locales y empezar de cero
      </Button>
      {confirmRestore && <ConfirmActionDialog title="Restaurar copia anterior"
        description="Se reemplazarán los datos actuales por la copia previa a la actualización. Exporta tu libro actual antes de continuar."
        confirmLabel="Restaurar copia" onClose={() => setConfirmRestore(false)}
        onConfirm={async () => {
          if (!await restoreMigrationBackup()) throw new Error('No se pudo restaurar la copia.')
          window.location.reload()
        }} />}
    </div>
  )
}
