// Quién tiene mostrador fuera de Montevideo: la cobertura territorial del registro de sucursales.
//
// Módulo PURO (sin Vue/Nuxt, imports relativos) para que
// `pages/casas-de-cambio-en-el-interior-uruguay.vue` no derive el ranking a mano y vitest lo pueda
// cargar en Node, igual que `utils/branches.ts`, del que sale el dato.
//
// POR QUÉ ESTA PÁGINA, Y QUÉ NO ES. El sitio ya publica DÓNDE está cada mostrador (`/sucursal`
// agrupa los 500 y pico por departamento) y QUÉ precio hay en cada departamento
// (`/dolar/<departamento>`). Lo que ninguna de las dos contesta es la pregunta de quien vive fuera
// de Montevideo y está eligiendo con quién operar: de las casas y bancos que el sitio compara lado
// a lado, cuántos tienen de verdad un mostrador cerca. La respuesta está entera en el registro y es
// un ranking, no una lista: hay una sola entidad en los 19 departamentos, y un tercio de las que
// cotizan no sale nunca de Montevideo. Eso no se ve en una grilla de 523 tarjetas.
//
// EL «INTERIOR» ES UNA DEFINICIÓN, Y VA DICHA. Acá significa lo que significa en Uruguay: fuera del
// departamento de Montevideo. No es «fuera del área metropolitana» —Canelones y San José entran— y
// no se pondera por población: lo que se cuenta son mostradores, que es lo que el registro tiene.
//
// LO QUE EL REGISTRO NO PERMITE AFIRMAR. `locality` viene mal en una parte de las filas (hay
// mostradores de Rivera y Rocha con `locality: "Montevideo"`, ver el encabezado de
// `utils/branches.ts`), así que acá nunca se agrupa por ciudad ni por barrio: la unidad geográfica
// es el DEPARTAMENTO, que sí es consistente con la dirección. Y un mostrador no es una promesa de
// stock ni de horario: eso lo dice cada ficha, no este conteo.

import { deptKey, deptLabel, deptSlug, type BranchPage } from './branches'

/** El departamento que, por definición, no es «el interior». */
export const CAPITAL_DEPT_KEY = 'montevideo'

/** Lo mínimo que este módulo necesita saber de una casa: su nombre para mostrar. */
export interface CoverageCasa {
  readonly name?: string
}

/** Una casa o banco con mostrador, con su alcance territorial. */
export interface CasaCoverage {
  /** Clave de origen del registro, p. ej. `'brou'`. Sirve de `:key` y de URL. */
  readonly origin: string
  /** Nombre para mostrar; cae al que trae la propia sucursal si `localData` no lo tiene. */
  readonly name: string
  /** Mostradores declarados. */
  readonly counters: number
  /** Departamentos distintos donde tiene al menos uno. */
  readonly departments: number
  /** Esos departamentos, en nombre legible y orden alfabético. */
  readonly deptLabels: readonly string[]
  /** True cuando TODOS sus mostradores están en Montevideo. */
  readonly capitalOnly: boolean
  /** Mostradores fuera de Montevideo. */
  readonly interiorCounters: number
}

/** Un departamento, con cuántos mostradores y de cuántas entidades distintas. */
export interface DeptCoverage {
  readonly key: string
  readonly label: string
  /** Slug del departamento, el mismo que usan `/dolar/<slug>` y `/sucursal`. */
  readonly slug: string
  readonly counters: number
  /** Entidades distintas con al menos un mostrador ahí. */
  readonly casas: number
  /** Los nombres de esas entidades, en orden alfabético. */
  readonly casaNames: readonly string[]
}

/** El resumen que la página pone en el encabezado y en la descripción. */
export interface CoverageTotals {
  readonly counters: number
  readonly casas: number
  readonly departments: number
  /** Cuántas entidades no tienen ningún mostrador fuera de Montevideo. */
  readonly capitalOnly: number
  /** Cuántas sí tienen al menos uno. */
  readonly withInterior: number
  /** Las que llegan a los 19 departamentos. */
  readonly nationwide: readonly CasaCoverage[]
  /** El departamento con menos mostradores, sin contar los que tienen cero (no figuran). */
  readonly thinnest: DeptCoverage | null
}

/** Los 19 departamentos del país. Es un dato administrativo, no una lectura del registro. */
export const URUGUAY_DEPARTMENTS = 19

