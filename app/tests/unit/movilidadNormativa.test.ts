// The point of this suite is that the normativa table never says more than the source does: a
// `vigente` row always carries a source, a `sin-norma-encontrada` row never carries a rule, no row
// gets an entry-into-force date nobody published, and the page never slips into a verdict ("es
// ilegal" / "está prohibido usar" as a blanket statement).

import { describe, expect, it } from 'vitest'

import {
  MOVILIDAD_NORMATIVA,
  MOVILIDAD_NORMATIVA_ACTUALIZADA,
  MOVILIDAD_NORMATIVA_ACTUALIZADOS,
  MOVILIDAD_NORMATIVA_NOTA_NACIONAL,
  MOVILIDAD_NORMATIVA_REVISADA,
  movilidadNormativaDe,
  movilidadResumenNormativa,
} from '../../utils/movilidadNormativa'

describe('MOVILIDAD_NORMATIVA — forma de la tabla', () => {
  it('tiene exactamente los 19 departamentos, sin repetidos', () => {
    expect(MOVILIDAD_NORMATIVA).toHaveLength(19)
    const names = MOVILIDAD_NORMATIVA.map(d => d.departamento)
    expect(new Set(names).size).toBe(19)
  })

  it('incluye los 19 nombres canónicos, con sus tildes', () => {
    const names = MOVILIDAD_NORMATIVA.map(d => d.departamento)
    expect(names).toEqual([
      'Artigas',
      'Canelones',
      'Cerro Largo',
      'Colonia',
      'Durazno',
      'Flores',
      'Florida',
      'Lavalleja',
      'Maldonado',
      'Montevideo',
      'Paysandú',
      'Río Negro',
      'Rivera',
      'Rocha',
      'Salto',
      'San José',
      'Soriano',
      'Tacuarembó',
      'Treinta y Tres',
    ])
  })

  it('sólo usa los tres estados documentados', () => {
    for (const fila of MOVILIDAD_NORMATIVA) {
      expect(['vigente', 'en-estudio', 'sin-norma-encontrada']).toContain(fila.estado)
    }
  })

  it('fecha de revisión fijada y consistente con el resumen', () => {
    expect(MOVILIDAD_NORMATIVA_REVISADA).toBe('2026-09-17')
    expect(movilidadResumenNormativa().revisado).toBe(MOVILIDAD_NORMATIVA_REVISADA)
  })

  // La relectura parcial no puede pasar por revisión completa: sólo nombra filas que existen, y
  // toda fuente de esas filas es de esa relectura o anterior.
  it('la actualización parcial nombra filas reales y es posterior a la revisión completa', () => {
    expect(MOVILIDAD_NORMATIVA_ACTUALIZADA > MOVILIDAD_NORMATIVA_REVISADA).toBe(true)
    expect(MOVILIDAD_NORMATIVA_ACTUALIZADOS.length).toBeGreaterThan(0)
    for (const nombre of MOVILIDAD_NORMATIVA_ACTUALIZADOS) {
      const fila = movilidadNormativaDe(nombre)
      expect(fila?.departamento).toBe(nombre)
      for (const fuente of fila?.fuentes ?? []) {
        expect(fuente.fecha <= MOVILIDAD_NORMATIVA_ACTUALIZADA).toBe(true)
      }
    }
  })
})

describe('ninguna fila vigente sin fuente', () => {
  it('toda fila "vigente" trae al menos una fuente con título, URL y fecha', () => {
    const vigentes = MOVILIDAD_NORMATIVA.filter(d => d.estado === 'vigente')
    expect(vigentes.length).toBeGreaterThan(0)
    for (const fila of vigentes) {
      expect(fila.fuentes.length).toBeGreaterThan(0)
      expect(fila.norma).toBeTruthy()
      for (const fuente of fila.fuentes) {
        expect(fuente.titulo.length).toBeGreaterThan(0)
        expect(fuente.url.length).toBeGreaterThan(0)
        expect(fuente.fecha.length).toBeGreaterThan(0)
      }
    }
  })

  it('Florida, Maldonado, Montevideo y San José son las únicas filas vigentes', () => {
    const vigentes = MOVILIDAD_NORMATIVA.filter(d => d.estado === 'vigente').map(
      d => d.departamento
    )
    expect(vigentes.sort()).toEqual(['Florida', 'Maldonado', 'Montevideo', 'San José'])
  })
})

describe('ninguna regla no nula en una fila sin-norma-encontrada', () => {
  it('reglas todas en null y sin norma citada', () => {
    const sinNorma = MOVILIDAD_NORMATIVA.filter(d => d.estado === 'sin-norma-encontrada')
    // Los 19 menos Florida, Maldonado, Montevideo, San José, Durazno y Canelones.
    expect(sinNorma).toHaveLength(13)
    for (const fila of sinNorma) {
      expect(fila.norma).toBeNull()
      expect(Object.values(fila.reglas).every(value => value === null)).toBe(true)
    }
  })

  it('en-estudio tampoco declara reglas: no hay decreto de dónde sacarlas', () => {
    const enEstudio = MOVILIDAD_NORMATIVA.filter(d => d.estado === 'en-estudio')
    expect(enEstudio.map(d => d.departamento).sort()).toEqual(['Canelones', 'Durazno'])
    for (const fila of enEstudio) {
      expect(fila.norma).toBeNull()
      expect(Object.values(fila.reglas).every(value => value === null)).toBe(true)
      // Pero sí llevan la fuente de prensa que registra que está a estudio.
      expect(fila.fuentes.length).toBeGreaterThan(0)
    }
  })
})

