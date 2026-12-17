import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, Check, SlidersHorizontal, X } from 'lucide-react'
import type { Account, Category, Currency } from '@/types'
import { cn } from '@/lib/utils'
import { useDialogFocus } from '@/components/common/useDialogFocus'
import {
  DEFAULT_TRANSACTION_FILTERS,
  type TransactionFilters,
  type TransactionPeriod,
  type TransactionSort,
} from '../hooks/useTransactions'

interface TransactionFilterSheetProps {
  isOpen: boolean
  onClose: () => void
  filters: TransactionFilters
  onApply: (filters: TransactionFilters) => void
  accounts: Account[]
  categories: Category[]
}

const CURRENCIES: Array<{ value: Currency | 'all'; label: string }> = [
  { value: 'all', label: 'Todas las monedas' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'VES', label: 'VES (Bs.)' },
  { value: 'USDT', label: 'USDT (₮)' },
  { value: 'EUR', label: 'EUR (€)' },
]

const PERIODS: Array<{ value: TransactionPeriod; label: string }> = [
  { value: 'this_month', label: 'Este mes' },
  { value: 'last_7_days', label: 'Últimos 7 días' },
  { value: 'last_month', label: 'Mes anterior' },
  { value: 'all', label: 'Todo el historial' },
  { value: 'custom', label: 'Personalizado' },
]

const SORTS: Array<{ value: TransactionSort; label: string }> = [
  { value: 'date_desc', label: 'Más recientes' },
  { value: 'amount_desc', label: 'Mayor a menor monto' },
  { value: 'amount_asc', label: 'Menor a mayor monto' },
]

function countActive(filters: TransactionFilters) {
  let count = 0
  if (filters.currency !== 'all') count += 1
  if (filters.accountId !== 'all') count += 1
  if (filters.categoryIds.length > 0) count += 1
  if (filters.period !== 'all') count += 1
  if (filters.sort !== 'date_desc') count += 1
  return count
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-12 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-all',
        active
          ? 'bg-primary text-on-primary font-semibold shadow-sm ring-2 ring-primary/20'
          : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
      )}
    >
      {children}
    </button>
  )
}

function SectionHeader({
  title,
  hint,
}: {
  title: string
  hint?: string
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <span className="text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant">
        {title}
      </span>
      {hint && (
        <span className="text-xs font-medium text-on-surface-variant">{hint}</span>
      )}
    </div>
  )
}

