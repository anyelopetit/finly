import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ShieldCheck, AlertTriangle, ChevronRight, FileText, Download } from 'lucide-react'
import { replaceWorkspace, useDataStore } from '@/store/dataStore'
import { createWorkspaceBackup, parseWorkspaceBackup } from '@/lib/workspaceBackup'
import type { WorkspaceData } from '@/lib/emptyData'
import { readPreviousWorkspaceBackup } from '@/store/workspaceStorage'
import { useCurrencyStore } from '@/store'
import { calculateAccountBalances } from '@/lib/accounts'
import { exportAccountsCsv, exportTransactionsCsv, exportWorkspaceJson } from '@/lib/csv'
import { ProfileForm } from '../components/ProfileForm'
import { PreferencesSection } from '../components/PreferencesSection'
import { DiagnosticsSection } from '../components/DiagnosticsSection'
import { PilotConsent } from '../components/PilotConsent'
import { DemoDataSection } from '../components/DemoDataSection'
import { LegalPrivacyModal } from '../components/LegalPrivacyModal'
import type { Profile } from '@/types'
import { ChevronDown } from 'lucide-react'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'

const countLabel = (count: number, singular: string, plural: string) => `${count} ${count === 1 ? singular : plural}`

export default function ProfilePage() {
  const {
    profile,
    updateProfile,
    saveManualRate,
    isDemoMode,
    setDemoMode,
    clearAllData,
    accounts,
    transactions,
    categories,
    transfers,
    goals,
    debts,
    obligations,
    obligationEvents,
  } = useDataStore()
  const { exchangeRate, ratesHistory } = useCurrencyStore()
  const [savedNotice, setSavedNotice] = useState(false)
  const [exportNotice, setExportNotice] = useState('')
  const [copyDate, setCopyDate] = useState('')
  const download = async (save: Promise<string>) => {
    setExportNotice('Preparando el archivo…')
    try { setExportNotice(await save) }
    catch { setExportNotice('No se pudo guardar el archivo. Comprueba el espacio disponible y vuelve a intentarlo.') }
  }
  const [importNotice, setImportNotice] = useState('')
  const [pendingBackup, setPendingBackup] = useState<WorkspaceData | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [previousBackup, setPreviousBackup] = useState<unknown>(null)
  const [legalModalOpen, setLegalModalOpen] = useState(false)
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms' | 'disclaimer'>('privacy')
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    void readPreviousWorkspaceBackup().then(setPreviousBackup).catch(() => {})
  }, [])

  const openLegal = (tab: 'privacy' | 'terms' | 'disclaimer') => {
    setLegalTab(tab)
    setLegalModalOpen(true)
  }

  const handleSave = async (updates: Partial<Profile>, newRate?: number) => {
    if (Object.keys(updates).length) await updateProfile(updates)
    if (newRate != null && newRate > 0) {
      await saveManualRate(newRate)
    }
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  const handleToggleDemo = () => {
    setDemoMode(!isDemoMode)
  }

  const handleClearAll = () => {
    setConfirmClear(true)
  }

  return (
    <div className="flex flex-col w-full pb-8 space-y-4 pt-1 max-w-md mx-auto">
      {/* Header */}
      <h1 className="text-headline-lg text-on-surface font-bold tracking-tight">
        Ajustes y Perfil
      </h1>

      {savedNotice && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-secondary-container/40 border border-secondary text-secondary p-3 rounded-2xl text-label-md font-bold text-center"
        >
          ✓ Cambios guardados correctamente
        </motion.div>
      )}

      {/* Profile Form */}
      <ProfileForm
        profile={profile}
        exchangeRate={exchangeRate}
        onSave={handleSave}
      />

      {/* Preferences Section */}
      <PreferencesSection />

      {/* Data export — free, local, no account */}
      <div className="bg-surface-container rounded-3xl p-5 border border-outline-variant/30 space-y-3">
        <div className="flex items-center gap-2">
          <Download className="w-5 h-5 text-primary" />
          <h2 className="text-title-medium font-bold text-on-surface">Tus datos, siempre tuyos</h2>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          Tu libro está en esta instalación. Guarda una copia fuera del teléfono para poder cambiar de dispositivo.
          El archivo contiene datos financieros legibles. Guárdalo en un lugar privado.
        </p>
          <button
            type="button"
            onClick={() =>
              download(exportWorkspaceJson(createWorkspaceBackup({
                profile,
                accounts,
                categories,
                transactions,
                transfers,
                goals,
                debts,
                obligations,
                obligationEvents,
                rateHistory: ratesHistory,
                moneyUnit: 'minor',
              })))
            }
            className="min-h-12 w-full rounded-2xl bg-primary px-4 py-3 text-base font-bold text-white"
          >
            Guardar una copia (JSON)
          </button>
        <details>
          <summary className="min-h-12 cursor-pointer py-3 text-sm font-bold text-primary">Exportar a una hoja de cálculo</summary>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => download(exportTransactionsCsv(transactions, categories, accounts))}
            className="flex-1 rounded-2xl bg-surface-container-low px-4 py-3 text-label-md font-bold text-primary transition-transform active:scale-[0.99]"
          >
            Movimientos (CSV)
          </button>
          <button
            type="button"
            onClick={() =>
              download(exportAccountsCsv(accounts, calculateAccountBalances(accounts, transactions)))
            }
            className="flex-1 rounded-2xl border border-hairline bg-surface-container-lowest px-4 py-2.5 text-label-md font-bold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            Cuentas (CSV)
          </button>
          </div>
        </details>
        {exportNotice && <p role="status" className="text-sm text-on-surface">{exportNotice}</p>}
        <label className="block text-label-md font-bold text-primary">
          Abrir una copia en este teléfono
          <span className="mt-2 block w-fit cursor-pointer rounded-xl border border-hairline bg-surface-container-lowest px-4 py-2 focus-within:ring-2 focus-within:ring-primary">
            Elegir archivo JSON
          <input type="file" accept=".json,application/json" className="sr-only" onChange={async (event) => {
            const input = event.currentTarget
            const file = input.files?.[0]
            if (!file) return
            setPendingBackup(null)
            setImportNotice('')
            try {
              const backup = parseWorkspaceBackup(await file.text())
              setCopyDate(backup.exportedAt ? new Date(backup.exportedAt).toLocaleString('es-VE') : 'Sin fecha de exportación')
              setPendingBackup(backup)
            } catch (cause) {
              const detail = cause instanceof Error && cause.message.includes('comisión') ? 'Revisa las comisiones de las transferencias.'
                : cause instanceof Error && cause.message.includes('date') ? 'Revisa las fechas del archivo.' : 'Revisa el archivo y su versión.'
              setImportNotice('No se pudo restaurar el respaldo. ' + detail)
            } finally {
              input.value = ''
            }
          }} />
          </span>
        </label>
        {pendingBackup && <section aria-label="Vista previa del respaldo" className="space-y-2 rounded-2xl bg-surface-container-lowest p-4">
          <h3 className="font-bold text-on-surface">Vista previa del respaldo</h3>
          <p className="text-sm">{copyDate}</p>
          <p className="text-body-sm text-on-surface-variant">
            {[
              countLabel(pendingBackup.accounts.length, 'cuenta', 'cuentas'),
              countLabel(pendingBackup.transactions.length, 'movimiento', 'movimientos'),
              countLabel(pendingBackup.transfers.length, 'transferencia', 'transferencias'),
              countLabel(pendingBackup.rateHistory?.length ?? 0, 'tasa', 'tasas'),
              countLabel(pendingBackup.goals.length, 'meta', 'metas'),
              countLabel((pendingBackup.obligations ?? []).length, 'obligación', 'obligaciones'),
              countLabel(pendingBackup.debts.filter((d) => !(pendingBackup.obligations ?? []).some((o) => o.legacyDebtId === d.id)).length, 'deuda anterior', 'deudas anteriores'),
            ].join(' · ')}
          </p>
          <p className="text-body-sm text-on-surface-variant">Esta copia reemplazará tu libro actual. Podrás descargar la versión inmediatamente anterior.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={restoring} className="rounded-xl bg-primary px-4 py-2 text-label-md font-bold text-white" onClick={async () => {
              setRestoring(true)
              try {
                await replaceWorkspace(pendingBackup)
                void readPreviousWorkspaceBackup().then(setPreviousBackup).catch(() => {})
                setPendingBackup(null)
                setImportNotice('Respaldo restaurado correctamente.')
              } catch {
                setImportNotice('No se pudo restaurar el respaldo. El libro anterior se conserva.')
              } finally {
                setRestoring(false)
              }
            }}>{restoring ? 'Restaurando…' : 'Restaurar libro'}</button>
            <button type="button" disabled={restoring} className="rounded-xl px-4 py-2 text-label-md font-bold text-primary" onClick={() => setPendingBackup(null)}>Cancelar</button>
          </div>
        </section>}
        {previousBackup != null && <button type="button" className="text-label-md font-bold text-primary" onClick={() => download(exportWorkspaceJson(previousBackup))}>
          Descargar copia anterior
        </button>}
        {importNotice && <p role="status" className="text-body-sm text-on-surface">{importNotice}</p>}
      </div>

      <details className="group rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between text-headline-sm font-bold text-on-surface">Diagnóstico y participación <ChevronDown aria-hidden="true" className="h-4 w-4 group-open:rotate-180" /></summary>
        <div className="space-y-3 pt-2"><DiagnosticsSection /><PilotConsent /></div>
      </details>

      {/* Legal & Compliance Section */}
      <div className="bg-surface-container rounded-3xl p-5 border border-outline-variant/30 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <h2 className="text-title-medium font-bold text-on-surface">Legal y Privacidad</h2>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          Cumplimiento normativo, seguridad de datos locales y declaración de no custodia financiera.
        </p>

        <div className="divide-y divide-outline-variant/20 pt-1">
          <button
            type="button"
            onClick={() => openLegal('privacy')}
            className="w-full py-3 flex items-center justify-between text-left group hover:opacity-80 transition-opacity"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <div>
                <p className="text-body-md font-semibold text-on-surface">Política de Privacidad</p>
                <p className="text-body-xs text-on-surface-variant">Cómo se guardan tus datos</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant group-hover:translate-x-0.5 transition-transform" />
          </button>

          <button
            type="button"
            onClick={() => openLegal('disclaimer')}
            className="w-full py-3 flex items-center justify-between text-left group hover:opacity-80 transition-opacity"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <div>
                <p className="text-body-md font-semibold text-on-surface">Aviso Legal y Financiero</p>
                <p className="text-body-xs text-on-surface-variant">No custodial · Registro personal informativo</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant group-hover:translate-x-0.5 transition-transform" />
          </button>

          <button
            type="button"
            onClick={() => openLegal('terms')}
            className="w-full py-3 flex items-center justify-between text-left group hover:opacity-80 transition-opacity"
          >
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-on-surface-variant" />
              <div>
                <p className="text-body-md font-semibold text-on-surface">Términos de Servicio</p>
                <p className="text-body-xs text-on-surface-variant">Condiciones de uso y alcance de la app</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>

      {/* Development / Demo Data Management */}
      <details className="group rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between text-headline-sm font-bold text-on-surface">Datos de prueba y recuperación <ChevronDown aria-hidden="true" className="h-4 w-4 group-open:rotate-180" /></summary>
        <DemoDataSection isDemoMode={isDemoMode} onToggleDemo={handleToggleDemo} onClearAll={handleClearAll} />
      </details>

      {/* Footer Info */}
      <div className="text-center text-body-sm text-on-surface-variant py-4 space-y-1">
        <p className="font-semibold">Finly · Libro v5 · Versión {import.meta.env.VITE_BUILD_ID || 'local'}</p>
        <p>Tu libro se guarda en este dispositivo.</p>
      </div>

      {/* Legal & Privacy Modal */}
      <LegalPrivacyModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={legalTab}
      />
      {confirmClear && <ConfirmActionDialog title="Borrar datos locales"
        description="Se eliminarán el libro, los borradores y las copias internas de esta instalación. Los archivos que descargaste y los conteos del piloto se conservan. Esta acción no se puede deshacer."
        confirmLabel="Borrar datos" onClose={() => setConfirmClear(false)}
        onConfirm={async () => {
          await clearAllData()
          setPreviousBackup(null)
          setPendingBackup(null)
          setImportNotice('')
          window.location.reload()
        }} />}
    </div>
  )
}
