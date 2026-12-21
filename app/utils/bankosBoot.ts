/**
 * El arranque de /descuentos-con-tarjeta-uruguay para quien vuelve con tarjetas guardadas.
 *
 * El borde sirve UN HTML por URL y las tarjetas de cada quien viven en su navegador, así que el
 * servidor siempre pinta la página de quien llega por primera vez: la guía de tres pasos y ningún
 * mapa. Después de hidratar, quien ya tenía tarjetas veía irse la guía y aparecer filtros y mapa
 * (medido en producción el 21/12/2026: 0,13 de CLS en escritorio y 0,20 en un teléfono, además
 * del parpadeo).
 *
 * El script va en el <head> de esa página y corre antes del primer cuadro: si hay tarjetas
 * guardadas (o el enlace trae las de otra persona o un banco), marca `<html>` con
 * `BANKOS_BOOT_ATTR`. El CSS de la página usa la marca para esconder la guía, dibujar el esqueleto
 * del mapa y, en un teléfono, dejar el selector plegado: el mismo cuadro que va a quedar cuando
 * Vue lea las tarjetas. La página saca la marca al montar; desde ahí manda su propio estado.
 *
 * Sólo marca durante la carga del documento (`readyState === 'loading'`): en una navegación interna
 * el script se inserta después del montaje y dejaría la marca puesta para siempre.
 */
import { BANKOS_CARDS_STORAGE_KEY } from './bankos'

export const BANKOS_BOOT_ATTR = 'data-cu-bankos-cards'

export const BANKOS_BOOT_SCRIPT =
  '(function(){try{if(document.readyState!=="loading")return;' +
  `var c=JSON.parse(window.localStorage.getItem("${BANKOS_CARDS_STORAGE_KEY}")||"[]");` +
  'if((Array.isArray(c)&&c.length)||/[?&](tarjetas|banco)=[^&]/.test(window.location.search))' +
  `document.documentElement.setAttribute("${BANKOS_BOOT_ATTR}","")}catch(_){}})()`
