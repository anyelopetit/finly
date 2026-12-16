import type {
  Account, Category, CreateObligationInput, Currency, Debt, FinancialObligation, ObligationEvent,
  ObligationInstallment, ObligationPaymentInput, Transaction,
} from '@/types'
import { convertMinor, fxForTransaction } from '@/lib/fx'
import { todayISO } from '@/lib/calculations'
import { validateTransactionChange } from '@/lib/transactionNature'

const positiveMinor = (value: number) => Number.isSafeInteger(value) && value > 0
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
const validFx = (fx: ObligationEvent['fx']) => [fx.usd, fx.usdt, fx.eur].every((n) => Number.isFinite(n) && n > 0)

export function splitInstallments(total: number, count: number): number[] {
  if (!positiveMinor(total) || !Number.isSafeInteger(count) || count < 1 || count > 360 || count > total) {
    throw new Error('Revisa el monto y la cantidad de cuotas')
  }
  const regular = Math.floor(total / count + 0.5)
  if (regular * (count - 1) >= total) {
    const base = Math.floor(total / count)
    return [...Array<number>(count - 1).fill(base), total - base * (count - 1)]
  }
  return [...Array<number>(count - 1).fill(regular), total - regular * (count - 1)]
}

export function validateSchedule(total: number, installments: Array<Pick<ObligationInstallment, 'amountMinor' | 'dueDate'>>) {
  if (!installments.length || installments.length > 360 ||
    installments.some((i) => !positiveMinor(i.amountMinor) || (i.dueDate !== null && !validDate(i.dueDate))) ||
    installments.reduce((sum, i) => sum + i.amountMinor, 0) !== total) {
    throw new Error('Las cuotas deben tener montos positivos y sumar el total previsto')
  }
}

export function createObligationRecord(input: CreateObligationInput, userId: string, now = new Date().toISOString()): FinancialObligation {
  if (!input.requestId || !input.counterparty.trim() || !positiveMinor(input.principalMinor) ||
    !positiveMinor(input.expectedTotalMinor) || input.expectedTotalMinor < input.principalMinor ||
    !['payable', 'receivable', 'bnpl'].includes(input.kind) || !['USD', 'VES', 'USDT', 'EUR'].includes(input.currency)) {
    throw new Error('Revisa los datos de la obligación')
  }
  validateSchedule(input.expectedTotalMinor, input.installments)
  return {
    id: `ob-${input.requestId}`, userId, kind: input.kind, counterparty: input.counterparty.trim(),
    currency: input.currency, principalMinor: input.principalMinor, expectedTotalMinor: input.expectedTotalMinor,
    installments: input.installments.map((i, index) => ({ ...i, id: `ob-${input.requestId}-i${index + 1}` })),
    createdAt: now, updatedAt: now,
  }
}

// Legacy records remain intact. Their historical payments never create cash movements.
export function projectObligationBook(obligations: FinancialObligation[], events: ObligationEvent[], debts: Debt[]) {
  const converted = new Set(obligations.map((o) => o.legacyDebtId).filter(Boolean))
  const result = [...obligations]
  const allEvents = [...events]
  for (const debt of debts) {
    if (converted.has(debt.id) || debt.initial_amount <= 0) continue
    const id = `legacy-${debt.id}`
    const installmentId = `${id}-i1`
    result.push({ id, userId: debt.user_id, kind: 'payable', counterparty: debt.name, currency: debt.currency,
      principalMinor: debt.initial_amount, expectedTotalMinor: debt.initial_amount,
      installments: [{ id: installmentId, amountMinor: debt.initial_amount, dueDate: debt.due_date }],
      createdAt: debt.created_at, updatedAt: debt.updated_at, legacyDebtId: debt.id })
    let available = debt.initial_amount
    for (const payment of debt.payments ?? []) {
      const amount = Math.min(available, payment.amount)
      if (amount <= 0) continue
      allEvents.push({ id: `legacy-event-${payment.id}`, obligationId: id, installmentId,
        operationId: `legacy-op-${payment.id}`, type: 'payment', amountMinor: amount, currency: debt.currency,
        transactionId: null, date: payment.date, fx: { usd: 1, usdt: 1, eur: 1 }, legacy: true })
      available -= amount
    }
  }
  return { obligations: result, events: allEvents }
}

export function obligationPosition(obligation: FinancialObligation, events: ObligationEvent[], today = todayISO()) {
  const applied = events.filter((e) => e.obligationId === obligation.id && e.type !== 'disbursement')
  const installments = obligation.installments.map((i) => {
    const paidMinor = applied.filter((e) => e.installmentId === i.id).reduce((sum, e) => sum + e.amountMinor, 0)
    const remainingMinor = Math.max(0, i.amountMinor - paidMinor)
    const status: 'paid' | 'overdue' | 'partial' | 'planned' = remainingMinor === 0 ? 'paid' : i.dueDate && i.dueDate < today ? 'overdue' : paidMinor ? 'partial' : 'planned'
    return { ...i, paidMinor, remainingMinor, status }
  })
  const paidMinor = applied.reduce((sum, e) => sum + e.amountMinor, 0)
  const remainingMinor = Math.max(0, obligation.expectedTotalMinor - paidMinor)
  const principalApplied = applied.filter((e) => ['payment', 'collection', 'write_off', 'adjustment'].includes(e.type))
    .reduce((sum, e) => sum + e.amountMinor, 0)
  return { ...obligation, installments, paidMinor, remainingMinor,
    principalRemaining: Math.max(0, obligation.principalMinor - principalApplied), events: applied }
}

