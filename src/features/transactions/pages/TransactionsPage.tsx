import { useState } from 'react'
import { useTransactions } from '../hooks/useTransactions'
import { TransactionItem } from '../components/TransactionItem'
import { LinkTransferModal } from '../components/LinkTransferModal'
import { TransactionFilterSheet } from '../components/TransactionFilterSheet'
import { EmptyState } from '@/components/common/EmptyState'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useUIStore } from '@/store'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Plus, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function TransactionsPage() {
  const { openAddTransaction, openAddTransactionAs } = useUIStore()
  const {
    transactions,
    categories,
    accounts,
    filterType,
    setFilterType,
    search,
    setSearch,
    filters,
    setFilters,
    resetFilters,
    activeFilterCount,
    hasActiveFilters,
    filteredTransactions,
    sortedTransactions,
    groupedByDate, hasMore, loadMore,
  } = useTransactions()

  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)

  const renderEmptyState = () => {
    if (search.trim()) {
      return (
        <EmptyState
          icon="search_x"
          title={`Sin resultados para “${search.trim()}”`}
          description="Prueba con otra palabra o revisa todos tus movimientos."
          actionLabel="Limpiar búsqueda"
          onAction={() => setSearch('')}
        />
      )
    }

    if (transactions.length === 0 && filterType === 'all') {
      return (
        <EmptyState
          icon="receipt"
          title="Tu historial empieza hoy"
          description="Registra un café, el mercado o tu sueldo. Cada movimiento alimenta tu balance y tus análisis."
          actionLabel="Registrar mi primer movimiento"
          onAction={openAddTransaction}
        />
      )
    }

    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search_x"
          title="Ningún movimiento coincide"
          description="Prueba con otro periodo, cuenta o categoría. Tus datos siguen intactos."
          actionLabel="Limpiar filtros"
          onAction={resetFilters}
        />
      )
    }

    return (
      <EmptyState
        icon="search_x"
        title={
          filterType === 'expense'
            ? 'No hay gastos todavía'
            : filterType === 'income'
              ? 'No hay ingresos todavía'
              : 'No hay transferencias todavía'
        }
        description={
          filterType === 'expense'
            ? 'Cuando registres un gasto aparecerá aquí, con su categoría y su tasa del día.'
            : filterType === 'income'
              ? 'Cuando registres un ingreso aparecerá aquí y actualizará tu balance.'
              : 'Mueve dinero entre tus cuentas sin que el saldo se duplique ni se pierda.'
        }
        actionLabel={filterType === 'expense' ? 'Registrar gasto' : filterType === 'income' ? 'Registrar ingreso' : 'Hacer una transferencia'}
        onAction={() => openAddTransactionAs(filterType === 'all' ? 'expense' : filterType)}
      />
    )
  }

  return (
    <div className="flex flex-col w-full pb-8 space-y-4 pt-1">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="min-w-0 max-w-full break-words text-headline-lg text-on-surface font-bold tracking-tight">
          Movimientos
        </h1>
        <Button
          variant="secondary"
          size="sm"
          onClick={openAddTransaction}
          className="shadow-sm"
        >
          <Plus className="w-4 h-4 mr-0.5" />
          Nuevo
        </Button>
      </div>

      <details className="self-start text-body-sm text-on-surface">
        <summary className="flex min-h-12 cursor-pointer items-center rounded-xl px-2 font-semibold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          Más acciones
        </summary>
        <div className="rounded-2xl border border-hairline bg-surface-container-lowest p-3">
          <p className="mb-2 text-body-sm text-on-surface-variant">Une una salida y una entrada que ya registraste.</p>
          <button type="button" className="min-h-12 rounded-xl bg-surface-container-low px-4 font-bold text-primary"
            onClick={() => setLinkOpen(true)}>Conciliar transferencia</button>
        </div>
      </details>
      {linkOpen && <LinkTransferModal onClose={() => setLinkOpen(false)} />}

      {/* Search + filters */}
      <div className="flex items-stretch gap-2.5">
        <div className="flex-1">
          <Input
            placeholder="Buscar movimientos..."
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-surface-container-lowest"
          />
        </div>

        <button
          type="button"
          onClick={() => setIsFilterOpen(true)}
          aria-label="Filtrar movimientos"
          aria-expanded={isFilterOpen}
          aria-haspopup="dialog"
          title="Filtrar movimientos"
          className={cn(
            'relative flex w-[50px] shrink-0 items-center justify-center rounded-DEFAULT transition-all cursor-pointer',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2',
            hasActiveFilters || isFilterOpen
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
          )}
        >
          <SlidersHorizontal className="w-5 h-5" strokeWidth={2.2} />
          {hasActiveFilters && (
            <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-secondary-fixed ring-2 ring-surface" />
          )}
        </button>
      </div>

      {/* Active filter summary */}
      {hasActiveFilters && (
        <div className="-mt-1 flex items-center justify-between gap-2 px-1">
          <p className="text-label-sm font-medium text-on-surface-variant">
            {activeFilterCount} {activeFilterCount === 1 ? 'filtro activo' : 'filtros activos'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="text-label-sm font-bold text-primary hover:underline"
          >
            Limpiar filtros
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap p-1 bg-surface-container-low rounded-3xl">
        {(['all', 'expense', 'income', 'transfer'] as const).map((tab) => {
          const labels = {
            all: 'Todos',
            expense: 'Gastos',
            income: 'Ingresos',
            transfer: 'Transferencias',
          }
          const isSelected = filterType === tab
          return (
            <button
              key={tab}
              aria-pressed={isSelected}
              onClick={() => setFilterType(tab)}
              className={`min-h-12 flex-[1_1_4.5rem] px-1 rounded-full text-label-sm font-bold transition-all cursor-pointer ${
                isSelected
                  ? 'bg-surface-container-lowest text-primary shadow-sm'
                  : 'text-on-surface-variant'
              }`}
            >
              {labels[tab]}
            </button>
          )
        })}
      </div>

      {/* Transactions List */}
      {filteredTransactions.length === 0 ? (
        renderEmptyState()
      ) : filters.sort === 'date_desc' ? (
        <div className="space-y-4">
          {groupedByDate.map(([dateKey, items], groupIdx) => {
            const dateObj = parseISO(dateKey)
            const dateFormatted = format(dateObj, "EEEE, d 'de' MMMM", { locale: es })
            return (
              <div
                key={dateKey}
                className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm space-y-2"
              >
                <h3 className="text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider capitalize">
                  {dateFormatted}
                </h3>
                <div className="space-y-1">
                  {items.map((t, idx) => (
                    <TransactionItem
                      key={t.id}
                      transaction={t}
                      accountId={filters.accountId === 'all' ? undefined : filters.accountId}
                      index={groupIdx * 3 + idx}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm space-y-1">
          {sortedTransactions.map((t, idx) => (
            <TransactionItem key={t.id} transaction={t} index={idx} accountId={filters.accountId === 'all' ? undefined : filters.accountId} />
          ))}
        </div>
      )}

      {hasMore && <button type="button" onClick={loadMore} className="min-h-12 w-full rounded-2xl bg-surface-container-low font-bold text-primary">
        Ver más movimientos ({filteredTransactions.length - sortedTransactions.length} restantes)
      </button>}
      <TransactionFilterSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        filters={filters}
        onApply={setFilters}
        accounts={accounts}
        categories={categories}
      />
    </div>
  )
}
