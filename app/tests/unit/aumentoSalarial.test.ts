import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AUMSAL_2027,
  AUMSAL_ANIO,
  AUMSAL_SOURCES,
  AUMSAL_VERIFIED_AT,
  GRUPO19_RESIDUAL,
  GRUPO21,
  GRUPO21_MINIMOS_JULIO_2026,
  IPC_2026_PCT,
  LINEAMIENTOS_NIVELES,
  PUBLICO_2027_FECHA,
  PUBLICO_2027_NORMA,
  PUBLICO_2027_PCT,
  PUBLICO_2027_URL,
  SMN_2027_ENERO,
  SMN_2027_ENERO_PCT,
  SMN_2027_NORMA,
  SMN_2027_URL,
  type AumSal2027,
  aumSalEstado,
  aumSalPctsPermitidos,
  aumSalSources,
  formatAumSalPct,
} from '../../utils/aumentoSalarial'
import {
  AUMENTO_SALARIAL_SLUG,
  aumentoSalarialDescription,
  aumentoSalarialGuide,
  aumentoSalarialTitle,
  buildAumentoSalarialGuide,
} from '../../utils/guideAumentoSalarial'
import type { Guide } from '../../utils/guides'
import { SMN_2026 } from '../../utils/lowWage'
import { guideSectionText } from './helpers/guideText'

/** El título se renderiza con « | Cambio Uruguay» (17 caracteres): 43 + 17 = 60. */
const MAX_TITLE = 43
const MAX_DESCRIPTION = 155

const PENDIENTE: AumSal2027 = {
  publicoPct: null,
  publicoNorma: null,
  publicoFecha: null,
  publicoUrl: null,
  smnEnero: null,
  smnEneroPct: null,
  smnNorma: null,
  smnFecha: null,
  smnUrl: null,
  ipc2026Pct: null,
  ipc2026Url: null,
}
// Valores de muestra, a propósito imposibles de confundir con un dato real.
const SOLO_PUBLICO: AumSal2027 = {
  ...PENDIENTE,
  publicoPct: 9.87,
  publicoNorma: 'Decreto 99/027',
  publicoFecha: '2027-01-14',
  publicoUrl: 'https://www.impo.com.uy/bases/decretos/99-2027',
}
const SOLO_MINIMO: AumSal2027 = {
  ...PENDIENTE,
  smnEnero: 99999,
  smnEneroPct: 8.76,
  smnNorma: 'Decreto 999/026',
  smnFecha: '2026-12-29',
  smnUrl: 'https://www.impo.com.uy/bases/decretos/999-2026',
}
const DEFINITIVO: AumSal2027 = {
  ...SOLO_PUBLICO,
  smnEnero: 99999,
  smnEneroPct: 8.76,
  smnNorma: 'Decreto 999/026',
  smnFecha: '2026-12-29',
  smnUrl: 'https://www.impo.com.uy/bases/decretos/999-2026',
  ipc2026Pct: 7.65,
  ipc2026Url: 'https://www5.ine.gub.uy/documents/ipc-diciembre-2026.html',
}
const ESTADOS = [
  ['pendiente', PENDIENTE],
  ['parcial (público)', SOLO_PUBLICO],
  ['parcial (mínimo)', SOLO_MINIMO],
  ['definitivo', DEFINITIVO],
] as const

/** Todo el texto visible: título, descripción, secciones, tablas, pasos y preguntas. */
function textoDe(guide: Guide): string {
  const parts: string[] = [guide.title, guide.description]
  for (const s of guide.sections) {
    parts.push(s.heading, guideSectionText(s))
    for (const row of s.table?.rows ?? []) parts.push(...row)
  }
  for (const step of guide.steps ?? []) parts.push(step.name, step.text)
  for (const faq of guide.faqs ?? []) parts.push(faq.q, faq.a)
  return parts.join('\n')
}

/** Cada «N %» o «N,NN %» del texto, como número. */
function porcentajesDe(texto: string): number[] {
  return [...texto.matchAll(/(\d+(?:,\d+)?) %/g)].map(m => Number(m[1]!.replace(',', '.')))
}