export type ObligationPosition = ReturnType<typeof obligationPosition>

/** The preview and the recorded payment share the same allocation and rounding. */
export function previewObligationPayment(obligation: FinancialObligation, events: ObligationEvent[],
  sourceMinor: number, sourceCurrency: Currency, fx: ObligationEvent['fx']) {
  if (!positiveMinor(sourceMinor) || !validFx(fx)) throw new Error('Ingresa un monto y una tasa válidos')
  const amountMinor = convertMinor(sourceMinor, sourceCurrency, obligation.currency, fx)
  if (!positiveMinor(amountMinor)) throw new Error('El monto convertido es demasiado pequeño')
  const principalMinor = Math.min(amountMinor, obligationPosition(obligation, events).principalRemaining)
  const interestMinor = amountMinor - principalMinor
  if (principalMinor && interestMinor && sourceMinor < 2) {
    throw new Error('El monto es demasiado pequeño para separar capital e interés en esta moneda')
  }
  const principalSource = !interestMinor ? sourceMinor : !principalMinor ? 0 :
    Math.min(sourceMinor - 1, Math.max(1, convertMinor(principalMinor, obligation.currency, sourceCurrency, fx)))
  return { amountMinor, principalMinor, interestMinor, principalSource, interestSource: sourceMinor - principalSource }
}

export function applyObligationPayment(
  obligation: FinancialObligation, events: ObligationEvent[], input: ObligationPaymentInput,
  account: Account, categories: Category[], userId: string,
): { events: ObligationEvent[]; transactions: Transaction[] } {
  if (!input.requestId || !positiveMinor(input.amountMinor) || !validDate(input.date) || !validFx(input.fx) ||
    input.obligationId !== obligation.id || input.accountId !== account.id) throw new Error('Revisa el abono y la cuenta')
  const position = obligationPosition(obligation, events)
  const installment = position.installments.find((i) => i.id === input.installmentId)
  if (!installment) throw new Error('Selecciona una cuota válida')
  const fx = fxForTransaction({ exchange_rate: input.fx.usd, market_rate: input.fx.usdt, eur_rate: input.fx.eur }, input.fx)
  const allocation = previewObligationPayment(obligation, events, input.amountMinor, account.currency, { ...fx, eur: fx.eur ?? input.fx.eur })
  const { amountMinor: amount, principalMinor: principal, interestMinor: interest, principalSource, interestSource } = allocation
  if (amount > installment.remainingMinor) throw new Error('El abono supera el pendiente de la cuota')
  const receiving = obligation.kind === 'receivable'
  const now = new Date().toISOString()
  const newEvents: ObligationEvent[] = []
  const transactions: Transaction[] = []
  const add = (part: 'principal' | 'interest', amountMinor: number, sourceMinor: number) => {
    if (!amountMinor) return
    if (!positiveMinor(sourceMinor)) throw new Error('El abono es demasiado pequeño para separar el capital')
    const type = receiving ? 'income' : 'expense'
    const preferred = receiving ? 'Otros ingresos' : part === 'principal' ? 'Deudas' : 'Otros gastos'
    const category = categories.find((c) => c.group === type && c.name === preferred) ??
      categories.find((c) => c.group === type && c.name.startsWith('Otros'))
    const transactionId = `tx-${input.requestId}-${part}`
    const tx: Transaction = {
      id: transactionId, user_id: userId, type,
      nature: part === 'principal' ? receiving ? 'receivable_principal' : 'payable_principal' : receiving ? 'earnings' : 'interest_cost',
      settlement_status: 'settled', obligation_id: obligation.id, amount: sourceMinor, currency: account.currency,
      account_id: account.id, category_id: category?.id ?? 'uncategorized', category,
      subcategory: part === 'interest' && category?.subcategories?.includes('Intereses') ? 'Intereses' : null,
      description: `${part === 'principal' ? 'Capital' : 'Interés'} · ${obligation.counterparty}`,
      date: input.date, exchange_rate: input.fx.usd, market_rate: input.fx.usdt, eur_rate: input.fx.eur,
      exchange_rate_source: 'MANUAL', exchange_rate_date: input.date, created_at: now, updated_at: now,
    }
    validateTransactionChange(tx, transactions)
    transactions.push(tx)
    newEvents.push({ id: `${input.requestId}-${part}`, operationId: input.requestId, obligationId: obligation.id,
      installmentId: installment.id, type: part === 'interest' ? 'interest' : receiving ? 'collection' : 'payment',
      amountMinor, currency: obligation.currency, transactionId, date: input.date, fx: { ...input.fx } })
  }
  add('principal', principal, principalSource)
  add('interest', interest, interestSource)
  return { events: newEvents, transactions }
}

