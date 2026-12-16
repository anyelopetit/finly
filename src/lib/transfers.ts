import type { Account, CreateTransferInput, LinkTransferOptions, Transaction, Transfer, TransferTransitState } from '@/types'
import { convertMinor, DEFAULT_FX, type FxSnapshot } from '@/lib/fx'
import { toMinor } from '@/lib/money'

const newId = () => `tr-${crypto.randomUUID()}`

export function buildTransfer(input: CreateTransferInput, accounts: Account[], userId: string, fallback: FxSnapshot) {
  if (input.transit_state && input.transit_state !== 'initiated') throw new Error('Estado inicial de transferencia inválido')
  const from = accounts.find((a) => a.id === input.from_account_id)
  const to = accounts.find((a) => a.id === input.to_account_id)
  if (!from || !to || from.id === to.id) throw new Error('Elige dos cuentas distintas y válidas')
  const fx = { usd: input.exchange_rate ?? fallback.usd, usdt: input.market_rate ?? fallback.usdt, eur: input.eur_rate ?? fallback.eur ?? DEFAULT_FX.eur }
  if (![fx.usd, fx.usdt, fx.eur].every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0)) throw new Error('Revisa las tasas de cambio')
  if (![input.amount, input.fee ?? 0, input.source_total ?? 0].every(Number.isFinite)) throw new Error('Revisa los montos de la transferencia')
  const received = toMinor(input.amount)
  const fee = toMinor(input.fee ?? 0)
  const capital = convertMinor(received, to.currency, from.currency, fx)
  const gross = input.source_total === undefined ? capital + fee : toMinor(input.source_total)
  if (![received, fee, capital, gross].every(Number.isSafeInteger) || received <= 0 || capital <= 0 ||
    gross <= 0 || fee < 0 || fee >= gross) throw new Error('Revisa los montos y la comisión')
  const now = new Date().toISOString()
  const id = input.request_id ?? newId()
  const transfer: Transfer = {
    id, user_id: userId, transit_state: input.transit_state ?? 'completed', from_account_id: from.id, to_account_id: to.id,
    amount_out: capital, currency_out: from.currency, amount_in: received, currency_in: to.currency,
    fee_amount: fee, fx_spread_minor: gross - capital - fee,
    exchange_rate: fx.usd, market_rate: fx.usdt, eur_rate: fx.eur,
    exchange_rate_source: input.exchange_rate_source ?? 'MANUAL',
    exchange_rate_date: input.exchange_rate_date ?? input.date,
    note: input.note?.trim() || null, date: input.date, created_at: now, updated_at: now,
  }
  const base = {
    user_id: userId, nature: 'internal_transfer' as const, settlement_status: input.transit_state === 'initiated' ? 'cancelled' as const : 'settled' as const,
    category_id: 'transfer', date: input.date, exchange_rate: fx.usd, market_rate: fx.usdt, eur_rate: fx.eur,
    exchange_rate_source: transfer.exchange_rate_source, exchange_rate_date: transfer.exchange_rate_date,
    transfer_id: id, created_at: now, updated_at: now,
  }
  const out: Transaction = { ...base, id: `tx-${id}-out`, type: 'expense', transfer_direction: 'out',
    account_id: from.id, amount: gross, currency: from.currency, transfer_fee_minor: fee,
    equivalent_amount: convertMinor(gross, from.currency, from.currency === 'VES' ? 'USD' : 'VES', fx),
    description: input.note?.trim() || `Transferencia a ${to.name}` }
  const incoming: Transaction = { ...base, id: `tx-${id}-in`, type: 'income', transfer_direction: 'in',
    account_id: to.id, amount: received, currency: to.currency,
    equivalent_amount: convertMinor(received, to.currency, to.currency === 'VES' ? 'USD' : 'VES', fx),
    description: input.note?.trim() || `Transferencia desde ${from.name}` }
  return { transfer, legs: [out, incoming] as [Transaction, Transaction] }
}

