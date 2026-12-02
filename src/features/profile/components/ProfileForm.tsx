import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ManageAccountsModal } from '@/features/accounts/components/ManageAccountsModal'
import { useDataStore } from '@/store/dataStore'
import { formatCurrency } from '@/lib/calculations'
import type { Profile } from '@/types'

interface ProfileFormProps {
  profile: Profile
  exchangeRate: number
  onSave: (updates: Partial<Profile>, newRate: number) => void
}

export function ProfileForm({ profile, exchangeRate, onSave }: ProfileFormProps) {
  const { accounts } = useDataStore()
  const [name, setName] = useState(profile.display_name)
  const [rateInput, setRateInput] = useState(exchangeRate.toString())
  const [isAccountsOpen, setIsAccountsOpen] = useState(false)

  const usdTotal = accounts
    .filter((account) => account.currency === 'USD')
    .reduce((total, account) => total + (account.initial_balance || 0), 0)
  const vesTotal = accounts
    .filter((account) => account.currency === 'VES')
    .reduce((total, account) => total + (account.initial_balance || 0), 0)
  const usdtTotal = accounts
    .filter((account) => account.currency === 'USDT')
    .reduce((total, account) => total + (account.initial_balance || 0), 0)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(
      {
        display_name: name,
      },
      parseFloat(rateInput) || exchangeRate
    )
  }

  return (
    <div className="bg-surface-container-lowest rounded-3xl p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-white text-2xl font-bold">
          {(profile.display_name || 'F').charAt(0).toUpperCase()}
        </div>
        <div>
          <h2 className="text-headline-sm font-bold text-on-surface">
            {profile.display_name || 'Tu perfil'}
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            {profile.email || 'Datos guardados en este navegador'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 pt-2">
        <Input
          label="Tu nombre o apodo"
          leftIcon="person"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="rounded-2xl border border-hairline/70 bg-surface-container-low/50 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-full bg-primary-fixed/40 text-primary">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <p className="text-label-md font-bold text-on-surface">Saldo inicial</p>
                <p className="text-label-sm text-on-surface-variant">
                  {accounts.length === 0
                    ? 'Sin cuentas todavía'
                    : `${accounts.length} ${accounts.length === 1 ? 'cuenta registrada' : 'cuentas registradas'}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsAccountsOpen(true)}
              className="shrink-0 rounded-full bg-surface-container-high px-3 py-1.5 text-label-sm font-bold text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Gestionar
            </button>
          </div>

          {accounts.length > 0 && (
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-surface-container-lowest px-2.5 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                  USD
                </p>
                <p className="text-label-md font-bold text-on-surface">
                  {formatCurrency(usdTotal, 'USD')}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-lowest px-2.5 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                  VES
                </p>
                <p className="text-label-md font-bold text-on-surface">
                  {formatCurrency(vesTotal, 'VES')}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-lowest px-2.5 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                  USDT
                </p>
                <p className="text-label-md font-bold text-on-surface">
                  {formatCurrency(usdtTotal, 'USDT')}
                </p>
              </div>
            </div>
          )}

          <p className="mt-2 text-[11px] leading-4 text-on-surface-variant/80">
            El saldo inicial se define en cada cuenta, no aquí. Así Finly suma tu dinero real.
          </p>
        </div>

        <Input
          label="Tasa de cambio (1 USD = X VES)"
          leftIcon="currency_exchange"
          type="number"
          step="0.01"
          value={rateInput}
          onChange={(e) => setRateInput(e.target.value)}
          hint="Permite estimar equivalencias de saldo entre ambas monedas"
        />

        <Button type="submit" variant="primary" fullWidth className="mt-2">
          Guardar Configuración
        </Button>
      </form>

      <ManageAccountsModal
        isOpen={isAccountsOpen}
        onClose={() => setIsAccountsOpen(false)}
      />
    </div>
  )
}
