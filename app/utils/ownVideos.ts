// app/utils/ownVideos.ts
// Los videos cortos del canal propio (@CambioUruguay) y la página del sitio que cada uno resume.
//
// PARA QUÉ: el que llega a una guía larga puede preferir los 30 segundos del video antes que la
// lectura, y el que mira el video puede querer después la cuenta entera. `OwnVideoHook.vue` dibuja
// el gancho arriba de la página que el video resume, y `/videos-de-economia-uruguay` los lista
// todos con el enlace de vuelta a su página.
//
// No es `creatorVideos.ts` (videos de OTROS, elegidos a mano para mandarles audiencia) ni el
// listado de `/videos-de-economia-uruguay` (el feed de cada canal). Acá sólo entra lo que publica
// el sitio, y cada video cuelga de UNA página: la que tiene la cuenta completa y las fuentes.
//
// Reglas de una fila:
//   - `videoId`, `title` y `publishedAt` son los de YouTube, tal cual (el título se lee del oEmbed
//     público: `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json`).
//   - `hook` y `summary` no agregan ninguna cifra que el video no diga: el video ya se verificó
//     contra la fuente oficial antes de publicarse, este texto sólo lo anuncia. El gancho es una
//     línea (≤ 60 caracteres) y el resumen una oración (≤ 140): van al lado de una miniatura de
//     88 px en un teléfono.
//   - `until` es el último día en que el video sigue siendo cierto. Un video es una foto: si
//     resume una cifra provisoria (la proyección de un aumento) o una ventana (el descuento de
//     enero), deja de mostrarse solo al día siguiente. Sin `until` vale hasta que alguien lo saque.
//   - `from` es el primer día en que se muestra. Un video programado es privado hasta su hora, y un
//     reproductor de un video privado es un cuadro roto: va el día SIGUIENTE al de publicación, así
//     una tanda entera entra en un solo cambio y cada video aparece solo en su página.
//   - Un video reemplazado por otro (misma página) se borra de acá: el viejo queda privado en
//     YouTube y un reproductor de un video privado es un cuadro roto.
//
// Los videos son verticales (9:16). `hqdefault` trae el cuadro vertical centrado entre dos barras
// difuminadas, así que recortado a 9:16 da la portada limpia y pesa ~8 KB (el `oardefault`
// vertical pesa más de 100).
//
// Módulo PURO (sin Vue/Nuxt): el componente y el test comparten la misma fuente.

import { YOUTUBE_CHANNEL_URL } from './organizationProfiles'

export interface OwnVideo {
  /** Id de YouTube (11 caracteres). */
  videoId: string
  /** Título tal cual está publicado en YouTube. */
  title: string
  /** YYYY-MM-DD de publicación en YouTube. */
  publishedAt: string
  /** Duración redondeada: el lector la ve antes de apretar play («30 s»). */
  seconds: number
  /** Ruta del sitio (sin locale) que el video resume. */
  page: string
  /** El gancho, en una línea corta: la cifra o la pregunta con la que abre el video. */
  hook: string
  /** Qué cuenta el video, en una oración. */
  summary: string
  /** Cómo se llama el enlace a su página desde un listado («Leer la guía completa»). */
  readLabel: string
  /** Primer día (YYYY-MM-DD) en que se muestra: el siguiente a una publicación programada. */
  from?: string
  /** Último día (YYYY-MM-DD) en que el video sigue siendo cierto. */
  until?: string
}

export const OWN_CHANNEL = Object.freeze({
  name: 'Cambio Uruguay',
  handle: '@CambioUruguay',
  url: YOUTUBE_CHANNEL_URL,
})

/** Dónde vive el video que presenta al sitio: no resume una página, las presenta todas. */
export const ABOUT_PAGE = '/acerca'

