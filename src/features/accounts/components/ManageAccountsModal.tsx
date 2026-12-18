import { useState, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Plus,
  Check,
  Search,
  Sparkles,
} from 'lucide-react'
import { useDataStore } from '@/store'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'
import { useDialogFocus } from '@/components/common/useDialogFocus'
import { ACCOUNT_CURRENCIES, currencyMeta, formatMinor } from '@/lib/currency'
import { convertMinor } from '@/lib/fx'
import { MAX_AMOUNT, parseDecimalInput, toMinor, MONEY_HINT } from '@/lib/money'
import {
  calculateAccountBalances,
  getAccountIconComponent,
  getAccountTypeLabel,
  getSortedAccountPresets,
  type AccountPreset,
} from '@/lib/accounts'
import type { Account, AccountType, Currency } from '@/types'
import { cn } from '@/lib/utils'

interface ManageAccountsModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectAccount?: (account: Account) => void
}

function OpeningBalance({ account, available }: { account: Account; available: number }) {
  const [value, setValue] = useState(account.initial_balance_known === false
    ? '' : (account.initial_balance / 100).toFixed(2).replace('.', ','))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const update = useDataStore((state) => state.updateAccount)
  const parsed = parseDecimalInput(value, 2, true)
  const valid = parsed !== null && Math.abs(parsed) <= MAX_AMOUNT
  return (
    <form className="space-y-2 text-left" onSubmit={async (event) => {
      event.preventDefault()
      if (!valid || saving) return
      const details = event.currentTarget.closest('details')
      setSaving(true)
      try {
        await update(account.id, { initial_balance: toMinor(parsed), initial_balance_known: true })
        useUIStore.getState().showNotice('Saldo inicial actualizado')
        details?.removeAttribute('open')
      } catch { setError('No se pudo guardar el saldo. Inténtalo de nuevo.') }
      finally { setSaving(false) }
    }}>
      <label className="block text-sm font-semibold">Saldo antes del primer movimiento en {account.currency}
        <input inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); setError('') }}
          className="mt-1 min-h-12 w-full rounded-xl border border-outline-variant bg-surface p-2 text-base" />
      </label>
      <p className="text-sm">{valid
        ? 'Quedarán ' + formatMinor(available - account.initial_balance + toMinor(parsed), account.currency) + ' disponibles. Tus ingresos y gastos se mantienen.'
        : MONEY_HINT}</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <button type="submit" disabled={!valid || saving}
        className="min-h-12 rounded-xl bg-primary px-3 font-semibold text-white disabled:opacity-50">Guardar saldo inicial</button>
    </form>
  )
}

