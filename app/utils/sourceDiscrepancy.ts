// Dos fuentes oficiales que no dicen lo mismo de un mismo dato.
//
// Primero se busca la norma que desempata (la ley o el decreto, en impo.com.uy) y se publica lo que
// dice ella, explicando en la página cuál de las dos fuentes se aparta. Cuando ninguna norma lo
// resuelve, no se elige una en silencio: se publican las dos versiones, cada una con su enlace, y se
// dice cuál sigue la página. Eso es este tipo, y lo dibuja `SourceDiscrepancyAlert`.

export interface SourceVersion {
  /** Quién lo dice, en palabras del lector: «La lista de oficinas de la DNIC». */
  readonly source: string
  /** Qué dice, sin punto final: la frase sigue a «dice». */
  readonly says: string
  readonly url: string
}

export interface SourceDiscrepancy {
  /** Una oración: qué dato es y que las fuentes no coinciden. */
  readonly summary: string
  readonly versions: readonly SourceVersion[]
  /** Cuál de las versiones muestra la página y qué hacer con la diferencia. */
  readonly advice: string
  /** Día (AAAA-MM-DD) en que se leyeron todas las versiones. Cuando vuelven a coincidir, el aviso se saca. */
  readonly checkedOn: string
}

/** Por qué un aviso no se puede publicar; vacío si está bien. Cada aviso lo prueba en su test. */
export function discrepancyProblems(discrepancy: SourceDiscrepancy): string[] {
  const problems: string[] = []
  const { summary, versions, advice, checkedOn } = discrepancy
  if (!summary.trim()) problems.push('falta el resumen')
  if (!advice.trim()) problems.push('falta decir cuál versión sigue la página')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedOn)) problems.push('checkedOn no es AAAA-MM-DD')
  if (versions.length < 2) problems.push('un aviso necesita al menos dos versiones')
  for (const version of versions) {
    if (!version.source.trim() || !version.says.trim()) problems.push('una versión está incompleta')
    if (!/^https:\/\//.test(version.url)) problems.push(`sin enlace https: ${version.source}`)
    if (/[.!?]$/.test(version.says.trim()))
      problems.push(`«says» lleva punto final: ${version.source}`)
  }
  const distinct = (values: string[]) => new Set(values).size === values.length
  if (!distinct(versions.map(v => v.url))) problems.push('dos versiones con el mismo enlace')
  if (!distinct(versions.map(v => v.says.trim().toLowerCase())))
    problems.push('dos versiones dicen lo mismo: no hay discrepancia')
  return problems
}
