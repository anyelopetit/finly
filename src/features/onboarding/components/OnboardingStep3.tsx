import { motion } from 'framer-motion'
import { Input } from '@/components/ui/Input'
import type { Currency } from '@/types'
import { currencyMeta } from '@/lib/currency'
import { Lock } from 'lucide-react'

interface OnboardingStep3Props {
  selectedCurrency: Currency
  accountName: string
  setAccountName: (value: string) => void
  initialBalance: string
  setInitialBalance: (value: string) => void
  onRequestPlus: () => void
  isPlus: boolean
  error?: string
}

export function OnboardingStep3({
  selectedCurrency,
  accountName,
  setAccountName,
  initialBalance,
  setInitialBalance,
  onRequestPlus,
  isPlus,
  error,
}: OnboardingStep3Props) {
  const meta = currencyMeta(selectedCurrency)

  return (
    <motion.div
      key="step-3"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.28 }}
      className="w-full space-y-5 text-left"
    >
      <div className="space-y-1 text-center">
        <span className="text-3xl">{meta.emoji}</span>
        <h1 className="text-headline-md font-bold text-on-surface">Tu primera cuenta</h1>
        <p className="text-body-sm text-on-surface-variant">
          Es solo tu punto de partida. Puedes empezar en cero y cambiarlo después.
        </p>
      </div>

      <Input
        label="¿Cómo la llamas?"
        placeholder={selectedCurrency === 'VES' ? 'Cuenta principal Bs.' : 'Cuenta principal'}
        value={accountName}
        onChange={(event) => setAccountName(event.target.value)}
        hint="Por ejemplo: Efectivo, Banesco o Binance"
      />

      <Input
        label={`Saldo inicial en ${meta.short} (opcional)`}
        type="number"
        inputMode="decimal"
        placeholder="0.00"
        value={initialBalance}
        onChange={(event) => setInitialBalance(event.target.value)}
        hint="No es un gasto: es el dinero que ya tienes hoy."
        error={error}
      />

      {selectedCurrency === 'USDT' && !isPlus && (
        <button
          type="button"
          onClick={onRequestPlus}
          className="flex w-full items-center gap-2 rounded-2xl border border-hairline bg-surface-container-low px-4 py-3 text-left text-[12px] font-semibold text-on-surface-variant"
        >
          <Lock className="h-4 w-4 text-primary" />
          USDT es parte de Plus. Puedes activarlo ahora o continuar en USD/VES.
        </button>
      )}
    </motion.div>
  )
}
