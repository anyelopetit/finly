// ============================================================
// Finly — CSV export
// Your data is yours: exporting it is always free and local.
// No server, no account, no third-party analytics.
// ============================================================

import type { Account, Category, Transaction } from '@/types'
import { fromMinor } from '@/lib/money'

type CsvValue = string | number | boolean | null | undefined

const escapeCell = (value: CsvValue): string => {
  if (value === null || value === undefined) return ''
  const text = String(value)
  if (/[",\n\r;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

const toCsv = (rows: CsvValue[][]): string =>
  rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')

const triggerDownload = (filename: string, content: string, mime = 'text/csv;charset=utf-8') => {
  if (typeof document === 'undefined') return
  // The BOM keeps accents readable when the file opens in Excel.
  const blob = new Blob([...(mime.startsWith('text/csv') ? ['\uFEFF'] : []), content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  // Give the browser a tick before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const stamp = () => new Date().toISOString().slice(0, 10)

export function buildTransactionsCsv(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[]
): string {
  const categoryName = new Map(categories.map((category) => [category.id, category.name]))
  const accountName = new Map(accounts.map((account) => [account.id, account.name]))

  const rows: CsvValue[][] = [
    [
      'Fecha',
      'Hora',
      'Tipo',
      'Monto',
      'Moneda',
      'Cuenta',
      'Categoría',
      'Descripción',
      'Tasa VES/USD',
      'Fuente tasa',
      'Fecha tasa',
      'Transferencia',
    ],
  ]

  for (const tx of [...transactions].sort((a, b) => (a.date < b.date ? 1 : -1))) {
    rows.push([
      tx.date,
      tx.time ?? '',
      tx.transfer_id ? 'transferencia' : tx.type === 'income' ? 'ingreso' : 'gasto',
      fromMinor(tx.amount).toFixed(2).replace('.', ','),
      tx.currency,
      tx.account_id ? accountName.get(tx.account_id) ?? '' : '',
      categoryName.get(tx.category_id) ?? tx.category?.name ?? '',
      tx.description ?? '',
      tx.exchange_rate ?? '',
      tx.exchange_rate_source ?? '',
      tx.exchange_rate_date ?? '',
      tx.transfer_id ? tx.transfer_direction ?? '' : '',
    ])
  }

  return toCsv(rows)
}

export function buildAccountsCsv(accounts: Account[], balances: Record<string, number>): string {
  const rows: CsvValue[][] = [
    ['Cuenta', 'Tipo', 'Banco/Plataforma', 'Moneda', 'Saldo actual', 'Saldo inicial'],
  ]

  for (const account of accounts) {
    rows.push([
      account.name,
      account.type,
      account.provider,
      account.currency,
      fromMinor(balances[account.id] ?? 0).toFixed(2).replace('.', ','),
      fromMinor(account.initial_balance || 0).toFixed(2).replace('.', ','),
    ])
  }

  return toCsv(rows)
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[]
) {
  triggerDownload(`finly-movimientos-${stamp()}.csv`, buildTransactionsCsv(transactions, categories, accounts))
}

export function exportAccountsCsv(accounts: Account[], balances: Record<string, number>) {
  triggerDownload(`finly-cuentas-${stamp()}.csv`, buildAccountsCsv(accounts, balances))
}

/** Full local backup as JSON, so the user can move devices without a server. */
export function exportWorkspaceJson(workspace: unknown) {
  triggerDownload(
    `finly-respaldo-${stamp()}.json`,
    JSON.stringify(workspace, null, 2),
    'application/json;charset=utf-8'
  )
}
