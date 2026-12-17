import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import type { Transaction } from '@/types'
import { formatCurrency } from '@/lib/calculations'
import { usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { CategoryIcon } from '@/components/common/CategoryIcon'
import { format, parseISO, isToday, isYesterday } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowLeftRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { movementLabel } from '@/lib/movementPresentation'

interface TransactionItemProps {
  transaction: Transaction
  index?: number
  accountId?: string
}

const categoryColors: Record<string, string> = {
  income: 'bg-surface-container-high text-secondary',
  expense: 'bg-primary-fixed text-primary',
}

function formatRelativeDate(dateStr: string): string {
  const date = parseISO(dateStr)
  if (isToday(date)) return 'Hoy'
  if (isYesterday(date)) return 'Ayer'
  return format(date, 'd MMM', { locale: es })
}

export function TransactionItem({ transaction, index = 0, accountId }: TransactionItemProps) {
  const navigate = useNavigate()
  const { isHidden } = usePrivacyStore()
  const { lastCreatedTransactionId, setLastCreatedTransactionId } = useUIStore()
  const accounts = useDataStore((state) => state.accounts)
  const transfer = useDataStore((state) => state.transfers.find((t) => t.id === transaction.transfer_id))

  const isNewlyCreated = lastCreatedTransactionId === transaction.id

  useEffect(() => {
    if (isNewlyCreated) {
      const timer = setTimeout(() => {
        setLastCreatedTransactionId(null)
      }, 4000)
      return () => clearTimeout(timer)
    }
  }, [isNewlyCreated, setLastCreatedTransactionId])

  const isIncome = transaction.type === 'income'
  const isTransfer = Boolean(transaction.transfer_id)
  const specialLabel = movementLabel(transaction)
  const isNeutral = isTransfer || Boolean(specialLabel)
  const colorClass = isNeutral
    ? 'bg-surface-container-high text-on-surface-variant'
    : isIncome
      ? categoryColors.income
      : categoryColors.expense
  const amountColor = isNeutral
    ? 'text-on-surface font-bold'
    : isIncome
      ? 'text-secondary font-bold'
      : 'text-on-surface font-bold'
  const amountPrefix = isTransfer ? (accountId ? (transaction.transfer_direction === 'in' ? '+' : '-') : '') : isIncome ? '+' : '-'
  const title = isTransfer && transfer
    ? `${accounts.find((a) => a.id === transfer.from_account_id)?.name ?? 'Origen'} → ${accounts.find((a) => a.id === transfer.to_account_id)?.name ?? 'Destino'}`
    : isTransfer ? transaction.description || 'Transferencia'
    : transaction.description ?? transaction.category?.name ?? 'Movimiento'
  const meta = [specialLabel ?? transaction.category?.name, formatRelativeDate(transaction.date)]
    .filter(Boolean).join(' · ')

  return (
    <motion.button
      type="button"
      layout="position"
      initial={{ opacity: 0, y: isNewlyCreated ? -12 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{
        duration: isNewlyCreated ? 0.45 : 0.25,
        ease: [0.42, 0, 0.58, 1],
        layout: {
          duration: 0.38,
          ease: [0.42, 0, 0.58, 1],
        },
      }}
      onClick={() => navigate(`/movimientos/${transaction.id}`)}
      className={cn(
        'relative flex w-full flex-wrap items-center justify-between gap-2 p-2.5 text-left rounded-2xl transition-all cursor-pointer group focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
        isNewlyCreated
          ? 'ring-2 ring-secondary-fixed bg-secondary-fixed/10 shadow-[0_4px_16px_rgba(190,245,50,0.25)]'
          : 'hover:bg-surface-container-low active:bg-surface-container'
      )}
    >
      {/* Category icon */}
      <span className="flex min-w-0 flex-[1_1_10rem] items-center gap-[12px]">
        <motion.span
          whileHover={{ scale: 1.08 }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          className={cn(
            'w-[44px] h-[44px] rounded-2xl flex items-center justify-center shrink-0',
            colorClass
          )}
        >
          {isTransfer ? (
            <ArrowLeftRight className="w-5 h-5" strokeWidth={2.2} />
          ) : (
            <CategoryIcon
              name={transaction.category?.icon || transaction.category?.name}
              className="w-5 h-5"
            />
          )}
        </motion.span>

        {/* Description + meta */}
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-label-lg font-semibold text-on-surface leading-snug break-words">
              {title}
            </span>
            <AnimatePresence>
              {isNewlyCreated && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                  className="text-[0.875rem] uppercase tracking-wider font-extrabold bg-secondary-fixed text-on-secondary-fixed px-1.5 py-0.5 rounded-full shadow-sm"
                >
                  Nuevo
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className="block text-body-sm text-on-surface-variant">
            {meta}
          </span>
        </span>
      </span>

      {/* Amount & Equivalent */}
      <span className="max-w-full break-words text-right">
        <span className={cn('block text-label-lg leading-tight', amountColor)}>
          {isHidden
            ? '••••••'
            : `${amountPrefix}${formatCurrency(transaction.amount, transaction.currency)}`}
        </span>
        {!isHidden && transaction.equivalent_amount && (
          <p className="text-[0.875rem] text-on-surface-variant font-medium leading-tight mt-0.5">
            ≈ {formatCurrency(transaction.equivalent_amount, transaction.currency === 'VES' ? 'USD' : 'VES')}
          </p>
        )}
        <span className="text-xs uppercase font-semibold text-on-surface-variant">
          {transaction.currency}
        </span>
      </span>
    </motion.button>
  )
}
