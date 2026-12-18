import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { InsightCard } from '@/components/common/InsightCard'

describe('consejo de Inicio', () => {
  it('ofrece un enlace identificable y representa el texto importado como texto', () => {
    const html = renderToStaticMarkup(<MemoryRouter><InsightCard insight={{
      id: 'test', type: 'goal_progress', message: '**<img src=x onerror=alert(1)>**',
    }} /></MemoryRouter>)
    expect(html).toContain('href="/metas"')
    expect(html).toContain('Ver metas')
    expect(html).toContain('&lt;img')
    expect(html).not.toContain('<img src=x')
  })
})
