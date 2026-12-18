import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ShieldCheck, FileText, AlertTriangle, ChevronRight, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useDialogFocus } from '@/components/common/useDialogFocus'

interface LegalPrivacyModalProps {
  isOpen: boolean
  onClose: () => void
  initialTab?: 'privacy' | 'terms' | 'disclaimer'
}

type TabKey = 'privacy' | 'terms' | 'disclaimer'

export function LegalPrivacyModal({
  isOpen,
  onClose,
  initialTab = 'privacy',
}: LegalPrivacyModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab)
  const dialog = useDialogFocus<HTMLDivElement>(onClose, isOpen)
  useEffect(() => {
    if (isOpen) setActiveTab(initialTab)
  }, [isOpen, initialTab])

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label="Transparencia y Legal"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
          className="w-full max-w-lg bg-[#0E131F] text-slate-100 rounded-t-[28px] sm:rounded-[24px] border border-white/10 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/10 flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h2 className="text-headline-sm font-bold text-white">Transparencia y Legal</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              aria-label="Cerrar modal legal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div role="group" aria-label="Secciones legales" className="flex flex-wrap gap-2 px-5 pt-3 pb-2 border-b border-white/5 flex-shrink-0 bg-[#0A0E18]">
            <button
              type="button"
              aria-pressed={activeTab === 'privacy'}
              onClick={() => setActiveTab('privacy')}
              className={cn(
                'min-h-[44px] px-3 py-1.5 rounded-xl text-body-sm font-semibold transition-all flex items-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white',
                activeTab === 'privacy'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              )}
            >
              <Lock className="w-3.5 h-3.5" />
              Privacidad
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'disclaimer'}
              onClick={() => setActiveTab('disclaimer')}
              className={cn(
                'min-h-[44px] px-3 py-1.5 rounded-xl text-body-sm font-semibold transition-all flex items-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white',
                activeTab === 'disclaimer'
                  ? 'bg-[#CCFF00] text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              )}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Aviso Financiero
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'terms'}
              onClick={() => setActiveTab('terms')}
              className={cn(
                'min-h-[44px] px-3 py-1.5 rounded-xl text-body-sm font-semibold transition-all flex items-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white',
                activeTab === 'terms'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              )}
            >
              <FileText className="w-3.5 h-3.5" />
              Términos
            </button>
          </div>

          {/* Body Content */}
          <div role="region" aria-label="Contenido legal" tabIndex={0} className="min-h-0 px-5 py-4 overflow-y-auto space-y-4 text-body-md leading-relaxed text-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
            {activeTab === 'privacy' && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-primary-fixed text-body-sm font-medium">
                  <strong>Tu libro financiero es local.</strong> Los movimientos, cuentas y respaldos se guardan en tu dispositivo. El diagnóstico voluntario se puede activar desde Ajustes.
                </div>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">1. Recopilación y almacenamiento de datos</h3>
                  <p>
                    Finly guarda el libro en el almacenamiento local del navegador o la app. Para conservar una copia fuera de este dispositivo, exporta un respaldo JSON y guárdalo en un lugar seguro.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">2. Ausencia de rastreadores y publicidad</h3>
                  <p>
                    Finly consulta un servicio público de tasas cuando hay conexión. Esa solicitud puede compartir datos técnicos de conexión con el proveedor. Si activas el diagnóstico y hay un servicio configurado, se envían códigos de fallos y la hora aproximada. La medición opcional del piloto guarda conteos en el dispositivo y solo se comparte si descargas y entregas el resumen. El lector procesa las imágenes en el dispositivo y no las guarda ni envía.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">3. Control total y eliminación</h3>
                  <p>
                    Puedes desactivar el diagnóstico en Ajustes. También puedes borrar los datos locales desde «Borrar datos locales y empezar de cero». También se eliminan las copias internas. Los archivos que descargaste quedan donde los guardaste. Puedes borrar el resumen del piloto por separado.
                  </p>
                </section>
              </div>
            )}

            {activeTab === 'disclaimer' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    Declaración de Servicios Financieros y Criptoactivos
                  </div>
                  <p className="text-[0.875rem] leading-normal text-amber-300/90">
                    Cumplimiento con directrices de Apple App Store (5.1.1(ix)) y Google Play Financial Services Policy.
                  </p>
                </div>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">1. Naturaleza no custodial (Registro contable manual)</h3>
                  <p>
                    Finly es exclusivamente una aplicación de <strong>registro contable y gestión presupuestaria personal</strong>. Finly <strong>NO</strong> es un banco, billetera custodial, casa de cambio de divisas ni plataforma de negociación de criptomonedas.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">2. Cuentas de referencia (Binance, Zelle, Bancos)</h3>
                  <p>
                    Las menciones a proveedores externos o cuentas (como Binance USDT, Zelle, Banesco, Mercantil u otros) sirven únicamente como <strong>etiquetas informativas de clasificación</strong> definidas por el usuario. Finly <strong>NO</strong> está afiliado a dichas entidades, no se conecta mediante API bancaria ni tiene acceso a mover, retener o transferir fondos reales.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">3. Orientación educativa, no asesoría financiera</h3>
                  <p>
                    Las proyecciones, métricas de calibración y sugerencias de la pestaña de Análisis son herramientas de cálculo matemático con fines estrictamente educativos y de organización personal. No constituyen asesoría financiera, legal o tributaria profesional.
                  </p>
                </section>
              </div>
            )}

            {activeTab === 'terms' && (
              <div className="space-y-3">
                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">1. Uso del servicio</h3>
                  <p>
                    Al utilizar Finly, aceptas utilizar la aplicación con propósitos personales lícitos para llevar el control de tus finanzas personales y estimaciones de ahorro.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">2. Responsabilidad de la información</h3>
                  <p>
                    El usuario es el único responsable de la exactitud de los montos ingresados y de mantener respaldos de su información financiera. Finly no se responsabiliza por decisiones tomadas en base a los cálculos de la herramienta.
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="font-bold text-white text-sm">3. Tasas de cambio de referencia</h3>
                  <p>
                    Las tasas de cambio mostradas son obtenidas con fines informativos de referencia (BCV / Paralelo) y pueden variar respecto a las tasas comerciales de cada institución en tiempo real.
                  </p>
                </section>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-white/10 flex justify-end bg-[#0A0E18] flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-body-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              Entendido
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
