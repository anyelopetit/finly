// ============================================================
// Finly — CSV export
// Your data is yours: exporting it is always free and local.
// No server, no account, no third-party analytics.
// ============================================================

import type { Account, Category, Transaction } from '@/types'
import { fromMinor } from '@/lib/money'
import { Capacitor, registerPlugin } from '@capacitor/core'

const nativeExport = registerPlugin<{
  save(options: { filename: string; content: string }): Promise<{ saved: boolean }>
}>('FinlyExport')

type CsvValue = string | number | boolean | null | undefined

const escapeCell = (value: CsvValue): string => {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Las hojas de cálculo pueden ejecutar fórmulas en nombres y notas.
  if (typeof value === 'string' && /^\s*[=+@-]/.test(text) && !/^-?\d+(?:[.,]\d+)?$/.test(text.trim())) text = "'" + text
  if (/[",\n\r;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

const toCsv = (rows: CsvValue[][]): string =>
  rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')

export async function saveLocalFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const text = mime.startsWith('text/csv') ? '\uFEFF' + content : content
  if (Capacitor.getPlatform() === 'android') {
    const { saved } = await nativeExport.save({ filename, content: text })
    return saved ? 'Archivo guardado en la ubicación elegida.' : 'Cancelaste la exportación.'
  }
  // The BOM keeps accents readable when the file opens in Excel.
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  // Give the browser a tick before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'Descarga solicitada. Comprueba que el archivo está en Descargas.'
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
  return saveLocalFile(`finly-movimientos-${stamp()}.csv`, buildTransactionsCsv(transactions, categories, accounts))
}

export function exportAccountsCsv(accounts: Account[], balances: Record<string, number>) {
  return saveLocalFile(`finly-cuentas-${stamp()}.csv`, buildAccountsCsv(accounts, balances))
}

/** Full local backup as JSON, so the user can move devices without a server. */
export function exportWorkspaceJson(workspace: unknown) {
  return saveLocalFile(
    `finly-respaldo-${stamp()}.json`,
    JSON.stringify(workspace, null, 2),
    'application/json;charset=utf-8'
  )
}
