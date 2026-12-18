import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { selectRateQuotes, useCurrencyStore } from '@/store'
import { Button } from '@/components/ui/Button'
import { X, RefreshCw, TrendingUp, TrendingDown, Calendar, ShieldCheck, AlertCircle } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { useDialogFocus } from '@/components/common/useDialogFocus'
import { parseDecimalInput } from '@/lib/money'
import { useDataStore } from '@/store/dataStore'

interface RateHistoryModalProps {
  isOpen: boolean
  onClose: () => void
}

export function RateHistoryModal({ isOpen, onClose }: RateHistoryModalProps) {
  const currencyState = useCurrencyStore()
  const quotes = selectRateQuotes(currencyState)
  const {
    exchangeRate,
    eurRate,
    usdtRate,
    effectiveDate,
    source,
    isStale,
    isLoadingRates,
    lastSyncAt,
    ratesHistory,
    syncRates,
  } = currencyState
  const saveManualRate = useDataStore((state) => state.saveManualRate)

  const [isEditingManual, setIsEditingManual] = useState(false)
  const [manualInput, setManualInput] = useState('')
  const [manualError, setManualError] = useState('')
  const [savingManual, setSavingManual] = useState(false)
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null)
  const [calcCurrency, setCalcCurrency] = useState<'USD' | 'EUR' | 'USDT'>('USD')
  const [calcForeign, setCalcForeign] = useState('1')
  const dialog = useDialogFocus<HTMLDivElement>(onClose, isOpen)

  const activeCalcRate =
    calcCurrency === 'EUR' ? eurRate : calcCurrency === 'USDT' ? usdtRate : exchangeRate
  const calcForeignNum = parseDecimalInput(calcForeign, 6)
  const calcVesValue =
    calcForeignNum !== null && calcForeignNum > 0
      ? (calcForeignNum * activeCalcRate).toFixed(2)
      : ''

  const handleSync = async () => {
    setSyncFeedback(null)
    try {
      await syncRates(true)
      setSyncFeedback(useCurrencyStore.getState().isStale
        ? 'No se pudo actualizar. Se mantiene la última tasa guardada.'
        : 'Tasa sincronizada correctamente')
      setTimeout(() => setSyncFeedback(null), 3000)
    } catch {
      setSyncFeedback('No se pudo conectar con el servidor. Se mantiene la última tasa vigente.')
      setTimeout(() => setSyncFeedback(null), 4000)
    }
  }

  const handleApplyManual = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingManual) return
    const val = parseDecimalInput(manualInput, 6)
    if (val === null || val <= 0) {
      setManualError('Escribe una tasa válida mayor que cero.')
      return
    }
    setSavingManual(true)
    try {
      await saveManualRate(val)
      setIsEditingManual(false)
      setManualInput('')
      setManualError('')
    } catch (cause) {
      setManualError(cause instanceof Error ? cause.message : 'No se pudo guardar la tasa.')
    } finally { setSavingManual(false) }
  }

  // Filter USD rates for chronological display
  const usdRates = ratesHistory
    .filter((r) => r.currency === 'USD')
    .sort((a, b) => b.effective_date.localeCompare(a.effective_date))

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-inverse-surface/60 backdrop-blur-sm"
          />

          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label="Tasas de cambio"
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="relative w-full max-w-lg bg-surface-container-lowest shadow-2xl rounded-t-3xl sm:rounded-3xl p-6 max-h-[90vh] overflow-y-auto z-10 space-y-5"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-headline-sm font-bold text-on-surface flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-primary" />
                  Tasas de cambio
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  Consulta la tasa usada para convertir tus movimientos.
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar tasas"
                onClick={onClose}
                className="w-9 h-9 shrink-0 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Current Spotlight Rate Card */}
            <div className="bg-surface-container-low rounded-3xl p-5 border border-outline-variant/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-label-sm uppercase font-extrabold tracking-wider text-on-surface-variant flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isStale ? 'bg-amber-500' : 'bg-secondary animate-pulse'
                    }`}
                  />
                  {source === 'MANUAL' ? 'Tasa manual' : quotes.USD.source === 'BCV' ? (isStale ? 'Última tasa BCV' : 'Tasa BCV') : 'Tasa de referencia'}
                </span>
                <span className="text-[0.875rem] font-semibold text-on-surface-variant flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Fecha valor:{' '}
                  {effectiveDate
                    ? format(parseISO(effectiveDate), "d 'de' MMM, yyyy", { locale: es })
                    : 'Hoy'}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0 break-words">
                  <h3 className="text-display font-black text-on-surface tracking-tight">
                    {exchangeRate.toLocaleString('es-VE', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 4,
                    })}
                  </h3>
                  <span className="text-label-sm text-on-surface-variant font-medium">
                    Bolívares (VES) por 1 Dólar (USD)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSync}
                  disabled={isLoadingRates}
                  className="px-3 py-2 rounded-xl bg-surface-container-lowest hover:bg-surface-container active:scale-95 text-primary font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingRates ? 'animate-spin text-primary' : ''}`}
                  />
                  {isLoadingRates ? 'Actualizando...' : 'Actualizar'}
                </button>
              </div>

              {syncFeedback && (
                <div role="status" className="text-xs font-semibold px-3 py-2 rounded-xl bg-surface-container-lowest text-primary border border-outline-variant/30 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-primary shrink-0" />
                  <span>{syncFeedback}</span>
                </div>
              )}

              {lastSyncAt && (
                <div className="text-[0.875rem] text-on-surface-variant/80 text-right">
                  Última sincronización: {format(parseISO(lastSyncAt), 'HH:mm:ss')}
                </div>
              )}

              {/* Reference grid: EUR BCV, USD BCV, USDT */}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-2 pt-2 border-t border-outline-variant/20">
                <div className="rounded-2xl bg-surface-container-lowest p-2.5 text-center border border-outline-variant/20">
                  <span className="block text-[0.875rem] font-bold uppercase text-on-surface-variant">
                    € EUR {quotes.EUR.source === 'BCV' ? 'BCV' : 'referencia'}
                  </span>
                  <span className="mt-0.5 block text-xs font-extrabold text-on-surface tabular-nums">
                    {eurRate.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs.
                  </span>
                </div>
                <div className="rounded-2xl bg-surface-container-lowest p-2.5 text-center border border-outline-variant/20">
                  <span className="block text-[0.875rem] font-bold uppercase text-on-surface-variant">
                    $ USD {quotes.USD.source === 'BCV' ? 'BCV' : quotes.USD.status === 'manual' ? 'manual' : 'referencia'}
                  </span>
                  <span className="mt-0.5 block text-xs font-extrabold text-on-surface tabular-nums">
                    {exchangeRate.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs.
                  </span>
                </div>
                <div className="rounded-2xl bg-surface-container-lowest p-2.5 text-center border border-outline-variant/20">
                  <span className="block text-[0.875rem] font-bold uppercase text-on-surface-variant">
                    ₮ USDT
                  </span>
                  <span className="mt-0.5 block text-xs font-extrabold text-primary tabular-nums">
                    {usdtRate.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs.
                  </span>
                </div>
              </div>
              <div className="space-y-1 text-xs text-on-surface-variant">
                {(['USD', 'EUR', 'USDT'] as const).map((currency) => {
                  const quote = quotes[currency]
                  const status = { fresh: 'Vigente', stale: 'Desactualizada', manual: 'Manual', unavailable: 'Sin cotización' }[quote.status]
                  return <p key={currency}>{currency} · {status}{quote.effectiveAt && ` · ${quote.effectiveAt}`}</p>
                })}
              </div>
            </div>

            {/* Quick Converter Calculator */}
            <div className="bg-surface-container-low rounded-3xl p-4 border border-outline-variant/30 space-y-2.5">
              <span className="text-label-sm uppercase font-extrabold tracking-wider text-on-surface-variant block">
                Calculadora rápida
              </span>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  inputMode="decimal"
                  aria-label="Monto para convertir"
                  value={calcForeign}
                  onChange={(e) => setCalcForeign(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-sm font-bold text-on-surface tabular-nums focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <select
                  aria-label="Moneda para convertir"
                  value={calcCurrency}
                  onChange={(e) => setCalcCurrency(e.target.value as 'USD' | 'EUR' | 'USDT')}
                  className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="USDT">USDT</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/20">
                <span className="text-xs font-semibold text-on-surface-variant">Equivalente en Bs.</span>
                <span className="text-sm font-extrabold text-on-surface tabular-nums">
                  {calcVesValue ? `Bs. ${Number(calcVesValue).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                </span>
              </div>
            </div>

            {/* Quick manual rate override */}
            <div className="p-3 rounded-2xl bg-surface-container-low/50 border border-outline-variant/20 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-on-surface-variant font-semibold">
                  ¿Compraste o vendiste a una tasa distinta?
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingManual(!isEditingManual)}
                  className="text-xs font-bold text-primary underline cursor-pointer"
                >
                  {isEditingManual ? 'Cancelar' : 'Fijar tasa manual'}
                </button>
              </div>

              {isEditingManual && (
                <form onSubmit={handleApplyManual} className="flex flex-wrap gap-2 pt-1">
                  <input
                    inputMode="decimal"
                    aria-label="Tasa manual en bolívares por dólar"
                    placeholder="Ej. 925.00"
                    value={manualInput}
                    onChange={(e) => { setManualInput(e.target.value); setManualError('') }}
                    className="min-w-0 flex-1 px-3 py-1.5 text-sm rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <Button type="submit" size="sm" variant="primary" disabled={savingManual}>
                    {savingManual ? 'Guardando…' : 'Guardar'}
                  </Button>
                  {manualError && <p role="alert" className="w-full text-error">{manualError}</p>}
                </form>
              )}
            </div>

            {/* Historical Rates Timeline */}
            <div className="space-y-3">
              <h4 className="text-label-md font-bold text-on-surface">
                Historial de Actualizaciones por Fecha Valor
              </h4>
              <div role="region" aria-label="Historial de tasas" tabIndex={0} className="space-y-2 max-h-60 overflow-y-auto pr-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                {usdRates.map((record, idx) => {
                  const nextRecord = usdRates[idx + 1]
                  const diff = nextRecord ? record.price - nextRecord.price : 0
                  const diffPct = nextRecord ? (diff / nextRecord.price) * 100 : 0
                  const isPositive = diff > 0
                  const isNegative = diff < 0

                  return (
                    <div
                      key={record.id}
                      className="p-3 rounded-2xl bg-surface-container-low/70 flex flex-wrap items-center justify-between gap-2 border border-outline-variant/20"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-label-md font-bold text-on-surface">
                            {record.price.toLocaleString('es-VE', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 4,
                            })}{' '}
                            Bs.
                          </span>
                          <span className="text-[0.875rem] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-surface-container-highest text-primary">
                            {record.source}
                          </span>
                        </div>
                        <p className="text-[0.875rem] text-on-surface-variant">
                          Fecha valor:{' '}
                          {format(parseISO(record.effective_date), "d 'de' MMMM, yyyy", {
                            locale: es,
                          })}
                        </p>
                      </div>

                      {nextRecord && (
                        <div
                          className={`text-right flex items-center gap-1 text-label-sm font-bold ${
                            isPositive
                              ? 'text-secondary'
                              : isNegative
                              ? 'text-error'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {isPositive && <TrendingUp className="w-3.5 h-3.5 text-secondary" />}
                          {isNegative && <TrendingDown className="w-3.5 h-3.5 text-error" />}
                          <span>
                            {isPositive ? '+' : ''}
                            {diffPct.toFixed(2)}%
                          </span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <Button variant="secondary" fullWidth onClick={onClose}>
              Entendido
            </Button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
