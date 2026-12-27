// /tarjetas-sin-recibo-de-sueldo-uruguay — una tarjeta con beneficios (puntos, millas, descuentos)
// para quien NO cobra un sueldo en un banco: independientes y monotributistas, quien cobra del
// exterior, estudiantes, quien trabaja en negro o no tiene ingresos, extranjeros recién llegados y
// rentistas.
//
// La pregunta llega a r/uruguay una y otra vez ("¿hay alguna tarjeta que me den sin recibo?",
// "¿cómo abro cuenta si me paga una empresa de afuera?", "¿la OCA Blue sirve para algo?") y el
// SERP uruguayo son listas de afiliados de 2021. Lo que ordena la respuesta, leído en las páginas de
// cada emisor el 30/11/2026:
//
//   1. Beneficios SIN tarjeta de crédito existen, y en volumen: el catálogo de descuentos que el
//      sitio ya lee (Bankos, `/api/bankos/analysis`) dice, emisor por emisor, en cuántas marcas el
//      descuento vale pagando con DÉBITO. Ese número lo pinta la página en vivo; acá no se escribe.
//   2. La Ley 19.210 no es sólo para asalariados: honorarios (art. 12), otros servicios personales
//      (art. 14) y monotributo (arts. 26-27) tienen derecho a la cuenta básica gratis. La trampa es
//      que esa débito gratis suele quedar FUERA de las promociones (Santander lo escribe).
//   3. Para el crédito, el recibo tiene sustitutos publicados: el certificado de contador (casi
//      todos), el número de RUT o una factura de UTE/OSE/teléfono a tu nombre (OCA), un depósito en
//      garantía (BBVA) y la validación automática sin papeles de Itaú Volar.
//
// PURO (sin Vue ni Nuxt, imports relativos) para que la página y su test compartan una sola fuente.
// Cada fila lleva la URL del emisor de donde sale; lo que el emisor no publica dice "no publicado".
// Ninguna cifra de esta página es una estimación nuestra salvo donde se dice.

import type { BankosAnalysis, BankStats } from './bankosAnalysis'
import { DEBIT_CARDS, rankedCards, type RankedCard } from './debitCards'
import { whileOperating } from './issuerIncidents'

/** Fecha en que se leyeron las páginas de los emisores. */
export const NO_PAYSLIP_CARDS_REVIEWED = '2026-11-30'

// ─────────────────────────────────────────────────────────────────────────────
// Perfiles: quién sos y por dónde te conviene entrar
// ─────────────────────────────────────────────────────────────────────────────

export type ProfileId =
  'independiente' | 'exterior' | 'estudiante' | 'sin-ingresos' | 'extranjero' | 'jubilado'

export interface ProfileStep {
  text: string
  /** Ancla de esta página (`#credito`) o ruta del sitio. */
  to?: string
  linkLabel?: string
}

export interface NoPayslipProfile {
  id: ProfileId
  label: string
  icon: string
  /** Una oración: la respuesta corta para este perfil. */
  summary: string
  steps: readonly ProfileStep[]
}