export function ManageAccountsModal({ isOpen, onClose, onSelectAccount }: ManageAccountsModalProps) {
  const { accounts, transactions, addAccount, deleteAccount } = useDataStore()
  const { exchangeRate, eurRate, usdtRate } = useCurrencyStore()
  const fx = useMemo(
    () => ({ usd: exchangeRate, usdt: usdtRate, eur: eurRate }),
    [exchangeRate, usdtRate, eurRate]
  )
  const isHidden = usePrivacyStore((state) => state.isHidden)
  const [deactivating, setDeactivating] = useState<Account | null>(null)
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose, isOpen && !deactivating)

  const [isCreating, setIsCreating] = useState(false)
  const [currency, setCurrency] = useState<Currency>('USD')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null)

  // Form states
  const [name, setName] = useState('')
  const [provider, setProvider] = useState('')
  const [type, setType] = useState<AccountType>('cash')
  const [initialBalance, setInitialBalance] = useState('')
  const [balanceError, setBalanceError] = useState('')
  const [saving, setSaving] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const [accountNumber, setAccountNumber] = useState('')
  const [color, setColor] = useState('#4D6700')
  const [icon, setIcon] = useState('Banknote')

  // Calculate live native balances (unaffected by rate fluctuations)
  const accountBalances = useMemo(() => {
    return calculateAccountBalances(accounts, transactions)
  }, [accounts, transactions])

  // Presets sorted: Cash first, then A-Z, filtered by active tab and search query
  const availablePresets = useMemo(() => {
    const sorted = getSortedAccountPresets(currency)
    if (!searchQuery.trim()) return sorted
    const q = searchQuery.toLowerCase().trim()
    return sorted.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.provider.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    )
  }, [currency, searchQuery])

  const handleSelectPreset = (preset: AccountPreset) => {
    setSelectedPresetId(preset.id)
    setName(preset.name)
    setProvider(preset.provider)
    setType(preset.type)
    setCurrency(preset.currency)
    setColor(preset.color)
    setIcon(preset.iconName)
  }

  const handleSwitchCurrency = (nextCurrency: Currency) => {
    setCurrency(nextCurrency)
    setSelectedPresetId(null)
    setSearchQuery('')
    // Default to Cash for the selected currency
    const cashPreset = getSortedAccountPresets(nextCurrency)[0]
    if (cashPreset) {
      handleSelectPreset(cashPreset)
    }
  }

  const handleStartCreating = () => {
    setIsCreating(true)
    handleSwitchCurrency(currency)
  }

  const handleResetForm = () => {
    setIsCreating(false)
    setSelectedPresetId(null)
    setSearchQuery('')
    setName('')
    setProvider('')
    setType('bank_ve')
    setCurrency('USD')
    setInitialBalance('')
    setBalanceError('')
    requestId.current = crypto.randomUUID()
    setAccountNumber('')
    setColor('#5D39AE')
    setIcon('Wallet')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || saving) return
    const balance = initialBalance.trim() ? parseDecimalInput(initialBalance, 2, true) : 0
    if (balance === null || Math.abs(balance) > MAX_AMOUNT) {
      setBalanceError('Escribe un saldo válido con hasta dos decimales.')
      return
    }

    try {
      setSaving(true)
      const newAcc = await addAccount({
        name,
        provider: provider || name,
        type,
        currency,
        initial_balance: balance,
        initial_balance_known: initialBalance.trim() !== '',
        color,
        icon,
        account_number: accountNumber || undefined,
      }, requestId.current)
      handleResetForm()
      onSelectAccount?.(newAcc)
    } catch (cause) {
      setBalanceError(cause instanceof Error ? cause.message : 'No se pudo guardar la cuenta.')
    } finally { setSaving(false) }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mis cuentas"
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-lg max-h-[90vh] flex flex-col bg-surface-container-lowest rounded-[28px] shadow-2xl z-10 overflow-hidden border border-hairline"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-hairline bg-surface-container-low/30">
              <div>
                <h2 className="text-title-lg font-bold text-on-surface">Mis Cuentas</h2>
                <p className="text-body-sm text-on-surface-variant">
                  Gestiona tus cuentas bancarias, billeteras y efectivo.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="grid h-8 w-8 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 sm:px-6">
              {/* Accounts List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant">
                    Cuentas activas ({accounts.length})
                  </span>
                  {!isCreating && (
                    <button
                      type="button"
                      onClick={handleStartCreating}
                      className="inline-flex items-center gap-1.5 text-label-md font-bold text-primary hover:text-primary/80 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva cuenta
                    </button>
                  )}
                </div>

                <div className="grid gap-2">
                  {accounts.map((acc: Account) => {
                    const IconComp = getAccountIconComponent(acc.icon)
                    const bal = accountBalances[acc.id] || 0

                    return (
                      <div
                        key={acc.id}
                        onClick={() => onSelectAccount && onSelectAccount(acc)}
                        className={cn(
                          'group flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl border border-hairline bg-surface-container-low/40 hover:bg-surface-container-low hover:border-outline-variant transition-all',
                          onSelectAccount && 'cursor-pointer'
                        )}
                      >
                        <div className="flex min-w-0 max-w-full items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-xl grid place-items-center text-white shadow-sm flex-shrink-0"
                            style={{ backgroundColor: acc.color || '#5D39AE' }}
                          >
                            <IconComp className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 break-words">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-body-md font-bold text-on-surface">{acc.name}</span>
                              <span
                                className={cn(
                                  'text-[0.875rem] font-bold uppercase px-1.5 py-0.5 rounded-full',
                                  acc.currency === 'USD'
                                    ? 'bg-secondary-fixed/50 text-secondary-fixed-variant'
                                    : 'bg-primary-fixed/50 text-primary'
                                )}
                              >
                                {acc.currency}
                              </span>
                            </div>
                            <span className="text-label-sm text-on-surface-variant">
                              {getAccountTypeLabel(acc.type)} • {acc.provider}
                            </span>
                          </div>
                        </div>

                        <div className="flex max-w-full flex-wrap items-center gap-3 text-right">
                          <div className="min-w-0 break-words">
                            <p className="text-body-md font-bold text-on-surface font-numeric">
                              {isHidden ? '••••••' : formatMinor(bal, acc.currency)}
                            </p>
                            {(() => {
                              const refCurrency: Currency = acc.currency === 'VES' ? 'USD' : 'VES'
                              const refMinor = convertMinor(bal, acc.currency, refCurrency, fx)
                              return (
                                <p className="text-[0.875rem] text-on-surface-variant font-numeric">
                                  {isHidden ? '••••••' : `≈ ${formatMinor(refMinor, refCurrency)}`}
                                </p>
                              )
                            })()}
                          </div>

                          <details className="w-full" onClick={(e) => e.stopPropagation()}>
                            <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold text-primary">
                              {acc.initial_balance_known === false ? 'Completar saldo inicial' : 'Opciones'}
                            </summary>
                            {isHidden ? <p className="text-sm">Muestra los montos para editar el saldo inicial.</p> :
                              <OpeningBalance key={acc.initial_balance} account={acc} available={bal} />}
                            {accounts.length > 1 && <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setDeactivating(acc)
                              }}
                              className="min-h-11 min-w-11 p-2 text-on-surface-variant hover:text-error hover:bg-error-container/40 rounded-lg transition-all"
                              aria-label={`Desactivar ${acc.name}`}
                            >
                              Desactivar cuenta
                            </button>}
                          </details>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Create Account Form */}
              {isCreating ? (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleSubmit}
                  className="rounded-2xl border border-primary/20 bg-primary-fixed-dim/10 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-label-lg">
                      <Sparkles className="h-4 w-4" />
                      <span>Agregar nueva cuenta</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetForm}
                      className="text-label-sm text-on-surface-variant hover:text-on-surface"
                    >
                      Cancelar
                    </button>
                  </div>

                  {/* 1. Currency Tabs (Shown FIRST) */}
                  <div>
                    <label className="block text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                      1. Moneda de la cuenta
                    </label>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,3.5rem),1fr))] rounded-2xl bg-surface-container-lowest border border-hairline p-1 shadow-xs">
                      {ACCOUNT_CURRENCIES.map((code) => {
                        const isActive = currency === code
                        return (
                          <button
                            key={code}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => handleSwitchCurrency(code)}
                            className={cn(
                              'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-label-md font-bold transition-all',
                              isActive
                                ? code === 'USD'
                                  ? 'bg-secondary-fixed text-on-secondary-fixed shadow-sm'
                                  : 'bg-primary text-white shadow-sm'
                                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                            )}
                          >
                            <span aria-hidden="true" className="text-base">
                              {currencyMeta(code).emoji}
                            </span>
                            <span>{code}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* 2. Alphabetical Payment Methods / Accounts list (Cash always first) */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="block text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant">
                        2. Método de pago o banco ({availablePresets.length})
                      </label>
                      <span className="text-xs text-on-surface-variant">Orden alfabético</span>
                    </div>

                    {/* Quick Search */}
                    <div className="relative mb-2">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-on-surface-variant" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={`Buscar entre bancos y plataformas ${currency}...`}
                        className="w-full pl-8.5 pr-3 py-1.5 rounded-xl bg-surface-container-lowest border border-hairline text-body-xs text-on-surface focus:outline-none focus:border-primary placeholder:text-on-surface-variant/60"
                      />
                    </div>

                    {/* Scrollable list */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto p-1.5 bg-surface-container-lowest rounded-2xl border border-hairline">
                      {availablePresets.map((preset) => {
                        const IconComp = getAccountIconComponent(preset.iconName)
                        const isSelected = selectedPresetId === preset.id
                        const isCash = preset.type === 'cash'

                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            className={cn(
                              'flex items-center gap-2.5 p-2 rounded-xl text-left transition-all border',
                              isSelected
                                ? 'bg-primary/10 border-primary text-primary font-bold shadow-xs'
                                : isCash
                                ? 'bg-primary-fixed/20 border-primary/30 text-on-surface hover:bg-primary-fixed/40'
                                : 'bg-surface-container-low/50 border-hairline text-on-surface hover:bg-surface-container'
                            )}
                          >
                            <span
                              className="w-7 h-7 rounded-lg grid place-items-center text-white shadow-xs flex-shrink-0"
                              style={{ backgroundColor: preset.color }}
                            >
                              <IconComp className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <p className="text-[0.875rem] font-bold truncate leading-tight">
                                  {preset.name}
                                </p>
                                {isCash && (
                                  <span className="text-[0.875rem] bg-secondary-fixed/50 text-secondary-fixed-variant px-1 rounded font-bold">
                                    Principal
                                  </span>
                                )}
                              </div>
                              <p className="text-[0.875rem] text-on-surface-variant truncate">
                                {preset.description}
                              </p>
                            </div>
                            {isSelected && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* 3. Account Details Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="sm:col-span-2">
                      <label className="block text-label-sm font-semibold text-on-surface mb-1">
                        Nombre de la cuenta
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ej. Banesco Móvil, Binance P2P"
                        className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-hairline text-body-sm text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-label-sm font-semibold text-on-surface mb-1">
                        Saldo inicial ({currency})
                      </label>
                      <input
                        inputMode="decimal"
                        value={initialBalance}
                        onChange={(e) => { setInitialBalance(e.target.value); setBalanceError('') }}
                        placeholder="0,00"
                        className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-hairline text-body-sm text-on-surface focus:outline-none focus:border-primary font-numeric"
                      />
                      {balanceError && <p role="alert" className="text-error">{balanceError}</p>}
                    </div>

                    <div>
                      <label className="block text-label-sm font-semibold text-on-surface mb-1">
                        Identificador / Número (opcional)
                      </label>
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        placeholder="Ej. Últimos 4 dígitos o correo"
                        className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-hairline text-body-sm text-on-surface focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleResetForm}
                      className="px-4 py-2 rounded-xl text-label-md font-semibold text-on-surface-variant hover:bg-surface-container transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!name.trim() || saving}
                      className="px-5 py-2 rounded-xl bg-primary text-white text-label-md font-bold shadow-md hover:bg-primary/90 disabled:opacity-40 transition-all"
                    >
                      {saving ? 'Guardando…' : 'Guardar Cuenta'}
                    </button>
                  </div>
                </motion.form>
              ) : null}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-hairline bg-surface-container-low/50 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-on-surface text-surface-container-lowest text-label-md font-bold hover:opacity-90 transition-opacity"
              >
                Listo
              </button>
            </div>
          </motion.div>
          {deactivating && <ConfirmActionDialog title="Desactivar cuenta"
            description={`Se intentará desactivar ${deactivating.name}. Si tiene movimientos vinculados, Finly conservará la cuenta.`}
            confirmLabel="Desactivar cuenta" onClose={() => setDeactivating(null)}
            onConfirm={async () => { await deleteAccount(deactivating.id) }} />}
        </div>
      )}
    </AnimatePresence>
  )
}
