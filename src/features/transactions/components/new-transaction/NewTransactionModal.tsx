import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  CalendarDays,
  Check,
  ChevronDown,
  Pencil,
  Wallet,
  X,
} from 'lucide-react'
import type { Currency, TransactionType } from '@/types'
import { formatCurrency } from '@/lib/calculations'
import { useCurrencyStore, useUIStore, usePrivacyStore, selectRateQuotes } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { cn } from '@/lib/utils'
import {
  DEFAULT_ACCOUNTS,
  getLastAccountId,
  rememberLastAccountId,
  calculateAccountPositions,
  type Account,
} from '@/lib/accounts'
import {
  MAX_AMOUNT,
  applyPercent,
  evaluateExpression,
  formatMoney,
  formatRate,
  fromMinor,
  isOperatorish,
  parseRawAmount,
  roundMoney,
  roundToMicro,
  sanitizeEntry, MONEY_HINT, readMoneyField, parseRateInput,
  toEntryValue,
  toMinor,
  type Operator,
} from '@/lib/money'
import { convertMinor } from '@/lib/fx'
import { CURRENCIES, currencyLabel } from '@/lib/currency'
import { AmountDisplay } from './AmountDisplay'
import { Keypad } from './Keypad'
import { DetailsSection } from './DetailsSection'
import { AccountPanel } from './AccountPanel'
import { DatePanel, isDateToday, isDateYesterday } from './DatePanel'
import { RateEditor } from './RateEditor'
import { ManageAccountsModal } from '@/features/accounts/components/ManageAccountsModal'
import { CreateCategoryModal } from '@/features/categories/components/CreateCategoryModal'
import { haptics } from '@/lib/haptics'
import { RefundModal } from '../RefundModal'
import { QuickLog } from './QuickLog'
import { ReceiptScan } from './ReceiptScan'
import { pilotTracker } from '@/lib/pilotMetrics'
import { clearNativeDraft, isAndroid, readNativeDraft, saveNativeDraft } from '@/lib/nativeDraft'

