import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore } from '@/store'
import { Button } from '@/components/ui/Button'
import { FinlyLogo } from '@/components/common/FinlyLogo'
import { OnboardingStep3 } from '../components/OnboardingStep3'
import { ACCOUNT_CURRENCIES, currencyMeta } from '@/lib/currency'
import type { Currency } from '@/types'
import { ArrowRight, Check, Wallet } from 'lucide-react'
import { pilotTracker } from '@/lib/pilotMetrics'
import { PilotConsent } from '@/features/profile/components/PilotConsent'
import { MAX_AMOUNT, parseDecimalInput } from '@/lib/money'
import { PwaUpdateNotice } from '@/components/common/PwaUpdateNotice'

export default function OnboardingPage() {
  const navigate = useNavigate()
  const { profile, updateProfile, accounts, addAccount } = useDataStore()
  const { activeCurrency, setActiveCurrency } = useCurrencyStore()

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(activeCurrency)
  const [accountName, setAccountName] = useState('')
  const [initialBalance, setInitialBalance] = useState('')
  const [balanceError, setBalanceError] = useState('')
  const [saving, setSaving] = useState(false)
  const requestId = useRef(crypto.randomUUID())

  const chooseCurrency = (currency: Currency) => {
    setSelectedCurrency(currency)
  }

  const handleFinish = async (skipAccount = false) => {
    if (saving) return
    const balanceNum = initialBalance.trim() ? parseDecimalInput(initialBalance, 2, true) : 0
    if (!skipAccount && (balanceNum === null || Math.abs(balanceNum) > MAX_AMOUNT)) {
      setBalanceError('Escribe un saldo válido dentro del límite permitido.')
      return
    }
    try {
      setSaving(true)
      await updateProfile({ primary_currency: selectedCurrency })
      if (!skipAccount && accounts.length === 0) {
        const meta = currencyMeta(selectedCurrency)
        await addAccount({
          name: accountName.trim() || (selectedCurrency === 'VES' ? 'Cuenta principal Bs.' : 'Cuenta principal'),
          provider: 'Efectivo',
          type: 'cash',
          currency: selectedCurrency,
          initial_balance: balanceNum ?? 0,
          initial_balance_known: initialBalance.trim() !== '',
          color: selectedCurrency === 'VES' ? '#E31B23' : '#4D6700',
          icon: selectedCurrency === 'USDT' ? 'Coins' : 'Wallet',
        }, requestId.current)
      }
      setActiveCurrency(selectedCurrency)
      localStorage.setItem('finly_onboarding_completed', 'true')
      if (!useDataStore.getState().isDemoMode) pilotTracker.onboardingCompleted()
      navigate('/')
    } catch (cause) {
      setBalanceError(cause instanceof Error ? cause.message : 'No se pudo guardar la cuenta.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-between overflow-hidden bg-surface p-6">
      {/* Brand */}
      <div className="z-10 flex items-center justify-between pt-4">
        <div className="flex items-center gap-2">
          <FinlyLogo className="h-8 w-8 shadow-xs" />
          <span className="text-headline-sm font-bold text-on-surface">Finly</span>
        </div>
        {step > 1 && (
          <button
            onClick={() => setStep((current) => (current - 1) as 1 | 2)}
            className="cursor-pointer text-label-md font-semibold text-on-surface-variant hover:text-on-surface"
          >
            Atrás
          </button>
        )}
      </div>

      <PwaUpdateNotice />

      <div className="my-auto flex flex-col items-center py-8 text-center">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="space-y-5 text-center"
            >
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-secondary-fixed/40 text-primary">
                <Wallet className="h-8 w-8" strokeWidth={2} />
              </div>
              <h1 className="text-headline-lg font-extrabold leading-tight tracking-tight text-on-surface">
                Tu dinero, claro. <br />
                <span className="text-primary">En dos minutos.</span>
              </h1>
              <p className="mx-auto max-w-xs text-body-md leading-relaxed text-on-surface-variant">
                Registra lo que entra y sale en dólares o bolívares, sin crear un usuario.
                Tus datos financieros se guardan en este dispositivo.
              </p>
              <ul className="mx-auto max-w-xs space-y-2 text-left">
                {[
                  'Registro de movimientos gratuito',
                  'Tasa del día guardada en cada movimiento',
                  'Tus datos se pueden exportar cuando quieras',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-body-sm text-on-surface-variant">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" strokeWidth={3} />
                    {item}
                  </li>
                ))}
              </ul>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
              className="w-full space-y-5"
            >
              <div className="space-y-1 text-center">
                <h1 className="text-headline-md font-bold text-on-surface">¿En qué moneda vives?</h1>
                <p className="text-body-sm text-on-surface-variant">
                  Puedes cambiarla o tener cuentas en distintas monedas.
                </p>
              </div>
              <div className="space-y-2">
                {ACCOUNT_CURRENCIES.map((currency) => {
                  const meta = currencyMeta(currency)
                  const active = selectedCurrency === currency
                  return (
                    <button
                      key={currency}
                      type="button"
                      aria-pressed={active}
                      onClick={() => chooseCurrency(currency)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? 'border-primary bg-primary-fixed/30 shadow-sm'
                          : 'border-hairline bg-surface-container-low hover:bg-surface-container'
                      }`}
                    >
                      <span className="text-2xl">{meta.emoji}</span>
                      <span className="flex-1">
                        <span className="block text-label-lg font-bold text-on-surface">
                          {meta.label}
                        </span>
                        <span className="block text-body-sm text-on-surface-variant">
                          {currency === 'USD'
                            ? 'Dólares en efectivo, Zelle o billeteras'
                            : currency === 'VES'
                              ? 'Bolívares en bancos y pago móvil'
                              : currency === 'EUR' ? 'Euros en efectivo o cuentas' : 'USDT con tasa de mercado'}
                        </span>
                      </span>
                      {active ? (
                        <Check className="h-5 w-5 text-primary" strokeWidth={3} />
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <OnboardingStep3
              key="step-3"
              selectedCurrency={selectedCurrency}
              accountName={accountName}
              setAccountName={setAccountName}
              initialBalance={initialBalance}
              setInitialBalance={(value) => { setInitialBalance(value); setBalanceError('') }}
              error={balanceError}
            />
          )}
        </AnimatePresence>
      </div>

      <div className="z-10 space-y-4 pb-4">
        {step === 3 && <PilotConsent compact />}
        <div className="space-y-2 text-center" aria-label={`Paso ${step} de 3`}>
          <p className="text-body-sm font-semibold text-on-surface-variant" aria-live="polite">Paso {step} de 3</p>
          <div className="flex justify-center gap-2" aria-hidden="true">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-2 rounded-full transition-all duration-300 ${
                step === s ? 'w-6 bg-primary' : 'w-2 bg-outline-variant/60'
              }`}
            />
          ))}
          </div>
        </div>

        {step < 3 ? (
          <Button
            variant="secondary"
            fullWidth
            size="lg"
            onClick={() => setStep((s) => (s + 1) as 2 | 3)}
          >
            Continuar
            <ArrowRight className="ml-1 h-5 w-5" />
          </Button>
        ) : (
          <Button
            variant="secondary"
            fullWidth
            size="lg"
            disabled={saving}
            onClick={() => handleFinish(false)}
            className="glow-lime shadow-fab"
          >
            {saving ? 'Guardando…' : 'Empezar'}
            <Check className="ml-1 h-5 w-5" strokeWidth={3} />
          </Button>
        )}

        {step === 3 && (
          <button
            type="button"
            disabled={saving}
            onClick={() => handleFinish(true)}
            className="mx-auto block text-[0.875rem] font-medium text-on-surface-variant hover:text-on-surface"
          >
            Ahora no, quiero explorar primero
          </button>
        )}
      </div>
    </div>
  )
}