describe('ninguna fecha de vigencia que la fuente no publique', () => {
  it('ninguna fila vigente afirma desde cuándo rige (sólo las fechas de fuente)', () => {
    for (const fila of MOVILIDAD_NORMATIVA.filter(d => d.estado === 'vigente')) {
      // Las únicas fechas ISO permitidas son las de `fuentes[].fecha` (cuándo se leyó/publicó la
      // fuente), nunca una fecha en `norma` o `nota` presentada como el día en que empieza a regir.
      expect(fila.norma ?? '').not.toMatch(/\d{4}-\d{2}-\d{2}/)
      const nota = fila.nota ?? ''
      expect(nota).not.toMatch(/\d{4}-\d{2}-\d{2}/)
      expect(nota).not.toMatch(/rige desde/i)
      expect(nota).not.toMatch(/vigente desde/i)
      expect(nota).not.toMatch(/entra en vigen/i)
      expect(nota).not.toMatch(/entró en vigen/i)
    }
  })

  // Quien barre los badges lee "Vigente" a secas como "todo rige hoy". Donde el decreto existe pero
  // no encontramos publicado el trámite de su registro, el matiz es un dato de la fila (`estadoDetalle`), que el
  // componente pega al badge, y no una condición escrita sobre el nombre del departamento.
  it('Florida y Maldonado llevan el matiz del trámite de registro no encontrado, y nadie más', () => {
    const conDetalle = MOVILIDAD_NORMATIVA.filter(fila => fila.estadoDetalle != null)
    expect(conDetalle.map(fila => fila.departamento)).toEqual(['Florida', 'Maldonado'])
    for (const fila of conDetalle) expect(fila.estadoDetalle).toMatch(/no encontrado/i)
  })

  it('San José dice qué papeles pide el registro, y que la factura no está entre ellos', () => {
    const sanJose = movilidadNormativaDe('San José')
    expect(sanJose?.reglas.registro ?? '').toMatch(/cédula/i)
    expect(sanJose?.reglas.registro ?? '').toMatch(/seguro/i)
    expect(sanJose?.nota ?? '').toMatch(/factura/i)
    expect(sanJose?.nota ?? '').toMatch(/no prueba la propiedad/i)
  })

  it('la nota nacional dice que la ordenanza común rige sólo donde la Junta la adopta', () => {
    expect(MOVILIDAD_NORMATIVA_NOTA_NACIONAL).toMatch(/Congreso de Intendentes/)
    expect(MOVILIDAD_NORMATIVA_NOTA_NACIONAL).toMatch(/Junta Departamental la adopta/)
  })
})

describe('sin veredictos genéricos', () => {
  it('ningún texto dice "es ilegal" o "está prohibido usar" de forma general', () => {
    const haystack = JSON.stringify(MOVILIDAD_NORMATIVA).toLowerCase()
    expect(haystack).not.toContain('es ilegal')
    expect(haystack).not.toContain('está prohibido usar')
    expect(haystack).not.toContain('esta prohibido usar')
    expect(haystack).not.toContain('ilegal')
  })

  it('la nota nacional tampoco es un veredicto ni una regla por departamento', () => {
    expect(MOVILIDAD_NORMATIVA_NOTA_NACIONAL.toLowerCase()).not.toContain('ilegal')
    expect(MOVILIDAD_NORMATIVA_NOTA_NACIONAL.length).toBeGreaterThan(0)
  })
})

describe('fuentes: URLs https y únicas', () => {
  it('cada URL citada es https y no se repite entre filas', () => {
    const urls = MOVILIDAD_NORMATIVA.flatMap(d => d.fuentes.map(f => f.url))
    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) {
      expect(url.startsWith('https://')).toBe(true)
    }
    expect(new Set(urls).size).toBe(urls.length)
  })
})

describe('movilidadNormativaDe', () => {
  it('encuentra la fila exacta por nombre canónico', () => {
    expect(movilidadNormativaDe('Montevideo')?.estado).toBe('vigente')
    expect(movilidadNormativaDe('Artigas')?.estado).toBe('sin-norma-encontrada')
  })

  it('resuelve variantes con y sin tilde a la misma fila (San José, Río Negro, Paysandú, Tacuarembó)', () => {
    expect(movilidadNormativaDe('SAN JOSE')?.departamento).toBe('San José')
    expect(movilidadNormativaDe('San Jose')?.departamento).toBe('San José')
    expect(movilidadNormativaDe('RIO NEGRO')?.departamento).toBe('Río Negro')
    expect(movilidadNormativaDe('PAYSANDU')?.departamento).toBe('Paysandú')
    expect(movilidadNormativaDe('tacuarembo')?.departamento).toBe('Tacuarembó')
  })

  it('devuelve null para un nombre que no es un departamento', () => {
    expect(movilidadNormativaDe('Narnia')).toBeNull()
    expect(movilidadNormativaDe('')).toBeNull()
  })
})

describe('movilidadResumenNormativa', () => {
  it('cuenta los 19 departamentos en sus tres estados', () => {
    const resumen = movilidadResumenNormativa()
    expect(resumen.total).toBe(19)
    expect(resumen.vigente).toBe(4)
    expect(resumen.enEstudio).toBe(2)
    expect(resumen.sinNormaEncontrada).toBe(13)
    expect(resumen.vigente + resumen.enEstudio + resumen.sinNormaEncontrada).toBe(resumen.total)
  })
})