export function TransactionFilterSheet({
  isOpen,
  onClose,
  filters,
  onApply,
  accounts,
  categories,
}: TransactionFilterSheetProps) {
  const reducedMotion = useReducedMotion()
  const [draft, setDraft] = useState<TransactionFilters>(filters)
  const dialog = useDialogFocus<HTMLDivElement>(onClose, isOpen)

  useEffect(() => {
    if (isOpen) setDraft(filters)
  }, [isOpen, filters])

  const activeCount = useMemo(() => countActive(draft), [draft])

  const patch = (updates: Partial<TransactionFilters>) => {
    setDraft((previous) => ({ ...previous, ...updates }))
  }

  const toggleCategory = (categoryId: string) => {
    setDraft((previous) => ({
      ...previous,
      categoryIds: previous.categoryIds.includes(categoryId)
        ? previous.categoryIds.filter((id) => id !== categoryId)
        : [...previous.categoryIds, categoryId],
    }))
  }

  const reset = () => setDraft(DEFAULT_TRANSACTION_FILTERS)

  const handleApply = () => {
    onApply(draft)
    onClose()
  }

  const backdropTransition = { duration: reducedMotion ? 0 : 0.22 }
  const sheetTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 320, damping: 34, mass: 0.9 }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={backdropTransition}
            onClick={onClose}
            className="absolute inset-0 bg-ink/45 backdrop-blur-[3px] sm:bg-ink/35"
          />

          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="filters-title"
            initial={reducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={reducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { y: '100%' }}
            transition={sheetTransition}
            className="relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[30px] bg-surface-container-lowest shadow-sheet sm:max-w-[480px] sm:rounded-[30px]"
          >
            <div className="pt-2.5 sm:hidden">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-outline-variant/60" />
            </div>

            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-3 sm:pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-full bg-primary-fixed/50 text-primary">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <h2
                  id="filters-title"
                  className="text-[1.1875rem] font-semibold tracking-[-0.02em] text-on-surface"
                >
                  Filtros
                </h2>
                {activeCount > 0 && (
                  <span className="rounded-full bg-secondary-fixed px-2 py-0.5 text-[0.875rem] font-bold text-on-secondary-fixed">
                    {activeCount} {activeCount === 1 ? 'activo' : 'activos'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={reset}
                  disabled={activeCount === 0}
                  className="rounded-full px-2 py-1 text-[0.875rem] font-semibold text-primary transition-colors hover:bg-primary-fixed/30 disabled:pointer-events-none disabled:opacity-40"
                >
                  Limpiar todo
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar filtros"
                  className="grid h-8 w-8 place-items-center rounded-full bg-surface-container-low text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                >
                  <X className="h-4 w-4" strokeWidth={2.4} />
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-3">
              {/* Moneda */}
              <section>
                <SectionHeader
                  title="Moneda / Divisa"
                  hint={draft.currency === 'all' ? 'Todas' : '1 seleccionada'}
                />
                <div className="flex flex-wrap gap-2">
                  {CURRENCIES.map((option) => (
                    <FilterChip
                      key={option.value}
                      active={draft.currency === option.value}
                      onClick={() => patch({ currency: option.value })}
                    >
                      {draft.currency === option.value && option.value !== 'all' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-secondary-fixed" />
                      )}
                      {option.label}
                    </FilterChip>
                  ))}
                </div>
              </section>

              {/* Cuentas */}
              {accounts.length > 0 && (
                <section>
                  <SectionHeader
                    title="Cuentas / Billeteras"
                    hint={draft.accountId === 'all' ? 'Opcional' : '1 seleccionada'}
                  />
                  <div className="flex flex-wrap gap-2">
                    <FilterChip
                      active={draft.accountId === 'all'}
                      onClick={() => patch({ accountId: 'all' })}
                    >
                      Todas
                    </FilterChip>
                    {accounts.map((account) => (
                      <FilterChip
                        key={account.id}
                        active={draft.accountId === account.id}
                        onClick={() => patch({ accountId: account.id })}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: account.color }}
                        />
                        {account.name}
                      </FilterChip>
                    ))}
                  </div>
                </section>
              )}

              {/* Categorías */}
              <section>
                <SectionHeader
                  title="Categorías"
                  hint={
                    draft.categoryIds.length === 0
                      ? 'Todas'
                      : `${draft.categoryIds.length} seleccionada${
                          draft.categoryIds.length === 1 ? '' : 's'
                        }`
                  }
                />
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    active={draft.categoryIds.length === 0}
                    onClick={() => patch({ categoryIds: [] })}
                  >
                    Todas
                  </FilterChip>
                  {categories.map((category) => (
                    <FilterChip
                      key={category.id}
                      active={draft.categoryIds.includes(category.id)}
                      onClick={() => toggleCategory(category.id)}
                    >
                      {draft.categoryIds.includes(category.id) && (
                        <Check className="h-3 w-3" strokeWidth={3} />
                      )}
                      {category.name}
                    </FilterChip>
                  ))}
                </div>
              </section>

              {/* Periodo */}
              <section>
                <SectionHeader title="Periodo / Fechas" />
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
                  {PERIODS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => patch({ period: option.value })}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-[0.875rem] transition-all',
                        draft.period === option.value
                          ? 'bg-primary font-semibold text-on-primary shadow-sm ring-2 ring-primary/20'
                          : 'bg-surface-container-low font-medium text-on-surface-variant hover:bg-surface-container'
                      )}
                    >
                      {option.value === 'custom' && <CalendarDays className="h-3.5 w-3.5" />}
                      {option.label}
                    </button>
                  ))}
                </div>

                {draft.period === 'custom' && (
                  <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
                    <label className="min-w-0 rounded-2xl bg-surface-container-low px-3 py-2">
                      <span className="block text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant">
                        Desde
                      </span>
                      <input
                        type="date"
                        value={draft.customFrom}
                        onChange={(event) => patch({ customFrom: event.target.value })}
                        className="min-w-0 w-full bg-transparent text-[0.875rem] font-medium text-on-surface outline-none"
                      />
                    </label>
                    <label className="min-w-0 rounded-2xl bg-surface-container-low px-3 py-2">
                      <span className="block text-[0.875rem] font-bold uppercase tracking-wider text-on-surface-variant">
                        Hasta
                      </span>
                      <input
                        type="date"
                        value={draft.customTo}
                        onChange={(event) => patch({ customTo: event.target.value })}
                        className="min-w-0 w-full bg-transparent text-[0.875rem] font-medium text-on-surface outline-none"
                      />
                    </label>
                  </div>
                )}
              </section>

              {/* Orden */}
              <section>
                <SectionHeader
                  title="Ordenar por"
                  hint={SORTS.find((option) => option.value === draft.sort)?.label}
                />
                <div className="flex flex-wrap gap-2">
                  {SORTS.map((option) => (
                    <FilterChip
                      key={option.value}
                      active={draft.sort === option.value}
                      onClick={() => patch({ sort: option.value })}
                    >
                      {option.label}
                    </FilterChip>
                  ))}
                </div>
              </section>
            </div>

            <footer
              className="shrink-0 border-t border-hairline/60 bg-surface-container-lowest px-5 pt-3"
              style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApply}
                  className="flex min-h-[52px] flex-[1_1_10rem] items-center justify-center gap-2 rounded-[18px] bg-secondary-fixed px-2 py-2 text-[0.875rem] font-bold text-on-secondary-fixed shadow-fab transition-transform active:scale-[0.99]"
                >
                  <Check className="h-4 w-4" strokeWidth={2.6} />
                  Aplicar filtros
                  {activeCount > 0 && (
                    <span className="rounded-full bg-on-secondary-fixed/10 px-1.5 py-0.5 text-[0.875rem] font-bold">
                      {activeCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={reset}
                  disabled={activeCount === 0}
                  className="min-h-[52px] flex-[1_1_8rem] rounded-[18px] bg-surface-container-low px-3 py-2 text-[0.875rem] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container disabled:pointer-events-none disabled:opacity-40"
                >
                  Restablecer
                </button>
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