describe('las constantes salen de los documentos', () => {
  it('la pauta de la 11.ª ronda: 3,5 / 3,2 / 2,7 % el 1/1/2027, de mayor a menor', () => {
    expect(LINEAMIENTOS_NIVELES.map(n => n.enero2027Pct)).toEqual([3.5, 3.2, 2.7])
    expect(LINEAMIENTOS_NIVELES.map(n => n.julio2026Pct)).toEqual([2.8, 1.9, 1.7])
    expect(LINEAMIENTOS_NIVELES.reduce((s, n) => s + n.cubrePct, 0)).toBe(100)
    expect(LINEAMIENTOS_NIVELES[1]!.desde).toBe(LINEAMIENTOS_NIVELES[0]!.hasta! + 1)
    expect(LINEAMIENTOS_NIVELES[2]!.desde).toBe(LINEAMIENTOS_NIVELES[1]!.hasta! + 1)
  })

  it('las dos actas leídas siguen la pauta de enero', () => {
    const pauta = LINEAMIENTOS_NIVELES.map(n => n.enero2027Pct)
    expect(GRUPO21.franjas.map(f => f.enero2027Pct)).toEqual(pauta)
    expect(GRUPO19_RESIDUAL.franjas.map(f => f.enero2027Pct)).toEqual(pauta)
  })

  it('los mínimos domésticos de enero son los de julio más el 3,5 % del nivel 1, redondeados', () => {
    const julio = new Map(GRUPO21_MINIMOS_JULIO_2026.map(c => [c.slug, c]))
    const ajuste = 1 + GRUPO21.franjas[0]!.enero2027Pct / 100
    for (const c of GRUPO21.minimosEnero2027) {
      const antes = julio.get(c.slug)!
      expect(Math.round(antes.monthlyUyu * ajuste), c.slug).toBe(c.mensual)
      expect(Math.round(antes.hourlyUyu * ajuste), c.slug).toBe(c.hora)
    }
  })

  it('el salario mínimo de 2026 es el del Decreto 319/025', () => {
    expect(SMN_2026.enero).toBe(24572)
    expect(SMN_2026.julio).toBe(25383)
    expect(SMN_2026.aumentoAnualPct).toBe(7.54)
  })
})

describe('2027 todavía no existe, y eso está escrito así', () => {
  it('las piezas de 2027 son coherentes entre sí', () => {
    expect(AUMSAL_2027.publicoPct).toBe(PUBLICO_2027_PCT)
    expect(AUMSAL_2027.smnEnero).toBe(SMN_2027_ENERO)
    if (PUBLICO_2027_PCT === null) {
      expect(PUBLICO_2027_NORMA).toBeNull()
      expect(PUBLICO_2027_FECHA).toBeNull()
      expect(PUBLICO_2027_URL).toBeNull()
    }
    if (SMN_2027_ENERO === null) {
      expect(SMN_2027_ENERO_PCT).toBeNull()
      expect(SMN_2027_NORMA).toBeNull()
      expect(SMN_2027_URL).toBeNull()
    }
  })

  it('el estado sale de las constantes', () => {
    expect(aumSalEstado(PENDIENTE)).toBe('pendiente')
    expect(aumSalEstado(SOLO_PUBLICO)).toBe('parcial')
    expect(aumSalEstado(SOLO_MINIMO)).toBe('parcial')
    expect(aumSalEstado(DEFINITIVO)).toBe('definitivo')
  })

  it('pendiente: dice que no se publicó y no trae ningún porcentaje de muestra', () => {
    const texto = textoDe(buildAumentoSalarialGuide(PENDIENTE))
    expect(texto).toMatch(/todavía no se publicó/)
    for (const muestra of ['9,87 %', '8,76 %', '7,65 %', '$ 99.999']) {
      expect(texto).not.toContain(muestra)
    }
  })

  it('cargar un dato cambia la prosa y las fuentes sin tocar el título', () => {
    const definitivo = buildAumentoSalarialGuide(DEFINITIVO)
    const texto = textoDe(definitivo)
    expect(texto).toContain('9,87 %')
    expect(texto).toContain('$ 99.999')
    expect(texto).toContain('7,65 %')
    expect(definitivo.title).toBe(buildAumentoSalarialGuide(PENDIENTE).title)
    expect(aumSalSources(DEFINITIVO)).toHaveLength(AUMSAL_SOURCES.length + 3)
    expect(definitivo.sources?.[0]?.url).toBe(DEFINITIVO.publicoUrl)
  })
})