export const OWN_VIDEOS: readonly OwnVideo[] = Object.freeze([
  {
    videoId: '0n-hMZsNgTI',
    title: 'Salario mínimo 2027 en Uruguay: $ 26.300 desde enero',
    publishedAt: '2026-12-18',
    seconds: 30,
    page: '/guias/aumento-salarial-uruguay',
    hook: 'El salario mínimo sube a $ 26.300 en enero',
    summary:
      'Cuánto es hoy, cuánto sube en enero y qué pasa en julio. La guía sigue con el resto de los sueldos.',
    readLabel: 'Leer la guía del aumento de enero',
    // Dice «todavía falta la firma del decreto»: el Decreto 333/026 se publicó el 23/12/2026.
    until: '2026-12-22',
  },
  {
    videoId: '02SDvdhak8g',
    title: 'Aumento de jubilaciones 2027 en Uruguay: cuánto y cuándo',
    publishedAt: '2026-12-18',
    seconds: 31,
    page: '/guias/aumento-de-jubilaciones-uruguay',
    hook: '¿Cuánto suben las jubilaciones en enero?',
    summary:
      'Con qué índice se ajustan, cuánto acumula hasta octubre y cuándo sale el dato definitivo.',
    readLabel: 'Leer la guía del aumento de jubilaciones',
    // El video dice el acumulado «hasta octubre» y anuncia el dato siguiente para el 30 de
    // diciembre: ese día queda viejo.
    until: '2026-12-30',
  },
  {
    videoId: 'bLTxbXdLlHE',
    title: 'Patente 2027 Uruguay: 20 % menos pagando contado en enero',
    publishedAt: '2026-12-18',
    seconds: 36,
    page: '/calculadora-de-patente-uruguay',
    hook: 'Patente 2027: 20 % menos pagando contado',
    summary: 'Cuánto se ahorra en un auto de ejemplo y el error que hace perder el descuento.',
    readLabel: 'Calcular mi patente',
    // El descuento por contado es del vencimiento de enero.
    until: '2027-01-31',
  },
  {
    videoId: 'goup2DPuqBs',
    title: 'Denuncia por ruidos molestos: 1950 5000 y el límite de noche',
    publishedAt: '2026-12-19',
    seconds: 40,
    page: '/denunciar-ruidos-molestos-uruguay',
    hook: '¿Fiesta a las 3? De noche el límite es 39 dB',
    summary:
      'El límite de día y de noche, a quién llamar si el ruido está pasando y qué anotar antes de denunciar.',
    readLabel: 'Ver dónde denunciar',
  },
  {
    videoId: 'J0A1yKEk-2o',
    title: 'Fecha de cobro BPS enero 2027: el 5 por banco, del 5 al 20 en persona',
    publishedAt: '2026-12-20',
    seconds: 38,
    page: '/fecha-de-cobro-bps-uruguay',
    hook: '¿Cuándo cobrás del BPS en enero? El 5 por banco',
    summary:
      'Las fechas de enero por banco y en persona, por qué lo de enero es lo de diciembre y cómo saber tu día con la cédula.',
    readLabel: 'Ver el calendario de cobros',
    // Es el calendario de enero de 2027: el último día de cobro en persona es el 20.
    until: '2027-01-20',
  },
  {
    videoId: 'fZ1FTwnJKOE',
    title: '¿El 24 de diciembre es feriado en Uruguay? No: el 25 se paga doble',
    publishedAt: '2026-12-22',
    seconds: 35,
    page: '/guias/trabajar-el-24-y-31-de-diciembre-uruguay',
    hook: '¿Trabajás el 25? Se paga doble. ¿Y el 24?',
    summary:
      'Qué días de las fiestas se pagan doble, cuánto es si sos mensual o jornalero y de dónde sale el medio día del 24.',
    readLabel: 'Ver qué abre y qué dicen los convenios',
    // Habla de estas fiestas: pasado el 1.º de enero ya no responde nada.
    until: '2027-01-01',
  },
  {
    videoId: '-9HeVoSZv6U',
    title: 'Autos usados en Uruguay: ¿caro o ganga? Así se sabe',
    publishedAt: '2026-12-23',
    seconds: 38,
    page: '/autos-usados-uruguay',
    hook: '¿Ese auto está caro o es una ganga?',
    summary:
      'Un Swift al lado de los otros 16 del mismo año y versión, y cuánto sale tenerlo por mes.',
    readLabel: 'Buscar autos usados',
    // Muestra precios pedidos leídos el 23 de diciembre: a los dos meses el ejemplo ya es viejo.
    until: '2027-02-28',
  },
  {
    videoId: 'xkvNMCmLxqw',
    title: 'Contrato de alquiler en Uruguay: qué mirar antes de firmar',
    publishedAt: '2026-12-24',
    seconds: 35,
    page: '/contrato-de-alquiler-uruguay',
    hook: 'El vidrio ya estaba roto. ¿Quién lo paga?',
    summary:
      'Qué probar en la visita, por qué conviene un inventario con fotos y cuánto depósito te pueden pedir.',
    readLabel: 'Ver la lista para la visita',
  },
  {
    videoId: 'a6oyHfQSS_8',
    title: 'Impuesto Temu en Uruguay: el IVA mínimo es de US$ 20 por envío',
    publishedAt: '2026-12-24',
    seconds: 33,
    page: '/impuesto-temu-uruguay',
    hook: 'Compraste algo de US$ 30. ¿Cuánto pagás de IVA?',
    summary:
      'Por qué un paquete barato paga lo mismo que uno más caro y qué cambia al juntar todo en un solo pedido.',
    readLabel: 'Ver cuánto paga tu compra',
    from: '2026-12-25',
  },
  {
    videoId: '6RsRifRYxqg',
    title: 'Descuentos con tarjeta en Uruguay: el mapa con las tuyas',
    publishedAt: '2026-12-26',
    seconds: 33,
    page: '/descuentos-con-tarjeta-uruguay',
    hook: '¿Cuántos descuentos tenés sin saberlo?',
    summary:
      'Marcás las tarjetas que tenés y el mapa muestra los comercios que te descuentan, con el porcentaje y los que aplican hoy.',
    readLabel: 'Ver el mapa de descuentos',
    from: '2026-12-27',
    // Dice «más de 3.800 marcas», contadas el 24 de diciembre: a los dos meses se vuelve a contar.
    until: '2027-02-26',
  },
  {
    videoId: 'ehabsZ9-rFA',
    title: 'No pagar Antel en Uruguay: cuántas facturas podés deber',
    publishedAt: '2026-12-27',
    seconds: 37,
    page: '/que-pasa-si-no-pago-antel',
    hook: '¿Cuántas facturas podés deber antes del corte?',
    summary:
      'Cuántas facturas impagas bloquean el celular y el teléfono fijo, y cuánto se espera después de pagar.',
    readLabel: 'Qué pasa si no pago Antel',
    from: '2026-12-28',
  },
  {
    videoId: 'xN27GXPj1ys',
    title: 'Título del auto en Uruguay: por qué la libreta no alcanza',
    publishedAt: '2026-12-28',
    seconds: 38,
    page: '/guias/titulo-del-auto-uruguay',
    hook: '¿Te pueden embargar el auto por una deuda de otro?',
    summary:
      'La libreta y el Registro son dos cosas distintas: qué cambia si inscribís la compra y qué pedir antes de pagar.',
    readLabel: 'Cómo se hace el título del auto',
    from: '2026-12-29',
  },
  {
    videoId: 'imCHt5VS-l0',
    title: 'Salir del clearing en Uruguay: ¿se borra la deuda al pagar?',
    publishedAt: '2026-12-30',
    seconds: 33,
    page: '/salir-del-clearing',
    hook: 'Pagaste la deuda. ¿Ya te borraron del clearing?',
    summary:
      'No: queda como cancelada, con un tope de cinco años desde el pago. Y ver tu informe es gratis cada seis meses.',
    readLabel: 'Los pasos para salir del clearing',
    from: '2026-12-31',
  },
  {
    videoId: '6txoXaPAmvg',
    title: 'Salario vacacional: cuándo se cobra y cuánto es',
    publishedAt: '2027-01-01',
    seconds: 29,
    page: '/salario-vacacional-uruguay',
    hook: '¿Te vas de licencia? Esto se cobra antes',
    summary:
      'Por qué te lo pagan antes del primer día libre, cómo se saca y qué pasa si partís la licencia en dos.',
    readLabel: 'Calcular mi salario vacacional',
    from: '2027-01-02',
  },
  {
    videoId: 'MBn85o6LO1Q',
    title: 'Queda un solo feriado pago entre semana en todo 2027',
    publishedAt: '2027-01-01',
    seconds: 33,
    page: '/feriados-2027-uruguay',
    hook: 'Queda un solo feriado pago entre semana en 2027',
    summary: 'Qué día cae cada feriado pago, cuál se salva y los dos feriados que pasan al lunes.',
    readLabel: 'Ver el calendario 2027',
    from: '2027-01-02',
    // «Queda un solo feriado»: el 25 de agosto es ese, y después ya no queda ninguno.
    until: '2027-08-25',
  },
  {
    videoId: 'g1QlXmCcwe4',
    title: 'Dólares o reales para ir a Brasil: qué llevar desde Uruguay',
    publishedAt: '2027-01-05',
    seconds: 34,
    page: '/llevar-dolares-o-reales-a-brasil',
    hook: '¿Dólares o reales para ir a Brasil?',
    summary:
      'Un cambio no siempre sale menos que dos. Qué paga cada camino y por qué hay que mirarlo el mismo día.',
    readLabel: 'Comparar las dos rutas hoy',
    from: '2027-01-06',
    until: '2027-03-31',
  },
  {
    videoId: 'ieQSj4laYPM',
    title: 'Transferí a una cuenta equivocada en Uruguay: qué hacer',
    publishedAt: '2027-01-08',
    seconds: 31,
    page: '/guias/transferencia-a-cuenta-equivocada-uruguay',
    hook: '¿Transferiste a la cuenta equivocada?',
    summary:
      'Quién puede devolverte la plata, qué hace el banco y los tres pasos para pedirla el mismo día.',
    readLabel: 'Qué hacer, paso a paso',
    from: '2027-01-09',
  },
  {
    videoId: 'dPL5f34ZGww',
    title: 'Trabajo para menores en Uruguay: el carné del INAU, paso a paso',
    publishedAt: '2027-01-12',
    seconds: 33,
    page: '/trabajo-para-menores-de-edad-uruguay',
    hook: '¿Cumpliste 15 y querés trabajar?',
    summary:
      'El carné del INAU es gratis, pero hay un orden: primero el trabajo, después el carné y recién ahí empezás.',
    readLabel: 'Trabajo para menores: requisitos',
    from: '2027-01-13',
  },
  {
    videoId: 'oAkgD8_PCa0',
    title: 'Sueldo nominal a líquido en Uruguay: cuánto te queda de $ 50.000',
    publishedAt: '2027-01-15',
    seconds: 36,
    page: '/herramientas/calculadora-sueldo-liquido',
    hook: 'Te ofrecen $ 50.000: ¿cuánto te queda?',
    summary:
      'Quién se lleva cada porción del sueldo nominal, cuándo muerde el IRPF y qué preguntar antes de decir que sí.',
    readLabel: 'Calcular mi sueldo líquido',
    from: '2027-01-16',
  },
  {
    videoId: 'p4InXRbvDeI',
    title: 'Computadoras usadas en Uruguay: cómo saber si el precio vale',
    publishedAt: '2027-01-19',
    seconds: 36,
    page: '/computadoras-usadas-uruguay',
    hook: '¿Esa compu usada vale lo que te piden?',
    summary:
      'Cómo sumar sus siete piezas en la cabeza y qué preguntar antes de pagar una computadora usada.',
    readLabel: 'Computadoras usadas',
    from: '2027-01-20',
  },
  {
    videoId: 'XU6LIcaAfCQ',
    title: 'Préstamo sin recibo de sueldo en Uruguay: si piden plata antes, no',
    publishedAt: '2027-01-22',
    seconds: 39,
    page: '/prestamo-sin-recibo-de-sueldo-uruguay',
    hook: '¿Te piden plata antes de darte el préstamo?',
    summary:
      'Cómo reconocer la señal de estafa, por qué el logo no prueba nada y quién presta sin recibo de sueldo.',
    readLabel: 'Préstamo sin recibo de sueldo',
    from: '2027-01-23',
  },
  {
    videoId: 'PIK2NZflop4',
    title: 'Carné de salud gratis en Uruguay: dónde sacarlo y qué llevar',
    publishedAt: '2027-01-26',
    seconds: 34,
    page: '/carne-de-salud-uruguay',
    hook: '¿El carné de salud, pago o gratis?',
    summary:
      'Dónde es gratis, qué hay que hacer antes para que no te lo cobren y qué llevar el día del carné.',
    readLabel: 'Carné de salud',
    from: '2027-01-27',
  },
  {
    videoId: 'hA37uBZLtRM',
    title: 'Unidad Indexada: por qué debés más pesos aunque pagues la cuota',
    publishedAt: '2027-01-29',
    seconds: 37,
    page: '/herramientas/conversor-unidad-indexada',
    hook: '¿Pagás la cuota y debés más pesos?',
    summary:
      'Por qué una deuda en Unidades Indexadas puede subir en pesos y qué dos números conviene mirar.',
    readLabel: 'Conversor de UI a pesos',
    from: '2027-01-30',
  },
  {
    videoId: 'U6npyoHL35g',
    title: 'Cambio Uruguay: el dólar y tu plata, en claro',
    publishedAt: '2026-12-18',
    seconds: 20,
    page: ABOUT_PAGE,
    hook: 'Cambio Uruguay, en 20 segundos',
    summary:
      'Más de 40 casas de cambio y bancos comparados, y también sueldos, impuestos, jubilaciones, alquileres y precios.',
    readLabel: 'Conocer el sitio',
  },
])

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** ¿Se muestra el día `today` (YYYY-MM-DD)? Un `today` ilegible no esconde nada. */
export function isCurrent(video: Pick<OwnVideo, 'from' | 'until'>, today: string): boolean {
  if (!ISO_DAY.test(today)) return true
  return (!video.from || today >= video.from) && (!video.until || today <= video.until)
}

