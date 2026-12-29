/**
 * Un carácter nulo en la dirección (`?q=%00`) no lo escribe una persona, y MongoDB rechaza la búsqueda
 * entera: hasta el 29/12/2026 cinco buscadores contestaban 503 o «no disponible».
 */
export const hasNullByte = (rawPath: string): boolean =>
  /%00/.test(rawPath) || rawPath.includes('\0')
