import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { usePrivacyStore } from '@/store'
import { formatCurrency } from '@/lib/calculations'
import { convertMinor, type FxSnapshot } from '@/lib/fx'
import { CURRENCIES, formatMinor } from '@/lib/currency'
import type { Account, AccountBalanceBreakdown, Currency } from '@/types'
import { Eye, EyeOff, ArrowLeftRight, ChevronDown, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface DistributionSegment {
  currency: Currency
  percentage: number
  nativeAmount: number
  equivalentAmount: number
}

interface HeroBalanceCardProps {
  title: string
  balance: number
  changePercent: number
  currency: Currency
  fx: FxSnapshot
  accounts: Account[]
  accountBalances: Record<string, number>
  accountPositions: Record<string, AccountBalanceBreakdown>
  activeAccount: Account | null
  unconfigured?: boolean
  hasMovements?: boolean
  onChangeCurrency: (currency: Currency) => void
  onConfigure?: () => void
}

const DISTRIBUTION_COLORS: Record<Currency, string> = {
  USD: '#B9A4FF',
  USDT: '#C8FF3D',
  VES: '#4B6B8A',
  EUR: '#60A5FA',
}

export function HeroBalanceCard({
  title,
  balance,
  changePercent,
  currency,
  fx,
  accounts,
  accountBalances,
  accountPositions,
  activeAccount,
  unconfigured = false,
  hasMovements = true,
  onChangeCurrency,
  onConfigure,
}: HeroBalanceCardProps) {
  const { isHidden, toggle } = usePrivacyStore()
  const [detailsExpanded, setDetailsExpanded] = useState(false)
  const [currencyMenuOpen, setCurrencyMenuOpen] = useState(false)

  const isPositive = changePercent >= 0
  const secondaryCurrency: Currency = currency === 'VES' ? 'USD' : 'VES'
  const secondaryBalance = convertMinor(balance, currency, secondaryCurrency, fx)

  const totalPositiveDisplay = accounts.reduce((acc, item) => {
    const native = accountBalances[item.id] ?? 0
    if (native <= 0) return acc
    return acc + convertMinor(native, item.currency, currency, fx)
  }, 0)

  const distribution: DistributionSegment[] = (['USD', 'USDT', 'VES', 'EUR'] as Currency[])
    .map((code) => {
      const matching = accounts.filter((a) => a.currency === code)
      const nativeAmount = matching.reduce((s, a) => s + (accountBalances[a.id] ?? 0), 0)
      const equivalentAmount = matching.reduce(
        (s, a) => s + Math.max(0, convertMinor(accountBalances[a.id] ?? 0, a.currency, currency, fx)),
        0
      )
      const percentage =
        totalPositiveDisplay > 0 ? Math.round((equivalentAmount / totalPositiveDisplay) * 1000) / 10 : 0
      return { currency: code, percentage, nativeAmount, equivalentAmount }
    })
    .filter((seg) => seg.nativeAmount !== 0 || seg.percentage > 0)

  const pending = accounts.filter((a) => !activeAccount || a.id === activeAccount.id).reduce((total, account) => {
    const position = accountPositions[account.id]
    if (!position) return total
    return {
      out: total.out + convertMinor(position.pendingOutflow, account.currency, currency, fx),
      incoming: total.incoming + convertMinor(position.pendingInflow, account.currency, currency, fx),
    }
  }, { out: 0, incoming: 0 })
  const hasPending = pending.out > 0 || pending.incoming > 0

  const activeAccountNative = activeAccount ? accountBalances[activeAccount.id] ?? 0 : 0
  const activeAccountDisplay = activeAccount
    ? convertMinor(activeAccountNative, activeAccount.currency, currency, fx)
    : 0
  const activeAccountUsd = activeAccount
    ? convertMinor(activeAccountNative, activeAccount.currency, 'USD', fx)
    : 0
  const activeAccountShare =
    activeAccount && totalPositiveDisplay > 0 && activeAccountDisplay > 0
      ? Math.round((activeAccountDisplay / totalPositiveDisplay) * 1000) / 10
      : 0

  return (
    <div className="relative rounded-lg bg-inverse-surface text-inverse-on-surface p-space-lg shadow-hero flex flex-col justify-between">
      {/* Header row */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary-fixed shrink-0" />
          <span className="text-label-md text-surface-container-high tracking-wide truncate">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {unconfigured ? (
            <span className="text-label-sm bg-secondary-fixed/20 text-secondary-fixed font-bold px-2.5 py-1 rounded-full">
              Paso 1 pendiente
            </span>
          ) : !hasMovements ? (
            <span className="text-label-sm bg-surface-container-highest/20 font-bold px-2.5 py-1 rounded-full text-surface-container-high">
              Sin movimientos aún
            </span>
          ) : (
            <span
              className={cn(
                'text-label-sm bg-surface-container-highest/20 font-bold px-2.5 py-1 rounded-full tabular-nums',
                isPositive ? 'text-secondary-fixed' : 'text-error-container'
              )}
            >
              {isPositive ? '+' : ''}
              {changePercent.toFixed(1)}% este mes
            </span>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={toggle}
            aria-label={isHidden ? 'Mostrar montos' : 'Ocultar montos'}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </motion.button>
        </div>
      </div>

      {/* Main Balance + Currency Selector */}
      <div className="relative z-20 my-3">
        {hasPending && <p className="text-label-sm text-surface-container-high">Disponible</p>}
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-display tracking-tight text-white font-bold tabular-nums">
            {unconfigured ? '—' : isHidden ? '••••••' : formatCurrency(balance, currency)}
          </span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setCurrencyMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1 text-label-md font-bold text-white transition-colors cursor-pointer"
              aria-label="Cambiar moneda de visualización"
            >
              <span>{currency}</span>
              <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 transition-transform duration-200',
                  currencyMenuOpen && 'rotate-180'
                )}
              />
            </button>

            <AnimatePresence>
              {currencyMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className="absolute left-0 top-full mt-1.5 z-30 min-w-[140px] rounded-2xl bg-[#0D2136] border border-white/15 p-1.5 shadow-xl"
                >
                  {CURRENCIES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        onChangeCurrency(code)
                        setCurrencyMenuOpen(false)
                      }}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer',
                        code === currency
                          ? 'bg-secondary-fixed text-on-secondary-fixed'
                          : 'text-white/85 hover:bg-white/10'
                      )}
                    >
                      <span>{code}</span>
                      {code === currency && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {hasPending && <div className="mt-2 space-y-1 text-label-sm text-surface-container-high">
          {pending.out > 0 && <p>{isHidden ? '••••••' : formatMinor(pending.out, currency)} retenidos</p>}
          {pending.incoming > 0 && <p>{isHidden ? '••••••' : formatMinor(pending.incoming, currency)} por acreditar</p>}
        </div>}
        {unconfigured ? (
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-label-sm text-surface-container-high">
              Configura tu saldo inicial para activar tu balance real.
            </p>
            <button
              type="button"
              onClick={onConfigure}
              className="shrink-0 rounded-full bg-secondary-fixed px-3.5 py-1.5 text-label-sm font-bold text-on-secondary-fixed shadow-fab transition-transform active:scale-95"
            >
              Configurar
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 mt-1 text-surface-container-high tabular-nums">
            <span className="text-label-sm">
              {isHidden ? '••••••' : `≈ ${formatMinor(secondaryBalance, secondaryCurrency)}`}
            </span>
            <ArrowLeftRight className="w-3.5 h-3.5 text-surface-variant" />
          </div>
        )}
      </div>

      {/* Collapsible "Mostrar más detalles" */}
      {!unconfigured && (
        <div className="relative z-10 border-t border-white/10 pt-2.5 mt-1">
          <button
            type="button"
            onClick={() => setDetailsExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between text-label-sm font-semibold text-surface-container-high hover:text-white transition-colors cursor-pointer py-0.5"
          >
            <span>{detailsExpanded ? 'Mostrar menos detalles' : 'Mostrar más detalles'}</span>
            <ChevronDown
              className={cn(
                'w-4 h-4 transition-transform duration-200',
                detailsExpanded && 'rotate-180'
              )}
            />
          </button>

          <AnimatePresence initial={false}>
            {detailsExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden"
              >
                {activeAccount ? (
                  <div className="pt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <span className="block text-[10px] text-white/60 uppercase font-semibold">
                        Moneda nativa
                      </span>
                      <span className="font-bold text-white">{activeAccount.currency}</span>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <span className="block text-[10px] text-white/60 uppercase font-semibold">
                        Saldo actual
                      </span>
                      <span className="font-bold text-white tabular-nums">
                        {isHidden ? '••••••' : formatMinor(activeAccountNative, activeAccount.currency)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <span className="block text-[10px] text-white/60 uppercase font-semibold">
                        Equivalente USD
                      </span>
                      <span className="font-bold text-white tabular-nums">
                        {isHidden ? '••••••' : formatMinor(activeAccountUsd, 'USD')}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <span className="block text-[10px] text-white/60 uppercase font-semibold">
                        Participación
                      </span>
                      <span className="font-bold text-secondary-fixed tabular-nums">
                        {activeAccountShare.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 space-y-2.5">
                    {distribution.length > 0 && (
                      <>
                        <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
                          {distribution.map((seg) => (
                            <div
                              key={seg.currency}
                              style={{
                                width: `${Math.max(seg.percentage, 3)}%`,
                                backgroundColor: DISTRIBUTION_COLORS[seg.currency],
                              }}
                              className="h-full transition-all duration-300"
                              title={`${seg.currency}: ${seg.percentage}%`}
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] tabular-nums">
                          {distribution.map((seg) => (
                            <div key={seg.currency} className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: DISTRIBUTION_COLORS[seg.currency] }}
                              />
                              <span className="font-bold text-white">{seg.currency}</span>
                              <span className="text-white/70">{seg.percentage.toFixed(1)}%</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
