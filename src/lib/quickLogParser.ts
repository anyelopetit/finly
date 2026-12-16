import type { Account, Currency } from '@/types'

export interface ParseAmbiguity {
  field: 'currency' | 'account' | 'targetAccount' | 'nature' | 'amount' | 'quantity_vs_total'
  reason: string
  alternatives: string[]
  requiresConfirmation: boolean
}

export type QuickNature = 'consumption' | 'earnings' | 'internal_transfer' | 'receivable_principal' | 'payable_principal'
export interface QuickSelection {
  currency?: Currency
  account?: string
  targetAccount?: string
  nature?: QuickNature
  amount?: number
}

interface QuickContext {
  accounts: Pick<Account, 'id' | 'name' | 'currency'>[]
  activeAccountId?: string | null
  defaultCurrency?: Currency
  defaultNature?: QuickNature
  manual?: QuickSelection
  rules?: { phrase: string; values: QuickSelection }[]
}

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
const escapePattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const contains = (text: string, word: string) => new RegExp('(?:^|\\s)' + escapePattern(word) + '(?=$|\\s|[,.])').test(text)
const currencies: [Currency, RegExp][] = [
  ['USDT', /\busdt\b/], ['EUR', /\beur(?:os?)?\b|€/], ['VES', /\b(?:ves|bs|bolivares?)\b\.?/],
  ['USD', /\b(?:usd|dolares?)\b|\$/],
]

function amountMinor(raw: string): number | null {
  const last = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','))
  const decimals = last >= 0 ? raw.length - last - 1 : 0
  const normalized = decimals > 0 && decimals <= 2
    ? raw.slice(0, last).replace(/[.,]/g, '') + '.' + raw.slice(last + 1)
    : raw.replace(/[.,]/g, '')
  const value = Math.round(Number(normalized) * 100)
  return Number.isSafeInteger(value) && value > 0 && value <= 99_999_999_999 ? value : null
}

/** Deterministic, offline parsing. Uncertain amounts and financial roles require a choice. */
export function parseQuickLog(text: string, context: QuickContext) {
  const phrase = normalize(text)
  const manual = context.manual ?? {}
  const rule = context.rules?.find((r) => r.phrase.trim() && contains(phrase, normalize(r.phrase)))?.values
  const ambiguities: ParseAmbiguity[] = []
  const ask = (field: ParseAmbiguity['field'], reason: string, alternatives: string[]) =>
    ambiguities.push({ field, reason, alternatives, requiresConfirmation: true })
  const matched = context.accounts.filter((a) => contains(phrase, normalize(a.name)))
    .sort((a, b) => b.name.length - a.name.length)
  const target = matched.find((a) => new RegExp('(?:^|\\s)(?:a|hacia)\\s+' + escapePattern(normalize(a.name)) + '(?=$|\\s|[,.])').test(phrase))
  const source = matched.find((a) => a.id !== target?.id)
  const currencyPhrase = matched.reduce((remaining, account) =>
    remaining.replace(new RegExp(escapePattern(normalize(account.name)), 'g'), ' '), phrase)
  const explicitCurrencies = currencies.filter(([, pattern]) => pattern.test(currencyPhrase)).map(([value]) => value)
  let currency = manual.currency ?? (explicitCurrencies.length === 1 ? explicitCurrencies[0] : undefined) ??
    rule?.currency ?? context.accounts.find((a) => a.id === manual.account)?.currency ?? source?.currency ??
    context.accounts.find((a) => a.id === context.activeAccountId)?.currency ?? context.defaultCurrency
  if (!manual.currency && explicitCurrencies.length > 1) {
    currency = undefined
    ask('currency', '¿En qué moneda es el monto?', explicitCurrencies)
  }

  const transfer = /\b(?:transferir|transferencia|envie|enviar|envio)\b/.test(phrase) ||
    (!/\b(?:pague|gaste|compre|gasto|compra|cobre|recibi)\b/.test(phrase) && /\d\s*(?:[\d.,]*\s*)?a\s+/.test(phrase))
  const explicitNature: QuickNature | undefined = transfer ? 'internal_transfer'
    : /\b(?:preste|prestar|prestamo a)\b/.test(phrase) ? 'receivable_principal'
    : /\b(?:me prestaron|me prestó|me presto|me prestas)\b/.test(phrase) ? 'payable_principal'
    : /\b(?:ingreso|cobre|cobro|salario|recibi|sueldo)\b/.test(phrase) ? 'earnings'
    : /\b(?:gasto|gaste|pague|compra|compre|mercado|cafes?|comida|taxi|alquiler)\b/.test(phrase) ? 'consumption' : undefined
  const nature = manual.nature ?? explicitNature ?? rule?.nature ?? context.defaultNature
  if (!nature && phrase) ask('nature', '¿Qué tipo de movimiento fue?',
    ['consumption', 'earnings', 'internal_transfer', 'receivable_principal', 'payable_principal'])

  const account = manual.account ?? source?.id ?? rule?.account ?? context.activeAccountId ?? undefined
  const targetAccount = manual.targetAccount ?? target?.id ?? rule?.targetAccount
  if (!account && phrase && nature !== 'internal_transfer') ask('account', '¿De qué cuenta sale o entra?', context.accounts.map((a) => a.id))
  if (nature === 'internal_transfer') {
    if (!manual.account && !source) ask('account', 'Confirma la cuenta de origen', context.accounts.filter((a) => a.id !== targetAccount).map((a) => a.id))
    if (!targetAccount || targetAccount === account) ask('targetAccount', '¿A qué cuenta va?', context.accounts.filter((a) => a.id !== account).map((a) => a.id))
    if (!manual.currency && explicitCurrencies.length === 0) ask('currency', 'Confirma la moneda del monto recibido', currencies.map(([c]) => c))
  }
  if (!currency && phrase && !ambiguities.some((a) => a.field === 'currency')) {
    ask('currency', '¿En qué moneda es el monto?', currencies.map(([c]) => c))
  }
  const numbers = phrase.match(/\d+(?:[.,]\d+)*/g) ?? []
  let amount = manual.amount ?? (numbers.length ? amountMinor(numbers[numbers.length - 1]) ?? undefined : rule?.amount)
  if (manual.amount === undefined && (numbers.length || rule?.amount === undefined)) {
    if (/(?:^|\s)-\s*\$?\s*\d/.test(phrase)) {
      amount = undefined
      ask('amount', 'Escribe el monto positivo que deseas registrar', [])
    } else
    if (numbers.length > 1) {
      const total = amountMinor(numbers[numbers.length - 1])
      const quantity = Number(numbers[0])
      if (total && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 100 && Number.isSafeInteger(total * quantity)) {
        amount = undefined
        ask('quantity_vs_total', '¿El último monto es el total o el precio por unidad?', [String(total), String(total * quantity)])
      } else { amount = undefined; ask('amount', 'Confirma el monto total', numbers.map((n) => String(amountMinor(n) ?? ''))) }
    } else if (numbers.length === 1 && /^\d+[.,]\d{3}$/.test(numbers[0]) && explicitCurrencies.length === 0) {
      const whole = amountMinor(numbers[0])
      const decimal = Math.round(Number(numbers[0].replace(',', '.')) * 100)
      amount = undefined
      ask('amount', '¿Cuál es el monto correcto?', [String(whole ?? ''), String(decimal)])
    } else if (phrase && !amount) ask('amount', 'Escribe un monto válido', [])
  }
  return { amount, currency, account, targetAccount, nature, description: text.trim(), ambiguities }
}