export const NO_PAYSLIP_PROFILES: readonly NoPayslipProfile[] = Object.freeze([
  {
    id: 'independiente',
    label: 'Facturo (monotributo, unipersonal, profesional)',
    icon: 'mdi-briefcase-outline',
    summary:
      'Tenés el camino más corto: la factura es tu recibo. Con ella tenés derecho a una cuenta gratis y, con un certificado de contador o tu RUT, a casi cualquier tarjeta de crédito.',
    steps: [
      {
        text: 'Cuenta sin costo para cobrar honorarios: BBVA Cuenta Profesionales o Cuenta Fácil (paquete $ 0, Visa débito gratis). La Ley 19.210 te da derecho a una cuenta básica gratis en cualquier banco.',
        to: '#cuenta',
        linkLabel: 'Cuentas sin sueldo',
      },
      {
        text: 'Crédito con puntos: OCA acepta el número de RUT de tu empresa como comprobante; BROU pide certificado de contador y 12 meses de actividad; BBVA, 3 años.',
        to: '#credito',
        linkLabel: 'Tarjetas de crédito sin recibo',
      },
      {
        text: 'Si todavía no facturás, ese es el primer paso: sin factura no hay certificado de ingresos.',
        to: '/facturar-en-monotributo-uruguay',
        linkLabel: 'Cómo facturar en monotributo',
      },
    ],
  },
  {
    id: 'exterior',
    label: 'Cobro del exterior (Upwork, Payoneer, Deel)',
    icon: 'mdi-earth',
    summary:
      'Ningún banco ni OCA publica que acepte un estado de cuenta de Payoneer o Wise como comprobante de ingresos. Lo que sí aceptan es el certificado de un contador, y para eso hay que facturar la exportación del servicio.',
    steps: [
      {
        text: 'Mientras tanto, una prepaga con saldo en dólares y sin recargo en el exterior: OCA Blue (0 %) suma Metros con cada compra.',
        to: '#prepagas',
        linkLabel: 'Prepagas sólo con cédula',
      },
      {
        text: 'Facturando por una unipersonal, el contador certifica tus ingresos y entrás al crédito como cualquier independiente.',
        to: '#credito',
        linkLabel: 'Qué pide cada emisor',
      },
      {
        text: 'Cobrar el giro tiene su propio costo, que no es el de la tarjeta.',
        to: '/cobrar-giro-del-exterior-uruguay',
        linkLabel: 'Cobrar un giro del exterior',
      },
    ],
  },
  {
    id: 'estudiante',
    label: 'Estudio y no tengo ingresos',
    icon: 'mdi-school-outline',
    summary: `Hay tarjetas pensadas para vos: Itaú U25 (crédito sin costo hasta los 26 años), PassCard Like (18 a 29) y, antes de los 18, Prex Teen${whileOperating('midinero', ' o Midinero')} con un adulto.`,
    steps: [
      {
        text: 'Itaú U25: entre 18 y 25 años, estudiante universitario o recibido; la tarjeta de crédito no tiene costo hasta cumplir 26 y suma millas Volar.',
        to: '#credito',
        linkLabel: 'Ver la fila de Itaú U25',
      },
      {
        text: 'Mi BROU (14 a 29 años) abre cuenta sin pedir ingresos.',
        to: '#cuenta',
        linkLabel: 'Cuentas sin sueldo',
      },
      {
        text: 'Una adicional de la tarjeta de un familiar: PassCard y ANDA la dan desde los 15 años y sin vínculo familiar. Los puntos van a la cuenta del titular.',
        to: '#adicional',
        linkLabel: 'Tarjeta adicional',
      },
    ],
  },
  {
    id: 'sin-ingresos',
    label: 'Trabajo en negro o no tengo ingresos fijos',
    icon: 'mdi-account-question-outline',
    summary:
      'Con la cédula sola sacás una prepaga con beneficios, y los descuentos de muchos bancos valen pagando con débito. El crédito llega cuando tengas algo que mostrar, aunque sea una factura de UTE a tu nombre.',
    steps: [
      {
        text: `OCA Blue (gratis, suma Metros)${whileOperating('midinero', ', Prex (gratis) o Midinero', ' o Prex (gratis)')}: sólo con la cédula, sin comprobante de ingresos.`,
        to: '#prepagas',
        linkLabel: 'Prepagas sólo con cédula',
      },
      {
        text: 'OCA acepta como prueba de ingresos una factura de OSE, UTE o teléfono de más de $ 1.000 a tu nombre (pide además ingresos de $ 10.000 líquidos si sos soltero).',
        to: '#credito',
        linkLabel: 'Qué pide OCA',
      },
      {
        text: 'Sin ningún comprobante, la vía es una garantía: BBVA acepta un depósito en garantía y la Líder Plata de Italmundo un pago de activación.',
        to: '#garantia',
        linkLabel: 'Tarjetas con garantía',
      },
    ],
  },
  {
    id: 'extranjero',
    label: 'Soy extranjero y recién llegué',
    icon: 'mdi-passport',
    summary:
      'Con cédula uruguaya (también la de extranjero) entrás a las prepagas el primer día; los bancos varían según la sucursal y el momento.',
    steps: [
      {
        text: `OCA Blue pide ser residente con cédula vigente${whileOperating('midinero', '; Midinero acepta además cédulas de Argentina, Brasil y Paraguay', ' y se saca sin comprobante de ingresos')}.`,
        to: '#prepagas',
        linkLabel: 'Prepagas sólo con cédula',
      },
      {
        text: 'Scotiabank Cuenta Digital no pide recibo: declarás tus ingresos. Itaú abre la caja de ahorro sólo con la cédula.',
        to: '#cuenta',
        linkLabel: 'Cuentas sin sueldo',
      },
      {
        text: 'Para el crédito, OCA pide 6 meses de antigüedad laboral; con menos, una adicional o una garantía.',
        to: '#credito',
        linkLabel: 'Tarjetas de crédito sin recibo',
      },
    ],
  },
  {
    id: 'jubilado',
    label: 'Soy jubilado o pensionista',
    icon: 'mdi-account-clock-outline',
    summary:
      'La pasividad cuenta como el sueldo: tenés la cuenta gratis por ley y el recibo de jubilación sirve de comprobante. BROU no te exige antigüedad.',
    steps: [
      {
        text: 'Crédito: BROU no pide antigüedad mínima a los pasivos; Nativa Cabal acepta el último recibo de jubilación o pensión.',
        to: '#credito',
        linkLabel: 'Tarjetas de crédito',
      },
      {
        text: 'Si además pensás en un préstamo, la página de jubilados lo tiene entero.',
        to: '/prestamos-para-jubilados-uruguay',
        linkLabel: 'Préstamos para jubilados',
      },
    ],
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// Prepagas y billeteras: sólo con cédula
// ─────────────────────────────────────────────────────────────────────────────

export interface NoPayslipPrepaid {
  id: string
  name: string
  /** Id en `DEBIT_CARDS` (ranking de débito), o null si no está rankeada. */
  debitCardId: string | null
  requisitos: string
  costo: string
  /** Lo que devuelve siempre, sin promoción con fecha. */
  beneficioFijo: string
  /** Puntos o similares, o "No tiene". */
  puntos: string
  /** Promociones con fecha y tope, o lo que limita el uso. */
  ojo: string
  sourceLabel: string
  sourceUrl: string
}

export const NO_PAYSLIP_PREPAIDS: readonly NoPayslipPrepaid[] = Object.freeze([
  {
    id: 'oca-blue',
    name: 'OCA Blue',
    debitCardId: 'oca-blue',
    requisitos: 'Mayor de 18, residente, cédula vigente. Sin comprobante de ingresos.',
    costo: 'Gratis: tarjeta y mantenimiento $ 0, reposición gratis hasta la segunda.',
    beneficioFijo:
      '2 puntos de IVA en compras en Uruguay y 0 % de recargo en compras en el exterior.',
    puntos: '1 Metro cada $ 120 (la de crédito OCA, 1 cada $ 60) y 1.000 Metros al abrirla.',
    ojo: 'Compras hasta $ 20.000 y US$ 500 por día. Los pagos de facturas y débitos automáticos no suman Metros.',
    sourceLabel: 'OCA Blue y preguntas frecuentes del Metraje',
    sourceUrl: 'https://metraje.oca.com.uy/site/view-preguntas-frecuentes',
  },
  {
    id: 'prex',
    name: 'Prex',
    debitCardId: 'prex',
    requisitos: 'Cédula. De 12 a 17 años, Prex Teen, que la pide un adulto que ya tiene Prex.',
    costo: 'Solicitud y mantenimiento $ 0; reimpresión $ 170 + IVA; cargas chicas con costo.',
    beneficioFijo:
      '2 puntos de IVA en comercios, facturas y STM, y los 9 puntos de IVA en restaurantes que devuelve en el estado de cuenta.',
    puntos: 'No tiene programa de puntos ni cashback fijo en su página.',
    ojo: 'Promociones con fecha (envío gratis en Disco, Devoto, Geant y Fresh Market desde $ 600 hasta el 31/12/2026). El saldo en pesos puede rendir en su fondo.',
    sourceLabel: 'Prex — beneficios',
    sourceUrl: 'https://www.prexcard.com/beneficios',
  },
  {
    id: 'midinero',
    name: 'Midinero',
    debitCardId: 'midinero',
    requisitos:
      'Cédula de Uruguay, Argentina, Brasil o Paraguay. Desde los 12 años, con el documento de un padre o tutor.',
    costo: 'Primer año gratis; después $ 297 + IVA al año. Reimpresión $ 246 + IVA.',
    beneficioFijo: '2 puntos de IVA en compras en Uruguay.',
    puntos: 'No tiene programa de puntos.',
    ojo: 'Catálogo de descuentos por comercio (Antel Arena, Cabify, Coderhouse…) sin topes publicados en el listado.',
    sourceLabel: 'Midinero — beneficios',
    sourceUrl: 'https://www.midinero.com.uy/beneficios/',
  },
  {
    id: 'mercado-pago',
    name: 'Mercado Pago (prepaga)',
    debitCardId: 'mercado-pago',
    requisitos:
      'Cuenta de Mercado Pago. La edad mínima en Uruguay no está publicada (la que circula es de Argentina).',
    costo: 'Emisión y anualidad gratis.',
    beneficioFijo: '2 puntos de IVA en compras en Uruguay. El saldo en pesos rinde en un fondo.',
    puntos: 'No tiene puntos; Meli+ ($ 199 por mes) suma reintegros de hasta 5 %.',
    ojo: 'Descuentos de 5 % a 15 % con tope de $ 300 a $ 500 por persona, hasta el 31/12/2026, pagando con dinero en cuenta; varios sólo por QR.',
    sourceLabel: 'Mercado Pago — promociones',
    sourceUrl: 'https://www.mercadopago.com.uy/mp/promociones',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// Cuenta bancaria + débito sin sueldo
// ─────────────────────────────────────────────────────────────────────────────

export interface NoPayslipBankAccount {
  /** Id del banco en Bankos (`BANKOS_BANKS`), para cruzar con el conteo de descuentos. */
  bankosId: string
  name: string
  debitCardId: string
  /** La cuenta que sirve sin sueldo y qué piden. */
  cuenta: string
  costo: string
  /** Puntos o millas pagando con débito, o "No". */
  puntosDebito: string
  /** Lo que sólo da el sueldo, o la trampa de la cuenta gratis. */
  ojo: string
  sourceLabel: string
  sourceUrl: string
}

export const NO_PAYSLIP_BANK_ACCOUNTS: readonly NoPayslipBankAccount[] = Object.freeze([
  {
    bankosId: 'santander',
    name: 'Santander',
    debitCardId: 'santander-debito',
    cuenta: 'Cuenta Soy Santander: personas mayores de 18, "no tiene requisito de ingreso mínimo".',
    costo: 'Primer año sin costo; después 120 UI por mes (60 UI para jóvenes o con nómina).',
    puntosDebito: 'Sí: 1 punto cada $ 240 con la Visa Débito Internacional; 1 punto = $ 1.',
    ojo: 'La Cuenta Básica Inclusión es gratis, pero su tarjeta "NO califica para promociones, descuentos o beneficios". El sueldo baja el costo a 60 UI y suma 50 puntos por mes.',
    sourceLabel: 'Santander — Manual de Tarifas (30/11/2026)',
    sourceUrl:
      'https://www.santander.com.uy/sites/default/files/manual-de-tarifas/Manual_de_Tarifas_20261130.pdf',
  },
  {
    bankosId: 'bbva',
    name: 'BBVA',
    debitCardId: 'bbva-debito',
    cuenta:
      'Cuenta Fácil (sueldos, honorarios, servicios personales, alquileres) o Cuenta Profesionales (certificado de contador o declaración jurada de renta).',
    costo: 'Paquete $ 0 y Visa Débito gratis en las dos.',
    puntosDebito: 'No: los Puntos BBVA son sólo de las tarjetas de crédito.',
    ojo: 'Con sueldo u honorarios acreditados, la tarjeta de crédito sale sin costo el primer año y con 50 % de bonificación después.',
    sourceLabel: 'BBVA — cartilla de la Cuenta Fácil (1/10/2026)',
    sourceUrl:
      'https://www.bbva.com.uy/content/dam/public-web/uruguay/documents/cartilla-contractual-de-producto/Cartilla-CA-CC-Cuenta-FACIL.pdf',
  },
  {
    bankosId: 'scotiabank',
    name: 'Scotiabank',
    debitCardId: 'scotiabank-debito',
    cuenta:
      'Cuenta Digital: "¿Es necesario que presente mi recibo de sueldo? No": declarás ingresos líquidos desde $ 20.000.',
    costo: 'Sin costo fijo; UI 13 si el saldo promedio baja de $ 5.000.',
    puntosDebito: 'No publicado para la Cuenta Digital.',
    ojo: 'El Paquete Digital dice "sin descuento para tarjetas de débito"; el 15 % con débito es del Paquete Plus (ingresos desde $ 50.000). Los paquetes sueldo suman más.',
    sourceLabel: 'Scotiabank — Cuenta Digital',
    sourceUrl: 'https://www.scotiabank.com.uy/Personas/Cuentas/Productos/cuenta-digital',
  },
  {
    bankosId: 'brou',
    name: 'BROU',
    debitCardId: 'brou-debito',
    cuenta:
      'Cuenta Ahorro digital desde la app eBROU, sin pedir ingresos. Mi BROU, de 14 a 29 años, tampoco.',
    costo:
      'UI 30 por mes, salvo saldo promedio mayor a $ 40.600 o US$ 1.000. La Recompensa Débito cuesta 20 UI por mes.',
    puntosDebito: 'Sí, con la Recompensa Mastercard Débito: 1 punto cada $ 300; 1 punto = $ 1.',
    ojo: 'La débito Mastercard gratis de la cuenta sueldo queda fuera de la promoción de gastronomía; la Recompensa Débito entra (10 %, tope $ 2.000, hasta el 28/2/2027).',
    sourceLabel: 'BROU — Recompensa Mastercard Débito',
    sourceUrl:
      'https://www.brou.com.uy/personas/tarjetas/debito-mastercard/brou-recompensa-mastercard-debito',
  },
  {
    bankosId: 'itau',
    name: 'Itaú',
    debitCardId: 'itau-debito',
    cuenta:
      'Caja de ahorro 100 % digital: "Solo necesitás tener a mano la cédula de identidad vigente".',
    costo:
      'La caja de ahorro en pesos no cobra por saldo bajo; los paquetes piden ingresos (Light, $ 40.000 líquidos, UI 91 por mes).',
    puntosDebito: 'Sí, con la débito Volar: 1 milla cada US$ 2 o su equivalente en pesos.',
    ojo: 'Casi todos sus descuentos son sólo con crédito. Con sueldo de una empresa con convenio el paquete es gratis; sin convenio, 50 % menos.',
    sourceLabel: 'Itaú — caja de ahorro',
    sourceUrl: 'https://www.itau.com.uy/inst/paratiCajaDeAhorro.html',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// Ley 19.210: quién tiene derecho a la cuenta básica gratis
// ─────────────────────────────────────────────────────────────────────────────

export interface LawPoint {
  id: string
  text: string
  sourceLabel: string
  sourceUrl: string
}

export const LAW_19210_POINTS: readonly LawPoint[] = Object.freeze([
  {
    id: 'quien',
    text: 'No es sólo para asalariados: tienen derecho quienes cobran honorarios profesionales (art. 12), otros servicios personales fuera de la relación de dependencia (art. 14) y quienes están en Monotributo o son pequeña empresa (arts. 26 y 27).',
    sourceLabel: 'IMPO — Ley 19.210, art. 24',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19210-2014/24',
  },
  {
    id: 'gratis',
    text: 'Gratis quiere decir sin costo de apertura, mantenimiento ni cierre y sin saldo mínimo, con la tarjeta de débito, cinco extracciones y ocho transferencias por mes.',
    sourceLabel: 'IMPO — Ley 19.210, art. 25',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19210-2014/25',
  },
  {
    id: 'promos',
    text: 'El decreto dice que las promociones ofrecidas a un grupo "deberán estar disponibles para todos los trabajadores, pasivos y beneficiarios", sin exigir ingresos ni saldos mínimos. Aun así, Santander excluye de sus promociones la tarjeta de la cuenta básica.',
    sourceLabel: 'IMPO — Decreto 263/015, art. 15',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos/263-2015/15',
  },
  {
    id: 'fuera',
    text: 'Quien no recibe ningún pago de esos (sin trabajo, o que sólo cobra alquileres) no tiene un derecho general a la cuenta gratis: para esa persona están las prepagas y las cuentas comerciales.',
    sourceLabel: 'IMPO — Ley 19.210, art. 26',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19210-2014/26',
  },
  {
    id: 'iva',
    text: 'La rebaja de 2 puntos de IVA pagando con débito o dinero electrónico es para cualquier consumidor final: no depende del sueldo ni del banco.',
    sourceLabel: 'DGI — reducción de IVA con medios electrónicos',
    sourceUrl:
      'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/reduccion-iva-para-adquisiciones-se-abonen-traves-medios-electronicos-0',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// Crédito sin recibo de sueldo
// ─────────────────────────────────────────────────────────────────────────────

/** Qué pone el emisor en lugar del recibo, de menos a más exigente. */
export type CreditRoute =
  'sin-papeles' | 'comprobante-simple' | 'certificado' | 'garantia' | 'no-publicado'

export const CREDIT_ROUTE_LABELS: Readonly<Record<CreditRoute, string>> = Object.freeze({
  'sin-papeles': 'Sin papeles (validación online)',
  'comprobante-simple': 'RUT o factura a tu nombre',
  certificado: 'Certificado de contador',
  garantia: 'Garantía o depósito',
  'no-publicado': 'No publicado',
})

export interface NoPayslipCredit {
  id: string
  name: string
  route: CreditRoute
  /** Lo que el emisor acepta en lugar del recibo, citado o parafraseado de su página. */
  acepta: string
  /** Ingreso mínimo, antigüedad o edad. */
  minimos: string
  costo: string
  puntos: string
  /** Id en `CARD_REWARDS` (ranking de crédito), o null. */
  programId: string | null
  sourceLabel: string
  sourceUrl: string
}

export const NO_PAYSLIP_CREDITS: readonly NoPayslipCredit[] = Object.freeze([
  {
    id: 'itau-volar',
    name: 'Itaú Volar (Regional, Internacional, Oro)',
    route: 'sin-papeles',
    acepta:
      '"Nuestro sistema validará automáticamente tu tarjeta sin que tengas que presentar documentación ni recibos de sueldo." Lo que mira es tu historia en el BCU: sin historia, puede rechazarte.',
    minimos: 'Las Platinum e Infinite sí piden certificado de ingresos.',
    costo: 'Primer año sin costo; después según el tarifario (en UI).',
    puntos: '1 milla Itaú por dólar.',
    programId: 'itau-volar',
    sourceLabel: 'Itaú — tarjetas',
    sourceUrl: 'https://www.itau.com.uy/inst/tarjetas.html',
  },
  {
    id: 'itau-u25',
    name: 'Itaú U25',
    route: 'sin-papeles',
    acepta:
      'Ser estudiante universitario, recibido o jugador de la Liga Universitaria; no menciona ingresos, pero queda sujeta a las políticas del banco.',
    minimos: 'Entre 18 y 25 años.',
    costo: 'La tarjeta de crédito no tiene costo hasta cumplir 26 años.',
    puntos: 'Millas Volar.',
    programId: 'itau-volar',
    sourceLabel: 'Itaú — Cuenta U25',
    sourceUrl: 'https://www.itau.com.uy/inst/cuentaU25.html',
  },
  {
    id: 'oca',
    name: 'OCA (Mastercard y Visa)',
    route: 'comprobante-simple',
    acepta:
      '"Certificado de ingresos por contador o número de RUT de tu empresa", o "una factura de OSE, UTE o compañías telefónicas (Antel, Claro o Movistar) que supere los $1.000 y de la que seas titular".',
    minimos: '$ 10.000 líquidos (soltero) o $ 15.000 (casado) y 6 meses de antigüedad laboral.',
    costo: 'Primer año gratis; después, costo trimestral.',
    puntos: 'Metros, sin vencimiento: 1 cada $ 60.',
    programId: 'oca-oca-blue',
    sourceLabel: 'OCA — seguimiento de solicitud',
    sourceUrl: 'https://oca.uy/tarjeta-de-credito/seguimiento-de-solicitud.html',
  },
  {
    id: 'brou',
    name: 'BROU (Visa y Recompensa)',
    route: 'certificado',
    acepta:
      '"Certificación de ingresos líquidos mensuales promedio del último año expedida por Contador Público", para independientes y rentistas.',
    minimos:
      '$ 15.000 líquidos y 12 meses seguidos de actividad; a los pasivos no les exige antigüedad.',
    costo: 'Se exonera el 50 % o el 100 % según el consumo promedio.',
    puntos: 'Recompensa: 1 punto cada $ 100; 1 punto = $ 1, a la cuenta.',
    programId: 'brou-recompensa',
    sourceLabel: 'BROU — requisitos Visa',
    sourceUrl: 'https://www.brou.com.uy/personas/tarjetas/visa/productos',
  },
  {
    id: 'bbva',
    name: 'BBVA',
    route: 'garantia',
    acepta:
      'Certificado de contador (o de escribano, si son alquileres), el estado de cuenta de otra tarjeta de crédito bancaria o un "depósito en garantía".',
    minimos: '$ 10.000 líquidos; 3 años de actividad para independientes, 1 para profesionales.',
    costo: '743 UI por año después del primero (la mitad con sueldo u honorarios en BBVA).',
    puntos: 'Puntos BBVA: 1 cada $ 100; 1 punto = $ 1.',
    programId: 'bbva-puntos-bbva',
    sourceLabel: 'BBVA — Mastercard Internacional',
    sourceUrl:
      'https://www.bbva.com.uy/personas/productos/tarjetas/tarjeta-de-credito/tarjetas-mastercard-/mastercard-internacional.html',
  },
  {
    id: 'passcard',
    name: 'PassCard (Clásica y Like)',
    route: 'certificado',
    acepta: '"Documentación que demuestre tus ingresos (certificación contable, notarial, etc.)".',
    minimos:
      '18 a 80 años, trabajador activo, más de $ 10.000 líquidos. La Like es para estudiantes de 18 a 29.',
    costo: 'Gratis el primer año; después según el grupo de afinidad.',
    puntos: 'Puntos Pass: 1 cada $ 100; 1 punto = $ 1 en su tienda.',
    programId: 'passcard-puntos-pass',
    sourceLabel: 'PassCard — preguntas frecuentes',
    sourceUrl: 'https://www.passcard.com.uy/tarjeta/preguntas-frecuentes',
  },
  {
    id: 'nativa',
    name: 'Nativa Cabal',
    route: 'certificado',
    acepta:
      '"Independiente: Constancia de ingresos certificada por Contador Público"; jubilados, el último recibo de jubilación o pensión.',
    minimos: '21 a 78 años y 1 año de antigüedad laboral.',
    costo: 'No publicado.',
    puntos: 'Descuentos; puntos no publicados.',
    programId: null,
    sourceLabel: 'Nativa Cabal — tarjeta',
    sourceUrl: 'https://www.nativacabal.com.uy/tarjeta/',
  },
  {
    id: 'pronto',
    name: 'Pronto+ Visa',
    route: 'no-publicado',
    acepta:
      'El "sólo con tu cédula" de Pronto! es de los préstamos; para la tarjeta dice "sujeto a aprobación crediticia", sin listar requisitos.',
    minimos: 'No publicado.',
    costo: '$ 1.440 + IVA por año en la mayoría de las carteras (hasta $ 5.664 + IVA).',
    puntos: '1 punto cada $ 30 y 1.000 de bienvenida.',
    programId: 'pronto-visa',
    sourceLabel: 'Pronto! — solicitá tu tarjeta',
    sourceUrl: 'https://www.pronto.com.uy/solicita-tu-tarjeta/',
  },
  {
    id: 'creditel',
    name: 'Creditel Mastercard',
    route: 'no-publicado',
    acepta:
      'No publica los requisitos de la tarjeta; para sus préstamos, sin recibo acepta "tres comprobantes de ingresos".',
    minimos: 'No publicado.',
    costo: 'No publicado; adicionales sin costo.',
    puntos: '1 Credipunto cada $ 25.',
    programId: 'creditel-credipuntos',
    sourceLabel: 'Creditel — tarjeta',
    sourceUrl: 'https://www.creditel.com.uy/tarjeta',
  },
  {
    id: 'italmundo-plata',
    name: 'Líder Plata (Italmundo)',
    route: 'garantia',
    acepta:
      'Un "pago de activación" que "funciona como garantía"; está pensada para quien "no tiene historial crediticio o tuvo atrasos". El monto no se publica.',
    minimos: 'No publicado. El límite sube cada 6 meses si pagás en fecha.',
    costo: 'No publicado.',
    puntos: '15 % en supermercados; sin puntos publicados.',
    programId: null,
    sourceLabel: 'Italmundo — tarjetas',
    sourceUrl: 'https://italmundo.com.uy/tarjetas/',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// Adicional de un familiar
// ─────────────────────────────────────────────────────────────────────────────

export const ADDITIONAL_CARD_POINTS: readonly LawPoint[] = Object.freeze([
  {
    id: 'passcard',
    text: 'PassCard: adicionales "a partir de los 15 años", sin vínculo familiar y gratis de por vida.',
    sourceLabel: 'PassCard — preguntas frecuentes',
    sourceUrl: 'https://www.passcard.com.uy/tarjeta/preguntas-frecuentes',
  },
  {
    id: 'anda',
    text: 'ANDA: adicionales para mayores de 15 años, "aún sin vínculo familiar directo", y la ANDA VISA no tiene costo anual.',
    sourceLabel: 'ANDA — tarjeta de crédito',
    sourceUrl: 'https://anda.com.uy/tarjeta-de-credito/',
  },
  {
    id: 'itau',
    text: 'Itaú: la primera adicional es sin cargo, y lo que gasta suma millas en la cuenta del titular.',
    sourceLabel: 'Itaú — tarjetas',
    sourceUrl: 'https://www.itau.com.uy/inst/tarjetas.html',
  },
  {
    id: 'oca',
    text: 'OCA: los Metros de las adicionales se acumulan en la cuenta del titular, que es el dueño de todos los derechos sobre ellos.',
    sourceLabel: 'OCA — términos del Metraje',
    sourceUrl: 'https://www.oca.com.uy/download/TerminosycondicionesdeMetrajedeOCA205.pdf',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// Descuentos que valen con débito: el conteo vivo del catálogo de Bankos
// ─────────────────────────────────────────────────────────────────────────────

/** Qué tarjeta hace falta para el débito de cada emisor del catálogo. */
const DEBIT_ACCESS: Readonly<Record<string, string>> = Object.freeze({
  santander: 'Cuenta bancaria',
  oca: 'Sólo cédula (OCA Blue)',
  scotiabank: 'Cuenta bancaria',
  bbva: 'Cuenta bancaria',
  brou: 'Cuenta bancaria',
  itau: 'Cuenta bancaria',
  clubelpais: 'Suscripción a El País',
  mercadopago: 'Sólo cédula',
  prex: 'Sólo cédula',
  anda: 'Sólo crédito',
})

export interface DebitDiscountRow {
  bankId: string
  name: string
  color: string
  /** Marcas con descuento de ese emisor. */
  brands: number
  /** Marcas donde el descuento vale también pagando con débito. */
  debit: number
  /** debit / brands, 0–1. */
  share: number
  /** Qué se necesita para tener ese débito sin sueldo. */
  access: string
}

/**
 * Las filas de "¿cuántos descuentos valen con débito?", del catálogo vivo de Bankos. Ordena por
 * cantidad de marcas con débito (lo que le sirve a quien no tiene crédito), no por el total.
 * Un emisor sin marcas se descarta; uno con marcas y cero débito se muestra (ANDA es sólo crédito).
 */
export function debitDiscountRows(
  analysis: Pick<BankosAnalysis, 'banks'> | null | undefined
): DebitDiscountRow[] {
  const banks: BankStats[] = analysis?.banks ?? []
  return banks
    .filter(b => Number.isFinite(b.brands) && b.brands > 0)
    .map(b => ({
      bankId: b.bankId,
      name: b.name,
      color: b.color,
      brands: b.brands,
      debit: Math.max(0, Math.min(b.debit, b.brands)),
      share: b.brands > 0 ? Math.max(0, Math.min(b.debit, b.brands)) / b.brands : 0,
      access: DEBIT_ACCESS[b.bankId] ?? 'Cuenta bancaria',
    }))
    .sort((a, b) => b.debit - a.debit || b.share - a.share || a.name.localeCompare(b.name))
}

/**
 * El emisor con más marcas con descuento pagando con débito. No se suman emisores: el análisis no
 * trae cuántas marcas comparten, y una suma contaría dos veces la misma heladería.
 */
export function bestDebitIssuer(rows: readonly DebitDiscountRow[]): DebitDiscountRow | null {
  return rows.length ? rows[0]! : null
}

// ─────────────────────────────────────────────────────────────────────────────
// El top de débito, con lo que hace falta para sacarla sin sueldo
// ─────────────────────────────────────────────────────────────────────────────

/** Para cada tarjeta del ranking de débito: qué te piden si no cobrás sueldo. */
export const DEBIT_NO_PAYSLIP_ACCESS: Readonly<Record<string, string>> = Object.freeze({
  prex: 'Sólo cédula',
  'oca-blue': 'Sólo cédula (mayor de 18, residente)',
  midinero: 'Sólo cédula (desde 12 años con un adulto)',
  'mercado-pago': 'Cuenta de Mercado Pago',
  'itau-debito': 'Caja de ahorro digital con la cédula',
  'bbva-debito': 'Cuenta Fácil o Profesionales, sin costo',
  'santander-debito': 'Cuenta Soy Santander, sin ingreso mínimo',
  'scotiabank-debito': 'Cuenta Digital: declarás tus ingresos',
  'brou-debito': 'Cuenta Ahorro desde la app eBROU',
})

export interface DebitTopRow extends RankedCard {
  access: string
}

/** Las primeras `n` del ranking de débito (el mismo `rankedCards()` que esa página pinta). */
export function debitTop(n = 5): DebitTopRow[] {
  return rankedCards(DEBIT_CARDS)
    .slice(0, Math.max(0, n))
    .map(c => ({ ...c, access: DEBIT_NO_PAYSLIP_ACCESS[c.id] ?? 'Consultá al emisor' }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Mitos
// ─────────────────────────────────────────────────────────────────────────────

export const NO_PAYSLIP_MYTHS: readonly { myth: string; fact: string }[] = Object.freeze([
  {
    myth: '"Sin tarjeta de crédito no tenés descuentos."',
    fact: 'Santander y OCA dan con débito casi todos sus descuentos del catálogo; lo que cambia de banco a banco es esa proporción, no la existencia del beneficio.',
  },
  {
    myth: '"La cuenta gratis es sólo para quien cobra sueldo."',
    fact: 'La Ley 19.210 incluye honorarios, servicios personales y monotributo. Pedila en el banco que elijas.',
  },
  {
    myth: '"Las prepagas devuelven 4 puntos de IVA."',
    fact: 'Hoy son 2 puntos en compras en Uruguay (la DGI lo dice así); los 9 puntos son sólo en restaurantes y valen también con crédito.',
  },
  {
    myth: '"La OCA Blue no da Metros."',
    fact: 'Da 1 Metro cada $ 120, la mitad del ritmo de la tarjeta de crédito OCA, y 1.000 al abrirla.',
  },
  {
    myth: '"Pronto te da la tarjeta sólo con la cédula."',
    fact: 'El "sólo con tu cédula" de su página es de los préstamos; la tarjeta queda sujeta a aprobación crediticia.',
  },
  {
    myth: '"Hay que endeudarse para armar historial."',
    fact: 'En Uruguay no hay un puntaje como el estadounidense: cuentan la categoría del BCU, el clearing y lo que puedas certificar de ingresos.',
  },
])

// ─────────────────────────────────────────────────────────────────────────────
// FAQ
// ─────────────────────────────────────────────────────────────────────────────

export interface NoPayslipFaqItem {
  id: string
  question: string
  answer: string
  link?: { label: string; to: string }
}

export interface NoPayslipFaqContext {
  /** El emisor con más marcas con descuento pagando con débito, del catálogo vivo. */
  bestDebit: DebitDiscountRow | null
  /** Nombre de la primera del ranking de débito. */
  topDebitName: string
}

const intEs = (n: number): string => Math.round(n).toLocaleString('es-UY')

export function buildNoPayslipCardsFaq(ctx: NoPayslipFaqContext): NoPayslipFaqItem[] {
  const debitSentence = ctx.bestDebit
    ? `Hoy, en el catálogo de descuentos que lee el sitio, ${ctx.bestDebit.name} da descuento pagando con débito en ${intEs(ctx.bestDebit.debit)} marcas de ${intEs(ctx.bestDebit.brands)}.`
    : 'Santander y OCA dan con débito casi todos sus descuentos; Itaú, casi ninguno.'
  return [
    {
      id: 'credito-sin-recibo',
      question: '¿Puedo sacar una tarjeta de crédito sin recibo de sueldo?',
      answer:
        'Sí. Itaú Volar (Regional, Internacional y Oro) se pide online y el sistema la valida sin documentos; OCA acepta un certificado de contador, el número de RUT de tu empresa o una factura de UTE, OSE o teléfono de más de $ 1.000 a tu nombre; BROU, BBVA, PassCard y Nativa Cabal aceptan un certificado de ingresos de contador, y BBVA también un depósito en garantía.',
      link: { label: 'Ver qué pide cada emisor', to: '#credito' },
    },
    {
      id: 'beneficios-solo-cedula',
      question: '¿Qué tarjeta con beneficios saco sólo con la cédula?',
      answer: `OCA Blue es gratis y suma 1 Metro cada $ 120; Prex es gratis y devuelve los puntos de IVA, incluidos los 9 de restaurantes; ${whileOperating('midinero', 'Midinero tiene un catálogo de descuentos y ')}Mercado Pago tiene descuentos con tope de $ 300 a $ 500. Ninguna pide comprobante de ingresos.`,
      link: { label: 'Comparar las prepagas', to: '#prepagas' },
    },
    {
      id: 'descuentos-debito',
      question: '¿Los descuentos de los bancos valen con tarjeta de débito?',
      answer: `Depende del banco. ${debitSentence} La tarjeta gratis de una cuenta básica puede quedar afuera: Santander escribe que la suya no califica para promociones.`,
      link: { label: 'Ver el conteo por banco', to: '#descuentos-debito' },
    },
    {
      id: 'cuenta-gratis-independiente',
      question: 'Soy monotributista o cobro honorarios: ¿tengo derecho a una cuenta gratis?',
      answer:
        'Sí. La Ley 19.210 obliga a los bancos a dar la cuenta básica gratis a quien cobra honorarios (art. 12) u otros servicios personales (art. 14) y a quienes están en Monotributo (art. 26), con tarjeta de débito, cinco extracciones y ocho transferencias por mes sin costo.',
      link: { label: 'Qué cubre la ley', to: '#ley' },
    },
    {
      id: 'ingresos-exterior',
      question: 'Cobro del exterior por Payoneer o Wise: ¿me sirve como comprobante?',
      answer:
        'Ningún banco ni OCA publica que acepte el estado de cuenta de una plataforma extranjera. Lo que aceptan es un certificado de ingresos firmado por contador, y para eso conviene facturar la exportación del servicio por una unipersonal o el monotributo.',
      link: { label: 'Cobrar un giro del exterior', to: '/cobrar-giro-del-exterior-uruguay' },
    },
    {
      id: 'iva-debito',
      question: '¿La rebaja de IVA con débito es sólo para quien cobra sueldo?',
      answer:
        'No. Los 2 puntos de IVA pagando con débito o con una prepaga son para cualquier consumidor final en compras en Uruguay, cobre sueldo o no y sea del banco que sea.',
    },
    {
      id: 'adicional',
      question: '¿Puedo usar una tarjeta adicional si no tengo ingresos?',
      answer:
        'Sí. A la adicional no se le piden ingresos: PassCard y ANDA la dan desde los 15 años y sin vínculo familiar. Los puntos y millas de lo que gastes van a la cuenta del titular, y la deuda también es del titular.',
      link: { label: 'Tarjeta adicional', to: '#adicional' },
    },
    {
      id: 'mejor-debito',
      question: '¿Cuál es la mejor tarjeta de débito si no cobro sueldo?',
      answer: `Para comprar en dólares, la primera del ranking de débito es ${ctx.topDebitName}, y la mayoría de las primeras se sacan sin recibo. Para descuentos en Uruguay, mirá cuántas marcas da cada banco con débito antes de abrir la cuenta.`,
      link: { label: 'Ranking de tarjetas de débito', to: '/tarjetas-de-debito-uruguay' },
    },
  ]
}