const EASE = [0.32, 0.72, 0, 1] as const

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches
  )

  useEffect(() => {
    const query = window.matchMedia('(min-width: 640px)')
    const onChange = () => setIsDesktop(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return isDesktop
}

export function NewTransactionModal() {
  const isOpen = useUIStore((state) => state.isAddTransactionOpen)
  const close = useUIStore((state) => state.closeAddTransaction)
  const initialType = useUIStore((state) => state.addTransactionType)
  const refundTarget = useUIStore((state) => state.refundTarget)
  const closeRefund = useUIStore((state) => state.closeRefund)

  return (
    <>
      {isOpen && <MovementSheet initialType={initialType} onClose={() => { clearNativeDraft(); close() }} />}
      {refundTarget && <RefundModal key={refundTarget.refundId ?? refundTarget.parentId ?? 'new'} target={refundTarget} onClose={closeRefund} />}
    </>
  )
}

type MovementKind = TransactionType | 'transfer'

function MovementSheet({ onClose, initialType }: { onClose: () => void; initialType: MovementKind }) {
  const reducedMotion = useReducedMotion() ?? false
  const isDesktop = useIsDesktop()

  const { categories, saveTransaction, addPendingTransaction, addTransfer, accounts } = useDataStore()
  const dashboardAccountId = useUIStore((state) => state.dashboardAccountId)
  const initialAccount = accounts.find((account) => account.id === dashboardAccountId) ??
    accounts.find((account) => account.id === getLastAccountId()) ?? accounts[0]
  const setLastCreatedTransactionId = useUIStore((state) => state.setLastCreatedTransactionId)
  const openRefund = useUIStore((state) => state.openRefund)
  const {
    activeCurrency,
    exchangeRate,
    usdtRate,
    eurRate,
    effectiveDate,
    source,
    isStale,
    isLoadingRates,
    syncRates,
  } = useCurrencyStore()

  const [restored] = useState(readNativeDraft)
  const [type, setType] = useState<MovementKind>(restored?.type ?? initialType)
  const [currency, setCurrency] = useState<Currency>(() => restored?.currency ?? initialAccount?.currency ?? activeCurrency)
  const [direction, setDirection] = useState<1 | -1>(restored?.direction ?? 1)
  const [entry, setEntry] = useState(restored?.entry ?? '')
  const [tokens, setTokens] = useState<string[]>(restored?.tokens ?? [])
  const [editing, setEditing] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [showCurrency, setShowCurrency] = useState(false)
  const [quickLogOpen, setQuickLogOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const usedOcr = useRef(restored?.fromOcr ?? false)
  const [transferStep, setTransferStep] = useState(1)
  const [pending, setPending] = useState(restored?.pending ?? false)
  const pendingRequestId = useRef(restored?.requestId ?? `tx-${crypto.randomUUID()}`)
  const capture = useRef<ReturnType<typeof pilotTracker.startCapture>>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    if (!capture.current && !useDataStore.getState().isDemoMode) capture.current = pilotTracker.startCapture()
    return () => {
      mounted.current = false
      // Strict Mode replays effects on mount. Only count a real unmount as abandonment.
      queueMicrotask(() => { if (!mounted.current) capture.current?.(false) })
    }
  }, [])
  const [categoryId, setCategoryId] = useState(restored?.categoryId ?? '')
  const [subcategory, setSubcategory] = useState<string | null>(restored?.subcategory ?? null)
  const [isManageAccountsOpen, setIsManageAccountsOpen] = useState(false)
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false)
  const [description, setDescription] = useState(restored?.description ?? '')
  const [date, setDate] = useState(() => restored?.date ?? format(new Date(), 'yyyy-MM-dd'))
  const [time, setTime] = useState<string | null>(restored?.time ?? null)
  const [panel, setPanel] = useState<'account' | 'date' | 'rate' | null>(null)
  const [customRate, setCustomRate] = useState<number | null>(restored?.customRate ?? null)
  const [accountId, setAccountId] = useState(() => restored?.accountId ?? initialAccount?.id ?? getLastAccountId())
  const [fromAccountId, setFromAccountId] = useState(() => restored?.fromAccountId ?? initialAccount?.id ?? getLastAccountId())
  const [toAccountId, setToAccountId] = useState(restored?.toAccountId ?? '')
  const [fee, setFee] = useState(restored?.fee ?? '')
  const [sourceTotal, setSourceTotal] = useState(restored?.sourceTotal ?? '')
  const [transferRates, setTransferRates] = useState(restored?.transferRates ?? { usd: String(exchangeRate), usdt: String(usdtRate), eur: String(eurRate) })
  const [savingTransfer, setSavingTransfer] = useState(false)
  const transferSubmitting = useRef(false)
  const transferRequestId = useRef(restored?.transferRequestId ?? `tr-${crypto.randomUUID()}`)
  const [amountError, setAmountError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!isAndroid() || saved || useDataStore.getState().isDemoMode) return
    if (!entry && !tokens.length && !description && !fee && !sourceTotal) {
      if (restored) clearNativeDraft()
      return
    }
    saveNativeDraft({ version: 1, type, currency, direction, entry, tokens, accountId, fromAccountId, toAccountId,
      categoryId, subcategory, description, date, time, pending, fee, sourceTotal, transferRates, customRate,
      requestId: pendingRequestId.current, transferRequestId: transferRequestId.current, fromOcr: usedOcr.current })
  }, [saved, restored, type, currency, direction, entry, tokens, accountId, fromAccountId, toAccountId, categoryId,
    subcategory, description, date, time, pending, fee, sourceTotal, transferRates, customRate])

  const sheetRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const amountRef = useRef<HTMLButtonElement>(null)
  const keypadRef = useRef<HTMLDivElement>(null)

  const quote = selectRateQuotes(useCurrencyStore.getState())[currency === 'VES' ? 'USD' : currency]
  const rate = customRate ?? ((currency === 'USDT' ? usdtRate : currency === 'EUR' ? eurRate : exchangeRate) || 1)
  const fx = {
    usd: customRate && (currency === 'USD' || currency === 'VES') ? customRate : exchangeRate,
    usdt: customRate && currency === 'USDT' ? customRate : usdtRate,
    eur: customRate && currency === 'EUR' ? customRate : eurRate,
  }
  const otherCurrency: Currency =
    currency === 'VES' ? 'USD' : 'VES'
  const amountValue = parseRawAmount(entry)
  const equivalent = convertMinor(toMinor(amountValue), currency, otherCurrency, fx)
  const availableCategories = useMemo(
    () => categories.filter((category) => category.group === (type === 'transfer' ? 'expense' : type)),
    [categories, type]
  )
  const selectedAccount =
    accounts.find((account) => account.id === accountId) ?? accounts[0] ?? DEFAULT_ACCOUNTS[0]
  const fromAccount =
    accounts.find((account) => account.id === fromAccountId) ?? accounts[0] ?? DEFAULT_ACCOUNTS[0]
  const toAccount =
    accounts.find((account) => account.id === toAccountId) ??
    accounts.find((account) => account.id !== fromAccount.id) ??
    accounts[0] ??
    DEFAULT_ACCOUNTS[0]
  const isTransfer = type === 'transfer'
  const hasAccounts = accounts.length > 0
  const foreign = selectedAccount.currency !== currency
  const showExchange = !isTransfer && (showCurrency || foreign || customRate !== null)
  const parsedTransferRates = {
    usd: parseRateInput(transferRates.usd), usdt: parseRateInput(transferRates.usdt), eur: parseRateInput(transferRates.eur),
  }
  const invalidTransferRates = Object.values(parsedTransferRates).some((rate) => rate === null)
  const invalidTransferAmount = Boolean((sourceTotal && !readMoneyField(sourceTotal)) || (fee && readMoneyField(fee) === null))
  const transferPreview =
    isTransfer && fromAccount && toAccount
      ? convertMinor(toMinor(amountValue), toAccount.currency, fromAccount.currency, {
          usd: parsedTransferRates.usd ?? 0, usdt: parsedTransferRates.usdt ?? 0, eur: parsedTransferRates.eur ?? 0,
        })
      : 0

  useEffect(() => {
    if (accounts.length === 0) return
    if (accounts.some((account) => account.id === accountId)) return
    const first = accounts[0]
    setAccountId(first.id)
    rememberLastAccountId(first.id)
  }, [accounts, accountId])

  useEffect(() => {
    if (accounts.length < 2) return
    if (accounts.some((account) => account.id === fromAccountId)) return
    setFromAccountId(accounts[0].id)
  }, [accounts, fromAccountId])

  useEffect(() => {
    if (accounts.length < 2) return
    if (toAccountId && accounts.some((account) => account.id === toAccountId) && toAccountId !== fromAccountId) {
      return
    }
    const next = accounts.find((account) => account.id !== fromAccountId)
    if (next) setToAccountId(next.id)
  }, [accounts, fromAccountId, toAccountId])

  useEffect(() => {
    void syncRates()
  }, [syncRates])

  // Lock page scroll and keep focus inside the sheet.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    sheetRef.current?.focus({ preventScroll: true })

    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus?.({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !sheetRef.current) return
      const activeDialog = document.activeElement?.closest('[role="dialog"][aria-modal="true"]')
      if (activeDialog && activeDialog !== sheetRef.current) return
      const focusable = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(
        'button, input:not([type="hidden"]), textarea, select, a[href], summary, [tabindex]'
      )).filter((item) => item.tabIndex >= 0 && !item.matches(':disabled') &&
        item.getClientRects().length > 0 && getComputedStyle(item).visibility !== 'hidden')
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!sheetRef.current.contains(document.activeElement) || document.activeElement === sheetRef.current) {
        event.preventDefault()
        const target = event.shiftKey ? last : first
        target.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onTab)
    return () => window.removeEventListener('keydown', onTab)
  }, [])

  const activateAmount = () => {
    setEditing(true)
    setPanel(null)
    setAmountError('')
  }

  const pressDigit = (digit: string) => {
    setAmountError('')
    setEntry((previous) => {
      const base = previous === '0' ? '' : previous
      return sanitizeEntry(`${base}${digit}`) || '0'
    })
  }

  const pressDecimal = () => {
    setAmountError('')
    setEntry((previous) => {
      if (previous.includes('.')) return previous
      return previous ? `${previous}.` : '0.'
    })
  }

  const pressOperator = (operator: Operator) => {
    setAmountError('')
    setEditing(true)
    if (entry) {
      setTokens([...tokens, entry, operator])
      setEntry('')
      return
    }
    if (tokens.length === 0) return
    const last = tokens[tokens.length - 1]
    if (isOperatorish(last)) {
      setTokens([...tokens.slice(0, -1), operator])
    } else {
      setTokens([...tokens, operator])
    }
  }

  const pressBackspace = () => {
    setAmountError('')
    if (entry) {
      setEntry(entry.slice(0, -1))
      return
    }
    if (tokens.length === 0) return
    const last = tokens[tokens.length - 1]
    if (isOperatorish(last)) {
      setTokens(tokens.slice(0, -1))
    } else {
      setEntry(last)
      setTokens(tokens.slice(0, -1))
    }
  }

  const pressPercent = () => {
    setAmountError('')
    if (entry) {
      setEntry(applyPercent(entry))
      return
    }
    if (tokens.length === 0) return
    const last = tokens[tokens.length - 1]
    if (!isOperatorish(last)) {
      setEntry(applyPercent(last))
      setTokens(tokens.slice(0, -1))
    }
  }

  const resolveExpression = (): { value: number } | { error: string } => {
    if (tokens.length === 0) return { value: parseRawAmount(entry) }
    const all = entry ? [...tokens, entry] : [...tokens]
    const cleaned = all.length && isOperatorish(all[all.length - 1]) ? all.slice(0, -1) : all
    return evaluateExpression(cleaned)
  }

  const pressEquals = () => {
    const result = resolveExpression()
    if ('error' in result) {
      setAmountError(result.error)
      return
    }
    const rounded = roundMoney(result.value)
    if (rounded <= 0) {
      setAmountError('El resultado debe ser mayor a 0')
      return
    }
    if (rounded > MAX_AMOUNT) {
      setAmountError('El monto supera el límite permitido')
      return
    }
    setEntry(toEntryValue(rounded))
    setTokens([])
    setAmountError('')
    if (reducedMotion) {
      setEditing(false)
    } else {
      window.setTimeout(() => setEditing(false), 170)
    }
  }

  const changeCurrency = (next: Currency) => {
    if (next === currency) return
    const result = resolveExpression()
    if ('error' in result) {
      setAmountError(result.error)
      return
    }
    const converted = convertMinor(toMinor(result.value), currency, next, fx)
    setCustomRate(null)
    setDirection(next === 'VES' ? 1 : -1)
    setEntry(result.value > 0 ? toEntryValue(fromMinor(converted)) : '')
    setTokens([])
    setCurrency(next)
    setAmountError('')
  }

  const changeType = (next: MovementKind) => {
    if (next === type) return
    if (type === 'transfer') setCurrency(selectedAccount.currency)
    usedOcr.current = false
    haptics.selection()
    setType(next)
    setTransferStep(1)
    setAmountError('')
    if (next === 'transfer' && toAccount) {
      setCurrency(toAccount.currency)
    }
    if (categoryId) {
      const category = categories.find((item) => item.id === categoryId)
      if (category?.group !== next) setCategoryId('')
    }
  }

  const handleBackdrop = () => {
    if (saved) return
    if (scanOpen) { setScanOpen(false); return }
    if (panel) {
      setPanel(null)
      return
    }
    if (editing) {
      setEditing(false)
      return
    }
    onClose()
  }

  const closeSheet = () => {
    if (saved) return
    onClose()
  }

  const handleSave = async () => {
    if (saved) return
    if (accounts.length === 0 || !accounts.some((account) => account.id === accountId)) {
      setIsManageAccountsOpen(true)
      return
    }

    const result = resolveExpression()
    if ('error' in result) {
      setAmountError(result.error)
      setEditing(true)
      setPanel(null)
      return
    }
    const value = roundMoney(result.value)
    if (!value || value <= 0) {
      setAmountError('Ingresa un monto mayor a 0')
      setEditing(true)
      setPanel(null)
      requestAnimationFrame(() =>
        amountRef.current?.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' })
      )
      return
    }
    if (value > MAX_AMOUNT) {
      setAmountError('El monto supera el límite permitido')
      return
    }

    const book = useDataStore.getState()
    const firstCapture = book.transactions.length === 0 && book.transfers.length === 0
    if (isTransfer) {
      if (transferSubmitting.current) return
      if (accounts.length < 2) {
        setIsManageAccountsOpen(true)
        setAmountError('Necesitas dos cuentas para transferir')
        return
      }
      if (transferStep === 2 && invalidTransferRates) { setAmountError('Revisa las tasas de cambio.'); return }
      if (transferStep === 2 && invalidTransferAmount) { setAmountError(MONEY_HINT); return }
      if (fromAccount.id === toAccount.id) {
        setAmountError('Elige dos cuentas distintas')
        return
      }
      if (transferStep === 2 && !sourceTotal) {
        setAmountError('Confirma el total descontado en tu cuenta de origen.')
        return
      }
      if (transferStep === 1) {
        setTransferStep(2)
        setEditing(false)
        setPanel(null)
        return
      }

      try {
        transferSubmitting.current = true
        setSavingTransfer(true)
        await addTransfer({
          request_id: transferRequestId.current,
          from_account_id: fromAccount.id,
          to_account_id: toAccount.id,
          amount: value,
          source_total: sourceTotal ? (readMoneyField(sourceTotal) ?? 0) : undefined,
          fee: readMoneyField(fee) ?? 0,
          note: description.trim() || undefined,
          date,
          exchange_rate: parsedTransferRates.usd ?? 0,
          market_rate: parsedTransferRates.usdt ?? 0,
          eur_rate: parsedTransferRates.eur ?? 0,
          exchange_rate_source: transferRates.usd !== String(exchangeRate) || transferRates.usdt !== String(usdtRate) ||
            transferRates.eur !== String(eurRate) ? 'MANUAL' : source,
          exchange_rate_date: effectiveDate,
        })
      } catch (error) {
        setAmountError(error instanceof Error ? error.message : 'No se pudo transferir')
        return
      } finally {
        transferSubmitting.current = false
        setSavingTransfer(false)
      }

      haptics.success()
      clearNativeDraft()
      capture.current?.(true, firstCapture, usedOcr.current)
      setSaved(true)
      setEditing(false)
      window.setTimeout(onClose, reducedMotion ? 100 : 280)
      return
    }

    const equivalentValue = convertMinor(toMinor(value), currency, otherCurrency, fx)
    const input = {
      type: type === 'income' ? 'income' as const : 'expense' as const,
      amount: toMinor(value),
      currency,
      category_id: categoryId || 'uncategorized',
      description: description.trim() || undefined,
      date,
      time: time || null,
      account_id: accountId,
      subcategory: subcategory || undefined,
      exchange_rate: roundToMicro(fx.usd),
      market_rate: roundToMicro(fx.usdt),
      eur_rate: roundToMicro(fx.eur),
      exchange_rate_source: customRate ? 'MANUAL' : quote.source,
      exchange_rate_date: customRate ? date : quote.effectiveAt || effectiveDate,
      equivalent_amount: equivalentValue,
    }
    let transaction
    if (transferSubmitting.current) return
    try {
      transferSubmitting.current = true
      setSavingTransfer(true)
      transaction = await (pending ? addPendingTransaction(input, pendingRequestId.current) :
        saveTransaction(input, pendingRequestId.current))
    } catch (cause) {
      setAmountError(cause instanceof Error ? cause.message : 'No se pudo guardar el movimiento')
      return
    } finally { transferSubmitting.current = false; setSavingTransfer(false) }

    haptics.success()
    clearNativeDraft()
    capture.current?.(true, firstCapture, usedOcr.current)
    setLastCreatedTransactionId(transaction.id)
    const updated = useDataStore.getState()
    const available = calculateAccountPositions(updated.accounts, updated.transactions)[selectedAccount.id]?.availableBalance
    const hidden = usePrivacyStore.getState().isHidden
    const action = pending ? 'Pendiente guardado' : type === 'income' ? 'Recibiste' : 'Gastaste'
    useUIStore.getState().showNotice(hidden || available == null ? 'Movimiento guardado' :
      action + ' ' + formatCurrency(transaction.amount, currency) + ' · ' + selectedAccount.name +
      '. Disponible ' + formatCurrency(available, selectedAccount.currency), transaction.id)
    setTokens([])
    setEntry(toEntryValue(value))
    setSaved(true)
    setEditing(false)
    window.setTimeout(onClose, reducedMotion ? 100 : 280)
  }

  // Physical keyboard: full calculator entry on desktop.
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {})
  keyHandlerRef.current = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    if (isCreateCategoryOpen || isManageAccountsOpen) return
    const target = event.target as HTMLElement | null
    const isTypingField =
      target instanceof HTMLElement &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))

    if (event.key === 'Escape') {
      event.preventDefault()
      if (scanOpen) setScanOpen(false)
      else if (quickLogOpen) setQuickLogOpen(false)
      else if (isCreateCategoryOpen) setIsCreateCategoryOpen(false)
      else if (isManageAccountsOpen) setIsManageAccountsOpen(false)
      else if (panel) setPanel(null)
      else if (editing) setEditing(false)
      else onClose()
      return
    }
    if (isTypingField || quickLogOpen || scanOpen) return
    if (saved) return

    if (/^\d$/.test(event.key)) {
      event.preventDefault()
      setEditing(true)
      setPanel(null)
      pressDigit(event.key)
      return
    }
    if (event.key === ',' || event.key === '.') {
      event.preventDefault()
      setEditing(true)
      setPanel(null)
      pressDecimal()
      return
    }
    if (event.key === '+') {
      event.preventDefault()
      pressOperator('+')
      return
    }
    if (event.key === '-') {
      event.preventDefault()
      pressOperator('-')
      return
    }
    if (event.key === '*' || event.key.toLowerCase() === 'x') {
      event.preventDefault()
      pressOperator('*')
      return
    }
    if (event.key === '/') {
      event.preventDefault()
      pressOperator('/')
      return
    }
    if (event.key === '%') {
      event.preventDefault()
      pressPercent()
      return
    }
    if (event.key === 'Backspace') {
      event.preventDefault()
      pressBackspace()
      return
    }
    if (event.key === 'Enter') {
      const onButton =
        target instanceof HTMLElement &&
        Boolean(target.closest('button, a, [role="button"]'))
      if (onButton) return
      event.preventDefault()
      if (editing) pressEquals()
      else if (!panel) handleSave()
    }
  }

  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyHandlerRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const revealKeypad = () => {
    const body = bodyRef.current
    const keypad = keypadRef.current
    if (!body || !keypad) return
    const bodyRect = body.getBoundingClientRect()
    const keypadRect = keypad.getBoundingClientRect()
    const overflow = keypadRect.bottom - bodyRect.bottom + 10
    if (overflow > 0) {
      body.scrollBy({ top: overflow, behavior: reducedMotion ? 'auto' : 'smooth' })
    }
  }

  const dateLabel = useMemo(() => {
    const base = isDateToday(date)
      ? 'Hoy'
      : isDateYesterday(date)
        ? 'Ayer'
        : format(parseISO(date), 'd MMM', { locale: es })
    return time ? `${base} · ${time}` : base
  }, [date, time])

  const sheetTransition = reducedMotion
    ? { duration: 0 }
    : isDesktop
      ? { duration: 0.28, ease: EASE }
      : { type: 'spring' as const, stiffness: 320, damping: 34, mass: 0.9 }

  const expandTransition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.26, ease: EASE }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
        onClick={handleBackdrop}
        className="absolute inset-0 bg-ink/45 backdrop-blur-[3px] sm:bg-ink/35"
      />

      <motion.div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="movement-title"
        initial={isDesktop ? { opacity: 0, scale: 0.97, y: 12 } : { y: '100%' }}
        animate={isDesktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
        exit={isDesktop ? { opacity: 0, scale: 0.985, y: 10 } : { y: '100%' }}
        transition={sheetTransition}
        className="finly-sheet relative z-10 flex w-full flex-col overflow-hidden rounded-t-[30px] bg-white shadow-sheet outline-none sm:max-w-[472px] sm:rounded-[30px]"
        style={{ maxHeight: isDesktop ? 'min(94vh, 900px)' : 'min(92dvh, 900px)' }}
      >
        <div className="pt-2.5 sm:hidden">
          <div className="sheet-grabber mx-auto" />
        </div>

        <header className="finly-sheet-header flex shrink-0 items-center justify-between gap-2 px-5 pb-1 pt-2 sm:pt-4">
          <h2
            id="movement-title"
            className="text-[1.1875rem] font-semibold tracking-[-0.025em] text-ink"
          >
            {hasAccounts ? (isTransfer ? 'Nueva transferencia' : 'Nuevo movimiento') : 'Primero, tu cuenta'}
          </h2>
          <motion.button
            type="button"
            onClick={closeSheet}
            aria-label="Cerrar"
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-mist text-muted transition-colors hover:bg-[#ECEAF8] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lav/60"
          >
            <X className="h-[17px] w-[17px]" strokeWidth={2.2} />
          </motion.button>
        </header>

        <div
          ref={bodyRef}
          onPointerDown={(event) => {
            if (!editing) return
            const target = event.target as Node
            if (keypadRef.current?.contains(target) || amountRef.current?.contains(target)) return
            setEditing(false)
          }}
          className="finly-sheet-body min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-1"
        >
          {restored && <p role="status" className="mb-2 rounded-xl bg-lav-tint p-3 text-sm font-semibold text-primary">Borrador recuperado en este dispositivo.</p>}
          {!hasAccounts ? (
            <div className="flex flex-col items-center py-7 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-[20px] bg-lav-soft text-ink">
                <Wallet className="h-6 w-6" strokeWidth={1.8} />
              </div>
              <span className="mt-3 rounded-full bg-mist px-2.5 py-1 text-[0.875rem] font-bold uppercase tracking-[0.14em] text-muted">
                Paso 1 de 2
              </span>
              <h3 className="mt-2 text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
                Configura tu cuenta principal
              </h3>
              <p className="mt-1 max-w-[290px] text-[0.875rem] leading-5 text-muted">
                Para registrar un movimiento necesitas una cuenta. Así Finly sabe de dónde sale o
                entra el dinero.
              </p>

              <div className="mt-4 w-full rounded-2xl border border-hairline bg-lav-tint p-3.5 text-left">
                <p className="text-[0.875rem] font-semibold text-ink">Tu saldo inicial no es un gasto</p>
                <p className="mt-0.5 text-[0.875rem] leading-4 text-muted">
                  Es el dinero que ya tienes hoy. Puedes empezar en 0 y actualizarlo cuando quieras.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsManageAccountsOpen(true)}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[16px] bg-accent text-[0.875rem] font-semibold text-ink shadow-[0_10px_24px_-14px_rgba(168,222,30,1)] transition-transform active:scale-[0.99]"
              >
                Crear mi primera cuenta
              </button>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 rounded-full px-3 py-2 text-[0.875rem] font-medium text-muted hover:bg-mist hover:text-ink"
              >
                Ahora no
              </button>
            </div>
          ) : (
            <>
          {/* Gasto / Ingreso / Transferencia */}
          {!quickLogOpen && !scanOpen && <div
            className="finly-movement-types relative grid grid-cols-3 rounded-full bg-surface-container-low p-1"
            role="tablist"
            aria-label="Tipo de movimiento"
          >
            {(
              [
                ['expense', 'Gasto'],
                ['income', 'Ingreso'],
                ['transfer', 'Transferir'],
              ] as const
            ).map(([value, label]) => {
              const active = type === value
              const isExpense = value === 'expense'
              const isIncome = value === 'income'
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => changeType(value)}
                  className={cn(
                    'relative z-10 min-h-12 rounded-full text-[0.875rem] font-bold tracking-[-0.01em] transition-colors duration-150',
                    active
                      ? isExpense
                        ? 'text-white'
                        : 'text-ink'
                      : 'text-on-surface-variant/80 hover:text-on-surface'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="movement-type-pill"
                      className={cn(
                        'absolute inset-0 rounded-full transition-colors duration-150',
                        isExpense
                          ? 'bg-error shadow-[0_4px_14px_-6px_rgba(186,26,26,0.55)]'
                          : isIncome
                            ? 'bg-accent-soft shadow-[0_4px_14px_-6px_rgba(168,222,30,0.6)]'
                            : 'bg-ink shadow-[0_4px_14px_-6px_rgba(20,21,27,0.5)]'
                      )}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 460, damping: 36 }
                      }
                    />
                  )}
                  <span className={cn('relative', active && !isExpense && !isIncome && 'text-white')}>
                    {label}
                  </span>
                </button>
              )
            })}
          </div>}

          {!isTransfer && <div>
            {scanOpen && <ReceiptScan accounts={accounts} activeAccountId={accountId} kind={type === 'income' ? 'ingreso' : 'gasto'}
              onClose={() => setScanOpen(false)} onApply={(receipt) => {
                usedOcr.current = true
                setEntry(toEntryValue(fromMinor(receipt.amountMinor)))
                setTokens([]); setCurrency(receipt.currency); setAccountId(receipt.accountId); setDate(receipt.date)
                setDescription(receipt.reference ? `Pago Móvil · Ref. ${receipt.reference}` : 'Pago Móvil')
                setScanOpen(false); setEditing(false)
              }} />}
            {quickLogOpen && <QuickLog accounts={accounts} activeAccountId={accountId}
              onClose={() => setQuickLogOpen(false)}
              onApply={(selection, text) => {
                if (selection.nature === 'receivable_principal' || selection.nature === 'payable_principal') return
                const next = selection.nature === 'internal_transfer' ? 'transfer' : selection.nature === 'earnings' ? 'income' : 'expense'
                changeType(next)
                setEntry(toEntryValue(fromMinor(selection.amount)))
                setTokens([])
                setCurrency(selection.currency)
                setCustomRate(null)
                setAccountId(selection.account)
                if (next === 'transfer') {
                  setFromAccountId(selection.account)
                  if (selection.targetAccount) setToAccountId(selection.targetAccount)
                }
                setDescription(text)
                setQuickLogOpen(false)
                setEditing(false)
              }} />}
          </div>}

          {!quickLogOpen && !scanOpen && <>
          {isTransfer && <p className="mt-3 text-sm font-bold text-primary">Paso {transferStep} de 2 · {transferStep === 1 ? 'Cuentas y monto' : 'Revisar transferencia'}</p>}
          {isTransfer && transferStep === 1 && (
            <div className="mt-3 space-y-2">
              {(
                [
                  ['Desde', fromAccount, setFromAccountId],
                  ['Hacia', toAccount, setToAccountId],
                ] as const
              ).map(([label, account, setter]) => (
                <label
                  key={label}
                  className="flex items-center justify-between gap-2 rounded-[14px] border border-hairline bg-white px-3 py-2"
                >
                  <span className="text-sm font-bold uppercase tracking-[0.08em] text-on-surface-variant">
                    {label}
                  </span>
                  <select
                    value={account.id}
                    onChange={(event) => {
                      setter(event.target.value)
                      if (label === 'Hacia') {
                        const next = accounts.find((item) => item.id === event.target.value)
                        if (next) setCurrency(next.currency)
                      }
                    }}
                    className="max-w-[190px] truncate rounded-lg bg-mist px-2 py-1 text-[0.875rem] font-semibold text-ink outline-none"
                  >
                    {accounts.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}{option.name.toUpperCase().endsWith(option.currency) ? '' : ' · ' + option.currency}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}

          {isTransfer && transferStep === 1 && <p className="mt-3 text-center text-label-md font-semibold text-on-surface-variant">Monto recibido en {toAccount.currency}</p>}
          {!isTransfer && <p className="mt-4 text-center text-base font-semibold text-ink">
            {type === 'expense' ? '¿Cuánto pagaste?' : '¿Cuánto recibiste?'} · {currency}
            {editing && <span className="block break-words text-sm text-muted">{selectedAccount.name}{selectedAccount.name.toUpperCase().endsWith(selectedAccount.currency) ? '' : ' · ' + selectedAccount.currency}</span>}
          </p>}
          {(!isTransfer || transferStep === 1) && <AmountDisplay
            currency={currency}
            entry={entry}
            tokens={tokens}
            equivalent={equivalent}
            editing={editing}
            direction={direction}
            reducedMotion={reducedMotion}
            onActivate={activateAmount}
            onCurrencyChange={changeCurrency}
            amountRef={amountRef}
            hideCurrency={!showExchange}
            showEquivalent={showExchange && amountValue > 0}
          />}

          {isTransfer && transferStep === 2 && (
            <div className="mt-1 space-y-2">
              <p className="rounded-xl bg-surface-container-low p-3 text-sm font-semibold">
                {!sourceTotal ? 'Estimado en ' : 'Sale de '}{fromAccount.name} {formatMoney(sourceTotal ? (readMoneyField(sourceTotal) ?? 0) : (transferPreview + toMinor(readMoneyField(fee) ?? 0)) / 100)}
                {' '}{fromAccount.currency} → entra {formatMoney(amountValue)} {toAccount.currency} en {toAccount.name}.
              </p>
              <details className="rounded-[14px] border border-hairline bg-white px-3 py-2 text-[0.875rem] text-muted">
                <summary className="cursor-pointer font-semibold">Ajustar tasas</summary>
                {(['usd', 'usdt', 'eur'] as const).filter((key) => [fromAccount.currency, toAccount.currency].some((c) => c.toLowerCase() === key)).map((key) => <label key={key} className="mt-2 flex items-center justify-between">
                  {key.toUpperCase()} en VES
                  <input inputMode="decimal" value={transferRates[key]}
                    onChange={(event) => setTransferRates((rates) => ({ ...rates, [key]: event.target.value.replace(',', '.') }))}
                    className="w-28 rounded-lg bg-mist px-2 py-1 text-right text-ink" />
                </label>)}
              </details>
              <label className="flex items-center justify-between rounded-[14px] border border-hairline bg-lav-tint px-3 py-2 text-[0.875rem]">
                <span className="text-muted">Total descontado, incluida la comisión ({fromAccount.currency})</span>
                <input type="text" inputMode="decimal" value={sourceTotal}
                  onChange={(event) => { setSourceTotal(event.target.value); setAmountError('') }}
                  placeholder={((transferPreview + (readMoneyField(fee) ?? 0) * 100) / 100).toFixed(2)}
                  className="w-28 rounded-lg bg-white px-2 py-1 text-right font-semibold text-ink outline-none tnum" />
              </label>
              {!sourceTotal && !invalidTransferAmount && <button type="button" className="min-h-12 rounded-xl px-3 font-bold text-primary"
                onClick={() => { setSourceTotal(String(fromMinor(transferPreview + toMinor(readMoneyField(fee) ?? 0)))); setAmountError('') }}>
                Usar el total estimado
              </button>}
              <details>
                <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold text-primary">¿Te cobraron comisión? {fee && ' · ' + fee + ' ' + fromAccount.currency}</summary>
              <label className="flex items-center justify-between rounded-[14px] border border-hairline bg-lav-tint px-3 py-2 text-[0.875rem]">
                <span className="text-muted">Comisión (en {fromAccount.currency})</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={fee}
                  onChange={(event) => setFee(event.target.value)}
                  placeholder="0.00"
                  className="w-24 rounded-lg bg-white px-2 py-1 text-right font-semibold text-ink outline-none tnum"
                />
              </label>
              </details>
              {amountValue > 0 && fromAccount.currency !== toAccount.currency && (
                <p className="text-center text-[0.875rem] font-medium text-muted">
                  Capital de referencia {formatMoney(transferPreview / 100)} {fromAccount.currency} · llegan{' '}
                  {formatMoney(amountValue)} {currencyLabel(toAccount.currency)}
                </p>
              )}
              {amountValue > 0 && !invalidTransferAmount && sourceTotal && <p className="text-center text-[0.875rem] text-muted">
                Diferencia por cambio de tasa {formatMoney((toMinor((readMoneyField(sourceTotal) ?? 0)) - transferPreview - toMinor(readMoneyField(fee) ?? 0)) / 100)} {fromAccount.currency}
              </p>}
            </div>
          )}

          {showExchange && <>
          {/* BCV rate — secondary, editable only for this movement */}
          <div className="mt-1.5 flex min-h-12 items-center justify-center">
            <button
              type="button"
              onClick={() => setPanel(panel === 'rate' ? null : 'rate')}
              aria-expanded={panel === 'rate'}
              title={`Fuente: ${customRate ? 'tasa editada' : isStale ? 'última tasa guardada' : 'BCV'} · ${effectiveDate}`}
              className={cn(
                'group inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:bg-mist/80 hover:text-ink',
                panel === 'rate' && 'bg-mist/80 text-ink'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isLoadingRates
                    ? 'animate-pulse bg-accent-deep'
                    : isStale
                      ? 'bg-lav'
                      : 'bg-accent-deep'
                )}
              />
              <span>{quote.source === 'SEED' && !customRate ? 'Referencia' : quote.status === 'stale' && !customRate ? 'Última tasa' : customRate || source === 'MANUAL' || currency === 'EUR' || currency === 'USDT' ? 'Tasa' : 'BCV'}:</span>
              <span>
                1 {currency === 'USDT' || currency === 'EUR' ? currency : 'USD'} ={' '}
                <span className="tnum">{formatRate(rate)}</span> VES
              </span>
              <Pencil className="h-3 w-3 opacity-40 transition-opacity group-hover:opacity-80" />
            </button>
          </div>

          <AnimatePresence initial={false} mode="wait">
            {panel === 'rate' && (
              <motion.div
                key="rate"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={expandTransition}
                className="overflow-hidden"
              >
                <div className="pt-2">
                  <RateEditor
                    rate={rate}
                    effectiveDate={effectiveDate}
                    isStale={isStale}
                    isCustom={customRate !== null}
                    onApply={(nextRate) => setCustomRate(nextRate)}
                    onReset={() => setCustomRate(null)}
                    onClose={() => setPanel(null)}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          </>}
          {/* Account, date and optional details collapse into "focus mode" while
              the calculator is open, so the amount + keypad always fit together. */}
          <AnimatePresence initial={false}>
            {!editing && !isTransfer && (
              <motion.div
                key="secondary-controls"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={expandTransition}
                className="overflow-hidden"
              >
          {/* Account + date */}
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setPanel(panel === 'account' ? null : 'account')
                setEditing(false)
              }}
              aria-expanded={panel === 'account'}
              className={cn(
                'flex min-h-12 min-w-0 items-center gap-1.5 rounded-full pl-2.5 pr-2 text-[0.875rem] font-medium text-ink/75 transition-colors hover:bg-mist',
                panel === 'account' && 'bg-mist'
              )}
            >
              <Wallet className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />
              <span className="max-w-[150px] truncate">{selectedAccount.name}{selectedAccount.name.toUpperCase().endsWith(selectedAccount.currency) ? '' : ' · ' + selectedAccount.currency}</span>
              <ChevronDown
                className={cn(
                  'h-3 w-3 shrink-0 text-muted transition-transform duration-200',
                  panel === 'account' && 'rotate-180'
                )}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setPanel(panel === 'date' ? null : 'date')
                setEditing(false)
              }}
              aria-expanded={panel === 'date'}
              className={cn(
                'flex min-h-12 max-w-[170px] items-center gap-1.5 rounded-full pl-2.5 pr-2 text-[0.875rem] font-medium text-ink/75 transition-colors hover:bg-mist',
                panel === 'date' && 'bg-mist'
              )}
            >
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />
              <span className="truncate">{dateLabel}</span>
              <ChevronDown
                className={cn(
                  'h-3 w-3 shrink-0 text-muted transition-transform duration-200',
                  panel === 'date' && 'rotate-180'
                )}
              />
            </button>
          </div>

          <AnimatePresence initial={false} mode="wait">
            {panel === 'account' && (
              <motion.div
                key="account"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={expandTransition}
                className="overflow-hidden"
              >
                <div className="pt-2">
                  <AccountPanel
                    accounts={accounts}
                    selectedId={accountId}
                    onSelect={(account: Account) => {
                      setAccountId(account.id)
                      rememberLastAccountId(account.id)
                      setCustomRate(null)
                      setCurrency(account.currency)
                      setPanel(null)
                    }}
                    onClose={() => setPanel(null)}
                    onOpenManageAccounts={() => setIsManageAccountsOpen(true)}
                  />
                </div>
              </motion.div>
            )}

            {panel === 'date' && (
              <motion.div
                key="date"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={expandTransition}
                className="overflow-hidden"
              >
                <div className="pt-2">
                  <DatePanel
                    date={date}
                    time={time}
                    onDate={setDate}
                    onTime={setTime}
                    onClose={() => setPanel(null)}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {!isTransfer && !showExchange && <button type="button" className="mx-auto block min-h-12 px-3 text-sm font-semibold text-primary"
            onClick={() => setShowCurrency(true)}>Usar otra moneda o tasa</button>}
          {showExchange && !foreign && !customRate && <button type="button" className="mx-auto block min-h-12 px-3 text-sm text-primary"
            onClick={() => { setShowCurrency(false); setPanel(null) }}>Ocultar conversión</button>}
          {/* Progressive disclosure */}
          {!isTransfer && (
          <div className="mt-1 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setDetailsOpen((open) => !open)
                setEditing(false)
              }}
              aria-expanded={detailsOpen}
              className="flex min-h-12 items-center gap-1 rounded-full px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:bg-mist hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lav/60"
            >
              {detailsOpen ? 'Ocultar opciones' : 'Nota, categoría y más opciones'}
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-250',
                  detailsOpen && 'rotate-180'
                )}
                strokeWidth={2}
              />
            </button>
          </div>
          )}

          <AnimatePresence initial={false}>
            {detailsOpen && !isTransfer && (
              <motion.div
                key="details"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={expandTransition}
                className="overflow-hidden"
              >
                <div>
                  <DetailsSection
                    categories={availableCategories}
                    selectedId={categoryId}
                    onSelect={(id) => {
                      setCategoryId(id)
                    }}
                    description={description}
                    onDescription={setDescription}
                    reducedMotion={reducedMotion}
                    onOpenCreateCategory={() => setIsCreateCategoryOpen(true)}
                    selectedSubcategory={subcategory}
                    onSelectSubcategory={setSubcategory}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {detailsOpen && !isTransfer && <div className="mt-2 rounded-xl border border-hairline px-3 text-sm text-ink">
            <div className="space-y-1 pb-2">
              <button type="button" onClick={() => { setQuickLogOpen(true); setEditing(false) }}
                className="min-h-12 w-full rounded-lg px-2 text-left font-semibold hover:bg-mist">Escribir movimiento rápido</button>
              <button type="button" onClick={() => { setScanOpen(true); setEditing(false) }}
                className="min-h-12 w-full rounded-lg px-2 text-left font-semibold hover:bg-mist">Leer comprobante (piloto)</button>
              <label className="flex min-h-12 items-center gap-3 px-2">
                <input type="checkbox" checked={pending} onChange={(e) => setPending(e.target.checked)} />
                Guardar como pendiente
              </label>
              <button type="button" className="min-h-12 w-full rounded-lg px-2 text-left font-semibold hover:bg-mist"
                onClick={() => { clearNativeDraft(); openRefund() }}>Reembolso</button>
            </div>
          </div>}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {editing && (
              <motion.div
                key="keypad"
                ref={keypadRef}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={expandTransition}
                onAnimationComplete={() => {
                  if (editing) revealKeypad()
                }}
                className="overflow-hidden"
              >
                <Keypad
                  onDigit={pressDigit}
                  onDecimal={pressDecimal}
                  onOperator={pressOperator}
                  onPercent={pressPercent}
                  onBackspace={pressBackspace}
                  onEquals={pressEquals}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="h-2" />
          </>}
            </>
          )}
        </div>

        <footer
          className={cn('finly-sheet-footer shrink-0 bg-white px-5 pt-2', (!hasAccounts || quickLogOpen || scanOpen) && 'hidden')}
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          {!amountValue && !tokens.length && <p className="pb-2 text-center text-sm text-on-surface-variant">Toca el monto para escribir una cantidad mayor que cero.</p>}
          <motion.button
            type="button"
            onClick={handleSave}
            disabled={saved || savingTransfer || (!tokens.length && amountValue <= 0) || (isTransfer && transferStep === 2 && invalidTransferAmount)}
            whileTap={saved ? undefined : { scale: 0.988 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className={cn(
              'relative flex h-[56px] w-full items-center justify-center gap-2 overflow-hidden rounded-[20px]',
              'bg-secondary-fixed text-[0.9375rem] font-bold tracking-[-0.01em] text-on-secondary-fixed',
              'shadow-fab glow-lime disabled:bg-surface-container-high disabled:text-on-surface-variant disabled:shadow-none',
              'transition-colors duration-200 hover:bg-[#D2FF62] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-fixed focus-visible:ring-offset-2',
              saved && 'pointer-events-none'
            )}
          >
            <AnimatePresence initial={false} mode="wait">
              {saved ? (
                <motion.span
                  key="saved"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18 }}
                  className="flex items-center gap-2"
                >
                  <Check className="h-[18px] w-[18px]" strokeWidth={2.6} />
                  {isTransfer ? 'Transferencia guardada' : pending ? 'Pendiente guardado' : type === 'expense' ? 'Gasto guardado' : 'Ingreso guardado'}
                </motion.span>
              ) : (
                <motion.span
                  key="idle"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18 }}
                >
                  {isTransfer ? transferStep === 1 ? 'Continuar' : 'Guardar transferencia' : pending ? 'Guardar pendiente' : type === 'expense' ? 'Guardar gasto' : 'Guardar ingreso'}
                {!isTransfer && amountValue > 0 && !tokens.length && ' · ' + formatMoney(amountValue) + ' ' + currency}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
          {isTransfer && transferStep === 2 && <button type="button" onClick={() => setTransferStep(1)}
            className="min-h-12 w-full font-bold text-primary">Atrás</button>}
          {isTransfer && transferStep === 2 && invalidTransferRates && <p role="alert" className="text-error">Escribe tasas positivas válidas antes de guardar.</p>}
          {isTransfer && transferStep === 2 && invalidTransferAmount && <p role="alert" className="text-error">{MONEY_HINT}</p>}
          {amountError && <p role="alert" className="py-1 text-center text-sm font-semibold text-danger">{amountError}</p>}
          <span className="sr-only" aria-live="polite">
            {saved ? 'Movimiento guardado' : amountError}
          </span>
        </footer>
      </motion.div>

      <ManageAccountsModal
        isOpen={isManageAccountsOpen}
        onClose={() => setIsManageAccountsOpen(false)}
        onSelectAccount={(acc) => {
          setAccountId(acc.id)
          rememberLastAccountId(acc.id)
          setCustomRate(null)
          setCurrency(acc.currency)
          setIsManageAccountsOpen(false)
        }}
      />

      <CreateCategoryModal
        isOpen={isCreateCategoryOpen}
        onClose={() => setIsCreateCategoryOpen(false)}
        defaultType={type === 'transfer' ? 'expense' : type}
        onCategoryCreated={(newCat) => {
          setCategoryId(newCat.id)
        }}
      />
    </div>
  )
}
