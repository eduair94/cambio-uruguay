// Las frases de `/analisis-computadoras-uruguay` salen de las cifras: una frase sin dato no se
// escribe, y una recomendación no puede contradecir a otra de la misma página.
import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_ANALYSIS, PC_FIXTURE_BUILDS } from '../fixtures/pcParts'
import { computerUsd } from '../../utils/computadoras'
import {
  pcAnalysisFaq,
  pcBestValues,
  pcFindings,
  pcPct,
  pcSavingsSplit,
  pcValueTable,
  PC_VALUE_FLOOR,
  type PcAnalysis,
} from '../../utils/pcAnalysis'

const finding = (id: string, over: Partial<PcAnalysis> = {}) =>
  pcFindings({ ...PC_FIXTURE_ANALYSIS, ...over }).find(row => row.id === id)

describe('lo que dicen los datos', () => {
  it('no recomienda una placa sin drivers nuevos ni una que no alcanza, aunque rindan más por dólar', () => {
    const best = pcBestValues(PC_FIXTURE_ANALYSIS.gpus, PC_VALUE_FLOOR.gpu)
    expect(best.map(row => row.slug)).not.toContain('gpu:gtx-1080')
    expect(best.map(row => row.slug)).not.toContain('gpu:gt-1030')
    expect(finding('placa')!.title).toContain('RTX 3060 12 GB')
  })

  it('la tabla abre con las recomendables, aunque una vieja rinda más por dólar, y no pierde ninguna', () => {
    const slugs = pcValueTable(PC_FIXTURE_ANALYSIS.gpus, PC_VALUE_FLOOR.gpu).map(row => row.slug)
    expect(slugs[0]).toContain('rtx-3060')
    expect(slugs.slice(-2)).toEqual(['gpu:gtx-1080', 'gpu:gt-1030'])
    expect(slugs).toHaveLength(PC_FIXTURE_ANALYSIS.gpus.length)
  })

  it('un precio nuevo superado por otra placa nueva no se recomienda', () => {
    const gpus = PC_FIXTURE_ANALYSIS.gpus.map(row => ({ ...row, outpriced: true }))
    expect(pcBestValues(gpus, PC_VALUE_FLOOR.gpu, 'new')).toEqual([])
  })

  it('no manda a comprar usada la fuente aunque ahorre', () => {
    const { title, text } = finding('usado')!
    expect(title).toContain('memorias RAM')
    expect(text).toContain('En fuentes también, pero ahí conviene nuevo')
    expect(text).toContain('En mothers la diferencia es chica')
  })

  it('«desde US$ X» es desde donde ya no vuelve a perder', () => {
    expect(finding('armar')!.title).toContain(`desde ${computerUsd(800)}`)
    const budgets = PC_FIXTURE_ANALYSIS.budgets.map(row =>
      row.budgetUsd === 1000 ? { ...row, armed: { ...row.armed!, medianScore: 90 } } : row
    )
    expect(finding('armar', { budgets })!.title).toBe(
      'Comprarla armada y usada rinde lo mismo o más'
    )
  })

  it('precios quietos y precios que se mueven se dicen distinto, con el género de la pieza', () => {
    expect(finding('precios')!.title).toBe('Los precios casi no se movieron en 29 días')
    const roles = [{ role: 'cpu' as const, state: 'new' as const, n: 9, pct: -11, points: [] }]
    const moved = finding('precios', { trend: { ...PC_FIXTURE_ANALYSIS.trend!, roles } })!
    expect(moved.title).toBe('Lo que más se movió en 29 días: procesadores nuevos')
    expect(moved.text).toBe('Bajaron 11 %, comparando las mismas 9 piezas al principio y al final.')
  })

  it('sin datos no hay frases, ni un «undefined»', () => {
    const empty: PcAnalysis = {
      ...PC_FIXTURE_ANALYSIS,
      savings: [],
      savingsByRole: [],
      cpus: [],
      gpus: [],
      trend: null,
      budgets: [{ budgetUsd: 500, nuevo: PC_FIXTURE_BUILDS[0]!, mixto: null, armed: null }],
    }
    expect(pcFindings(empty)).toEqual([])
    for (const item of [...pcAnalysisFaq(null), ...pcAnalysisFaq(empty)])
      expect(item.answer).not.toMatch(/undefined|null|NaN/)
  })

  it('separa las piezas usadas que no piden menos', () => {
    const { cheaper, dearer } = pcSavingsSplit(PC_FIXTURE_ANALYSIS.savings)
    expect(cheaper).toHaveLength(2)
    expect(dearer.map(row => row.label)).toEqual(['Mother H610 (LGA1700)'])
    expect([pcPct(3), pcPct(-12), pcPct(0)]).toEqual(['+3 %', '−12 %', 'sin cambio'])
  })
})
