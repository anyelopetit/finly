import { useState } from 'react'
import { motion } from 'framer-motion'
import { ShieldCheck, AlertTriangle, ChevronRight, FileText } from 'lucide-react'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore } from '@/store'
import { ProfileForm } from '../components/ProfileForm'
import { PreferencesSection } from '../components/PreferencesSection'
import { DemoDataSection } from '../components/DemoDataSection'
import { LegalPrivacyModal } from '../components/LegalPrivacyModal'
import type { Profile } from '@/types'

export default function ProfilePage() {
  const { profile, updateProfile, isDemoMode, setDemoMode, clearAllData } = useDataStore()
  const { exchangeRate, setManualRate } = useCurrencyStore()
  const [savedNotice, setSavedNotice] = useState(false)
  const [legalModalOpen, setLegalModalOpen] = useState(false)
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms' | 'disclaimer'>('privacy')

  const openLegal = (tab: 'privacy' | 'terms' | 'disclaimer') => {
    setLegalTab(tab)
    setLegalModalOpen(true)
  }

  const handleSave = (updates: Partial<Profile>, newRate: number) => {
    updateProfile(updates)
    if (newRate > 0) {
      setManualRate(newRate)
    }
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  const handleToggleDemo = () => {
    setDemoMode(!isDemoMode)
  }

  const handleClearAll = () => {
    if (
      window.confirm(
        'Esto borrará tus cuentas, movimientos, metas y deudas guardados en este navegador. No se puede deshacer.'
      )
    ) {
      clearAllData()
    }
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
      <DemoDataSection
        isDemoMode={isDemoMode}
        onToggleDemo={handleToggleDemo}
        onClearAll={handleClearAll}
      />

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
    </div>
  )
}
