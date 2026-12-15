// La credencial cívica: los tres trámites de la Corte Electoral en gub.uy, leídos el 2026-12-15.
// Lo compone `utils/guideCredencialCivica.ts`.

export const CREDENCIAL_VERIFIED_AT = '2026-12-15'

/** Lo que cobra la Corte Electoral, en pesos y en efectivo, al hacer el trámite. */
export const CREDENCIAL_COST = Object.freeze({
  primeraVez: 0,
  renovacion: 200,
  traslado: 200,
})

/** El período inscripcional abierto: primera vez y traslados se cierran en abril de 2029. */
export const CREDENCIAL_PERIOD = Object.freeze({
  cierre: 'abril de 2029',
  mayoriaDeEdadAl: '12 de mayo de 2030',
})

/** Años de validez de la foto de una credencial renovada. */
export const CREDENCIAL_PHOTO_YEARS = 15

/** Oficina de Montevideo y oficinas permanentes del interior, de las fichas de gub.uy. */
export const CREDENCIAL_OFFICES = Object.freeze({
  montevideo: '25 de Mayo 567 esquina Ituzaingó, de lunes a viernes de 10:00 a 15:15',
  delegadas: ['Pando', 'Las Piedras', 'Ciudad de la Costa'] as const,
  telefono: '1924',
})

export interface CredencialTramite {
  id: 'primera-vez' | 'renovacion' | 'traslado'
  name: string
  when: string
  where: string
  docs: string
  cost: number
}

export const CREDENCIAL_TRAMITES: readonly CredencialTramite[] = Object.freeze([
  {
    id: 'primera-vez',
    name: 'Primera vez (inscripción)',
    when: `Hasta ${CREDENCIAL_PERIOD.cierre}; no hace falta tener 18 años cumplidos`,
    where: 'Oficina electoral del departamento donde vivís',
    docs: 'Cédula u otro documento con foto y partida de nacimiento (gratis para este trámite); carta de ciudadanía si sos ciudadano legal',
    cost: CREDENCIAL_COST.primeraVez,
  },
  {
    id: 'renovacion',
    name: 'Renovación (pérdida, robo o deterioro)',
    when: 'En cualquier momento, sin plazo',
    where: 'Cualquier oficina electoral, sin importar el departamento en que estás inscripto',
    docs: 'Credencial, cédula u otro documento con nombre completo y foto; sin denuncia policial',
    cost: CREDENCIAL_COST.renovacion,
  },
  {
    id: 'traslado',
    name: 'Traslado (cambio de domicilio)',
    when: `Hasta ${CREDENCIAL_PERIOD.cierre}`,
    where: 'Oficina electoral del departamento del domicilio nuevo',
    docs: 'Credencial, cédula u otro documento con nombre completo y foto',
    cost: CREDENCIAL_COST.traslado,
  },
])

export const CREDENCIAL_SOURCES = Object.freeze([
  {
    label: 'Credencial cívica por primera vez',
    publisher: 'Corte Electoral',
    url: 'https://www.gub.uy/tramites/credencial-civica-primera-vez',
  },
  {
    label: 'Renovación de credencial cívica',
    publisher: 'Corte Electoral',
    url: 'https://www.gub.uy/tramites/renovacion-credencial-civica',
  },
  {
    label: 'Traslado de credencial cívica',
    publisher: 'Corte Electoral',
    url: 'https://www.gub.uy/tramites/traslado-credencial-civica',
  },
  {
    label: 'Preguntas frecuentes',
    publisher: 'Corte Electoral',
    url: 'https://www.gub.uy/corte-electoral/institucional/preguntas-frecuentes',
  },
])