/** El video vigente de una ruta (sin locale); el más nuevo si hubiera dos. */
export function ownVideoFor(page: string, today: string): OwnVideo | undefined {
  return OWN_VIDEOS.filter(v => v.page === page && isCurrent(v, today)).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  )[0]
}

/** Todos los vigentes, del más nuevo al más viejo, con el del sitio al final. */
export function currentOwnVideos(today: string): OwnVideo[] {
  return OWN_VIDEOS.filter(v => isCurrent(v, today)).sort(
    (a, b) =>
      Number(a.page === ABOUT_PAGE) - Number(b.page === ABOUT_PAGE) ||
      b.publishedAt.localeCompare(a.publishedAt)
  )
}

export function ownVideoUrl(video: Pick<OwnVideo, 'videoId'>): string {
  return `https://www.youtube.com/shorts/${video.videoId}`
}

/** Ver la nota del encabezado: el cuadro vertical va centrado dentro de este 4:3. */
export function ownVideoThumbnail(video: Pick<OwnVideo, 'videoId'>): string {
  return `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`
}

/** «30 s» o «1 min 5 s»: lo que el lector quiere saber antes de apretar play. */
export function ownVideoLength(seconds: number): string {
  const total = Math.max(1, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  if (!minutes) return `${total} s`
  return rest ? `${minutes} min ${rest} s` : `${minutes} min`
}
