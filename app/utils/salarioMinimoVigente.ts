// El salario mínimo que rige hoy, elegido por fecha: los montos ya están decretados con el día en que
// empieza cada uno, así que nadie tiene que editar el sitio el 1.º de enero ni el 1.º de julio.
// PURO y sin imports: lo cargan la calculadora de sueldo, las páginas y el servidor.
// Espejo de `MINIMUM_WAGE_STEPS` (classes/figures/bands.ts).

export interface SmnEscalon {
  /** Primer día en que rige, `AAAA-MM-DD`. */
  desde: string
  /** El mismo día, escrito. */
  desdeTexto: string
  mensual: number
  decreto: string
}

export const SMN_ESCALONES: readonly SmnEscalon[] = Object.freeze([
  {
    desde: '2026-07-01',
    desdeTexto: '1.º de julio de 2026',
    mensual: 25383,
    decreto: 'Decreto 319/025',
  },
  {
    desde: '2027-01-01',
    desdeTexto: '1.º de enero de 2027',
    mensual: 26300,
    decreto: 'Decreto 333/026',
  },
  {
    desde: '2027-07-01',
    desdeTexto: '1.º de julio de 2027',
    mensual: 27150,
    decreto: 'Decreto 333/026',
  },
])

/** El día en Uruguay (UTC-3), `AAAA-MM-DD`. */
export const diaUruguay = (now: Date): string =>
  new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10)

/** El escalón que rige en `now` y el siguiente ya decretado, si hay. */
export function smnEn(now: Date): { vigente: SmnEscalon; proximo: SmnEscalon | null } {
  const dia = diaUruguay(now)
  const i = Math.max(SMN_ESCALONES.filter(e => e.desde <= dia).length - 1, 0)
  return { vigente: SMN_ESCALONES[i]!, proximo: SMN_ESCALONES[i + 1] ?? null }
}

/** Se resuelve al cargar el módulo: el servidor lo toma en cada arranque y cada deploy lo reinicia. */
export const SMN_HOY = smnEn(new Date())