export function linkTransfer(options: LinkTransferOptions, transactions: Transaction[], accounts: Account[], fallback: FxSnapshot) {
  const out = transactions.find((t) => t.id === options.outTxId)
  const incoming = transactions.find((t) => t.id === options.inTxId)
  const eligible = (t: Transaction | undefined, type: Transaction['type'], nature: Transaction['nature']) =>
    t && t.type === type && t.nature === nature && t.settlement_status === 'settled' && !t.transfer_id && t.account_id
  if (!eligible(out, 'expense', 'consumption') || !eligible(incoming, 'income', 'earnings') || !out || !incoming ||
    out.account_id === incoming.account_id || transactions.some((t) => t.linked_transaction_id === out.id)) {
    throw new Error('Selecciona una salida y una entrada liquidadas de cuentas distintas, sin vínculos')
  }
  const from = accounts.find((a) => a.id === out.account_id)
  const to = accounts.find((a) => a.id === incoming.account_id)
  if (!from || !to || from.currency !== out.currency || to.currency !== incoming.currency) throw new Error('Las monedas deben coincidir con las cuentas')
  const fx = { usd: options.exchange_rate ?? out.exchange_rate ?? fallback.usd,
    usdt: options.market_rate ?? out.market_rate ?? fallback.usdt, eur: options.eur_rate ?? out.eur_rate ?? fallback.eur }
  const capital = convertMinor(incoming.amount, incoming.currency, out.currency, fx)
  const difference = out.amount - capital
  const fee = options.policy === 'full_fee' ? difference : options.policy === 'custom_fee' ? options.feeMinor ?? 0 : 0
  if (!Number.isSafeInteger(fee) || fee < 0 || fee >= out.amount || fee > Math.max(0, difference)) throw new Error('La comisión no es válida para esta salida')
  const built = buildTransfer({ from_account_id: from.id, to_account_id: to.id, amount: incoming.amount / 100,
    source_total: out.amount / 100, fee: fee / 100, date: out.date, exchange_rate: fx.usd,
    market_rate: fx.usdt, eur_rate: fx.eur, exchange_rate_source: out.exchange_rate_source,
    exchange_rate_date: out.exchange_rate_date }, accounts, out.user_id, fx)
  built.transfer.original_transactions = [{ ...out }, { ...incoming }]
  built.legs = [
    { ...out, ...built.legs[0], id: out.id, description: out.description },
    { ...incoming, ...built.legs[1], id: incoming.id, description: incoming.description, transfer_fee_minor: undefined },
  ]
  return built
}

export function unlinkTransferRecords(transfer: Transfer, legs: Transaction[]): [Transaction, Transaction] {
  const out = legs.find((t) => t.transfer_direction === 'out')
  const incoming = legs.find((t) => t.transfer_direction === 'in')
  if (!out || !incoming) throw new Error('La transferencia está incompleta')
  if (transfer.original_transactions) return transfer.original_transactions.map((original) => ({ ...original })) as [Transaction, Transaction]
  return [
    { ...out, nature: 'consumption', category_id: 'uncategorized', transfer_id: null, transfer_direction: null, transfer_fee_minor: undefined },
    { ...incoming, nature: 'earnings', category_id: 'uncategorized', transfer_id: null, transfer_direction: null, transfer_fee_minor: undefined },
  ]
}

/** Apply both legs together. Legacy transfers are considered completed. */
export function transitionTransfer(transfer: Transfer, legs: Transaction[], next: TransferTransitState) {
  const current = transfer.transit_state ?? 'completed'
  const out = legs.find((t) => t.transfer_direction === 'out' && t.transfer_id === transfer.id)
  const incoming = legs.find((t) => t.transfer_direction === 'in' && t.transfer_id === transfer.id)
  if (!out || !incoming || legs.length !== 2) throw new Error('La transferencia está incompleta')
  if (current === next) return { transfer, legs }
  if (!(current === 'initiated' && next === 'debited_in_transit') &&
    !(current === 'debited_in_transit' && (next === 'completed' || next === 'failed_reverted'))) {
    throw new Error('La transición de transferencia no está permitida')
  }
  const now = new Date().toISOString()
  const updated: Transfer = { ...transfer, transit_state: next, updated_at: now }
  return { transfer: updated, legs: [
    { ...out, settlement_status: next === 'failed_reverted' ? 'cancelled' as const : 'settled' as const, updated_at: now },
    { ...incoming, settlement_status: next === 'failed_reverted' ? 'cancelled' as const : next === 'completed' ? 'settled' as const : 'pending' as const, updated_at: now },
  ] }
}

export function transferSettlementStatuses(state: TransferTransitState) {
  if (state === 'initiated' || state === 'failed_reverted') return ['cancelled', 'cancelled'] as const
  if (state === 'debited_in_transit') return ['settled', 'pending'] as const
  return ['settled', 'settled'] as const
}
