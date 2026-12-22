// Lo que comparten el directorio de empresas solares y el de equipos. Aparte de solarDirectory.ts para
// que la página de equipos no descargue los datos de las empresas.
export const SOLAR_PATH = '/paneles-solares-uruguay'

const USD = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
export const solarUsd = (amount: number): string => `US$\u00A0${USD.format(amount)}`
export const solarUsdRange = (min: number, max: number): string =>
  min === max ? solarUsd(min) : `${solarUsd(min)} a ${USD.format(max)}`

/** "10 paneles de 315 W": the figure and its unit never end up on two lines. */
export const solarUnits = (text: string): string =>
  text.replace(/(\d) (?=(?:k?Wp?|k?Wh|V|Ah)(?![\p{L}\d]))/gu, '$1\u00A0')
