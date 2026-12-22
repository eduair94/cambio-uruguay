// Lo que comparten el directorio de empresas solares y el de equipos. Aparte de solarDirectory.ts para
// que la página de equipos no descargue los datos de las empresas.
export const SOLAR_PATH = '/paneles-solares-uruguay'

const USD = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
export const solarUsd = (amount: number): string => `US$\u00A0${USD.format(amount)}`
export const solarUsdRange = (min: number, max: number): string =>
  min === max ? solarUsd(min) : `${solarUsd(min)} a ${USD.format(max)}`