describe.each(ESTADOS)('%s', (_nombre, state) => {
  const guide = buildAumentoSalarialGuide(state)
  const texto = textoDe(guide)

  it('título y descripción entran en el SERP', () => {
    expect(guide.title.length, guide.title).toBeLessThanOrEqual(MAX_TITLE)
    expect(guide.description.length, guide.description).toBeLessThanOrEqual(MAX_DESCRIPTION)
    expect(aumentoSalarialDescription(state)).toBe(guide.description)
  })

  it('el título trae el año de la constante y ningún porcentaje', () => {
    expect(guide.title).toBe(aumentoSalarialTitle())
    expect(guide.title).toContain(String(AUMSAL_ANIO))
    expect(guide.title).toMatch(/^Aumento salarial de enero \d{4} en Uruguay$/)
    expect(guide.title).not.toContain('%')
  })

  it('cada porcentaje del texto es una constante del módulo de datos', () => {
    const permitidos = aumSalPctsPermitidos(state)
    const encontrados = porcentajesDe(texto)
    expect(encontrados.length).toBeGreaterThan(10)
    for (const valor of encontrados) expect(permitidos, String(valor)).toContain(valor)
  })

  it('cada fuente es https, no se repite y está en las fuentes de la guía', () => {
    const urls = aumSalSources(state).map(s => s.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const url of urls) expect(url).toMatch(/^https:\/\//)
    expect((guide.sources ?? []).map(s => s.url)).toEqual(urls)
  })
})

describe('la guía que se publica', () => {
  const guide = aumentoSalarialGuide
  const texto = textoDe(guide)

  it('slug, etiqueta y fecha', () => {
    expect(guide.slug).toBe(AUMENTO_SALARIAL_SLUG)
    expect(guide.slug).toBe('aumento-salarial-uruguay')
    expect(guide.tag).toBe('TRABAJO')
    expect(guide.updatedAt).toBe(AUMSAL_VERIFIED_AT)
    expect(AUMSAL_VERIFIED_AT).toBe('2026-12-25')
    expect(guide).toEqual(buildAumentoSalarialGuide(AUMSAL_2027))
  })

  it('el título del estado actual', () => {
    expect(guide.title).toBe('Aumento salarial de enero 2027 en Uruguay')
  })

  it('secciones, tablas, preguntas y enlaces relacionados dentro de los rangos', () => {
    expect(guide.sections.length).toBeGreaterThanOrEqual(5)
    expect(guide.sections.length).toBeLessThanOrEqual(8)
    expect(guide.sections.some(s => s.heading.includes('Quién') && s.table)).toBe(true)
    for (const section of guide.sections) {
      expect(guideSectionText(section).trim().length).toBeGreaterThan(100)
      for (const row of section.table?.rows ?? []) {
        expect(row).toHaveLength(section.table!.headers.length)
        for (const cell of row) expect(cell.trim().length).toBeGreaterThan(0)
      }
    }
    expect((guide.faqs ?? []).length).toBeGreaterThanOrEqual(6)
    expect((guide.faqs ?? []).length).toBeLessThanOrEqual(8)
    for (const faq of guide.faqs ?? []) expect(faq.q.trim().endsWith('?')).toBe(true)
    expect((guide.related ?? []).length).toBeGreaterThanOrEqual(3)
    expect((guide.related ?? []).length).toBeLessThanOrEqual(5)
  })

  it('el salario mínimo de 2027 cita el Decreto 333/026 y ya no dice que falta', () => {
    // Se publicó en el Diario Oficial del 23/12/2026; la guía siguió dos días con «falta el decreto».
    expect(texto).toContain('$ 26.300')
    expect(texto).toContain('$ 27.150')
    expect(texto).toContain('3,6 %')
    expect(texto).toContain('3,2 %')
    expect(texto).toContain('Decreto 333/026')
    expect(texto).not.toMatch(/falta que se firme el decreto|falta el decreto/)
    expect(texto).not.toMatch(/salario mínimo nacional de 2027 todavía no se publicó/)
    expect(texto).not.toContain('Todavía no se publicó. Hoy es')
  })

  it('con el decreto en IMPO ya no dice que falta', () => {
    const texto = textoDe(buildAumentoSalarialGuide(SOLO_MINIMO))
    expect(texto).toContain('$ 99.999')
    expect(texto).not.toMatch(/falta que se firme el decreto|falta el decreto/)
  })

  it('las celdas del decreto (funcionarios y salario mínimo) enlazan a la norma', () => {
    // Clarity (14–17/12/2026): «Decreto del Poder Ejecuti…» se tocaba y no pasaba nada.
    for (const [state, publico, minimo] of [
      [
        PENDIENTE,
        'https://www.impo.com.uy/bases/decretos/10-2026',
        'https://www.impo.com.uy/bases/decretos/319-2025',
      ],
      [AUMSAL_2027, 'https://www.impo.com.uy/bases/decretos/10-2026', SMN_2027_URL],
      [DEFINITIVO, DEFINITIVO.publicoUrl, DEFINITIVO.smnUrl],
    ] as const) {
      const tabla = buildAumentoSalarialGuide(state).sections.find(s =>
        s.heading.includes('Quién')
      )!.table!
      const donde = tabla.headers.indexOf('Dónde se publica')
      const fila = (quien: string) => tabla.rows.find(r => r[0].startsWith(quien))![donde]
      expect(tabla.links?.[fila('Funcionarios')]).toBe(publico)
      expect(tabla.links?.[fila('Salario mínimo')]).toBe(minimo)
    }
  })

  it('la celda «Quién» de cada fila lleva al mismo lugar que su «Dónde se publica»', () => {
    // Clarity (14–17/12/2026): «Funcionarios de la Admini…», «Comercio (Grupo…» y
    // «Construcción (Grupo…» se tocaban y no pasaba nada.
    const tabla = guide.sections.find(s => s.heading.includes('Quién'))!.table!
    const donde = tabla.headers.indexOf('Dónde se publica')
    for (const row of tabla.rows) {
      expect(tabla.links?.[row[donde]], row[donde]).toMatch(/^https:\/\//)
      expect(tabla.links?.[row[0]], row[0]).toBe(tabla.links?.[row[donde]])
    }
  })

  it('cada celda «Dónde se publica» que nombra al MTSS enlaza a su página o acta', () => {
    // Clarity (12/2026): tres sesiones tocaron «El acta de tu grupo y subgrupo…» y no pasaba nada.
    const tabla = guide.sections.find(s => s.heading.includes('Quién'))!.table!
    const donde = tabla.headers.indexOf('Dónde se publica')
    const mtss = tabla.rows.map(r => r[donde]).filter(c => c.includes('MTSS'))
    expect(mtss.length).toBeGreaterThanOrEqual(5)
    for (const cell of mtss) {
      expect(tabla.links?.[cell]).toMatch(
        /^https:\/\/www\.gub\.uy\/ministerio-trabajo-seguridad-social\//
      )
    }
  })

  it('contesta cada búsqueda con su sección o su pregunta', () => {
    const encabezados = [
      ...guide.sections.map(s => s.heading),
      ...(guide.faqs ?? []).map(f => f.q),
    ].join('\n')
    for (const patron of [
      /enero de 2027/,
      /funcionarios públicos/,
      /sector privado/,
      /servicio doméstico/,
      /construcción/,
      /Consejo de Salarios/,
      /salario mínimo/,
      /Cuánto aumenta el sueldo/,
    ]) {
      expect(encabezados, String(patron)).toMatch(patron)
    }
  })

  it('cada enlace interno apunta a una página que existe', () => {
    const pages = join(__dirname, '..', '..', 'pages')
    const links = [...(guide.related ?? []), ...guide.sections.flatMap(s => s.links ?? [])]
    for (const { to } of links) {
      const slug = to.slice(1)
      const existe = slug.startsWith('guias/')
        ? existsSync(join(pages, 'guias', '[slug].vue'))
        : existsSync(join(pages, `${slug}.vue`)) || existsSync(join(pages, slug, 'index.vue'))
      expect(existe, to).toBe(true)
    }
  })

  it('sin rayas largas ni cifras del sitio', () => {
    expect(texto).not.toContain('—')
    expect(texto).not.toMatch(/RPM|AdSense|impresiones|clics/i)
  })

  it('mientras el IPC de 2026 no exista, lo dice y da la referencia como referencia', () => {
    if (IPC_2026_PCT === null) {
      expect(texto).toMatch(/La inflación de 2026 todavía no se publicó/)
      expect(texto).toMatch(/no como promesa/)
    }
    expect(texto).toContain(formatAumSalPct(3.5))
  })
})
