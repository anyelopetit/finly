import { useId } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarDays } from 'lucide-react'

export function HumanDateInput({ label, value, onChange, required = false }: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  const id = useId()
  const date = value ? parseISO(value) : null
  const display = date && isValid(date) ? format(date, 'd MMM yyyy', { locale: es }) : 'Elegir fecha'
  return <label htmlFor={id} className="block text-label-md font-semibold text-on-surface-variant">
    {label}
    <span className="relative mt-1 flex min-h-12 items-center justify-between gap-2 rounded-xl border border-hairline bg-white px-3 text-on-surface focus-within:ring-2 focus-within:ring-primary">
      <span>{display}</span><CalendarDays size={18} aria-hidden="true" />
      <input id={id} type="date" required={required} value={value} onChange={(e) => onChange(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker?.() } catch { /* Native input remains available. */ } }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </span>
  </label>
}
