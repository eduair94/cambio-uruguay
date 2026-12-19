// Reproducción asistida de alta complejidad financiada por el Fondo Nacional de Recursos: Ley 19.167,
// Decreto 84/015 y los copagos 2026 del FNR, leídos el 2026-12-19. Lo compone `utils/guideFertilidadFnr.ts`.

export const FERTILIDAD_VERIFIED_AT = '2026-12-19'

/** Año de los importes del FNR; los reajusta al 1.º de enero (Decreto 84/015, art. 34). */
export const FERTILIDAD_ANIO = 2026

/** Intentos de alta complejidad que financia el FNR (Ley 19.167, art. 5). */
export const INTENTOS_FNR = 3

/** Transferencias embrionarias que entran en cada intento (Decreto 84/015, art. 1). */
export const TRANSFERENCIAS_POR_INTENTO = 3

/** Edad a la que se deja de iniciar ciclos con el FNR (Decreto 84/015, art. 7). */
export const EDAD_TOPE_FIV = 40

/** Años de criopreservación de embriones a cargo del FNR (Decreto 84/015, art. 18). */
export const ANIOS_CRIOPRESERVACION = 2

/** Precio base 2026 de cada ciclo completo FIV/ICSI/ovodonación, con medicación y una transferencia. */
export const PRECIO_CICLO_UYU = 344182

/** Precio base 2026 de cada transferencia de embriones criopreservados. */
export const PRECIO_TRANSFERENCIA_UYU = 85943

/** Precio base 2026 del tratamiento con semen donado y de la biopsia testicular. */
export const PRECIO_SEMEN_DONADO_UYU = 11942
export const PRECIO_BIOPSIA_TESTICULAR_UYU = 117984

export interface TramoCopago {
  id: 1 | 2 | 3 | 4 | 5
  /** Tope del ingreso mensual nominal TOTAL de la pareja, en pesos; null en el último tramo. */
  hastaUyu: number | null
  /** Tope en BPC por persona (Decreto 84/015, art. 33). */
  hastaBpcPorPersona: number | null
  copagoPct: number
  /** Copago de cada intento completo, como lo publica el FNR. */
  copagoCicloUyu: number
}

export const TRAMOS_COPAGO: readonly TramoCopago[] = Object.freeze([
  { id: 1, hastaUyu: 68640, hastaBpcPorPersona: 5, copagoPct: 0, copagoCicloUyu: 0 },
  { id: 2, hastaUyu: 137280, hastaBpcPorPersona: 10, copagoPct: 25, copagoCicloUyu: 86046 },
  { id: 3, hastaUyu: 233376, hastaBpcPorPersona: 17, copagoPct: 50, copagoCicloUyu: 172091 },
  { id: 4, hastaUyu: 411840, hastaBpcPorPersona: 30, copagoPct: 75, copagoCicloUyu: 258137 },
  { id: 5, hastaUyu: null, hastaBpcPorPersona: null, copagoPct: 85, copagoCicloUyu: 292555 },
])

const nf = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
export const formatUyu = (n: number) => `$ ${nf.format(n)}`

/** Rango de ingreso de un tramo, en texto. */
export function tramoTexto(t: TramoCopago): string {
  const i = TRAMOS_COPAGO.indexOf(t)
  const desde = i > 0 ? TRAMOS_COPAGO[i - 1]!.hastaUyu : null
  if (t.hastaUyu === null) return `Más de ${formatUyu(desde!)}`
  if (desde === null) return `Hasta ${formatUyu(t.hastaUyu)}`
  return `De ${formatUyu(desde)} a ${formatUyu(t.hastaUyu)}`
}

export const FERTILIDAD_SOURCES = Object.freeze([
  {
    label:
      'Ley 19.167: técnicas de reproducción humana asistida; baja complejidad a cargo del prestador y hasta tres intentos de alta complejidad por el FNR (art. 5)',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19167-2013',
  },
  {
    label:
      'Decreto 84/015, texto actualizado: qué es un intento (art. 1), edad (art. 7), criopreservación (art. 18), tramos de ingreso y copagos (arts. 32 a 34)',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/84-2015',
  },
  {
    label: `Precios y copagos de reproducción asistida de alta complejidad, vigentes hasta el 31/12/${FERTILIDAD_ANIO}`,
    publisher: 'Fondo Nacional de Recursos',
    url: 'https://www.fnr.gub.uy/wp-content/uploads/2026/02/copagos_2026.pdf',
  },
  {
    label:
      'Normativa de cobertura: tratamiento de la infertilidad con técnicas de alta complejidad (actualizada en mayo de 2024)',
    publisher: 'Fondo Nacional de Recursos',
    url: 'https://www.fnr.gub.uy/wp-content/uploads/2015/04/n_reproduccion_alta.pdf',
  },
  {
    label:
      'Tratamiento de reproducción humana asistida: cómo se pide, formulario de DGI y clínicas',
    publisher: 'Fondo Nacional de Recursos',
    url: 'https://www.fnr.gub.uy/pagina_de_presentaci/tratamiento-rha',
  },
  {
    label:
      'El FNR amplía la cobertura: diagnóstico genético preimplantatorio desde junio de 2024 (3/6/2024)',
    publisher: 'MSP',
    url: 'https://www.gub.uy/ministerio-salud-publica/comunicacion/noticias/fondo-nacional-recursos-amplia-cobertura-tratamientos-reproduccion-humana',
  },
])