const displayName = (branch: BranchPage, casa: CoverageCasa | undefined) =>
  casa?.name?.trim() || branch.casaName || branch.origin

/**
 * El ranking por alcance: primero quien llega a más departamentos, y a igual alcance quien tiene
 * más mostradores.
 *
 * Ese orden y no el de mostradores a secas porque la pregunta es «¿hay uno cerca?»: la entidad con
 * 182 mostradores en 18 departamentos le sirve a más gente que otra con 182 todos en Montevideo, y
 * el conteo crudo no distingue los dos casos.
 */
export function casaCoverage(
  branches: readonly BranchPage[],
  casas: Readonly<Record<string, CoverageCasa>> = {}
): CasaCoverage[] {
  const acc = new Map<
    string,
    { name: string; counters: number; depts: Map<string, string>; interior: number }
  >()
  for (const branch of branches) {
    const key = deptKey(branch.dept)
    if (!key) continue
    const entry = acc.get(branch.origin) ?? {
      name: displayName(branch, casas[branch.origin]),
      counters: 0,
      depts: new Map<string, string>(),
      interior: 0,
    }
    entry.counters += 1
    entry.depts.set(key, deptLabel(branch.dept))
    if (key !== CAPITAL_DEPT_KEY) entry.interior += 1
    acc.set(branch.origin, entry)
  }
  return [...acc.entries()]
    .map(([origin, entry]) => ({
      origin,
      name: entry.name,
      counters: entry.counters,
      departments: entry.depts.size,
      deptLabels: [...entry.depts.values()].sort((a, b) => a.localeCompare(b, 'es')),
      capitalOnly: entry.interior === 0,
      interiorCounters: entry.interior,
    }))
    .sort(
      (a, b) =>
        b.departments - a.departments ||
        b.counters - a.counters ||
        a.name.localeCompare(b.name, 'es')
    )
}

/** Los departamentos con mostrador, del que más tiene al que menos. */
export function deptCoverage(
  branches: readonly BranchPage[],
  casas: Readonly<Record<string, CoverageCasa>> = {}
): DeptCoverage[] {
  const acc = new Map<
    string,
    { label: string; slug: string; counters: number; names: Set<string> }
  >()
  for (const branch of branches) {
    const key = deptKey(branch.dept)
    if (!key) continue
    const entry = acc.get(key) ?? {
      label: deptLabel(branch.dept),
      slug: deptSlug(branch.dept),
      counters: 0,
      names: new Set<string>(),
    }
    entry.counters += 1
    entry.names.add(displayName(branch, casas[branch.origin]))
    acc.set(key, entry)
  }
  return [...acc.entries()]
    .map(([key, entry]) => ({
      key,
      label: entry.label,
      slug: entry.slug,
      counters: entry.counters,
      casas: entry.names.size,
      casaNames: [...entry.names].sort((a, b) => a.localeCompare(b, 'es')),
    }))
    .sort((a, b) => b.counters - a.counters || a.label.localeCompare(b.label, 'es'))
}

/**
 * El resumen de las dos tablas.
 *
 * `thinnest` sale de los departamentos que FIGURAN en el registro. Si alguno no tuviera ningún
 * mostrador no aparecería acá con un cero, y por eso la página compara la cantidad de
 * departamentos leídos contra {@link URUGUAY_DEPARTMENTS} en vez de dar por hecho que están todos.
 */
export function coverageTotals(
  branches: readonly BranchPage[],
  casas: Readonly<Record<string, CoverageCasa>> = {}
): CoverageTotals {
  const byCasa = casaCoverage(branches, casas)
  const byDept = deptCoverage(branches, casas)
  const capitalOnly = byCasa.filter(casa => casa.capitalOnly).length
  return {
    counters: byCasa.reduce((sum, casa) => sum + casa.counters, 0),
    casas: byCasa.length,
    departments: byDept.length,
    capitalOnly,
    withInterior: byCasa.length - capitalOnly,
    nationwide: byCasa.filter(casa => casa.departments >= URUGUAY_DEPARTMENTS),
    thinnest: byDept.length ? byDept[byDept.length - 1]! : null,
  }
}

/** «Rivera, Salto y Treinta y Tres»: la lista en castellano, sin coma final. */
export function listInSpanish(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`
}
