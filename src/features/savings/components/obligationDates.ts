import { addDays, addMonths, format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

export const formatObligationDate = (date: string) => format(parseISO(date), 'd MMM yyyy', { locale: es })

export function installmentDate(start: string, index: number, frequency: 'monthly' | 'fortnightly') {
  if (!start) return ''
  const date = parseISO(start)
  if (Number.isNaN(date.getTime())) return ''
  return format(frequency === 'monthly' ? addMonths(date, index) : addDays(date, index * 15), 'yyyy-MM-dd')
}
