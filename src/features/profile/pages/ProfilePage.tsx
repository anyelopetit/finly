import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ShieldCheck, AlertTriangle, ChevronRight, FileText, Download } from 'lucide-react'
import { replaceWorkspace, useDataStore } from '@/store/dataStore'
import { createWorkspaceBackup, parseWorkspaceBackup } from '@/lib/workspaceBackup'
import type { WorkspaceData } from '@/lib/emptyData'
import { readPreviousWorkspaceBackup } from '@/store/workspaceStorage'
import { useCurrencyStore, useUIStore, useEntitlementsStore } from '@/store'
import { calculateAccountBalances } from '@/lib/accounts'
import { exportAccountsCsv, exportTransactionsCsv, exportWorkspaceJson } from '@/lib/csv'
import { ProfileForm } from '../components/ProfileForm'
import { PreferencesSection } from '../components/PreferencesSection'
import { DiagnosticsSection } from '../components/DiagnosticsSection'
import { PilotConsent } from '../components/PilotConsent'
import { DemoDataSection } from '../components/DemoDataSection'
import { LegalPrivacyModal } from '../components/LegalPrivacyModal'
import type { Profile } from '@/types'
import { Crown, ChevronDown } from 'lucide-react'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'

const countLabel = (count: number, singular: string, plural: string) => `${count} ${count === 1 ? singular : plural}`

export default function ProfilePage() {
  const {
    profile,
    updateProfile,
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
  const { exchangeRate, setManualRate, ratesHistory } = useCurrencyStore()
  const openPlusSheet = useUIStore((state) => state.openPlusSheet)
  const plan = useEntitlementsStore((state) => state.plan)
  const [savedNotice, setSavedNotice] = useState(false)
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

  const handleSave = (updates: Partial<Profile>, newRate?: number) => {
    if (Object.keys(updates).length) updateProfile(updates)
    if (newRate != null && newRate > 0) {
      setManualRate(newRate)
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
          Exporta lo que registraste en cualquier momento. No pedimos cuenta, no bloqueamos la
          salida y no enviamos nada a un servidor.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => exportTransactionsCsv(transactions, categories, accounts)}
            className="flex-1 rounded-2xl bg-primary px-4 py-2.5 text-label-md font-bold text-white transition-transform active:scale-[0.99]"
          >
            Movimientos (CSV)
          </button>
          <button
            type="button"
            onClick={() =>
              exportAccountsCsv(accounts, calculateAccountBalances(accounts, transactions))
            }
            className="flex-1 rounded-2xl border border-hairline bg-surface-container-lowest px-4 py-2.5 text-label-md font-bold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            Cuentas (CSV)
          </button>
          <button
            type="button"
            onClick={() =>
              exportWorkspaceJson(createWorkspaceBackup({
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
              }))
            }
            className="flex-1 rounded-2xl border border-hairline bg-surface-container-lowest px-4 py-2.5 text-label-md font-bold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            Respaldo (JSON)
          </button>
        </div>
        <p className="text-body-sm text-on-surface-variant">El respaldo contiene datos financieros sensibles.</p>
        <label className="block text-label-md font-bold text-primary">
          Importar respaldo JSON
          <span className="mt-2 block w-fit cursor-pointer rounded-xl border border-hairline bg-surface-container-lowest px-4 py-2 focus-within:ring-2 focus-within:ring-primary">
            Elegir archivo JSON
          <input type="file" accept=".json,application/json" className="sr-only" onChange={async (event) => {
            const input = event.currentTarget
            const file = input.files?.[0]
            if (!file) return
            setPendingBackup(null)
            setImportNotice('')
            try {
              setPendingBackup(parseWorkspaceBackup(await file.text()))
            } catch {
              setImportNotice('No se pudo restaurar el respaldo. Revisa el archivo y su versión.')
            } finally {
              input.value = ''
            }
          }} />
          </span>
        </label>
        {pendingBackup && <section aria-label="Vista previa del respaldo" className="space-y-2 rounded-2xl bg-surface-container-lowest p-4">
          <h3 className="font-bold text-on-surface">Vista previa del respaldo</h3>
          <p className="text-body-sm text-on-surface-variant">
            {[
              countLabel(pendingBackup.accounts.length, 'cuenta', 'cuentas'),
              countLabel(pendingBackup.transactions.length, 'movimiento', 'movimientos'),
              countLabel(pendingBackup.transfers.length, 'transferencia', 'transferencias'),
              countLabel(pendingBackup.goals.length, 'meta', 'metas'),
              countLabel((pendingBackup.obligations ?? []).length, 'obligación', 'obligaciones'),
              countLabel(pendingBackup.debts.filter((d) => !(pendingBackup.obligations ?? []).some((o) => o.legacyDebtId === d.id)).length, 'deuda anterior', 'deudas anteriores'),
            ].join(' · ')}
          </p>
          <p className="text-body-sm text-on-surface-variant">Se guardará una copia del libro actual antes de reemplazarlo.</p>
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
        {previousBackup != null && <button type="button" className="text-label-md font-bold text-primary" onClick={() => exportWorkspaceJson(previousBackup)}>
          Descargar copia anterior
        </button>}
        {importNotice && <p role="status" className="text-body-sm text-on-surface">{importNotice}</p>}
      </div>

      {/* Plan */}
      <div className="flex items-center justify-between gap-3 rounded-3xl border border-outline-variant/30 bg-surface-container p-5">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-primary-fixed/40 text-primary">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-title-medium font-bold text-on-surface">
              {plan === 'plus' ? 'Finly Plus' : 'Plan gratis'}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              {plan === 'plus'
                ? 'USDT y cuentas ilimitadas activos en este dispositivo.'
                : 'Lo esencial es gratis. Plus agrega USDT y cuentas ilimitadas.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openPlusSheet()}
          className="shrink-0 rounded-full bg-primary px-3.5 py-2 text-label-sm font-bold text-white transition-transform active:scale-95"
        >
          {plan === 'plus' ? 'Ver plan' : 'Activar Plus'}
        </button>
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
                <p className="text-body-xs text-on-surface-variant">Datos 100% locales en tu dispositivo</p>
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
        <p className="font-semibold">Finly MVP · v1.0.0</p>
        <p>Almacenamiento local activo · Listo para conectar Supabase</p>
      </div>

      {/* Legal & Privacy Modal */}
      <LegalPrivacyModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={legalTab}
      />
      {confirmClear && <ConfirmActionDialog title="Borrar datos locales"
        description="Se borrarán las cuentas, movimientos, metas y deudas de este dispositivo. Descarga un respaldo antes de continuar."
        confirmLabel="Borrar datos" onClose={() => setConfirmClear(false)}
        onConfirm={async () => { clearAllData() }} />}
    </div>
  )
}
