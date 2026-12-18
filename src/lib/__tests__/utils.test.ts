import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'

describe('clases de texto de Finly', () => {
  it('conserva el color al aplicar un tamaño de la escala propia', () => {
    expect(cn('text-on-primary', 'text-label-lg')).toBe('text-on-primary text-label-lg')
    expect(cn('text-body-sm', 'text-secondary')).toBe('text-body-sm text-secondary')
  })
  it('resuelve tamaños y colores de forma independiente', () => {
    expect(cn('text-label-md text-primary', 'text-body-lg text-white')).toBe('text-body-lg text-white')
  })
})