export function writeOffEvents(obligation: FinancialObligation, events: ObligationEvent[], requestId: string,
  date: string, fx: ObligationEvent['fx']): ObligationEvent[] {
  if (obligation.kind !== 'receivable' || !requestId || !validDate(date) || !validFx(fx)) throw new Error('No se puede declarar incobrable esta obligación')
  return obligationPosition(obligation, events).installments.filter((i) => i.remainingMinor > 0).map((i) => ({
    id: `${requestId}-${i.id}`, operationId: requestId, obligationId: obligation.id, installmentId: i.id,
    type: 'write_off', amountMinor: i.remainingMinor, currency: obligation.currency, transactionId: null, date, fx: { ...fx },
  }))
}

/** Validate the complete graph before restoring or migrating a book. */
export function validateObligationBook(obligations: FinancialObligation[], events: ObligationEvent[], transactions: Transaction[]) {
  if (new Set(obligations.map((o) => o.id)).size !== obligations.length ||
    new Set(events.map((e) => e.id)).size !== events.length) throw new Error('Hay obligaciones o eventos duplicados')
  const installmentIds = new Set<string>()
  for (const o of obligations) {
    if (!positiveMinor(o.principalMinor) || !positiveMinor(o.expectedTotalMinor) || o.principalMinor > o.expectedTotalMinor) {
      throw new Error('Hay obligaciones con montos inválidos')
    }
    validateSchedule(o.expectedTotalMinor, o.installments)
    for (const i of o.installments) {
      if (!i.id || installmentIds.has(i.id)) throw new Error('Hay cuotas duplicadas')
      installmentIds.add(i.id)
    }
    const position = obligationPosition(o, events)
    if (position.paidMinor > o.expectedTotalMinor || position.installments.some((i) => i.paidMinor > i.amountMinor)) {
      throw new Error('Los abonos superan el monto previsto')
    }
  }
  const linked = new Set<string>()
  for (const e of events) {
    const o = obligations.find((item) => item.id === e.obligationId)
    if (!o || !o.installments.some((i) => i.id === e.installmentId) || e.currency !== o.currency ||
      !positiveMinor(e.amountMinor) || !validDate(e.date) || !validFx(e.fx) ||
      !['payment', 'collection', 'interest', 'write_off'].includes(e.type) ||
      (e.type === 'payment' && o.kind === 'receivable') ||
      (['collection', 'write_off'].includes(e.type) && o.kind !== 'receivable')) {
      throw new Error('Hay eventos sin obligación o cuota válida')
    }
    if (e.type === 'write_off' || e.legacy) {
      if (e.transactionId || (e.legacy && !o.legacyDebtId)) throw new Error('Hay eventos históricos inválidos')
      continue
    }
    const tx = transactions.find((t) => t.id === e.transactionId)
    const receiving = o.kind === 'receivable'
    const nature = e.type === 'interest' ? receiving ? 'earnings' : 'interest_cost'
      : receiving ? 'receivable_principal' : 'payable_principal'
    if (!tx || !tx.account_id || tx.obligation_id !== o.id || tx.nature !== nature ||
      tx.type !== (receiving ? 'income' : 'expense') || tx.settlement_status !== 'settled' || linked.has(tx.id)) {
      throw new Error('Hay eventos sin movimiento vinculado válido')
    }
    linked.add(tx.id)
  }
  const operations = new Map<string, ObligationEvent[]>()
  for (const event of events) operations.set(event.operationId, [...(operations.get(event.operationId) ?? []), event])
  for (const group of operations.values()) {
    const first = group[0]
    if (group.some((e) => e.obligationId !== first.obligationId || e.date !== first.date ||
      e.fx.usd !== first.fx.usd || e.fx.usdt !== first.fx.usdt || e.fx.eur !== first.fx.eur)) {
      throw new Error('Hay abonos con datos inconsistentes')
    }
    if (first.legacy || first.type === 'write_off') continue
    const movements = group.map((e) => transactions.find((t) => t.id === e.transactionId)!)
    const accountId = movements[0].account_id
    const source = movements[0].currency
    if (movements.some((t) => t.account_id !== accountId || t.currency !== source ||
      t.exchange_rate !== first.fx.usd || t.market_rate !== first.fx.usdt || t.eur_rate !== first.fx.eur) ||
      convertMinor(movements.reduce((sum, t) => sum + t.amount, 0), source, first.currency, first.fx) !==
        group.reduce((sum, e) => sum + e.amountMinor, 0)) throw new Error('Los importes del abono no coinciden')
  }
  if (transactions.some((t) => t.obligation_id && !linked.has(t.id))) throw new Error('Hay movimientos de obligación sin evento')
}
