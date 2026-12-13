// Color y texto del chip «Actualizado: …» de las páginas del histórico (components/Updated.vue).
//
// Mientras /health no contestó todavía no sabemos nada: el chip va neutro y con «…». Antes salía en
// rojo y con «N/A» hasta que llegaba la respuesta (unos 3 s en /historico/prex, 13/12/2026), y en
// la página de cotizaciones un rojo de «sin dato» al cargar dice que la cotización está vieja cuando
// en realidad tiene minutos. Rojo queda para lo que de verdad es viejo o desconocido.

/** `undefined` = color por defecto del chip (neutro). */
export function syncFreshnessColor(
  minutesAgo: number | null,
  loading: boolean
): string | undefined {
  if (loading) return undefined
  if (minutesAgo === null) return 'error'
  if (minutesAgo <= 30) return 'success'
  if (minutesAgo <= 120) return 'warning'
  return 'error'
}

/** Texto relativo («hace 5 minutos») en el idioma de la página. */
export function syncFreshnessLabel(
  minutesAgo: number | null,
  loading: boolean,
  locale: string
): string {
  if (loading) return '…'
  if (minutesAgo === null) return 'N/A'
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (minutesAgo < 60) return rtf.format(-minutesAgo, 'minute')
  const hours = Math.round(minutesAgo / 60)
  if (hours < 24) return rtf.format(-hours, 'hour')
  return rtf.format(-Math.round(hours / 24), 'day')
}
