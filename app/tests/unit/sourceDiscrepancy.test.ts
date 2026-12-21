import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { discrepancyProblems, type SourceDiscrepancy } from '../../utils/sourceDiscrepancy'

// El aviso de «dos fuentes oficiales no coinciden» (`SourceDiscrepancyAlert`): sólo se publica con
// dos versiones distintas, cada una con su enlace, y diciendo cuál sigue la página.

const ok: SourceDiscrepancy = {
  summary: 'Dos páginas oficiales no coinciden sobre el horario.',
  versions: [
    { source: 'La lista de oficinas', says: 'de 7 a 17', url: 'https://www.gub.uy/a' },
    { source: 'La portada', says: 'de 8 a 16', url: 'https://www.gub.uy/b' },
  ],
  advice: 'La tabla muestra lo de la lista de oficinas.',
  checkedOn: '2026-12-20',
}

describe('discrepancyProblems', () => {
  it('acepta dos versiones distintas con su enlace y su fecha', () => {
    expect(discrepancyProblems(ok)).toEqual([])
  })

  it('una sola versión, o dos que dicen lo mismo, no son una discrepancia', () => {
    expect(discrepancyProblems({ ...ok, versions: ok.versions.slice(0, 1) })).not.toEqual([])
    const same = ok.versions.map(v => ({ ...v, says: 'De 7 a 17' }))
    expect(discrepancyProblems({ ...ok, versions: same }).join(' ')).toContain('dicen lo mismo')
  })

  it('cada versión enlaza a su propia fuente', () => {
    const noLink = [ok.versions[0]!, { ...ok.versions[1]!, url: 'www.gub.uy/b' }]
    expect(discrepancyProblems({ ...ok, versions: noLink }).join(' ')).toContain('https')
    const oneLink = ok.versions.map(v => ({ ...v, url: 'https://www.gub.uy/a' }))
    expect(discrepancyProblems({ ...ok, versions: oneLink }).join(' ')).toContain('mismo enlace')
  })

  it('pide la fecha de lectura, cuál versión sigue la página y frases sin punto final', () => {
    expect(discrepancyProblems({ ...ok, checkedOn: '20/12/2026' })).not.toEqual([])
    expect(discrepancyProblems({ ...ok, advice: ' ' })).not.toEqual([])
    const dotted = [ok.versions[0]!, { ...ok.versions[1]!, says: 'de 8 a 16.' }]
    expect(discrepancyProblems({ ...ok, versions: dotted }).join(' ')).toContain('punto final')
  })
})

describe('SourceDiscrepancyAlert', () => {
  const sfc = readFileSync(
    resolve(__dirname, '../../components/SourceDiscrepancyAlert.vue'),
    'utf8'
  )

  it('es un aviso de Vuetify con cada versión enlazada y el cierre', () => {
    expect(sfc).toContain('<VAlert type="warning" variant="tonal"')
    expect(sfc).toContain(':href="version.url"')
    expect(sfc).toContain('rel="noopener noreferrer"')
    expect(sfc).toContain('{{ discrepancy.advice }}')
  })
})
