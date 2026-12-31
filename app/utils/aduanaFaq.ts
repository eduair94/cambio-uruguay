// Central customs/import FAQ mined from recurring r/uruguay questions.
//
// Reddit is used only to discover the questions. Every answer below is grounded in a primary
// norm, an official procedure, or an explicitly labelled absence/ambiguity. This file is pure data
// so search, the page and tests share one source of truth.

export const ADUANA_FAQ_LAST_REVIEWED = '2026-07-26'

/**
 * Postal-operator block (TFSPU + the URSEC registry) checked against the norm on its own date.
 * Deliberately NOT folded into ADUANA_FAQ_LAST_REVIEWED: that constant claims the whole catalogue
 * was re-read, and bumping it for a partial pass would silently backdate every other answer's
 * review to a day nobody looked at it.
 */
export const ADUANA_FAQ_POSTAL_VERIFIED_AT = '2026-08-10'

/**
 * Same rule as the postal stamp above, for the 2026-08-10 pass that filled four holes the Reddit
 * sweep surfaced: `franquicias-usadas-que-no-hice`, `mercado-libre-internacional`,
 * `devolver-lo-importado-reembolso` and `libros-cd-dvd-iva`. Its own constant, again, so a partial
 * pass never backdates the review of the other 90+ answers to a day nobody re-read them.
 */
export const ADUANA_FAQ_IDENTIDAD_Y_TRIBUTOS_VERIFIED_AT = '2026-08-10'

/**
 * Same rule again, for the 2026-08-12 pass on what the OPERATOR charges on top of the tribute:
 * `cargo-gestion-correo`, `minimo-por-envio-paquetes-partidos` and `declare-y-quedo-retenido`,
 * read off Correo's own tariff page (actualizada 01/04/2026). It answers the recurring "declaré
 * US$ 19 y me piden US$ 26": el mínimo de US$ 20 + US$ 5 de gestión tardía + 5% del tributo.
 */
export const ADUANA_FAQ_CARGOS_OPERADOR_VERIFIED_AT = '2026-08-12'

/**
 * Same rule again, for the 2026-08-15 pass that realigned this catalogue with the primary-source
 * fact sheet behind the import calculator. Five claims were wrong and are corrected here: the
 * US$ 20 floor presented as exclusive to the 60% (it is also the IVA floor of a postal shipment,
 * Título 10 art. 13 lit. B + Ley 20.446 art. 660), exonerated merchandise treated as taxed (books
 * are exonerated from EVERY national tribute, Título 10 art. 41 + Ley 15.913 art. 8 lit. C), books
 * counted against the 3-shipment quota (RG DNA 11/2026 num. 26 exempts BOTH limits), and two
 * procedure descriptions that sent a persona física to trámites that do not exist for her (MGAP
 * prohibits, it does not certify; the MSP does not authorise health products for particulares).
 */
export const ADUANA_FAQ_HECHOS_IMPORTACION_VERIFIED_AT = '2026-08-15'

/**
 * Same rule again, for the 2026-10-19 pass that brought seven answers up to the rules in force that
 * month: the seller registry after RG DNA 26/2026 (`vendedor-registrado`,
 * `registrar-vendedor-extranjero`, `origen-estados-unidos`, `tiendamia`), the MSP rule cited to the MSP's own
 * page instead of art. 19 of Decreto 18/020, which is the medicines regulation and only grounds the
 * exception (`medicamentos-suplementos`), and what art. 27 of Decreto 96/990 really taxes — make-up,
 * false lashes and nails, make-up brushes and razors included (`cosmeticos-perfume`,
 * `lentes-afeitadoras-higiene`).
 */
export const ADUANA_FAQ_REGLAS_OCTUBRE_VERIFIED_AT = '2026-10-19'

// Revisión parcial de las respuestas sobre el registro del emisor, no de toda la FAQ.
export const ADUANA_FAQ_REGISTRO_EMISOR_VERIFIED_AT = '2026-11-30'

export type AduanaFaqCategoryId =
  | 'antes-de-comprar'
  | 'franquicia-impuestos'
  | 'correo-courier-plataformas'
  | 'productos-permisos'
  | 'retenidos-reclamos'
  | 'viajeros-mudanzas'
  | 'importacion-comercial'

export type AduanaFaqBasis = 'norma' | 'procedimiento' | 'zona-gris'

export interface AduanaFaqSource {
  label: string
  authority: string
  url: string
  kind: 'norma' | 'fuente-oficial' | 'operador'
}

export interface AduanaFaqRelated {
  label: string
  to: string
}

export interface AduanaFaq {
  id: string
  question: string
  shortAnswer: string
  answer: string
  category: AduanaFaqCategoryId
  sourceIds: readonly string[]
  basis: AduanaFaqBasis
  tags: readonly string[]
  related?: AduanaFaqRelated
}

export const ADUANA_FAQ_CATEGORIES: ReadonlyArray<{
  id: AduanaFaqCategoryId
  label: string
  description: string
  icon: string
}> = Object.freeze([
  {
    id: 'antes-de-comprar',
    label: 'Antes de comprar',
    description: 'Documento, titularidad, registros y uso personal.',
    icon: 'mdi-cart-check',
  },
  {
    id: 'franquicia-impuestos',
    label: 'Franquicia, montos e impuestos',
    description: 'US$ 800, tres envíos, IVA, 60% y valor de factura.',
    icon: 'mdi-receipt-text-check-outline',
  },
  {
    id: 'correo-courier-plataformas',
    label: 'Correo, courier y plataformas',
    description: 'Quién declara y qué cambia con Amazon, Temu, AliExpress o Tiendamia.',
    icon: 'mdi-truck-fast-outline',
  },
  {
    id: 'productos-permisos',
    label: 'Productos y permisos',
    description: 'MSP, MGAP, URSEC, IMESI y restricciones de transporte.',
    icon: 'mdi-shield-search',
  },
  {
    id: 'retenidos-reclamos',
    label: 'Retenidos, demoras y reclamos',
    description: 'Cómo liberar, plazos, documentación, daños y cobros.',
    icon: 'mdi-package-variant-remove',
  },
  {
    id: 'viajeros-mudanzas',
    label: 'Viajeros, extranjeros y mudanzas',
    description: 'Equipaje, residencia, efectos usados y retorno al país.',
    icon: 'mdi-bag-suitcase-outline',
  },
  {
    id: 'importacion-comercial',
    label: 'Importación comercial y DUA',
    description: 'Reventa, cantidades, despachante, RUT y régimen general.',
    icon: 'mdi-domain',
  },
])

export const ADUANA_FAQ_SOURCES: Readonly<Record<string, AduanaFaqSource>> = Object.freeze({
  'ley-20446-627': {
    label: 'Ley 20.446, art. 627 — régimen postal, 60% y mínimo',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20446-2025/627',
    kind: 'norma',
  },
  'ley-20446-628': {
    label: 'Ley 20.446, art. 628 — acuerdos comerciales y obsequios familiares',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20446-2025/628',
    kind: 'norma',
  },
  'ley-20446-631': {
    label: 'Ley 20.446, art. 631 — abandono no infraccional',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20446-2025/631',
    kind: 'norma',
  },
  'ley-20446-632': {
    label: 'Ley 20.446, art. 632 — declaración inexacta y sanciones',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20446-2025/632',
    kind: 'norma',
  },
  'ley-20446-633': {
    label: 'Ley 20.446, art. 633 — IMESI y mercadería restringida',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20446-2025/633',
    kind: 'norma',
  },
  'decreto-50-026': {
    label: 'Decreto 50/026 — régimen vigente desde mayo de 2026',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/50-2026',
    kind: 'norma',
  },
  'dna-prestacion-unica': {
    label:
      'DNA — Régimen tributario con prestación única (60%): personas jurídicas o físicas, pago a través del operador postal (art. 8 Dec. 50/026)',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28222/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'decreto-220-998': {
    label:
      'Decreto 220/998 — reglamentación del IVA: art. 132 (monotributo paga como no contribuyente al importar) y art. 116 lit. c (sin anticipo)',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/220-1998',
    kind: 'norma',
  },
  'ursec-importacion': {
    label:
      'gub.uy / URSEC — certificado para habilitar el ingreso al país de equipos radioeléctricos bajo el régimen de franquicia (Persona Física): excepción para dispositivos que operen únicamente con Wifi4/5/6 y/o Bluetooth',
    authority: 'URSEC',
    url: 'https://www.gub.uy/tramites/certificado-para-habilitar-ingreso-al-pais-equipos-radioelectricos-bajo-regimen-franquicia-persona-fisica',
    kind: 'fuente-oficial',
  },
  'ursea-productos': {
    label:
      'URSEA — Reglamento de Seguridad de Productos Eléctricos de Baja Tensión: alcance y listado de los Anexos II, V y VI que requieren autorización previa',
    authority: 'URSEA',
    url: 'https://www.gub.uy/unidad-reguladora-servicios-energia-agua/productos-electricos',
    kind: 'fuente-oficial',
  },
  'gripper-baterias': {
    label: 'Gripper — no se transportan baterías de litio sueltas, sin el dispositivo',
    authority: 'Gripper',
    url: 'https://soporte.gripper.com.uy/articulos/envios-con-restricciones/64/puedo-enviar-baterias',
    kind: 'operador',
  },
  tifa: {
    label: 'Ley 18.761, art. 7 — acuerdo TIFA con Estados Unidos',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes-internacional/18761-2011',
    kind: 'norma',
  },
  'dna-franquicia': {
    label: 'Régimen de Franquicia vigente y empresas registradas',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28221/15/innova.front/regimen-de-franquicia-vigente-desde-1%C2%BA-de-mayo-de-2026.html',
    kind: 'fuente-oficial',
  },
  'mef-faq': {
    label: 'Guía oficial de preguntas frecuentes del nuevo régimen',
    authority: 'Ministerio de Economía y Finanzas',
    url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/guia-preguntas-frecuentes-sobre-regimen-envios-postales-franquicias',
    kind: 'fuente-oficial',
  },
  'rg-dna-09-2026': {
    label: 'RG DNA 09/2026 — registro de vendedores extranjeros',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/file/28428/1/resolucion-9_2026.pdf',
    kind: 'norma',
  },
  'rg-dna-10-2026': {
    label: 'RG DNA 10/2026 — identidad del usuario de franquicias',
    authority: 'IMPO / Dirección Nacional de Aduanas',
    url: 'https://www.impo.com.uy/bases/resoluciones-generales-aduanas-nd/10-2026',
    kind: 'norma',
  },
  'comunicado-dna-11-2026': {
    label: 'Comunicado 11/2026 — datos y medios de pago del registro',
    authority: 'IMPO / Dirección Nacional de Aduanas',
    url: 'https://www.impo.com.uy/bases/comunicados-comercio-exterior-aduanas/11-2026',
    kind: 'fuente-oficial',
  },
  'rg-dna-21-2026': {
    label: 'RG DNA 21/2026 — exigibilidad desde el 1.º de octubre de 2026',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/file/28613/1/rg-21-2026.pdf',
    kind: 'norma',
  },
  'rg-dna-26-2026': {
    label:
      'RG DNA 26/2026 — desde el 5/10/2026, alta de vendedores de oficio y a pedido del operador postal, lista publicada por la DNA y validación automática corrida al 3/11/2026',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/file/28724/1/rg-26-2026-exoneracion-iva-encomiendas-postales.pdf',
    kind: 'norma',
  },
  'mef-datos-franquicia': {
    label: 'Respuesta oficial sobre qué datos recibe y conserva Aduanas',
    authority: 'MEF / Dirección Nacional de Aduanas',
    url: 'https://www.gub.uy/ministerio-economia-finanzas/sites/ministerio-economia-finanzas/files/2026-07/Expediente-2026-5-1-0006449%20PI%20Salle%20Lorier%20referente%20a%20nuevo%20r%C3%A9gimen%20de%20env%C3%ADos%20postales%20internacionales.pdf',
    kind: 'fuente-oficial',
  },
  'rg-dna-11-2026': {
    label: 'RG DNA 11/2026 — procedimiento de encomiendas postales',
    authority: 'IMPO / Dirección Nacional de Aduanas',
    url: 'https://www.impo.com.uy/bases/resoluciones-generales-aduanas-nd/11-2026',
    kind: 'norma',
  },
  'correo-declarar': {
    label: 'Cómo declarar una compra u obsequio',
    authority: 'Correo Uruguayo',
    url: 'https://www.correo.com.uy/como-declarar-su-compra-u-obsequio',
    kind: 'operador',
  },
  'correo-faq': {
    label: 'Preguntas frecuentes sobre encomiendas internacionales',
    authority: 'Correo Uruguayo',
    url: 'https://www.correo.com.uy/sobre-encomiendas-internacionales',
    kind: 'operador',
  },
  'correo-gestiones': {
    label: 'Gestiones administrativas para envíos del exterior — cargos y plazos',
    authority: 'Correo Uruguayo',
    url: 'https://www.correo.com.uy/gestiones-administrativas-envios-exterior',
    kind: 'operador',
  },
  'correo-varios-paquetes': {
    label:
      '¿Qué debo hacer si mi proveedor envía mi compra en más de un paquete? — «una declaración independiente por cada envío o paquete, incluso si comparten la misma factura»',
    authority: 'Correo Uruguayo',
    url: 'https://www.correo.com.uy/sobre-encomiendas-internacionales/-/asset_publisher/aA3CAHonsnAs/content/que-debo-hacer-si-mi-proveedor-envia-mi-compra-en-mas-de-un-paquete',
    kind: 'operador',
  },
  'dna-productos': {
    label: 'Productos que requieren permisos o no pueden ingresar',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28229/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'dna-prohibidos': {
    label: 'Mercadería excluida o gravada por IMESI',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/25107/3/innova.front/que-mercaderia-no-puedo-traer-bajo-el-regimen-de-encomiendas-postales-internacionales.html',
    kind: 'fuente-oficial',
  },
  'rg-dna-14-2026': {
    label: 'RG DNA 14/2026 — procedimiento para EPI retenidos',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/file/28482/1/rg-14-2026.pdf',
    kind: 'norma',
  },
  'comunicado-dna-21-2026': {
    label: 'Comunicado 21/2026 — despacho simplificado de retenidos disponible',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/file/28551/1/comunicado-21_2026-del-despacho-simplificado-de-epi-retenidos.pdf',
    kind: 'fuente-oficial',
  },
  'dna-retenidos': {
    label: 'Envíos retenidos: agenda y documentación',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28225/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'carou-141': {
    label: 'Código Aduanero, art. 141 — control de todos los envíos postales',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/141',
    kind: 'norma',
  },
  'carou-140': {
    label: 'Código Aduanero, art. 140 — definición de envío postal internacional',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/140',
    kind: 'norma',
  },
  'carou-15': {
    label: 'Código Aduanero, art. 15 — casos sin despachante preceptivo',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/15',
    kind: 'norma',
  },
  'carou-159': {
    label: 'Código Aduanero, art. 159 — sustitución de mercadería en garantía',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/159',
    kind: 'norma',
  },
  'decreto-98-015': {
    label: 'Decreto 98/015 — retorno, reparación y sustitución de mercadería',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/98-2015',
    kind: 'norma',
  },
  'ursec-185-016': {
    label: 'Reglamento de reclamaciones e indemnizaciones postales',
    authority: 'IMPO / URSEC',
    url: 'https://www.impo.com.uy/bases/resoluciones-ursec-originales/185-2016',
    kind: 'norma',
  },
  'ley-19009': {
    label: 'Ley 19.009 — régimen de las actividades postales',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19009-2012',
    kind: 'norma',
  },
  'ley-19009-5': {
    label:
      'Ley 19.009, art. 5 — el operador privado (modalidad courier) requiere permiso del regulador e inscripción en el Registro',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19009-2012/5',
    kind: 'norma',
  },
  'ley-19009-15': {
    label:
      'Ley 19.009, art. 15 (redacción de la Ley 19.594) — Tasa de Financiamiento del Servicio Postal Universal: 10% del precio excluido el IVA, agentes de percepción y envíos entrantes abonados en destino',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19009-2012/15',
    kind: 'norma',
  },
  'ley-19009-23': {
    label:
      'Ley 19.009, art. 23 — Registro General de Prestadores del Servicio Postal a cargo de URSEC',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19009-2012/23',
    kind: 'norma',
  },
  'ursec-tfspu': {
    label: 'URSEC — qué es la Tasa de Financiamiento del Servicio Postal Universal y cómo se cobra',
    authority: 'URSEC',
    url: 'https://www.gub.uy/unidad-reguladora-servicios-comunicaciones/comunicacion/campanas/tasa-financiamiento-del-servicio-postal-universal',
    kind: 'fuente-oficial',
  },
  'ursec-obligaciones-operadores': {
    label:
      'URSEC — obligaciones de los operadores postales: exhibir el certificado de inscripción (Res. 315/024 art. 13) y discriminar la TFSPU en la factura (art. 17 lit. i)',
    authority: 'URSEC',
    url: 'https://www.gub.uy/unidad-reguladora-servicios-comunicaciones/comunicacion/publicaciones/obligaciones-operadores-postales',
    kind: 'fuente-oficial',
  },
  'ursec-listado-operadores': {
    label: 'URSEC — listados de operadores de servicios postales y de telecomunicaciones',
    authority: 'URSEC',
    url: 'https://www.gub.uy/unidad-reguladora-servicios-comunicaciones/listados-operadores-servicios-postales-telecomunicaciones',
    kind: 'fuente-oficial',
  },
  'ley-17250': {
    label: 'Ley 17.250 — relaciones de consumo',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/17250-2000',
    kind: 'norma',
  },
  'dna-regimen-general': {
    label: 'Importación en régimen general mediante DUA',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28223/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'decreto-139-014': {
    label: 'Decreto 139/014 — equipaje de viajeros MERCOSUR',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos-internacional/139-2014/1',
    kind: 'norma',
  },
  'decreto-43-019': {
    label: 'Decreto 43/019 — franquicias de US$ 500 y US$ 300',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/43-2019',
    kind: 'norma',
  },
  'carou-133': {
    label: 'Código Aduanero, art. 133 — equipaje acompañado y no acompañado',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/133',
    kind: 'norma',
  },
  'ley-18250-76': {
    label: 'Ley 18.250, art. 76 — mudanza de uruguayos que retornan',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18250-2008/76',
    kind: 'norma',
  },
  'mudanza-retorno': {
    label: 'Mudanza de uruguayos que retornan al país',
    authority: 'gub.uy',
    url: 'https://www.gub.uy/tramites/mudanza-uruguayos-retornan-pais-amparados-ley-18250',
    kind: 'fuente-oficial',
  },
  'amazon-global': {
    label: 'Import Fees Deposit y transportista designado',
    authority: 'Amazon',
    url: 'https://digprjsurvey.amazon.co.uk/csad/help/node/G9UHGT37MYD2EJPL',
    kind: 'operador',
  },
  'temu-uy': {
    label: 'Términos de uso para Uruguay, sección de importación',
    authority: 'Temu',
    url: 'https://www.temu.com/uy/terms-of-use.html',
    kind: 'operador',
  },
  'ml-compra-internacional': {
    label:
      'Compra internacional: productos enviados desde China, franquicia de US$ 800 en 3 envíos, IVA 22% / 60% y mínimo de US$ 20',
    authority: 'Mercado Libre Uruguay',
    url: 'https://www.mercadolibre.com.uy/ayuda/productos-mundiales-puerta-uruguay_37501',
    kind: 'operador',
  },
  'ml-paquete-cancelado': {
    label:
      '¿Qué pasó con mi paquete? — sin cupos en la segunda verificación, la compra se cancela y se reembolsa',
    authority: 'Mercado Libre Uruguay',
    url: 'https://www.mercadolibre.com.uy/ayuda/46032',
    kind: 'operador',
  },
  'todgi-t10-38': {
    label:
      'Texto Ordenado 2023, Título 10 (IVA), art. 38 — exoneraciones: lit. H libros y material educativo, lit. P obras musicales y cinematográficas en CD/DVD u otros soportes digitales, num. 3 lit. B importaciones de bienes cuya enajenación se exonera',
    authority: 'DGI / IMPO',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/38_T10',
    kind: 'norma',
  },
  'todgi-t10-13': {
    label:
      'Texto Ordenado 2023, Título 10 (IVA), art. 13 lit. B — base imponible de los envíos postales internacionales y mínimo de US$ 20, salvo envío integrado exclusivamente por bienes exonerados',
    authority: 'DGI / IMPO',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/13_T10',
    kind: 'norma',
  },
  'todgi-t10-41': {
    label:
      'Texto Ordenado 2023, Título 10 (IVA), art. 41 — la importación de obras literarias, artísticas, científicas, docentes y material educativo está exonerada de todo tributo nacional, en cualquier soporte',
    authority: 'DGI / IMPO',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/41_T10',
    kind: 'norma',
  },
  'ley-15913': {
    label:
      'Ley 15.913 (Ley del Libro), art. 8 lit. C — exoneración de todo tributo nacional, incluidos gravámenes aduaneros y tasas consulares; inciso 2: despachante no preceptivo hasta US$ 1.000 por correo internacional',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/15913-1987',
    kind: 'norma',
  },
  'dna-exoneraciones-especiales': {
    label:
      'Mercaderías con exoneraciones especiales — los libros amparados en la Ley 15.913 ingresan «sin restricción de frecuencia en el año civil» con factura de hasta USD 1.000',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28228/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'mgap-1720-021': {
    label:
      'Resolución MGAP 1.720/021 — nómina de productos que no pueden ingresar por correo o encomienda: semillas, plantas, frutas y verduras frescas, animales vivos, alimentos de origen animal, fertilizantes y plaguicidas',
    authority: 'Ministerio de Ganadería, Agricultura y Pesca',
    url: 'https://www.gub.uy/ministerio-ganaderia-agricultura-pesca/comunicacion/publicaciones/nomina-productos-autorizados-ingresar-pais',
    kind: 'fuente-oficial',
  },
  'msp-productos-salud': {
    label:
      'MSP — ¿Puedo ingresar al país productos de salud desde el exterior? «El MSP no autoriza el ingreso al país de productos de salud del exterior por particulares»; la única excepción es el producto no registrado con prescripción médica específica',
    authority: 'Ministerio de Salud Pública',
    url: 'https://www.gub.uy/ministerio-salud-publica/Puedo-ingresar-al-pa%C3%ADs-productos-de-salud-desde-el-exterior',
    kind: 'fuente-oficial',
  },
  'msp-medicamentos-no-registrados': {
    label:
      'Ingreso de medicamentos no registrados — trámite gratuito, con prescripción médica específica, consentimiento informado y firma del médico tratante y del Director Técnico',
    authority: 'gub.uy / Ministerio de Salud Pública',
    url: 'https://www.gub.uy/tramites/ingreso-medicamentos-no-registrados-ciudadanos-uruguayos',
    kind: 'fuente-oficial',
  },
  'decreto-96-990': {
    label:
      'Decreto 96/990 (reglamento del IMESI), art. 27 — grava cosméticos, perfumería, artículos para el embellecimiento del cuerpo, máquinas de afeitar y adminículos para aplicar cosméticos; NO grava jabones de tocador, jabones, cremas y brochas de afeitar, dentífricos, cepillos de dientes, aguas colonias, desodorantes, talco, champúes ni protectores solares registrados',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/96-1990/27',
    kind: 'norma',
  },
  'decreto-345-020': {
    label:
      'Decreto 345/020, art. 1 — material controlado por el Servicio de Material y Armamento; miras térmicas y de visión nocturna sólo a través de empresas registradas',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/345-2020',
    kind: 'norma',
  },
  'carou-152': {
    label:
      'Código Aduanero, art. 152 — retorno de mercadería que tenía libre circulación antes de su exportación definitiva',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/152',
    kind: 'norma',
  },
  'dna-devolucion-tributos-exportacion': {
    label:
      'Régimen de Devolución de Tributos a la Exportación (Ley 16.492 y decretos reglamentarios) — el beneficiario es el exportador',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/5644/3/innova.front/',
    kind: 'fuente-oficial',
  },
  'ley-18184-drawback': {
    label:
      'Ley 18.184, art. 1 — admisión temporaria, toma de stock y régimen devolutivo (draw back) para "los titulares de actividades industriales"',
    authority: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18184-2007/1',
    kind: 'norma',
  },
  'dna-franquicias-utilizadas': {
    label: 'Consulte franquicias utilizadas — cuántos envíos tenés registrados bajo franquicia',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28224/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'dna-denuncias-tramite': {
    label:
      'Recepción de denuncias en aduana — trámite gratuito, en línea, presencial o por teléfono (0800 1855)',
    authority: 'gub.uy / Dirección Nacional de Aduanas',
    url: 'https://www.gub.uy/tramites/recepcion-denuncias-aduana',
    kind: 'fuente-oficial',
  },
  'dna-datos-personales': {
    label:
      'DNA — Datos Personales: la DNA es responsable de la base y atiende acceso, rectificación, actualización, inclusión o supresión (Ley 18.331; procedimiento aprobado por Res. 04/2024)',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/27148/2/innova.front/datos-personales.html',
    kind: 'fuente-oficial',
  },
  'dna-identidad-digital': {
    label:
      'DNA — registro de protección de la identidad del usuario: "evitando posibles fraudes o situaciones de usurpación de identidad, que lesionen los derechos de los consumidores"',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28449/1/innova.front/',
    kind: 'fuente-oficial',
  },
  'dna-caso-60-cedulas': {
    label:
      'DNA (21/08/2025) — más de 60 cédulas de terceros y más de 250 envíos en un año: denuncia por presunto contrabando en concurrencia con presunta usurpación de identidad',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/27814/1/innova.front/violaban-regimen-de-franquicias-postales:-usaron-mas-de-60-cedulas-y-tramitaron-mas-de-250-envios.html',
    kind: 'fuente-oficial',
  },
  'dna-cupo-orden-llegada': {
    label:
      'DNA (26/04/2023, régimen anterior) — un envío no ocupa lugar en las tres franquicias si el operador postal transmite que, a pedido de su cliente, no queda amparado',
    authority: 'Dirección Nacional de Aduanas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/25073/15/innova.front/el-cupo-de-los-3-envios-se-contabiliza-por-orden-de-llegada.html',
    kind: 'fuente-oficial',
  },
})

export const ADUANA_FAQS: readonly AduanaFaq[] = Object.freeze([
  {
    id: 'requisitos-franquicia',
    question: '¿Qué requisitos tengo que cumplir para usar la franquicia?',
    shortAnswer:
      'Ser persona física mayor de edad, tener documento uruguayo y comprar para uso personal.',
    answer:
      'La franquicia exige una persona física mayor de edad con documento de identidad uruguayo, un envío de uso personal y sin fines comerciales, hasta 20 kg, y que comprador, titular del medio de pago y destinatario coincidan. El cupo anual es de US$ 800 en hasta tres envíos.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['requisitos', 'cedula', 'documento', 'mayor edad', 'uso personal'],
    related: { label: 'Ver la guía de franquicia', to: '/franquicia-aduana-uruguay' },
  },
  {
    id: 'menor-de-edad',
    question: '¿Un menor de edad puede usar la franquicia?',
    shortAnswer: 'No: la franquicia está reservada a personas físicas mayores de edad.',
    answer:
      'El Decreto 50/026 exige mayoría de edad para la franquicia. Un menor puede aparecer como consignatario en otros trámites con su representante legal, pero eso no le crea un cupo de franquicia propio.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'rg-dna-14-2026'],
    basis: 'norma',
    tags: ['menor', 'edad', 'hijo', 'representante'],
  },
  {
    id: 'extranjero-sin-cedula',
    question: '¿Puedo usar la franquicia con pasaporte, DNI o CPF extranjero?',
    shortAnswer: 'No; sin documento uruguayo podés recibir envíos, pero no usar la franquicia.',
    answer:
      'La nacionalidad no es el problema: la condición es tener documento de identidad uruguayo. Con pasaporte u otro documento extranjero el operador puede identificarte para una importación que pague los tributos correspondientes, pero no aplicarte la franquicia personal.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['extranjero', 'pasaporte', 'dni', 'cpf', 'sin cedula'],
    related: {
      label: 'Ver importar a Uruguay siendo extranjero',
      to: '/importar-a-uruguay-siendo-extranjero',
    },
  },
  {
    id: 'titular-compra-pago-destinatario',
    question: '¿Deben coincidir comprador, tarjeta y destinatario?',
    shortAnswer:
      'Sí, para una compra por franquicia los tres titulares deben ser la misma persona.',
    answer:
      'El Decreto 50/026 exige que el titular del medio de pago coincida con el titular de la compra y con el destinatario. Usar la cédula de una persona, la tarjeta de otra y recibir a nombre de una tercera hace perder el beneficio.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['titular', 'tarjeta', 'destinatario', 'comprador', 'coincidir'],
  },
  {
    id: 'tarjeta-de-otra-persona',
    question: '¿Puedo comprar con la tarjeta de mi pareja, familiar o amigo?',
    shortAnswer: 'No si querés usar tu franquicia; el medio de pago debe estar a tu nombre.',
    answer:
      'Para aplicar la franquicia, la tarjeta o instrumento admitido tiene que pertenecer a quien compra y recibe. No hay una excepción por parentesco, convivencia ni autorización del titular.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026'],
    basis: 'norma',
    tags: ['tarjeta pareja', 'tarjeta familiar', 'tarjeta amigo', 'prestar franquicia'],
  },
  {
    id: 'franquicia-ajena',
    question: '¿Puedo usar o regalarle mi franquicia a otra persona?',
    shortAnswer:
      'No se traslada el cupo: quien usa la franquicia debe comprar, pagar, recibir y usar el bien.',
    answer:
      'No alcanza con poner la cédula de un familiar. Para usar el cupo de otra persona, esa persona tendría que ser realmente la compradora, titular del medio de pago, destinataria y usuaria del envío. Prestar una identidad o repartir inventario entre cédulas contradice la titularidad y el uso personal exigidos por el Decreto 50/026.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026'],
    basis: 'norma',
    tags: ['prestar franquicia', 'franquicia ajena', 'cedula familiar', 'transferir cupo'],
  },
  {
    id: 'varios-medios-de-pago',
    question: '¿Puedo registrar varias tarjetas o plataformas de pago?',
    shortAnswer: 'Sí, si todas están a tu nombre y mantenés el registro actualizado.',
    answer:
      'El formulario oficial permite agregar más de un medio de pago y marcarlos como inactivos cuando dejan de usarse. Registra banco o plataforma, sello, últimos cuatro dígitos, tipo y vencimiento de la tarjeta.',
    category: 'antes-de-comprar',
    sourceIds: ['comunicado-dna-11-2026'],
    basis: 'procedimiento',
    tags: ['varias tarjetas', 'banco', 'plataforma', 'registro'],
  },
  {
    id: 'paypal-prepaga-dinero-electronico',
    question: '¿Puedo pagar la franquicia con PayPal, Prex, MiDinero o una tarjeta prepaga?',
    shortAnswer:
      'Depende del instrumento y su emisor; una billetera o gift card no queda admitida solo por ser internacional.',
    answer:
      'Depende del instrumento: el Decreto 50/026 admite tarjeta internacional de crédito o débito y dinero electrónico internacional emitido por una institución regulada por el BCU, siempre a nombre del comprador.\n' +
      'El registro permite identificar banco o plataforma, pero eso no convierte automáticamente cualquier saldo de PayPal o tarjeta de tienda en medio habilitado.\n' +
      'Verificá con el operador el instrumento exacto antes de pagar y conservá comprobante con titular, comercio y monto.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'comunicado-dna-11-2026'],
    basis: 'zona-gris',
    tags: ['paypal', 'prex', 'midinero', 'prepaga', 'dinero electronico', 'billetera'],
  },
  {
    id: 'registro-comprador-obligatorio',
    question: '¿El registro de identidad de franquicias ya es obligatorio?',
    shortAnswer:
      'Al 28 de diciembre de 2026 sigue siendo voluntario hasta que Aduanas comunique lo contrario.',
    answer:
      'La RG DNA 10/2026 creó el registro, pero dispuso una etapa voluntaria. Si te registrás, la información del envío debe ser consistente con tus datos; si no te registraste, hoy esa sola omisión no impide la liberación.',
    category: 'antes-de-comprar',
    sourceIds: ['rg-dna-10-2026', 'comunicado-dna-11-2026'],
    basis: 'norma',
    tags: ['identidad digital', 'registro comprador', 'obligatorio', 'lucia'],
  },
  {
    id: 'datos-tarjeta-aduana',
    question: '¿Qué datos de mi tarjeta guarda Aduanas? ¿Ve mis compras?',
    shortAnswer:
      'Registra datos identificatorios del medio de pago, no el historial transaccional de la tarjeta.',
    answer:
      'El registro pide banco o plataforma, sello, últimos cuatro dígitos, tipo y vencimiento. La DNA informó, en su respuesta oficial de julio, que no recibe del emisor historial de compras, montos, fechas, comercios ni otros identificadores transaccionales.\n' +
      'Según esa misma respuesta, para validar remite titular y últimos cuatro dígitos.\n' +
      'La DNA es responsable de la base y habilita derechos de acceso, rectificación, actualización y supresión por datospersonales@aduanas.gub.uy.',
    category: 'antes-de-comprar',
    sourceIds: ['comunicado-dna-11-2026', 'mef-datos-franquicia'],
    basis: 'procedimiento',
    tags: ['privacidad', 'secreto bancario', 'datos tarjeta', 'historial compras'],
  },
  {
    id: 'vendedor-registrado',
    question: '¿Cómo sé si el vendedor de Estados Unidos está registrado?',
    shortAnswer:
      'Buscá al emisor de la factura en el registro oficial de Aduanas. El requisito rige desde el 1.º de febrero de 2027.',
    answer:
      'Compará el nombre que aparece en la factura con el del listado oficial: que figure la plataforma no alcanza si el emisor es un tercero distinto.\n' +
      'Esto es lo que tenés que saber del registro de Aduanas:\n' +
      '- Desde el 1.º de febrero de 2027: para exonerar el IVA en envíos elegibles de Estados Unidos de hasta US$ 200, el emisor de la factura tiene que figurar como habilitado en el registro.\n' +
      '- Demás requisitos: el registro no sustituye los demás requisitos de la franquicia.\n' +
      '- Si el emisor no figura: Aduanas puede dar de alta empresas de oficio y tu operador postal puede solicitar que lo incorpore (RG 26/2026).',
    category: 'antes-de-comprar',
    sourceIds: ['dna-franquicia', 'rg-dna-09-2026', 'rg-dna-26-2026'],
    basis: 'procedimiento',
    tags: ['vendedor registrado', 'emisor de factura', 'registro aduanas', 'tiendamia'],
    related: {
      label: 'Ver cuándo se exige el registro',
      to: '/franquicia-aduana-uruguay',
    },
  },
  {
    id: 'registrar-vendedor-extranjero',
    question: '¿Puedo registrar yo a un vendedor o una empresa de Estados Unidos?',
    shortAnswer:
      'Vos no, pero desde el 5 de octubre de 2026 tu courier puede pedir que lo agreguen.',
    answer:
      'No: el comprador no puede inscribir a Amazon, eBay ni a ningún vendedor por su cuenta. Lo que sí podés hacer es pedirle a tu courier que lo solicite.\n' +
      'Hay tres caminos para el alta, los dos últimos desde el 5 de octubre de 2026 por la RG 26/2026:\n' +
      '- La propia empresa: se presenta ante la DNA, con certificación notarial (RG DNA 09/2026). Hasta octubre era el único camino.\n' +
      '- De oficio: la DNA puede incorporar vendedores.\n' +
      '- Por el operador postal: el courier o el Correo puede pedir el alta de un vendedor por el sistema LUCIA. La DNA analiza el pedido en 48 horas hábiles.\n' +
      'El pedido del operador lleva estos datos del vendedor:\n' +
      '- Su nombre.\n' +
      '- Su domicilio de residencia fiscal.\n' +
      '- El criterio con que el operador comprobó esa residencia: que la factura la diga, que la tienda la publique en su sitio o una fuente pública del país.\n' +
      'Pedir el alta es una facultad del operador, no una obligación, y la resolución no dice si un alta posterior alcanza a un envío que ya se declaró.',
    category: 'antes-de-comprar',
    sourceIds: ['rg-dna-09-2026', 'rg-dna-26-2026', 'dna-franquicia'],
    basis: 'norma',
    tags: [
      'registrar empresa usa',
      'registrar vendedor',
      'empresa extranjera',
      'amazon',
      'ebay',
      'courier',
      'operador postal',
    ],
  },
  {
    id: 'origen-estados-unidos',
    question: '¿Alcanza con que el paquete pase por Miami para ser “de Estados Unidos”?',
    shortAnswer:
      'No. Cuenta la residencia fiscal del vendedor que factura; el registro del emisor se exige desde el 1.º de febrero de 2027 para exonerar el IVA.',
    answer:
      'No: pasar por un casillero de Miami no convierte en elegible una compra facturada por un vendedor de otro país.\n' +
      'El Decreto 50/026 (art. 3) considera procedente de Estados Unidos el envío embarcado por un vendedor residente fiscal allí con destino a Uruguay. La factura acredita esa residencia.\n' +
      'Para exonerar el IVA de envíos elegibles de hasta US$ 200, desde el 1.º de febrero de 2027 Aduanas también exige que esté registrado el emisor de la factura.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'dna-franquicia', 'rg-dna-09-2026'],
    basis: 'procedimiento',
    tags: ['origen usa', 'miami', 'casillero', 'residencia fiscal', 'factura'],
  },
  {
    id: 'cambiar-direccion-destinatario',
    question: '¿Qué pasa si cambio la dirección o el destinatario después de comprar?',
    shortAnswer:
      'Corregí la guía con el vendedor u operador antes de declarar; cambiar destinatario no es un detalle menor.',
    answer:
      'Un cambio de domicilio dentro de la misma titularidad puede gestionarse con el operador si todavía admite corregir la guía. Cambiar comprador o destinatario afecta los requisitos de identidad y medio de pago de la franquicia. Si el envío ya quedó retenido y hay que modificar la guía, no califica para el despacho simplificado de la RG 14/2026; pedí al operador el procedimiento aplicable y dejá constancia escrita.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'rg-dna-11-2026', 'rg-dna-14-2026'],
    basis: 'procedimiento',
    tags: ['cambiar direccion', 'cambiar destinatario', 'nombre guia', 'domicilio', 'mudanza'],
  },
  {
    id: 'uso-personal-cantidad',
    question: '¿Cuántas unidades iguales puedo traer sin que sea comercial?',
    shortAnswer:
      'No existe un número oficial; se evalúan cantidad, naturaleza, variedad y finalidad.',
    answer:
      'La norma exige uso personal y ausencia de fines comerciales, pero no dice “hasta dos” o “hasta tres” unidades. Varias unidades idénticas, embalaje de reventa o una frecuencia incompatible con consumo propio aumentan el riesgo, pero la decisión es caso a caso.',
    category: 'antes-de-comprar',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'zona-gris',
    tags: ['cantidad', 'unidades iguales', 'uso personal', 'comercial', 'reventa'],
  },
  {
    id: 'tope-800-tres-envios',
    question: '¿La franquicia es US$ 800 por envío o por año?',
    shortAnswer: 'Es US$ 800 acumulados por año civil, utilizables en hasta tres envíos.',
    answer:
      'No es un máximo de US$ 800 tres veces. Cada envío consume su valor y uno de los tres usos; la suma anual no puede superar US$ 800. El límite de peso sigue siendo 20 kg por envío.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['800', 'tres envios', 'tope anual', 'cupo'],
    related: { label: 'Calcular el régimen de una compra', to: '/franquicia-aduana-uruguay' },
  },
  {
    id: 'varias-franquicias-mismo-mes',
    question: '¿Puedo usar dos o tres franquicias en el mismo mes?',
    shortAnswer:
      'Sí: el régimen vigente limita el año civil, no establece una espera mensual entre envíos.',
    answer:
      'Podés usar más de una franquicia en un mismo mes si todavía tenés envíos y monto disponibles. El límite es hasta tres envíos y US$ 800 acumulados en el año civil; cada guía debe cumplir por separado identidad, documentación, peso, uso personal y demás requisitos.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['mismo mes', 'dos franquicias', 'tres compras', 'esperar', 'cupo anual'],
  },
  {
    id: 'pais-de-compra',
    question: '¿Cambia el régimen si compro en China, Japón, Europa, Argentina o Brasil?',
    shortAnswer:
      'Los topes postales son los mismos; lo que cambia principalmente es la exoneración de IVA de EE. UU.',
    answer:
      'La franquicia anual y la prestación única no dependen de comprar en un país determinado. La diferencia relevante es que hoy el acuerdo citado por Aduanas exonera de IVA, dentro de sus condiciones, ciertos envíos procedentes de Estados Unidos de hasta US$ 200. Una compra de China, Japón, Europa o la región puede usar franquicia, pero normalmente mantiene IVA y conserva los permisos u origen que correspondan.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'tifa', 'dna-franquicia'],
    basis: 'norma',
    tags: ['china', 'japon', 'europa', 'argentina', 'brasil', 'pais origen', 'comprar afuera'],
  },
  {
    id: 'peso-maximo-20kg',
    question: '¿Qué pasa si el paquete pesa más de 20 kg?',
    shortAnswer: 'No entra en franquicia ni en prestación única; pasa al régimen general.',
    answer:
      'El máximo postal de ambos regímenes es 20 kg por envío. Si la guía supera ese peso, la página operativa de Aduanas indica régimen general mediante DUA y contratación de despachante. Dividir el paquete después de que llegó no es un derecho previsto: resolvelo con el vendedor o el operador antes del embarque.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'dna-regimen-general'],
    basis: 'norma',
    tags: ['20 kg', 'peso', 'paquete pesado', 'tiendamia', 'dua'],
  },
  {
    id: 'tope-200',
    question: '¿Los US$ 200 son el tope de la franquicia?',
    shortAnswer: 'No; son el umbral de exoneración de IVA para envíos procedentes de EE.UU.',
    answer:
      'El tope de franquicia es US$ 800 acumulados. Los US$ 200 corresponden al acuerdo con Estados Unidos: dentro de la franquicia, un envío procedente de ese país puede quedar sin IVA hasta ese valor. Superarlo no activa automáticamente el 60%; primero significa que esa compra pierde la exoneración de IVA.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'tifa', 'dna-franquicia'],
    basis: 'norma',
    tags: ['200', 'iva', 'estados unidos', 'tifa'],
  },
  {
    id: 'franquicia-paga-iva',
    question: '¿Usar franquicia significa que no pago ningún impuesto?',
    shortAnswer: 'No siempre: exonera aranceles, pero normalmente mantiene el IVA.',
    answer:
      'No. El régimen 2026 separa aranceles e IVA: la franquicia exonera aranceles; el IVA se mantiene salvo las excepciones oficiales, principalmente envíos de EE.UU. de hasta US$ 200 y obsequios familiares genuinos.\n' +
      'Ese IVA tiene piso propio:\n' +
      '- Mínimo: el monto a pagar no puede ser inferior al equivalente a US$ 20 por envío.\n' +
      '- Excepción: que el envío esté integrado exclusivamente por bienes cuya importación esté exonerada.\n' +
      '- Norma: art. 13 lit. B del Título 10 del Texto Ordenado 2023, en el inciso que le agregó el art. 660 de la Ley 20.446.\n' +
      '- Efecto en franquicia: el mínimo de US$ 20 no es exclusivo del 60%, muerde en toda compra de menos de US$ 90,91 a la tasa básica.\n' +
      'Ni la guía del MEF ni las preguntas frecuentes de la DNA mencionan ese mínimo al explicar la franquicia: sólo lo citan para la prestación única. Por eso, el importe final del IVA debe confirmarse con el operador.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'ley-20446-628', 'todgi-t10-13', 'dna-franquicia', 'mef-faq'],
    basis: 'norma',
    tags: ['franquicia', 'iva', 'impuestos', 'aranceles'],
  },
  {
    id: 'prestacion-unica-60',
    question: '¿Cuándo se paga el 60% y cuál es el mínimo?',
    shortAnswer:
      'En el régimen de prestación única: 60% del valor, con mínimo de US$ 20 por envío.',
    answer:
      'El 60% se paga en envíos que no usan franquicia y que siguen dentro de los límites postales de valor y peso: es el régimen alternativo. El pago mínimo es US$ 20, por lo que en compras de poco valor puede ser superior al 60% matemático.\n' +
      'No lo leas como una desventaja exclusiva de esta vía: en una compra chica la franquicia tampoco baja de ahí, porque el IVA de los envíos postales tiene su propio piso:\n' +
      '- Monto: US$ 20 por envío.\n' +
      '- Excepción: envío integrado exclusivamente por bienes exonerados.\n' +
      '- Norma: art. 13 lit. B del Título 10 del Texto Ordenado 2023, inciso agregado por el art. 660 de la Ley 20.446.',
    category: 'franquicia-impuestos',
    sourceIds: ['ley-20446-627', 'todgi-t10-13', 'decreto-50-026', 'mef-faq'],
    basis: 'norma',
    tags: ['60', 'prestacion unica', 'minimo 20', 'sin franquicia'],
  },
  {
    id: 'cargo-gestion-correo',
    question: '¿Qué cobra el Correo aparte del impuesto?',
    shortAnswer:
      'US$ 1,50 + 5% del tributo si declarás antes del arribo; US$ 5 + 5% si el envío ya llegó.',
    answer:
      'Correo publica un cargo administrativo por transferir lo recaudado e informar a la DNA: US$ 1,50 o US$ 5, según cuándo declares, más el 5% del impuesto abonado. Con franquicia no se aplica el 5%.\n' +
      'El cargo y el plazo dependen del momento:\n' +
      '- Antes de que el envío llegue al país: US$ 1,50 más el 5%.\n' +
      '- Ya arribado: US$ 5 más el 5%, si lo registrás dentro de los 10 días de la notificación de retención.\n' +
      '- Entre el día 11 y el 30: qué se cobra no está publicado.\n' +
      '- A los 30 días: el envío pasa a abandono no infraccional.\n' +
      'No es un tributo: un courier privado cobra en su lugar su propia gestión.',
    category: 'correo-courier-plataformas',
    sourceIds: ['correo-gestiones', 'correo-declarar'],
    basis: 'procedimiento',
    tags: ['gestion', 'cargo administrativo', 'correo', '1,5', '5 dolares', 'ahiva'],
    related: {
      label: 'Cómo se declara paso a paso',
      to: '/declarar-compra-exterior-uruguay',
    },
  },
  {
    id: 'minimo-por-envio-paquetes-partidos',
    question: 'AliExpress partió mi pedido en varios paquetes: ¿pago el mínimo por cada uno?',
    shortAnswer:
      'Sí: una declaración por tracking, y el mínimo de US$ 20 corre por envío, no por compra.',
    answer:
      'Sí: Aduana y Correo trabajan por envío físico. Se declara por número de seguimiento y cada tracking es un envío con su propio mínimo de US$ 20 y, si lo amparás, su propio uso de franquicia.\n' +
      'Una orden de US$ 40 dividida en tres paquetes puede pagar US$ 60 de tributo más tres gestiones del Correo, o consumir los tres envíos anuales de una vez.\n' +
      'Ampararlos en franquicia no esquiva el piso, porque el IVA de los envíos postales tiene su propio mínimo:\n' +
      '- Monto: US$ 20 por envío.\n' +
      '- Excepción: que el envío esté integrado exclusivamente por bienes exonerados.\n' +
      '- Norma: art. 13 lit. B del Título 10 del Texto Ordenado 2023, inciso agregado por el art. 660 de la Ley 20.446. Ni el MEF ni la DNA mencionan ese mínimo al explicar la franquicia, pero está en la norma.\n' +
      'Si un paquete mezcla productos de dos órdenes, se declara el valor de lo que viene en ese envío, con las facturas que lo respalden.',
    category: 'correo-courier-plataformas',
    sourceIds: [
      'correo-varios-paquetes',
      'correo-declarar',
      'ley-20446-627',
      'todgi-t10-13',
      'decreto-50-026',
    ],
    basis: 'procedimiento',
    tags: ['aliexpress', 'varios paquetes', 'tracking', 'minimo 20', 'fraccionar'],
    related: {
      label: 'Guía de AliExpress',
      to: '/guias/importar-de-aliexpress-a-uruguay',
    },
  },
  {
    id: 'pasar-declaracion-a-franquicia',
    question: 'Declaré sin franquicia por error: ¿puedo cambiarlo y en cuánto queda?',
    shortAnswer:
      'Mientras el pago siga pendiente, Ahíva deja editar la declaración; pagada, no hay recálculo publicado.',
    answer:
      'Mientras el pago figura pendiente podés cambiarlo: la fila del envío en Ahíva ofrece Editar y Borrar. En compras chicas cambiar a franquicia casi no te ahorra nada y te quema un envío del año, que rinde mucho más en una compra grande.\n' +
      'Al marcar franquicia el sistema pide el medio de pago. Para que la acepten hay que cumplir el art. 4 del Decreto 50/026 y tener cupo:\n' +
      '- Persona: física y mayor de edad.\n' +
      '- Destino: uso personal.\n' +
      '- Misma persona: comprador, titular del pago y destinatario.\n' +
      '- Cupo: saldo en los US$ 800 y envíos libres de los 3 anuales.\n' +
      'Ahora, la cuenta:\n' +
      '- Qué exime: la franquicia exime de aranceles pero no del IVA, salvo compras de EE.UU. de hasta US$ 200.\n' +
      '- Piso del IVA: ese IVA tiene su propio piso de US$ 20 por envío, salvo envío integrado exclusivamente por bienes exonerados.\n' +
      '- Norma del piso: art. 13 lit. B del Título 10 del Texto Ordenado 2023, inciso agregado por el art. 660 de la Ley 20.446.\n' +
      '- Paquete chino de US$ 19,15: el 22% da US$ 4,21, pero se paga el mínimo: US$ 20 de IVA más el cargo base sin el 5%, o sea unos US$ 25 contra los US$ 26 del 60%.\n' +
      'Aclaración obligada: ni la guía del MEF ni las preguntas frecuentes de la DNA mencionan ese mínimo al explicar la franquicia; sólo lo citan para el 60%.\n' +
      'Tampoco hay ningún ejemplo numérico oficial de una compra con franquicia que pague IVA, así que pedile al operador la liquidación discriminada.\n' +
      'Una vez pagado, ninguna fuente oficial publica recálculo ni devolución: sólo queda el reclamo ante Correo y la DNA, sin garantía.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'todgi-t10-13', 'correo-gestiones', 'correo-declarar', 'mef-faq'],
    basis: 'zona-gris',
    tags: ['cambiar declaracion', 'editar', 'ahiva', 'franquicia', 'me equivoque'],
    related: {
      label: 'Paso a paso para corregirlo',
      to: '/declarar-compra-exterior-uruguay',
    },
  },
  {
    id: 'declare-y-quedo-retenido',
    question: '¿Por qué mi envío figura retenido si ya lo declaré?',
    shortAnswer: 'Sin franquicia, Correo retiene el envío hasta que pagues: es el flujo normal.',
    answer:
      'El instructivo de Correo lo dice en su paso 4: si no usás franquicia, igual cargás toda la información y el envío queda retenido; cuando se asigna al depósito de retención te notifican por correo electrónico para abonar los tributos y liberarlo. Es el recorrido previsto para todo envío que paga la prestación única, no una marca por sospecha. Distinto es que lo retengan por documentación, valor declarado o contenido.',
    category: 'retenidos-reclamos',
    sourceIds: ['correo-declarar', 'correo-gestiones'],
    basis: 'procedimiento',
    tags: ['retenido', 'declarado', 'prestacion unica', 'deposito de retencion'],
  },
  {
    id: 'valor-factura',
    question: '¿Qué valor mira Aduanas: producto, factura o resumen de tarjeta?',
    shortAnswer:
      'El total de la factura original, con los conceptos que el vendedor haya agregado.',
    answer:
      'El Decreto 50/026 toma el total de la factura original de compra. El comprobante de pago sirve para respaldarla, pero no reemplaza una factura que describa correctamente mercadería, comprador, vendedor y cargos.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['valor factura', 'resumen tarjeta', 'comprobante', 'precio'],
  },
  {
    id: 'flete-sales-tax-seguro',
    question: '¿El flete, sales tax o seguro cuentan para el límite?',
    shortAnswer: 'Cuentan cuando aparecen adicionados en la factura original del vendedor.',
    answer:
      'La regla mira el total facturado: precio más los conceptos agregados en esa factura, como sales tax, envío o seguro. Un cargo separado que luego factura el courier integra tu costo total, pero no es parte de la factura original de compra.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'correo-faq'],
    basis: 'norma',
    tags: ['flete', 'sales tax', 'seguro', 'envio', 'factura'],
  },
  {
    id: 'cupon-descuento',
    question: '¿Un cupón de descuento baja el valor declarado?',
    shortAnswer: 'Sí, si es genuino y queda reflejado en la factura final.',
    answer:
      'Un descuento real reduce el precio facturado; guardá la factura o comprobante donde figure aplicado. Aduanas puede revisar valores artificialmente bajos, así que una captura del carrito sin factura final no ofrece el mismo respaldo.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026'],
    basis: 'norma',
    tags: ['cupon', 'descuento', 'precio lista', 'factura final'],
  },
  {
    id: 'gift-card',
    question: '¿Una gift card reduce el valor? ¿Sirve como medio de pago?',
    shortAnswer:
      'No reduce el precio; y una tarjeta de tienda puede no ser un medio admitido para franquicia.',
    answer:
      'La gift card paga parte del precio, pero la mercadería conserva el valor total de factura. Además, la franquicia enumera tarjeta internacional o dinero electrónico emitido por una institución regulada por el BCU; una gift card de comercio no encaja automáticamente. Confirmalo con el operador antes de comprar.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026'],
    basis: 'zona-gris',
    tags: ['gift card', 'tarjeta regalo', 'medio de pago', 'valor'],
  },
  {
    id: 'saldo-franquicia-no-alcanza',
    question: 'Si me quedan US$ 100 y el paquete vale US$ 150, ¿pago 60% solo por US$ 50?',
    shortAnswer:
      'No hay mecanismo publicado para partir un envío entre franquicia y prestación única.',
    answer:
      'La práctica y el diseño del régimen tratan cada envío bajo un solo régimen, pero ninguna disposición localizada dice expresamente cómo aplicar un saldo insuficiente. No atribuimos esta conclusión al art. 15 del Decreto 50/026: ese artículo regula incumplimientos, no el agotamiento normal del cupo.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'ley-20446-627'],
    basis: 'zona-gris',
    tags: ['saldo', 'franquicia parcial', 'excedente', 'partir envio'],
  },
  {
    id: 'orden-dividida-paquetes',
    question: 'Si la tienda divide una orden en varios paquetes, ¿cuántas franquicias consume?',
    shortAnswer: 'Cada envío físico o guía puede requerir su propia declaración y consumir un uso.',
    answer:
      'Aduanas y los operadores trabajan por envío y guía, no por el número de orden del carrito. Revisá los trackings antes de elegir franquicia: una sola compra dividida puede transformarse en varias declaraciones.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'rg-dna-11-2026', 'correo-faq'],
    basis: 'procedimiento',
    tags: ['orden dividida', 'varios paquetes', 'tracking', 'franquicias'],
  },
  {
    id: 'consolidar-compras',
    question: '¿Consolidar varias compras cuenta como un solo envío?',
    shortAnswer:
      'Puede contar como una guía, pero el valor total y todas las facturas siguen importando.',
    answer:
      'Si el courier emite una única guía y declaración, normalmente se tramita como un envío. El total consolidado debe caber en el régimen y, desde el 1.º de febrero de 2027, si hay facturas de varios emisores estadounidenses, la presencia de uno no registrado puede hacer perder la exoneración de IVA a todo el envío.',
    category: 'franquicia-impuestos',
    sourceIds: ['rg-dna-09-2026', 'rg-dna-11-2026'],
    basis: 'procedimiento',
    tags: ['consolidar', 'varias compras', 'una guia', 'facturas'],
  },
  {
    id: 'fecha-cupo-anual',
    question: '¿El cupo cuenta por fecha de compra, llegada o liberación?',
    shortAnswer: 'La referencia operativa es el desaduanamiento dentro del año civil.',
    answer:
      'El contador anual se aplica a los envíos desaduanados en el año civil. Una compra de diciembre liberada en enero puede computar en el año de la liberación; revisá el registro oficial de franquicias usadas antes de asumir el saldo.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'procedimiento',
    tags: ['diciembre', 'enero', 'fecha', 'año civil', 'desaduanamiento'],
  },
  {
    id: 'cupo-no-usado',
    question: '¿El cupo que no uso pasa al año siguiente?',
    shortAnswer: 'No; es una franquicia por año civil y no se acumula.',
    answer:
      'Cada año tiene su propio límite de US$ 800 y tres envíos. La norma no prevé trasladar saldo ni envíos no usados al año siguiente.',
    category: 'franquicia-impuestos',
    sourceIds: ['decreto-50-026'],
    basis: 'norma',
    tags: ['cupo', 'saldo', 'año siguiente', 'acumular'],
  },
  {
    id: 'regalo-consume-cupo',
    question: '¿Un regalo familiar consume franquicia?',
    shortAnswer:
      'Sí: aunque pueda quedar exento de tributos, consume monto y uno de los tres envíos.',
    answer:
      'Debe ser un obsequio genuino entre personas físicas, en cantidades razonables y para uso personal. No requiere medio de pago, pero sí declaración de valor; declararle “regalo” a una compra comercial no la convierte en obsequio.',
    category: 'franquicia-impuestos',
    sourceIds: ['ley-20446-628', 'decreto-50-026', 'rg-dna-10-2026'],
    basis: 'norma',
    tags: ['regalo', 'obsequio familiar', 'cupo', 'declaracion valor'],
  },
  {
    id: 'libros-medicamentos-cupo',
    question: '¿Libros y medicamentos consumen los US$ 800?',
    shortAnswer:
      'No: la excepción alcanza los dos límites, monto y frecuencia; el medicamento necesita autorización del MSP.',
    answer:
      'Según el inciso final del art. 4 del Decreto 50/026, no: exceptúa a libros y medicamentos de uso personal del tope de US$ 800. Pero hay contra-evidencia oficial y vas a tener que pelearla con la resolución en la mano.\n' +
      'La RG DNA 11/2026 va más lejos que el decreto, y una página de la DNA lo dice en prosa:\n' +
      '- Num. 26 de la RG: los exceptúa del num. 25 lit. b) V, que es el requisito donde viven los DOS límites.\n' +
      '- Los DOS límites: «Hasta 3 envíos por año civil por cada persona física, no debiendo la sumatoria de los valores de factura… exceder los US$ 800».\n' +
      '- Página de mercaderías con exoneraciones especiales: los libros amparados en la Ley 15.913 ingresan «sin restricción de frecuencia en el año civil» siempre que la factura no supere USD 1.000.\n' +
      'Contra-evidencia que conviene tener a mano:\n' +
      '- Noticia oficial de la DNA: la del 28 de abril de 2026 afirma, sin mencionar la excepción, que todos los envíos amparados en franquicia consumen tanto el cupo en dólares como el de los tres envíos.\n' +
      '- Dónde no aparece la excepción: en la FAQ del MEF, en la de la DNA, en la página del régimen de franquicia ni en la de Correo.\n' +
      'Para el libro hay un dato operativo mejor todavía: no se declara como franquicia. La RG DNA 11/2026 (num. 28 lit. c) define un campo «Tipo de envío» donde:\n' +
      '- G: es franquicia, y es el default del operador.\n' +
      '- H: es la prestación única del 60%.\n' +
      '- J: son los envíos exceptuados del pago de tributos, con la subcategoría J/01, «Material al amparo de la Ley N.º 15.913/87». El J/01 hay que pedirlo expresamente.\n' +
      'El medicamento, en cambio, sólo queda exceptuado «con la debida autorización del Ministerio de Salud Pública», y el MSP no autoriza el ingreso de productos de salud por particulares salvo la excepción de producto no registrado.',
    category: 'franquicia-impuestos',
    sourceIds: [
      'decreto-50-026',
      'rg-dna-11-2026',
      'ley-15913',
      'dna-exoneraciones-especiales',
      'msp-productos-salud',
      'dna-productos',
    ],
    basis: 'norma',
    tags: ['libros', 'medicamentos', 'cupo', 'msp', 'j01', 'tres envios'],
  },
  {
    id: 'mas-de-tres-envios',
    question: '¿Puedo seguir comprando después de usar las tres franquicias?',
    shortAnswer:
      'Sí, pero el siguiente envío no usa franquicia; puede ir por prestación única si cumple los límites.',
    answer:
      'Agotar la franquicia no prohíbe comprar. Para un envío de hasta US$ 800, 20 kg y sin mercadería excluida, la alternativa es la prestación única del 60% con mínimo de US$ 20.',
    category: 'franquicia-impuestos',
    sourceIds: ['ley-20446-627', 'decreto-50-026'],
    basis: 'norma',
    tags: ['cuarta compra', 'tres franquicias', 'seguir comprando', '60'],
  },
  {
    id: 'correo-vs-courier-regimen',
    question: '¿Correo común, EMS y courier tienen topes de franquicia distintos?',
    shortAnswer:
      'No desde el 1.º de mayo de 2026; el régimen abarca operadores públicos y privados.',
    answer:
      'Los viejos topes de US$ 50 para no exprés y US$ 200 para exprés fueron derogados. Hoy comparten el cupo anual de US$ 800 y tres envíos. Algunas páginas operativas todavía muestran el régimen anterior: ante una contradicción, prevalece el Decreto 50/026.',
    category: 'correo-courier-plataformas',
    sourceIds: ['decreto-50-026', 'mef-faq', 'correo-declarar'],
    basis: 'norma',
    tags: ['correo comun', 'ems', 'courier', '50', '200', 'topes viejos'],
  },
  {
    id: 'declarar-correo-uruguayo',
    question: '¿Cómo declaro un paquete que llega por Correo Uruguayo?',
    shortAnswer:
      'Registralo en Ahíva con tracking, factura o valor, datos del envío y régimen elegido.',
    answer:
      'La ruta operativa es la plataforma Ahíva del Correo. Conviene declarar antes del arribo y guardar la confirmación; si llega sin declarar puede quedar retenido y generar cargos administrativos.',
    category: 'correo-courier-plataformas',
    sourceIds: ['correo-declarar', 'rg-dna-11-2026'],
    basis: 'procedimiento',
    tags: ['correo uruguayo', 'ahiva', 'declarar', 'tracking'],
    related: {
      label: 'Ver el paso a paso de declaración',
      to: '/declarar-compra-exterior-uruguay',
    },
  },
  {
    id: 'tracking-no-reconocido',
    question: '¿Qué hago si Ahíva o el Correo no reconoce el tracking?',
    shortAnswer:
      'Confirmá primero el operador final y el código internacional; no todos los envíos se declaran en Correo.',
    answer:
      'Pedile al vendedor el tracking postal internacional y verificá quién hará la entrega en Uruguay.\n' +
      '- Si la guía pertenece a un courier privado: se declara en ese operador y no en Ahíva.\n' +
      '- Si corresponde al Correo y el código aún no aparece: guardá factura y capturas y consultá al Correo antes de inventar o alterar el número.\n' +
      'No hay una regla verificada que obligue a que todo tracking internacional se actualice cada 24 horas.',
    category: 'correo-courier-plataformas',
    sourceIds: ['correo-declarar', 'correo-faq', 'ursec-185-016'],
    basis: 'procedimiento',
    tags: ['tracking invalido', 'ahiva no reconoce', 'correo', 'codigo seguimiento', 'ups'],
  },
  {
    id: 'declarar-courier',
    question: '¿Cómo declaro si uso un courier privado?',
    shortAnswer:
      'Cargás la información en el portal del courier; el operador transmite la declaración a Aduanas.',
    answer:
      'El operador postal presenta la información y paga los tributos como responsable por obligaciones de terceros. Vos seguís siendo responsable de aportar datos, factura, pago y permisos correctos.',
    category: 'correo-courier-plataformas',
    sourceIds: ['decreto-50-026', 'rg-dna-11-2026'],
    basis: 'procedimiento',
    tags: ['courier', 'declaracion', 'operador postal', 'portal'],
    related: { label: 'Comparar couriers', to: '/couriers-uruguay' },
  },
  {
    id: 'quien-declara',
    question: '¿Quién hace legalmente la declaración: yo o el operador?',
    shortAnswer:
      'El operador postal transmite y paga; el destinatario debe suministrar información veraz.',
    answer:
      'En el nuevo procedimiento el operador cumple la presentación ante la DNA y responde por obligaciones tributarias de terceros. Eso no libera al comprador de justificar valor, identidad, medio de pago, origen y naturaleza de la mercadería.',
    category: 'correo-courier-plataformas',
    sourceIds: ['decreto-50-026', 'rg-dna-11-2026'],
    basis: 'norma',
    tags: ['quien declara', 'operador', 'responsable', 'aduana'],
  },
  {
    id: 'cargos-courier-vs-tributos',
    question: '¿Los cargos de DHL, Correo o el courier son impuestos de Aduanas?',
    shortAnswer:
      'No necesariamente: pedí un desglose que separe tributos oficiales de servicios del operador.',
    answer:
      'No todos: la línea del envío se parte en tres, no en dos. Hay tributos liquidados para Aduanas, un tributo que no es aduanero y precios del operador.\n' +
      '- IVA y prestación única del 60%: son tributos liquidados para Aduanas.\n' +
      '- 10% de TSPU: también es un tributo, aunque no sea aduanero. Es la Tasa de Financiamiento del Servicio Postal Universal del art. 15 de la Ley 19.009.\n' +
      '- Todo lo demás: desconsolidación, documentación, almacenaje, manejo, PARS o entrega es precio del operador.\n' +
      'El operador tiene que incluir la TSPU en la factura “de forma discriminada, clara y legible”.\n' +
      'La sola mención de “aduana” no convierte un precio en impuesto.\n' +
      'Exigí concepto, base, tarifa y comprobante por escrito: no localizamos una tarifa máxima general para esos servicios privados.',
    category: 'correo-courier-plataformas',
    sourceIds: [
      'decreto-50-026',
      'ley-19009-15',
      'ursec-obligaciones-operadores',
      'ley-17250',
      'dna-retenidos',
    ],
    basis: 'zona-gris',
    tags: [
      'dhl',
      'pars',
      'cargo 40 dolares',
      'correo cinco dolares',
      'tarifa courier',
      'impuesto',
      'tspu',
      'tfspu',
      'desglose factura',
    ],
    related: {
      label: 'Ver cómo reclamar un cobro del operador',
      to: '/problemas-con-la-aduana-uruguay#problema-cobro-abusivo',
    },
  },
  {
    id: 'que-es-la-tspu',
    question: '¿Qué es el 10% de TSPU que me suma el courier?',
    shortAnswer:
      'La Tasa de Financiamiento del Servicio Postal Universal: 10% sobre el precio del envío, excluido el IVA.',
    answer:
      'Es la Tasa de Financiamiento del Servicio Postal Universal: para usuarios, 10% del precio del envío o servicio postal excluido el IVA. El courier no se la queda.\n' +
      'La crea el art. 15 de la Ley 19.009, en la redacción que le dio la Ley 19.594. Cada courier la escribe distinto (TSPU, “postal”, “URSEC”), pero es una sola cosa, no tres recargos.\n' +
      'Así funciona:\n' +
      '- Base: es lo que te cobra el courier por traerlo, no el valor de lo que compraste ni los tributos de Aduana.\n' +
      '- Cuándo se paga: en un envío entrante del exterior se abona en destino.\n' +
      '- A dónde va: el courier actúa como agente de percepción y la vierte a URSEC, que la transfiere al operador designado, el Correo, descontando hasta un 10% por administrar el cobro.\n' +
      '- Exceptuados: los servicios del Servicio Postal Universal de los arts. 9 a 11.\n' +
      'Tenés cómo controlarla en el papel: el operador está obligado a incluirla en la factura “de forma discriminada, clara y legible” (Res. URSEC 315/2024, art. 17 lit. i).\n' +
      'O sea, con su nombre y su monto propio, aparte del flete y de los servicios que te cobra el courier.\n' +
      'Ojo con leer esa alícuota legal como un techo del resto: no dice nada sobre lo que el operador puede cobrarte por manejo, desconsolidación o almacenaje, que son precio libre.',
    category: 'correo-courier-plataformas',
    sourceIds: ['ley-19009-15', 'ursec-tfspu', 'ursec-obligaciones-operadores'],
    basis: 'norma',
    tags: [
      'tspu',
      'tfspu',
      'diez por ciento',
      'recargo postal',
      'ursec',
      'servicio postal universal',
      'que es tspu',
    ],
    related: { label: 'Comparar couriers', to: '/couriers-uruguay' },
  },
  {
    id: 'courier-habilitado-operador-postal',
    question: '¿Cómo sé si el courier está habilitado como operador postal?',
    shortAnswer:
      'Buscándolo en el Registro General de Prestadores del Servicio Postal, que lleva URSEC y es público.',
    answer:
      'La habilitación se comprueba uno por uno en el listado de operadores que publica URSEC. La ley no habilita a los couriers en bloque: “courier” es una modalidad comercial, no un permiso.\n' +
      'Lo que dice la Ley 19.009:\n' +
      '- Art. 5: define al operador privado como el que presta el servicio “previo permiso del regulador e inscripción en el Registro General de Prestadores del Servicio Postal”.\n' +
      '- Art. 23: pone ese registro a cargo de URSEC.\n' +
      'En el local hay una segunda señal: el operador está obligado a exhibir a la vista del público su Certificado de Inscripción vigente.\n' +
      'No publicamos acá una lista propia de couriers habilitados a propósito: una lista congelada envejece sin avisar, y quien la lee cree estar verificando cuando ya no verifica nada.\n' +
      'Miralo en el registro antes de contratar, sobre todo si vas a reclamar: el reglamento de reclamaciones e indemnizaciones postales se apoya en esa condición.',
    category: 'correo-courier-plataformas',
    sourceIds: [
      'ley-19009-5',
      'ley-19009-23',
      'ursec-listado-operadores',
      'ursec-obligaciones-operadores',
      'ursec-185-016',
    ],
    basis: 'norma',
    tags: [
      'courier habilitado',
      'operador postal',
      'registro ursec',
      'licencia postal',
      'courier trucho',
      'esta registrado',
    ],
    related: { label: 'Comparar couriers', to: '/couriers-uruguay' },
  },
  {
    id: 'amazon-global',
    question: '¿Amazon Global evita la Aduana o la franquicia?',
    shortAnswer:
      'No; gestiona el despacho y puede cobrar un depósito, pero el envío sigue bajo control aduanero.',
    answer:
      'Cuando el checkout muestra Import Fees Deposit o Import Charges, Amazon designa un transportista y recauda una estimación. Confirmá qué incluye: la gestión no crea otra franquicia, no elimina los límites y no garantiza que Aduanas no pida documentos.',
    category: 'correo-courier-plataformas',
    sourceIds: ['amazon-global', 'decreto-50-026'],
    basis: 'procedimiento',
    tags: ['amazon global', 'import fees deposit', 'amazon', 'deposito'],
    related: {
      label: 'Ver cómo declarar compras gestionadas',
      to: '/declarar-compra-exterior-uruguay',
    },
  },
  {
    id: 'temu',
    question: '¿Temu paga todos los impuestos y hace el trámite por mí?',
    shortAnswer: 'Puede designar un agente y cobrar cargos, pero vos seguís siendo el importador.',
    answer:
      'Los términos para Uruguay permiten que Temu nombre un agente de carga. Revisá en el checkout qué conceptos cobra, usá datos consistentes y controlá si la orden se divide en varios envíos; la plataforma no elimina franquicia, permisos ni control de Aduanas.',
    category: 'correo-courier-plataformas',
    sourceIds: ['temu-uy', 'decreto-50-026'],
    basis: 'procedimiento',
    tags: ['temu', 'agente carga', 'impuestos incluidos', 'importador'],
  },
  {
    id: 'aliexpress-envio-gratis',
    question: '¿Qué pasa con el “envío gratis” de AliExpress?',
    shortAnswer: 'Suele llegar por correo no exprés y debe declararse igual.',
    answer:
      'El envío estándar normalmente termina en Correo Uruguayo. Guardá factura y tracking, registralo en Ahíva y no uses los topes viejos de US$ 50/US$ 200 que aún aparecen en algunas páginas: desde mayo rige el cupo anual unificado.',
    category: 'correo-courier-plataformas',
    sourceIds: ['correo-declarar', 'decreto-50-026', 'mef-faq'],
    basis: 'procedimiento',
    tags: ['aliexpress', 'envio gratis', 'correo no expres', 'china'],
    related: {
      label: 'Ver la guía de AliExpress',
      to: '/guias/importar-de-aliexpress-a-uruguay',
    },
  },
  {
    id: 'tiendamia',
    question: '¿Tiendamia tiene una franquicia distinta?',
    shortAnswer: 'No; es un operador/plataforma y usa el mismo régimen del destinatario.',
    answer:
      'Tiendamia puede integrar compra, flete, gestión y tributos, pero no crea un cupo adicional. Para exonerar el IVA en envíos elegibles de Estados Unidos de hasta US$ 200 desde el 1.º de febrero de 2027, verificá que el emisor que figura en tu factura esté habilitado en el registro vigente de Aduanas.',
    category: 'correo-courier-plataformas',
    sourceIds: ['dna-franquicia', 'rg-dna-09-2026'],
    basis: 'procedimiento',
    tags: ['tiendamia', 'xipron', 'franquicia', 'impuestos incluidos'],
  },
  {
    id: 'regalo-desde-familia',
    question: '¿Cómo se declara un regalo enviado por un familiar?',
    shortAnswer: 'Como obsequio familiar, con declaración de valor y sin inventar una compra.',
    answer:
      'Debe ser persona física a persona física, no comercial, en cantidades razonables y para uso personal. No se exige medio de pago cuando recibís únicamente obsequios, pero el envío consume cupo y cualquier producto controlado conserva sus permisos.',
    category: 'correo-courier-plataformas',
    sourceIds: ['ley-20446-628', 'decreto-50-026', 'comunicado-dna-11-2026'],
    basis: 'norma',
    tags: ['regalo familiar', 'obsequio', 'declaracion valor', 'sin factura'],
  },
  {
    id: 'objetos-propios-sin-factura',
    question: '¿Cómo recibo objetos personales usados si no hubo una compra ni tengo factura?',
    shortAnswer:
      'Declarás un valor respaldable; que el objeto ya sea tuyo no elimina automáticamente el régimen postal.',
    answer:
      'El Decreto 50/026 permite usar una declaración de valor cuando la naturaleza del bien o la forma de adquisición no generan factura. Aportá una descripción, prueba de propiedad o uso y un valor razonable. El envío igual puede consumir franquicia y quedar sujeto a control; si forma parte de una mudanza, equipaje no acompañado, reparación o retorno, verificá antes si corresponde ese régimen especial en vez del postal.',
    category: 'correo-courier-plataformas',
    sourceIds: ['decreto-50-026', 'carou-133', 'mudanza-retorno'],
    basis: 'procedimiento',
    tags: ['objetos personales', 'sin factura', 'cosas usadas', 'declaracion valor', 'enviarme'],
  },
  {
    id: 'producto-usado',
    question: '¿Un producto usado, reacondicionado o comprado en eBay tiene otra franquicia?',
    shortAnswer: 'No: se aplican los mismos topes, documentación, titularidad y controles.',
    answer:
      'Que el artículo sea usado o refurbished no crea una exoneración distinta. Declarás el valor real que surge de la factura o comprobante original y guardás el pago; el producto sigue sujeto a permisos, peso, uso personal y demás requisitos. Si no existe una factura comercial clara, consultá al operador antes de enviarlo.',
    category: 'productos-permisos',
    sourceIds: ['decreto-50-026', 'dna-franquicia'],
    basis: 'norma',
    tags: ['usado', 'refurbished', 'reacondicionado', 'ebay', 'celular usado'],
  },
  {
    id: 'productos-comunes',
    question: '¿Puedo traer vinilos, Blu-ray, figuras, ropa, repuestos o electrónica?',
    shortAnswer:
      'En principio sí si el producto exacto no está prohibido o controlado y cumple el régimen.',
    answer:
      'No existe una autorización genérica por nombre comercial. Para mercadería común revisá valor, peso, uso personal y documentación; después verificá materiales y funciones concretas. Un equipo con radiofrecuencia, un repuesto de arma, un cosmético o un artículo con batería puede activar permisos o restricciones que un vinilo, una prenda o una figura ordinaria no tienen. La lista oficial es orientativa y no taxativa.',
    category: 'productos-permisos',
    sourceIds: ['decreto-50-026', 'dna-productos'],
    basis: 'procedimiento',
    tags: ['vinilo', 'blu ray', 'figura', 'ropa', 'repuesto', 'electronica', 'coleccionable'],
  },
  {
    id: 'vehiculos',
    question: '¿Puedo importar un auto, moto o vehículo eléctrico por franquicia?',
    shortAnswer: 'No: los vehículos no entran en franquicia ni en prestación única.',
    answer:
      'Los vehículos están gravados por IMESI y quedan fuera de los dos regímenes postales simplificados. Una eventual importación debe analizarse por régimen general, incluyendo si ese vehículo concreto puede ingresar, tributos, certificados y despachante. No compres ni embarques un auto o una moto basándote en la calculadora postal.',
    category: 'productos-permisos',
    sourceIds: ['ley-20446-633', 'dna-prohibidos', 'dna-regimen-general'],
    basis: 'norma',
    tags: ['auto', 'moto', 'tesla', 'vehiculo electrico', 'imesi'],
  },
  {
    id: 'celular-router-drone',
    question: '¿Puedo traer celular, router, GPS, walkie-talkie o dron?',
    shortAnswer:
      'Depende del equipo: URSEC no interviene si sólo usa Wi‑Fi o Bluetooth; celular, router celular, GPS y handy sí llevan certificado.',
    answer:
      'La regla no es «todo lo que transmite necesita URSEC». Según la propia FAQ de la DNA, sí requieren su intervención el celular —que transmite en espectro licenciado—, el router con módem celular, el GPS, el handy y la cámara con conexión celular.\n' +
      'En los demás equipos, depende de cómo se comunican:\n' +
      '- Sólo Wi‑Fi y/o Bluetooth: no la requieren auriculares, mouse, smartwatch, joystick, cámaras y similares que operen únicamente con Wi‑Fi (802.11, en 2,4 y 5,8 GHz) y/o Bluetooth (Resoluciones URSEC 275/021 y 297/021).\n' +
      '- Drones por Wi‑Fi o Bluetooth: si se comunican así en 2,4/5,8 GHz, no necesitan URSEC.\n' +
      '- Drones con radioenlace propio: si usan un protocolo propietario de radioenlace, sí necesitan URSEC.\n' +
      'DINACIA no tiene trámite de permiso de importación de drones ni figura entre los organismos controladores de la Aduana: lleva un Registro de Drones gratuito.\n' +
      'El certificado de URSEC lo inicia la propia persona física en VUCE, con estos costos y plazos:\n' +
      '- Cuánto sale: el trámite publica un costo de $ 239, y $ 852 si además el equipo requiere homologación.\n' +
      '- Plazo de URSEC: máximo de 2 días hábiles.\n' +
      '- Homologación: cuando corresponde, puede demorar hasta 120 días.\n' +
      '- Una vez aprobado: el certificado se envía automáticamente al sistema de la DNA.\n' +
      'La bisagra del art. 7 del Decreto 50/026 es esta: con el certificado la mercadería sigue dentro del régimen postal; sin él queda fuera de los dos regímenes.',
    category: 'productos-permisos',
    sourceIds: ['ursec-importacion', 'dna-productos', 'decreto-50-026'],
    basis: 'procedimiento',
    tags: ['celular', 'router', 'gps', 'walkie talkie', 'drone', 'ursec', 'vuce', 'dinacia'],
  },
  {
    id: 'medicamentos-suplementos',
    question: '¿Puedo importar medicamentos, vitaminas o suplementos?',
    shortAnswer:
      'Casi nunca: el MSP no autoriza el ingreso de productos de salud por particulares, salvo la excepción de producto no registrado.',
    answer:
      'Acá no hay un trámite que uno saque y listo. El propio MSP publica que «no autoriza el ingreso al país de productos de salud del exterior por particulares», y nombra entre ellos a los medicamentos y a los suplementos.\n' +
      'No existe una franja general de «uso personal» que dispense del control. La única puerta es la excepción, para un producto que cumpla todo esto:\n' +
      '- No estar registrado en el país ni tener un equivalente registrado acá.\n' +
      '- Tener prescripción médica específica.\n' +
      '- Tener el consentimiento informado del paciente.\n' +
      'Para un medicamento, la excepción la sostiene el art. 19 del reglamento aprobado por el Decreto 18/020. Se tramita así:\n' +
      '- Dónde: ante el MSP-DGS. El canal es el correo de la Unidad de Farmacovigilancia, no VUCE.\n' +
      '- Costo: es gratuito.\n' +
      '- Formularios: exige dos, firmados por el usuario, el médico tratante y el Director Técnico de su prestador de salud.\n' +
      '- Cantidad: no hay máxima publicada; el médico declara la cantidad a ingresar y la duración del tratamiento.\n' +
      'Suplementos y vitaminas caen bajo el mismo control del MSP y, salvo que estén inscriptos como medicamento, especialidad farmacéutica o alimento de uso medicinal, pagan IVA 22%.\n' +
      'Y ojo con la consecuencia: sin la autorización previa, el art. 7 del Decreto 50/026 deja el envío fuera del régimen entero —ni franquicia ni 60%— y sólo queda devolverlo a origen a tu costo dentro de los 30 días.',
    category: 'productos-permisos',
    sourceIds: [
      'msp-productos-salud',
      'msp-medicamentos-no-registrados',
      'decreto-50-026',
      'dna-productos',
    ],
    basis: 'procedimiento',
    tags: ['medicamentos', 'vitaminas', 'suplementos', 'msp', 'no registrado', 'farmacovigilancia'],
  },
  {
    id: 'cosmeticos-perfume',
    question: '¿Puedo traer cosméticos o perfume por courier?',
    shortAnswer:
      'El perfume y el maquillaje pagan IMESI y quedan fuera del régimen postal; el champú, el jabón, el dentífrico o el desodorante no, y entran pagando IVA.',
    answer:
      'Los cosméticos y la perfumería quedan fuera del régimen postal por el IMESI. Aparte, el MSP publica que no autoriza el ingreso de cosméticos por particulares. Son dos cosas que se mezclan todo el tiempo y hay que separar.\n' +
      'Primero, el IMESI. El art. 27 del Decreto 96/990, en la redacción del Decreto 396/012, grava:\n' +
      '- Los cosméticos y la perfumería.\n' +
      '- Los artículos que se aplican al cuerpo para su exclusivo embellecimiento (las pestañas o uñas postizas encajan en esa definición).\n' +
      '- Las máquinas de afeitar.\n' +
      '- Los adminículos para aplicar cosméticos, como brochas y esponjas de maquillaje.\n' +
      'Nada de eso entra ni por franquicia ni por el 60%: el art. 633 de la Ley 20.446 dice que el régimen postal no se aplica «en ningún caso» a la mercadería gravada por IMESI.\n' +
      'El mismo art. 27 deja expresamente NO gravados:\n' +
      '- Los jabones de tocador y los jabones, cremas y brochas de afeitar.\n' +
      '- Las pastas dentífricas y los cepillos de dientes.\n' +
      '- Las aguas colonias, los desodorantes y antisudorales, el talco y el polvo para el cuerpo.\n' +
      '- Los champúes y los protectores solares registrados ante el MSP.\n' +
      'Y pone en tasa 0%:\n' +
      '- Los acondicionadores y cremas de enjuague.\n' +
      '- Los decolorantes, tintes y fijadores de cabello.\n' +
      '- Las lociones para después de afeitar.\n' +
      'Los productos no gravados y los de tasa 0% no quedan fuera del régimen postal por IMESI y pagan IVA 22%.\n' +
      'Segundo, el control sanitario: el MSP nombra a los cosméticos entre los productos de salud que evalúa.\n' +
      'Consultá el producto exacto, no la categoría comercial genérica.',
    category: 'productos-permisos',
    sourceIds: [
      'decreto-96-990',
      'ley-20446-633',
      'msp-productos-salud',
      'dna-productos',
      'dna-prohibidos',
    ],
    basis: 'norma',
    tags: [
      'cosmeticos',
      'perfume',
      'maquillaje',
      'belleza',
      'pestañas postizas',
      'brochas',
      'msp',
      'imesi',
      'champu',
      'protector solar',
    ],
  },
  {
    id: 'lentes-afeitadoras-higiene',
    question: '¿Puedo traer lentes, armazones, afeitadoras o artículos de higiene?',
    shortAnswer:
      'Los anteojos graduados y armazones no pueden ingresar a nombre de una persona física; la máquina de afeitar paga IMESI y queda fuera del régimen postal, la higiene común no.',
    answer:
      'Los anteojos graduados, lentes de contacto, cristales y armazones sólo ingresan por empresas habilitadas ante el MSP, no a nombre de una persona física. Una afeitadora no entra por el régimen postal. La higiene común no queda fuera por IMESI y paga IVA 22%.\n' +
      'Lo óptico es el caso duro: así lo establece el comunicado del MSP del 26 de agosto de 2024, que invoca los Decretos 474/968 y 03/008.\n' +
      'La única excepción cuantificada es la de los lentes de sol, con estas condiciones:\n' +
      '- Cantidad: un particular puede pedir, por única vez, la liberación de hasta 2 unidades para uso personal.\n' +
      '- Trámite: es pago y se hace en VUCE.\n' +
      '- Declaración jurada: tiene que ser de un técnico óptico habilitado.\n' +
      'La afeitadora queda afuera por el IMESI:\n' +
      '- Qué está gravado: el art. 27 del Decreto 96/990 grava las «máquinas de afeitar», que define como «instrumento que se usa para rasurar, con el aditamento o no de un elemento cortante».\n' +
      '- Manual o eléctrica: la definición no distingue entre una y otra, y el listado orientativo de Aduanas nombra a esas máquinas entre lo gravado.\n' +
      '- Consecuencia: lo gravado por IMESI no entra por el régimen postal «en ningún caso» (Ley 20.446 art. 633).\n' +
      'En higiene, el mismo art. 27 deja expresamente NO gravados:\n' +
      '- Los jabones de tocador.\n' +
      '- Los jabones, cremas y brochas de afeitar.\n' +
      '- Los dentífricos y los cepillos de dientes.\n' +
      '- Las aguas colonias, los desodorantes, el talco y los champúes.',
    category: 'productos-permisos',
    sourceIds: [
      'decreto-96-990',
      'msp-productos-salud',
      'ley-20446-633',
      'dna-productos',
      'dna-prohibidos',
    ],
    basis: 'procedimiento',
    tags: [
      'lentes',
      'armazones',
      'lentes de sol',
      'afeitadora',
      'cepillo electrico',
      'higiene',
      'oftalmologico',
    ],
  },
  {
    id: 'neumaticos-repuestos-silla-infantil',
    question: '¿Puedo traer neumáticos, repuestos de auto o moto, o una silla infantil?',
    shortAnswer:
      'Son categorías con controles específicos; los repuestos de moto usados figuran como prohibidos.',
    answer:
      'Aduanas remite neumáticos y sistemas de retención infantil al MIEM. Su listado de mercadería excluida identifica además los repuestos de moto usados como prohibidos y los vehículos como gravados por IMESI. Un repuesto nuevo distinto no queda autorizado por descarte: verificá NCM, estado, certificación y régimen con el organismo o un despachante antes de embarcar.',
    category: 'productos-permisos',
    sourceIds: ['dna-productos', 'dna-prohibidos', 'dna-regimen-general'],
    basis: 'procedimiento',
    tags: [
      'neumaticos',
      'repuesto auto',
      'repuesto moto',
      'silla bebe',
      'retencion infantil',
      'miem',
    ],
  },
  {
    id: 'reparacion-garantia-sustitucion',
    question:
      '¿Un producto que vuelve de reparación o llega por garantía paga como una compra nueva?',
    shortAnswer:
      'No necesariamente, pero la exoneración no es automática: hay regímenes formales de retorno y sustitución.',
    answer:
      'El Código Aduanero permite autorizar la sustitución gratuita de una mercadería defectuosa por otra equivalente, y el Decreto 98/015 regula retorno, reparación y sustitución.\n' +
      'Hay que acreditar la exportación o importación anterior, la garantía y la equivalencia, y tramitar el régimen que corresponda.\n' +
      'No aceptes que el vendedor simplemente declare “US$ 0”: consultá a Aduanas o a un despachante antes de enviar el bien al exterior o recibir el reemplazo.',
    category: 'productos-permisos',
    sourceIds: ['carou-159', 'decreto-98-015', 'decreto-50-026'],
    basis: 'procedimiento',
    tags: ['reparacion', 'garantia', 'reemplazo', 'rma', 'producto fallado', 'valor cero'],
  },
  {
    id: 'alimentos-semillas-plantas',
    question: '¿Puedo traer alimentos, semillas, plantas o fertilizantes?',
    shortAnswer:
      'Buena parte está directamente prohibida por correo: no es un trámite que se saque, es una prohibición.',
    answer:
      'Semillas, plantas, fertilizantes y alimentos de origen animal, no. Acá el freno no es tributario, es sanitario, y no se resuelve con un certificado: no es «hacé el trámite», es que por esta vía no entran.\n' +
      'El Anexo de la Resolución MGAP 1.720/021, del 17 de diciembre de 2021, prohíbe ingresar por encomienda o correo:\n' +
      '- Semillas y plantas.\n' +
      '- Frutas y verduras frescas.\n' +
      '- Animales vivos.\n' +
      '- Alimentos de origen animal.\n' +
      '- Fertilizantes y plaguicidas.\n' +
      'No hay franja de uso personal ni cantidad mínima que los habilite, y no localizamos ningún trámite en VUCE dirigido a persona física para traerlos.\n' +
      'Para otros productos, la situación es esta:\n' +
      '- Vegetales acondicionados al detalle: acá sí figura un umbral de cantidad. El té, las especias o el orégano están prohibidos sólo en envases de más de 500 gramos.\n' +
      '- Cualquier otro producto: puede quedar prohibido si le falta el certificado oficial, porque la nómina tampoco es taxativa.\n' +
      '- Alimento envasado que no cae en la prohibición: el IVA es 22% salvo que esté en la lista de tasa mínima del 10%.',
    category: 'productos-permisos',
    sourceIds: ['mgap-1720-021', 'dna-productos', 'decreto-50-026'],
    basis: 'norma',
    tags: ['alimentos', 'semillas', 'plantas', 'fertilizantes', 'plaguicidas', 'mgap', 'prohibido'],
  },
  {
    id: 'baterias-power-bank',
    question: '¿Están prohibidas las baterías sueltas y power banks?',
    shortAnswer:
      'La restricción principal es de transporte aéreo; cada aerolínea y operador decide si los acepta.',
    answer:
      'Aduanas explica que las reglas IATA/ICAO restringen baterías de litio sueltas en aviones de pasajeros. Eso no equivale a una prohibición aduanera universal: confirmá con el vendedor y el operador antes de enviar.',
    category: 'productos-permisos',
    sourceIds: ['dna-productos'],
    basis: 'procedimiento',
    tags: ['baterias', 'litio', 'power bank', 'iata', 'avion'],
  },
  {
    id: 'armas-replicas-cuchillos',
    question: '¿Puedo traer armas, réplicas, miras o cuchillos?',
    shortAnswer:
      'Las armas están prohibidas en el canal postal y para las miras no hay vía de persona física; con cuchillos y airsoft no hay norma.',
    answer:
      'Las armas no: según la DNA, están directamente prohibidas en el régimen de encomiendas postales internacionales. Con miras, réplicas y cuchillos, depende del caso.\n' +
      'Lo de las armas no es un trámite ni es cuestión de conseguir el permiso: no entran por ese canal.\n' +
      'Las miras térmicas y de visión nocturna tienen estas condiciones:\n' +
      '- Vía de importación: sólo a través de empresas registradas ante el Servicio de Material y Armamento (SMA), con certificado previo (Decreto 345/020 art. 1 lit. g e inciso 3, en la redacción del Decreto 229/021).\n' +
      '- Permiso del SMA: se tramita en VUCE como empresa o despachante, con un costo de 2 UR. No existe modalidad para persona física.\n' +
      'Una mira telescópica común, ni térmica ni nocturna, no figura entre los materiales controlados del decreto, aunque la Aduana la liste como controlada por el SMA.\n' +
      'Para airsoft, réplicas y aire comprimido no hay norma vigente:\n' +
      '- Proyecto de ley: el de armas de aire comprimido no fue sancionado.\n' +
      '- Ley y decretos: ni la Ley 19.247 ni los Decretos 377/016 y 345/020 mencionan «aire comprimido», «réplica» ni «airsoft».\n' +
      '- Única base: la DNA lista «pistolas de aire comprimido» entre la mercadería controlada por el SMA, que es criterio administrativo, no norma.\n' +
      'Con cuchillos y sprays de defensa no encontramos ninguna norma uruguaya que los prohíba o restrinja por encomienda.\n' +
      'Lo único adyacente es que el Correo prohíbe gases comprimidos y aerosoles como mercancía peligrosa, por el envase y no por la función.\n' +
      'La lista de Aduanas es orientativa y no taxativa.',
    category: 'productos-permisos',
    sourceIds: ['decreto-345-020', 'dna-productos', 'dna-prohibidos'],
    basis: 'zona-gris',
    tags: [
      'armas',
      'replicas',
      'miras',
      'cuchillos',
      'espadas',
      'airsoft',
      'sma',
      'aire comprimido',
    ],
  },
  {
    id: 'juguetes-sexuales',
    question: '¿Los juguetes sexuales están prohibidos?',
    shortAnswer:
      'No localizamos una prohibición específica, pero la lista oficial no es exhaustiva.',
    answer:
      'La página vigente de productos controlados no los menciona. Eso no permite prometer que cualquier producto ingresará: Aduanas advierte que sus ejemplos no son taxativos y puede intervenir el MSP según material o finalidad. Pedí confirmación para el artículo exacto.',
    category: 'productos-permisos',
    sourceIds: ['dna-productos'],
    basis: 'zona-gris',
    tags: ['juguetes sexuales', 'sex toy', 'prohibido', 'msp'],
  },
  {
    id: 'laptop-gpu-consola',
    question: '¿Puedo traer una laptop, GPU, consola o componentes de PC?',
    shortAnswer:
      'No están excluidos por ser electrónica; importan valor, cantidad, radiofrecuencia y batería.',
    answer:
      'Sí, una unidad para uso personal puede entrar por el régimen postal si cumple valor, peso y demás condiciones.\n' +
      'Además, hay que mirar estos puntos:\n' +
      '- Si transmite radiofrecuencia: el equipo puede requerir certificado de URSEC, salvo que opere únicamente con Wi‑Fi (802.11, en 2,4 y 5,8 GHz) y/o Bluetooth.\n' +
      '- Si sólo usa Wi‑Fi y/o Bluetooth: las Resoluciones URSEC 275/021 y 297/021 dejan afuera la intervención de URSEC. Una laptop, una consola o una GPU sin módem celular no la necesitan.\n' +
      '- Si contiene batería: el operador aplica sus reglas de transporte.\n' +
      '- Si son varias unidades iguales: pueden parecer comerciales.',
    category: 'productos-permisos',
    sourceIds: ['decreto-50-026', 'ursec-importacion', 'dna-productos'],
    basis: 'procedimiento',
    tags: ['laptop', 'gpu', 'consola', 'pc', 'electronica', 'ursec'],
  },
  {
    id: 'alcohol-tabaco-vape',
    question: '¿Puedo traer alcohol, tabaco o un vapeador?',
    shortAnswer:
      'Alcohol y tabaco están gravados por IMESI; los vapeadores figuran como prohibidos.',
    answer:
      'La mercadería gravada por IMESI queda fuera del régimen postal. La página oficial lista bebidas alcohólicas y tabacos entre esos productos, y vaporizadores o cigarrillos electrónicos entre la mercadería prohibida. No los compres pensando en franquicia o 60%.',
    category: 'productos-permisos',
    sourceIds: ['ley-20446-633', 'dna-prohibidos'],
    basis: 'procedimiento',
    tags: ['alcohol', 'tabaco', 'vape', 'vaporizador', 'imesi'],
  },
  {
    id: 'lista-productos-es-cerrada',
    question: 'Si un producto no aparece en la lista de Aduanas, ¿seguro que puede entrar?',
    shortAnswer: 'No; Aduanas dice expresamente que su lista es orientativa y no taxativa.',
    answer:
      'La ausencia de un producto no equivale a autorización. Verificá si intervienen MSP, MGAP, URSEC, Defensa, MIEM u otro organismo y pedí respuesta para el modelo o composición exactos.',
    category: 'productos-permisos',
    sourceIds: ['dna-productos'],
    basis: 'procedimiento',
    tags: ['lista', 'prohibido', 'permitido', 'no taxativa'],
  },
  {
    id: 'retencion-aleatoria',
    question: '¿Por qué retuvieron mi paquete si otros iguales pasaron?',
    shortAnswer:
      'Cualquier envío puede ser seleccionado para control; los criterios no son públicos.',
    answer:
      'El Código Aduanero somete todos los envíos postales a control y Aduanas informa que la retención puede ser selectiva o aleatoria. No existe una regla oficial del tipo “después de la tercera compra” o “por encima de tal monto te revisan”.',
    category: 'retenidos-reclamos',
    sourceIds: ['carou-141', 'dna-retenidos'],
    basis: 'norma',
    tags: ['retenido', 'aleatorio', 'control', 'por que a mi'],
    related: {
      label: 'Ver el plan completo para paquetes retenidos',
      to: '/problemas-con-la-aduana-uruguay#problema-retenido',
    },
  },
  {
    id: 'documentos-retenido',
    question: '¿Qué documentos llevo para liberar un paquete retenido?',
    shortAnswer: 'Identidad, guía, factura/orden, pago, medio usado y permisos que correspondan.',
    answer:
      'La vía presencial publicada pide cédula vigente, guía, factura y orden con valor y partes, comprobante de pago, instrumento usado, declaración de valor cuando corresponda y certificados de otros organismos. Si va un apoderado, lleva autorización y copia del documento del titular.',
    category: 'retenidos-reclamos',
    sourceIds: ['dna-retenidos', 'rg-dna-14-2026'],
    basis: 'procedimiento',
    tags: ['documentos', 'factura', 'tarjeta', 'guia', 'retenido'],
  },
  {
    id: 'estado-cuenta-tarjeta-retenido',
    question: '¿Aduanas puede pedirme la tarjeta o el estado de cuenta para liberar un envío?',
    shortAnswer:
      'Puede exigir respaldo del pago y del valor; llevá solo lo necesario para ese envío.',
    answer:
      'Puede pedirte datos del pago: la guía oficial para retenidos pide comprobante de pago impreso y el instrumento utilizado, además de factura y orden.\n' +
      'El Decreto 50/026 habilita a Aduanas a exigir la información y documentación necesaria. Eso no significa que el registro de franquicias reciba tu historial bancario.\n' +
      'Si te solicitan un estado de cuenta, pedí el motivo y ocultá movimientos ajenos cuando el trámite lo permita, dejando visibles titular, comercio, fecha y monto de esa compra.',
    category: 'retenidos-reclamos',
    sourceIds: ['decreto-50-026', 'dna-retenidos', 'mef-datos-franquicia'],
    basis: 'zona-gris',
    tags: ['estado de cuenta', 'resumen tarjeta', 'plastico', 'comprobante pago', 'privacidad'],
  },
  {
    id: 'despacho-simplificado-retenido',
    question: '¿Puedo liberar online un paquete retenido por courier?',
    shortAnswer:
      'No hay un formulario directo universal; el courier puede usar una vía simplificada en casos limitados.',
    answer:
      'Desde el 29 de mayo está operativo el despacho simplificado para operadores postales privados. Lo solicita el operador y solo procede si el control no exige modificar la guía, reliquidar ni investigar una posible sanción. Preguntale al courier si tu guía califica; si no, corresponde declaración previa o despacho presencial.',
    category: 'retenidos-reclamos',
    sourceIds: ['rg-dna-14-2026', 'comunicado-dna-21-2026'],
    basis: 'procedimiento',
    tags: ['liberar online', 'despacho simplificado', 'courier', 'retenido'],
  },
  {
    id: 'agenda-retenido',
    question: '¿Siempre tengo que ir personalmente a Aduanas?',
    shortAnswer:
      'No siempre: depende del operador y de cuál de las vías de la RG 14/2026 corresponda.',
    answer:
      'La resolución prevé despacho presencial, declaración previa y despacho simplificado del operador privado. Si se requiere presencia, agendá por el canal indicado para Correo o courier; no vayas sin confirmar administración, depósito, fecha y documentación.',
    category: 'retenidos-reclamos',
    sourceIds: ['rg-dna-14-2026', 'dna-retenidos'],
    basis: 'procedimiento',
    tags: ['agenda', 'presencial', 'correo', 'terminal cargas'],
  },
  {
    id: 'tarjeta-no-registrada',
    question: '¿Qué pasa si compré con una tarjeta que no registré?',
    shortAnswer:
      'Si ya estás registrado y el envío no coincide con tus datos, Aduanas puede no liberarlo.',
    answer:
      'La RG DNA 10/2026 exige consistencia para quienes optaron por registrarse. Actualizá o agregá tus medios de pago antes de comprar; el formulario permite varios y permite inactivar los anteriores.',
    category: 'retenidos-reclamos',
    sourceIds: ['rg-dna-10-2026', 'comunicado-dna-11-2026'],
    basis: 'norma',
    tags: ['tarjeta no registrada', 'inconsistencia', 'registro', 'retencion'],
  },
  {
    id: 'valor-procedencia-inexactos',
    question: '¿Qué sanción hay por declarar un valor u origen falso?',
    shortAnswer:
      'Puede aplicarse una multa del doble de los tributos omitidos y una prohibición por reiteración.',
    answer:
      'La Ley 20.446 prevé multa equivalente al doble de los tributos que debieron pagarse. Si se reitera dentro de doce meses, puede impedirse el uso del régimen durante los doce meses siguientes; antes del acto sancionatorio hay una vista de diez días hábiles.',
    category: 'retenidos-reclamos',
    sourceIds: ['ley-20446-632'],
    basis: 'norma',
    tags: ['subfacturar', 'valor falso', 'origen falso', 'multa', 'sancion'],
  },
  {
    id: 'discutir-valoracion',
    question: '¿Cómo discuto una valoración de Aduanas con la que no estoy de acuerdo?',
    shortAnswer:
      'Pedí el acto y fundamento por escrito; no hallamos un recurso simplificado general publicado.',
    answer:
      'La vista de diez días de la Ley 20.446 aplica cuando se abre el procedimiento sancionatorio por declaración inexacta, no a toda diferencia de valoración. Fuera de ese caso, pedí número de expediente, liquidación y fundamento y obtené asesoramiento; no dejamos un plazo inventado.',
    category: 'retenidos-reclamos',
    sourceIds: ['ley-20446-632', 'dna-retenidos'],
    basis: 'zona-gris',
    tags: ['valoracion', 'impugnar', 'recurso', 'vista', 'expediente'],
  },
  {
    id: 'plazos-abandono',
    question: '¿Cuánto tiempo tengo antes de que el paquete caiga en abandono?',
    shortAnswer:
      'Hay supuestos de 30 o 90 días desde el ingreso al país; no esperes a que venza el plazo.',
    answer:
      'La Ley 20.446 habilita abandono a los 30 días si hubo incumplimiento y no se pagaron tributos, o a los 90 días si la mercadería no fue retirada. Además, un talón generado por declaración previa vence a los 30 días.',
    category: 'retenidos-reclamos',
    sourceIds: ['ley-20446-631', 'rg-dna-14-2026'],
    basis: 'norma',
    tags: ['abandono', '30 dias', '90 dias', 'plazo', 'remate'],
  },
  {
    id: 'ya-en-abandono-remate',
    question: '¿Qué hago si Aduanas ya declaró el paquete en abandono o remate?',
    shortAnswer:
      'Pedí el acto y el expediente de inmediato; no asumas que todavía puede retirarse.',
    answer:
      'Una vez declarado el abandono, la situación ya no es la misma que una simple retención. Pedí por escrito la resolución, fecha, causal, expediente y estado de la mercadería. Si entendés que se computó mal el plazo o que ya habías cumplido, buscá asesoramiento aduanero con esos documentos; no publicamos una promesa de recuperación porque la norma no crea una reversión automática para todos los casos.',
    category: 'retenidos-reclamos',
    sourceIds: ['ley-20446-631'],
    basis: 'zona-gris',
    tags: ['abandono', 'remate', 'subasta', 'recuperar paquete', 'expediente'],
    related: {
      label: 'Ver el diagnóstico y generar un escrito',
      to: '/problemas-con-la-aduana-uruguay#problema-decomiso-subasta',
    },
  },
  {
    id: 'devolver-origen',
    question: '¿Puedo devolver a origen un producto restringido que no puedo liberar?',
    shortAnswer: 'Sí en el supuesto legal, a tu costo, antes del despacho y dentro de 30 días.',
    answer:
      'El Decreto 50/026 permite devolver mercadería gravada por IMESI o restringida sin autorización, siempre que todavía no se haya producido el despacho y no exista otro incumplimiento. El plazo es de 30 días y el costo es del interesado.',
    category: 'retenidos-reclamos',
    sourceIds: ['decreto-50-026', 'ley-20446-633'],
    basis: 'norma',
    tags: ['devolver origen', 'retorno', 'restringido', '30 dias'],
  },
  {
    id: 'almacenaje-courier',
    question: '¿Hay un máximo legal para almacenaje o “gestión” del courier?',
    shortAnswer:
      'No localizamos una tarifa máxima; son cargos contractuales que deben informarse claramente.',
    answer:
      'Pedí un desglose que separe tributos de Aduanas y precio del operador, y comparalo con la oferta o cotización original. Si aparece un cargo no informado o contradictorio, reclamá por escrito al courier y luego ante Defensa del Consumidor.',
    category: 'retenidos-reclamos',
    sourceIds: ['ley-17250', 'dna-retenidos'],
    basis: 'zona-gris',
    tags: ['almacenaje', 'gestion', 'courier', 'cargo', 'tarifa maxima'],
    related: {
      label: 'Usar el generador de reclamo',
      to: '/problemas-con-la-aduana-uruguay#problema-cobro-abusivo',
    },
  },
  {
    id: 'demora-tracking',
    question: 'Mi paquete no se mueve: ¿el tracking debe actualizarse cada 24 horas?',
    shortAnswer: 'No verificamos una regla de 24 horas para envíos internacionales.',
    answer:
      'Esa obligación aparece para encomiendas nacionales, no para el caso internacional. Reclamá formalmente al operador y exigí número de referencia; para reclamos internacionales el reglamento prevé respuesta preliminar en 15 días y resolución final en 90.',
    category: 'retenidos-reclamos',
    sourceIds: ['ursec-185-016', 'ley-19009'],
    basis: 'zona-gris',
    tags: ['demora', 'tracking', '24 horas', 'reclamo', 'courier'],
  },
  {
    id: 'paquete-roto-faltante',
    question: '¿Qué hago si el paquete llegó abierto, roto o incompleto?',
    shortAnswer: 'Dejá constancia al recibir y reclamá al operador dentro de 48 horas corridas.',
    answer:
      'No firmes conforme sin anotar el daño, fotografiá embalaje, peso, precinto y contenido, y exigí número de reclamo. El plazo del destinatario es de 48 horas desde la entrega; después puede operar una causal de exclusión.',
    category: 'retenidos-reclamos',
    sourceIds: ['ursec-185-016'],
    basis: 'norma',
    tags: ['roto', 'abierto', 'faltante', '48 horas', 'reclamo'],
    related: {
      label: 'Ver pasos e indemnización',
      to: '/problemas-con-la-aduana-uruguay#problema-roto-o-incompleto',
    },
  },
  {
    id: 'paquete-perdido-indemnizacion',
    question: 'Si el paquete se perdió, ¿quién cobra la indemnización postal?',
    shortAnswer:
      'Antes de la entrega el titular es el remitente; puede ceder sus derechos al destinatario.',
    answer:
      'En una compra online, normalmente el vendedor es el impositor y propietario postal hasta la entrega. Vos podés reclamar como destinatario, pero para cobrar la indemnización tasada puede hacer falta que el vendedor reclame o ceda sus derechos; la garantía del marketplace suele ser la vía práctica paralela.',
    category: 'retenidos-reclamos',
    sourceIds: ['ursec-185-016', 'ley-19009'],
    basis: 'norma',
    tags: ['perdido', 'indemnizacion', 'remitente', 'vendedor', 'cesion'],
  },
  {
    id: 'franquicia-viajero',
    question: '¿Cuánto puedo traer en la valija sin pagar?',
    shortAnswer: 'US$ 500 por vía aérea o marítima y US$ 300 por frontera terrestre.',
    answer:
      'Es una franquicia de equipaje distinta de la postal y puede usarse una vez por mes. Residentes y turistas tienen los mismos montos; los efectos personales compatibles con el viaje se analizan como equipaje, no como una compra postal.',
    category: 'viajeros-mudanzas',
    sourceIds: ['decreto-139-014', 'decreto-43-019'],
    basis: 'norma',
    tags: ['valija', 'viajero', '500', '300', 'aeropuerto', 'frontera'],
    related: {
      label: 'Calcular la franquicia de viajero',
      to: '/franquicia-viajero-uruguay',
    },
  },
  {
    id: 'excedente-viajero',
    question: '¿Qué pago si excedo la franquicia de equipaje?',
    shortAnswer:
      'El 50% sobre el valor que excede la franquicia, si la mercadería sigue calificando como equipaje.',
    answer:
      'Declarás el excedente con las facturas. Si por cantidad, naturaleza o variedad Aduanas entiende que hay finalidad comercial, deja de ser equipaje y pasa a otro régimen; no se resuelve simplemente pagando 50%.',
    category: 'viajeros-mudanzas',
    sourceIds: ['decreto-139-014', 'decreto-43-019'],
    basis: 'norma',
    tags: ['excedente', '50', 'equipaje', 'declarar'],
  },
  {
    id: 'telefono-laptop-usados-viaje',
    question: '¿Mi teléfono o laptop usados cuentan dentro de los US$ 500?',
    shortAnswer:
      'Pueden ser efectos personales, pero no existe una cantidad automática que blinde el caso.',
    answer:
      'El test es si los bienes son compatibles con uso o consumo personal y si su cantidad, naturaleza o variedad no hacen presumir fines comerciales. Un dispositivo en uso es distinto de varias unidades nuevas en caja; conservá prueba de uso o compra si el valor es alto.',
    category: 'viajeros-mudanzas',
    sourceIds: ['decreto-139-014'],
    basis: 'zona-gris',
    tags: ['telefono usado', 'laptop usada', 'efectos personales', 'valija'],
  },
  {
    id: 'varios-telefonos-viajero',
    question: '¿Puedo entrar con dos o tres teléfonos o computadoras?',
    shortAnswer:
      'No hay un número fijo; Aduanas evalúa si parecen efectos personales o mercadería comercial.',
    answer:
      'La norma usa cantidad, naturaleza y variedad, no una tabla por dispositivo. Explicá el uso de cada equipo y declaralo si corresponde; varias unidades nuevas, idénticas o embaladas para reventa elevan el riesgo de régimen general.',
    category: 'viajeros-mudanzas',
    sourceIds: ['decreto-139-014'],
    basis: 'zona-gris',
    tags: ['varios telefonos', 'varias laptops', 'uso personal', 'comercial'],
  },
  {
    id: 'herramientas-profesion-viajero',
    question: '¿Puedo traer cámara, herramientas o equipo de mi profesión?',
    shortAnswer:
      'Sí pueden integrar el equipaje; la norma contempla bienes relacionados con profesión o estudio.',
    answer:
      'Declarar que es para tu actividad no lo convierte automáticamente en importación comercial. La clave sigue siendo que parezca herramienta de trabajo propia y no inventario para vender, según cantidad, naturaleza y variedad.',
    category: 'viajeros-mudanzas',
    sourceIds: ['decreto-139-014'],
    basis: 'norma',
    tags: ['herramientas', 'camara', 'profesion', 'estudio', 'emprendimiento'],
  },
  {
    id: 'equipaje-no-acompanado',
    question: '¿Qué pasa si mando la PC o parte del equipaje por separado?',
    shortAnswer:
      'Es equipaje no acompañado, pero no verificamos que tenga la misma franquicia de US$ 500.',
    answer:
      'El Código Aduanero reconoce la categoría, pero las fuentes primarias revisadas no permiten afirmar qué monto aplica en ese caso. Consultá a Aduanas antes del envío y no uses automáticamente la calculadora de equipaje acompañado.',
    category: 'viajeros-mudanzas',
    sourceIds: ['carou-133'],
    basis: 'zona-gris',
    tags: ['equipaje no acompañado', 'pc aparte', 'enviar valija', 'mudanza parcial'],
  },
  {
    id: 'mudanza-uruguayo-retorna',
    question: '¿Qué puede traer un uruguayo que vuelve a vivir al país?',
    shortAnswer:
      'Con más de dos años afuera puede ingresar menaje, herramientas y un vehículo por la vía especial.',
    answer:
      'La Ley 18.250 prevé una franquicia por única vez para quien retorna a residir definitivamente: menaje, bienes vinculados a profesión u oficio y un vehículo propio con restricciones de transferencia. El trámite se prepara con el consulado; no es la franquicia postal.',
    category: 'viajeros-mudanzas',
    sourceIds: ['ley-18250-76', 'mudanza-retorno'],
    basis: 'norma',
    tags: ['mudanza', 'retorno', 'dos años', 'menaje', 'vehiculo'],
  },
  {
    id: 'turista-vs-residente',
    question: '¿Un turista extranjero tiene la misma franquicia de equipaje?',
    shortAnswer: 'Sí para equipaje; eso no le da la franquicia postal sin documento uruguayo.',
    answer:
      'La franquicia de viajero no distingue nacionalidad o residencia: US$ 500 aérea/marítima o US$ 300 terrestre. Es un régimen separado; recibir paquetes durante la estadía sigue las reglas postales y la franquicia postal exige documento uruguayo.',
    category: 'viajeros-mudanzas',
    sourceIds: ['decreto-139-014', 'decreto-43-019', 'decreto-50-026'],
    basis: 'norma',
    tags: ['turista', 'extranjero', 'residente', 'equipaje', 'franquicia postal'],
  },
  {
    id: 'reventa-no-franquicia',
    question: '¿Puedo usar la franquicia para traer productos y revenderlos?',
    shortAnswer:
      'No con franquicia; un envío comercial puede usar prestación única si cumple sus límites.',
    answer:
      'La franquicia exige uso personal. Un envío tratado como comercial puede quedar en la prestación única del 60% si no supera US$ 800, 20 kg ni contiene mercadería excluida; eso no reemplaza las obligaciones fiscales, permisos o formalización de una reventa habitual. Fraccionar inventario entre cédulas o declararlo como personal puede generar sanciones.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'ley-20446-632'],
    basis: 'norma',
    tags: ['reventa', 'negocio', 'inventario', 'comercial', 'emprendimiento'],
    related: {
      label: 'Ver cómo se importa legalmente para revender',
      to: '/importar-para-revender-uruguay',
    },
  },
  {
    id: 'empresa-rut',
    question: '¿Puedo importar a nombre de una empresa o usando RUT?',
    shortAnswer:
      'Una empresa no usa franquicia personal; puede corresponder prestación única o régimen general.',
    answer:
      'El régimen de prestación única admite titulares personas físicas o jurídicas si el envío no supera US$ 800 ni 20 kg y cumple las demás condiciones. La franquicia, en cambio, es exclusiva de personas físicas mayores de edad con documento uruguayo. Para una empresa, pedí al operador o despachante el tratamiento, factura, permisos y obligaciones fiscales antes del embarque.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-regimen-general'],
    basis: 'norma',
    tags: ['rut', 'empresa', 'persona juridica', 'factura empresa', 'importador'],
  },
  {
    id: 'ncm-clasificacion',
    question: '¿Qué es el NCM y tengo que saberlo para importar?',
    shortAnswer:
      'Es la clasificación arancelaria del producto; en un DUA determina tributos y controles.',
    answer:
      'El código NCM identifica la mercadería por composición y función, no solo por el nombre de tienda. En una importación general la clasificación forma parte del DUA y conviene que la determine el despachante con ficha técnica, materiales y uso. Para un envío postal personal no inventes un código si el portal no lo exige: describí el producto con precisión y aportá la documentación al operador.',
    category: 'importacion-comercial',
    sourceIds: ['dna-regimen-general'],
    basis: 'procedimiento',
    tags: ['ncm', 'codigo arancelario', 'clasificacion', 'dua', 'tributos'],
  },
  {
    id: 'flete-no-postal',
    question: '¿Puedo usar la franquicia si traigo la mercadería por flete propio o como carga?',
    shortAnswer:
      'Solo si jurídicamente es un envío postal gestionado por operadores postales; la carga común va por otra vía.',
    answer:
      'El régimen se define por la intervención de operadores postales públicos o privados y por un peso unitario de hasta 20 kg. Contratar transporte terrestre, marítimo o aéreo por cuenta propia no convierte la carga en encomienda postal. Antes de embarcar, preguntá al transportista bajo qué régimen y documento ingresará; si es carga general, corresponde analizar DUA, despachante, tributos y permisos.',
    category: 'importacion-comercial',
    sourceIds: ['carou-140', 'decreto-50-026', 'dna-regimen-general'],
    basis: 'norma',
    tags: ['flete propio', 'carga', 'transporte terrestre', 'maritimo', 'aereo', 'no postal'],
  },
  {
    id: 'regimen-general-800-20kg',
    question: '¿Qué pasa si el envío supera US$ 800 o 20 kg?',
    shortAnswer: 'Queda fuera de franquicia y prestación única y pasa al régimen general.',
    answer:
      'Aduanas publica la vía de importación general mediante DUA para esos casos, y también para mercadería con IMESI o que no cumpla las condiciones postales. Pedí una cotización completa antes de comprar: tributos, permisos, depósito y honorarios pueden superar el valor del bien.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-regimen-general'],
    basis: 'procedimiento',
    tags: ['mas 800', 'mas 20 kg', 'regimen general', 'dua'],
    related: {
      label: 'Ver quién declara y cuándo hay DUA',
      to: '/declarar-compra-exterior-uruguay#importacion-general',
    },
  },
  {
    id: 'despachante-mas-800',
    question: '¿Necesito despachante para un envío de más de US$ 800?',
    shortAnswer:
      'En la práctica Aduanas lo exige, aunque las normas generales publicadas dicen que no sería preceptivo.',
    answer:
      'La página operativa de la DNA indica despachante para importación general por encima de US$ 800. Sin embargo, Ley 20.446 art. 627, Decreto 50/026 art. 17 y CAROU art. 15 contienen exenciones amplias para envíos postales no comerciales. No recomendamos ir sin despachante: mostramos el conflicto para que puedas pedir el fundamento.',
    category: 'importacion-comercial',
    sourceIds: ['dna-regimen-general', 'ley-20446-627', 'decreto-50-026', 'carou-15'],
    basis: 'zona-gris',
    tags: ['despachante', '800', 'contradiccion', 'regimen general'],
  },
  {
    id: 'dos-dua-por-ano',
    question: '¿Una persona física solo puede hacer dos DUA por año?',
    shortAnswer: 'Aduanas lo publica, pero no localizamos la norma que establece ese límite.',
    answer:
      'La página del régimen general afirma “hasta dos DUA por año” para personas físicas. La Orden del Día 69/2012 a la que remite no contiene ese cupo y tampoco apareció en las normas 2026 revisadas. Tratá el límite como práctica oficial vigente, no como artículo de ley identificado.',
    category: 'importacion-comercial',
    sourceIds: ['dna-regimen-general'],
    basis: 'zona-gris',
    tags: ['dos dua', 'persona fisica', 'importador esporadico', 'año'],
  },
  {
    id: 'importar-sin-empresa',
    question: '¿Puedo importar sin tener empresa o RUT?',
    shortAnswer:
      'Sí para envíos personales y algunos casos puntuales; una actividad habitual debe formalizarse.',
    answer:
      'La franquicia es personal; la prestación única puede cubrir un envío comercial dentro de sus límites. La DNA también admite DUA de personas físicas de forma limitada según su página. Si importás de manera recurrente o para abastecer un negocio, consultá despachante, DGI y VUCE antes de comprar.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-regimen-general'],
    basis: 'procedimiento',
    tags: ['sin empresa', 'sin rut', 'persona fisica', 'importar', 'negocio'],
  },
  {
    id: 'prestacion-unica-para-revender',
    question: '¿Puedo usar el régimen del 60% para traer mercadería que voy a revender?',
    shortAnswer: 'Sí: la prestación única admite personas jurídicas y no exige uso personal.',
    answer:
      'Sí. Cumpliendo US$ 800 de factura, 20 kg y las exclusiones del art. 7 del Decreto 50/026, un envío para revender entra por esta vía sin DUA y sin despachante.\n' +
      'Lo que no cambia es la obligación fiscal de vender formalmente.\n' +
      'Esto es lo que dicen el decreto y la DNA:\n' +
      '- Art. 2: abre la prestación única a "los titulares, sean personas físicas o jurídicas" y no le pone la condición de uso personal.\n' +
      '- Arts. 3 y 4: regulan la franquicia, y ahí está la exigencia de uso personal y sin fines comerciales.\n' +
      '- La propia DNA: publica que "se pueden amparar personas jurídicas o personas físicas de cualquier edad".',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-prestacion-unica', 'dna-franquicia'],
    basis: 'norma',
    tags: ['revender', 'reventa', 'ecommerce', '60 por ciento', 'persona juridica', 'emprender'],
    related: {
      label: 'Ver la guía completa de importar para revender',
      to: '/importar-para-revender-uruguay',
    },
  },
  {
    id: 'donde-se-paga-el-60',
    question: '¿Dónde y cómo se paga el 60%?',
    shortAnswer: 'Se lo pagás al operador postal; no hay trámite ante DGI ni ante la Aduana.',
    answer:
      'El Decreto 50/026 art. 8 designa a los operadores postales como responsables por el pago de obligaciones tributarias de terceros: el courier o el Correo liquida el 60% (mínimo US$ 20 por envío) sobre el total de la factura original y le paga a la Aduana. Ojo con un detalle que confunde: la página de la DNA llama "monotributo" a ese pago único, y no tiene ninguna relación con el monotributo de DGI/BPS.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-prestacion-unica', 'ley-20446-627'],
    basis: 'norma',
    tags: ['pagar 60', 'donde se paga', 'operador postal', 'courier cobra', 'monotributo aduana'],
    related: {
      label: 'Ver el paso a paso del pago',
      to: '/importar-para-revender-uruguay',
    },
  },
  {
    id: 'empresa-antes-de-importar',
    question: '¿Tengo que abrir la unipersonal antes de importar o después?',
    shortAnswer: 'Para importar por el 60% no hace falta; para vender de forma habitual sí.',
    answer:
      'Aduana no pide RUT para liberar un envío bajo la prestación única: el régimen admite titulares personas físicas o jurídicas. Lo que exige empresa es vender de forma habitual, y eso se resuelve ante DGI y BPS, no ante la Aduana.\n' +
      'El segundo motivo para tener empresa aparece al escalar: la DNA publica que una persona física puede realizar hasta dos DUA por año, así que importar seguido por Régimen General se hace con empresa.\n' +
      'Si elegís monotributo, tené presente que el Decreto 220/998 art. 132 te hace pagar el IVA de la importación como no contribuyente: queda como costo, no como crédito.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-prestacion-unica', 'dna-regimen-general', 'decreto-220-998'],
    basis: 'norma',
    tags: ['unipersonal', 'empresa', 'rut', 'monotributo', 'antes de importar', 'formalizar'],
    related: {
      label: 'Elegir qué empresa abrir',
      to: '/que-empresa-abrir-uruguay',
    },
  },
  {
    id: 'ursec-bluetooth-excepcion',
    question: '¿Unos auriculares Bluetooth necesitan homologación de URSEC?',
    shortAnswer: 'No: URSEC exceptúa a los dispositivos que sólo usan Wi-Fi 4/5/6 y/o Bluetooth.',
    answer:
      'No, si operan únicamente con Bluetooth: URSEC interviene sobre el equipamiento emisor de radiofrecuencia, pero su propio trámite publica la excepción.\n' +
      '- Qué dice la excepción: "no es necesaria la intervención de URSEC para el ingreso al país de dispositivos que operen únicamente con las tecnologías Wifi4, Wifi5 y Wifi6 y/o Bluetooth".\n' +
      '- Si el equipo suma otra tecnología: la excepción no lo cubre.\n' +
      '- Si es un celular: no queda amparado, porque además usa redes móviles. URSEC lista expresamente las terminales de telecomunicaciones móviles.',
    category: 'productos-permisos',
    sourceIds: ['ursec-importacion'],
    basis: 'procedimiento',
    tags: ['ursec', 'bluetooth', 'wifi', 'auriculares', 'homologacion', 'radiofrecuencia'],
  },
  {
    id: 'ursea-cargadores-adaptadores',
    question: '¿Un cargador de celular necesita autorización de URSEA?',
    shortAnswer:
      'No hay autorización previa para cargadores; los adaptadores de enchufe y zapatillas sí la requieren.',
    answer:
      'No necesita autorización antes de comercializar, pero URSEA puede exigirle al importador que demuestre el cumplimiento del Reglamento de Seguridad de Productos Eléctricos de Baja Tensión.\n' +
      '- Por qué lo alcanza el reglamento: rige para los productos por encima de 50 V en corriente alterna, así que un cargador de pared queda dentro de su ámbito.\n' +
      '- Por qué no necesita autorización previa: la lista de productos que la necesitan (Anexos II, V y VI) es cerrada y no incluye cargadores ni fuentes de alimentación.\n' +
      '- Qué sí incluye esa lista: adaptadores, prolongadores, fichas y tomacorrientes, cables de instalación y otros.\n' +
      'Guardá igual la ficha técnica y el certificado del fabricante.',
    category: 'productos-permisos',
    sourceIds: ['ursea-productos'],
    basis: 'procedimiento',
    tags: ['ursea', 'cargador', 'adaptador', 'zapatilla', 'productos electricos', 'baja tension'],
  },
  {
    id: 'power-bank-courier-comercial',
    question: '¿Puedo importar power banks por courier para revender?',
    shortAnswer: 'En la práctica no: los operadores no transportan baterías de litio sueltas.',
    answer:
      'No por la vía puerta a puerta: un power bank es una batería de litio sin dispositivo asociado, y los operadores postales publican que no las transportan.\n' +
      'No es un permiso que se saque, es una restricción de transporte: esa vía se cae aunque el envío cumpla US$ 800 y 20 kg. Quedan dos opciones:\n' +
      '- Traerlos por carga: con documentación de mercancía peligrosa (DUA y despachante).\n' +
      '- Comprar en plaza: a un importador local.\n' +
      'Confirmá la política de tu operador antes de pagarle al proveedor.',
    category: 'productos-permisos',
    sourceIds: ['gripper-baterias', 'dna-productos', 'decreto-50-026'],
    basis: 'procedimiento',
    tags: ['power bank', 'bateria litio', 'courier', 'revender', 'transporte', 'iata'],
    related: {
      label: 'Ver los trámites por tipo de accesorio',
      to: '/importar-para-revender-uruguay',
    },
  },
  {
    id: 'muestras-equipamiento-negocio',
    question: '¿Una muestra o herramienta para mi emprendimiento es “comercial”?',
    shortAnswer:
      'No necesariamente; importa si es para uso propio o para venta y cómo luce la operación.',
    answer:
      'Una herramienta de trabajo para uso propio puede seguir siendo personal; mercadería destinada a revender no. No hay una tabla automática por tipo de bien: documentá finalidad, cantidad y uso, y ante valor alto o repetición pedí criterio previo a un despachante o a Aduanas.',
    category: 'importacion-comercial',
    sourceIds: ['decreto-50-026', 'dna-regimen-general'],
    basis: 'zona-gris',
    tags: ['muestra', 'herramienta', 'emprendimiento', 'uso propio', 'comercial'],
  },
  {
    id: 'franquicias-usadas-que-no-hice',
    question: '¿Qué hago si figuran franquicias usadas a mi nombre que yo no usé?',
    shortAnswer:
      'Mirá el detalle con identidad digital y denunciá; no hay procedimiento publicado que te devuelva el cupo.',
    answer:
      'Mirá cuántos envíos tenés registrados, denunciá en Aduana y usá el canal de datos personales, en ese orden. Pero no localizamos ningún procedimiento publicado para que te devuelvan un cupo que consumió un tercero.\n' +
      'No es un caso raro y no lo inventó Reddit, lo comunica la propia Aduana:\n' +
      '- Maniobra informada: el 21 de agosto de 2025 la DNA informó una en la que se usaron "más de 60 cédulas de identidad" para tramitar "más de 250 envíos en el último año".\n' +
      '- Denuncia de la DNA: la presentó por "presunto delito continuado de contrabando en concurrencia con presunto delito de usurpación de identidad".\n' +
      '- Registro de identidad de franquicias: la DNA lo abrió después justamente para eso. Su página dice que busca "evitando posibles fraudes o situaciones de usurpación de identidad, que lesionen los derechos de los consumidores".\n' +
      'Qué podés hacer, en orden:\n' +
      '- Primero, mirar el dato: antes de discutirlo, el trámite oficial "Consulte franquicias utilizadas" te muestra cuántos envíos tenés registrados bajo el régimen.\n' +
      '- Cómo se entra: con identidad digital. Para subir de usuario básico a nivel intermedio hay tres vías: videollamada, firma digital o presencial.\n' +
      '- No lo confundas: la consulta pública de franquicias es otra cosa, un cubo estadístico agregado que no muestra tu cupo personal.\n' +
      '- Segundo, denunciar: "Recepción de denuncias en aduana" es un trámite gratuito, que se puede hacer en línea, presencial o por teléfono al 0800 1855. Pedí número de expediente.\n' +
      '- Qué pide la denuncia: fecha y lugar de los hechos, autor o datos que lo identifiquen y una descripción clara de la situación, más la documentación de respaldo que tengas (capturas, correos, la propia consulta de franquicias).\n' +
      '- Tercero, tus datos: la DNA es responsable de la base y su página de Datos Personales habilita ejercer acceso, rectificación, actualización, inclusión o supresión escribiendo a DatosPersonales@aduanas.gub.uy.\n' +
      'Ese pedido se hace al amparo de la Ley 18.331 y con el procedimiento aprobado por la Resolución 04/2024 de la DNA. Es el canal de tus datos, no un recurso tributario, pero deja constancia fechada.\n' +
      'La parte que importa es lo que no encontramos: el procedimiento para que te devuelvan el cupo no está en ninguno de estos lugares:\n' +
      '- El Decreto 50/026.\n' +
      '- La RG DNA 10/2026, que creó el registro.\n' +
      '- La página del régimen de franquicia.\n' +
      '- El trámite de franquicias utilizadas.\n' +
      'Lo más parecido que publica la DNA es que un envío no ocupe uno de los tres lugares, pero con estos límites:\n' +
      '- Fecha: es de abril de 2023 y del régimen anterior.\n' +
      '- Condición: que "el operador postal transmita a la Dirección Nacional de Aduanas que a pedido de su cliente el envío correspondiente no queda amparado en la franquicia".\n' +
      '- Quién es el cliente: ahí es quien despachó el envío, no vos.\n' +
      'Registrate en el registro de identidad igual: no te devuelve lo consumido, pero cierra la puerta hacia adelante.\n' +
      'Último punto, sin dramatizarlo: el art. 632 de la Ley 20.446 apunta a "los titulares de operaciones de importación" que declararon inexactamente el valor o la procedencia, y concede una vista previa de diez días hábiles.\n' +
      'No decimos que se sancione a la víctima (no localizamos norma ni caso que lo diga), sino que el nombre que figura en esas operaciones es el tuyo. Por eso conviene tener la denuncia presentada y numerada antes de cualquier notificación.',
    category: 'retenidos-reclamos',
    sourceIds: [
      'dna-caso-60-cedulas',
      'dna-franquicias-utilizadas',
      'dna-denuncias-tramite',
      'dna-datos-personales',
      'dna-identidad-digital',
      'rg-dna-10-2026',
      'dna-cupo-orden-llegada',
      'ley-20446-632',
    ],
    basis: 'zona-gris',
    tags: [
      'suplantacion',
      'usurpacion de identidad',
      'robo de identidad',
      'usaron mi cedula',
      'franquicias que no use',
      'cupo consumido',
      'envios a mi nombre',
      'denuncia aduana',
      'datos personales',
    ],
    related: {
      label: 'Ver qué pasa cuando el cupo se agota',
      to: '/problemas-con-la-aduana-uruguay#problema-franquicia-agotada',
    },
  },
  {
    id: 'mercado-libre-internacional',
    question: '¿Cómo funciona la compra internacional de Mercado Libre? ¿Usa mi franquicia?',
    shortAnswer:
      'Usa tu misma franquicia: la plataforma no crea un cupo aparte y verifica el tuyo dos veces.',
    answer:
      'Sí, usa tu franquicia: no hay franquicia de Mercado Libre. El canal existe y su ayuda para Uruguay ofrece "productos enviados desde China" que llegan "sin trámites de aduana".\n' +
      'La ayuda aclara que corren "las siguientes normas vigentes en Uruguay". Esto es lo que publica la propia página:\n' +
      '- Franquicia anual: hasta US$ 800, usable "en un máximo de 3 envíos por año, en compras en Mercado Libre como en otras plataformas".\n' +
      '- Peso: máximo de 20 kg por envío.\n' +
      '- Titular: el nombre y número de identificación de la compra deben coincidir con los del titular del medio de pago.\n' +
      'Es el art. 4 del Decreto 50/026 escrito con las palabras de la plataforma.\n' +
      'Los importes tampoco son un recargo de la plataforma: con franquicia, exento de aranceles y con IVA del 22%; sin franquicia, el 60%.\n' +
      'El mínimo de US$ 20 por envío que la plataforma publica también sale de la norma, y de dos lugares distintos, el segundo con una salvedad:\n' +
      '- Prestación única: es el mínimo que fija la Ley 20.446 art. 627.\n' +
      '- IVA de los envíos postales: es el mínimo del art. 13 lit. B del Título 10 del Texto Ordenado 2023.\n' +
      '- Salvedad en el IVA: la plataforma no la menciona, pero ese mínimo no se aplica cuando el envío está "integrado exclusivamente por bienes cuya importación se encuentra exonerada de este impuesto".\n' +
      'No lo trates como el Import Fees Deposit de Amazon: ahí el checkout recauda una estimación. Acá rige el Decreto 50/026 art. 8:\n' +
      '- Liquidación y pago: los pone en cabeza del operador postal que desconsolida.\n' +
      '- Entrega: le prohíbe a ese operador entregarte la mercadería "hasta haber acreditado dicho pago" ante la DNA.\n' +
      'Lo que Mercado Libre sí publica es la contracara de eso, y conviene leerla antes de comprar: si en la segunda verificación ya no te quedan cupos, "la compra se canceló (no podrás retirarla), por lo que recibirás el reembolso".\n' +
      'O sea que un cupo mal contado no termina en un pago extra, termina en un paquete que no vas a recibir.\n' +
      'Dos aclaraciones más:\n' +
      '- Registro del emisor: el que Aduanas exige desde el 1.º de febrero de 2027 para exonerar el IVA en envíos elegibles de Estados Unidos de hasta US$ 200 no se aplica a los envíos desde China que describe esta ayuda de Mercado Libre.\n' +
      '- Tope de unidades: "un máximo de 5 unidades del mismo producto por orden" es una regla de la plataforma, no de la norma. Ninguna disposición fija ese número, el test legal de uso personal sigue siendo cualitativo.\n' +
      'Si necesitás saber quién responde por el envío, pedile a la plataforma el operador postal que hace la entrega y verificalo en el registro de URSEC: Mercado Libre es el marketplace, no el operador.',
    category: 'correo-courier-plataformas',
    sourceIds: [
      'ml-compra-internacional',
      'ml-paquete-cancelado',
      'decreto-50-026',
      'ley-20446-627',
      'todgi-t10-13',
      'dna-franquicia',
      'rg-dna-09-2026',
      'ursec-listado-operadores',
    ],
    basis: 'procedimiento',
    tags: [
      'mercado libre',
      'mercadolibre',
      'meli',
      'compra internacional',
      'productos del mundo',
      'china',
      'cupo cancelado',
      'reembolso',
    ],
    related: { label: 'Ver la guía de franquicia', to: '/franquicia-aduana-uruguay' },
  },
  {
    id: 'devolver-lo-importado-reembolso',
    question:
      '¿Me devuelven los impuestos si devuelvo lo que importé o si me mandan un reemplazo por garantía?',
    shortAnswer:
      'Lo pagado no vuelve; el reemplazo por garantía sí puede entrar sin tributar de nuevo, pero consume franquicia.',
    answer:
      'Por garantía, la DNA puede autorizar un reemplazo sin que vuelvas a pagar tributos. Si devolvés porque no te sirve o no te gustó, no localizamos ningún régimen que te reintegre los tributos pagados por un envío postal que después reexportás.\n' +
      'Son tres preguntas distintas y sólo una tiene buena respuesta. Los regímenes uruguayos de devolución de tributos miran para el otro lado:\n' +
      '- Devolución a la exportación: el Régimen de Devolución de Tributos a la Exportación que administra la DNA devuelve tributos al exportador.\n' +
      '- Régimen devolutivo ("draw back"): el art. 1 lit. C de la Ley 18.184 restituye lo pagado por importar insumos que después se exportan transformados, pero su art. 1 lo abre sólo a "los titulares de actividades industriales".\n' +
      'Ninguno de los dos alcanza al consumidor que devuelve una compra. El "retorno de mercadería" tampoco es esto; lo que sí tenés es contra el vendedor, no contra la Aduana:\n' +
      '- Retorno (CAROU art. 152): es para mercadería que tenía libre circulación antes de su exportación definitiva y vuelve al territorio aduanero, no para el consumidor que le devuelve una compra al vendedor del exterior.\n' +
      '- Contra el vendedor: la Ley 17.250 art. 16 te deja rescindir una compra a distancia. Tenés 10 días corridos si compraste desde el 1/1/2027, o 5 días hábiles si compraste antes. Eso puede devolverte el precio. No te devuelve el IVA ni el 60%.\n' +
      'Reemplazo por garantía: acá sí hay norma, y es buena. Leelo bien: es no volver a pagar, no recuperar lo pagado. El CAROU art. 159 prevé dos cosas:\n' +
      '- Sustitución: permite que la DNA autorice que la mercadería importada "que resulte defectuosa o inadecuada para el fin al que está destinada, sea sustituida, sin el pago de tributos, por otra de la misma clasificación arancelaria, calidad comercial, valor y características técnicas, que sea enviada gratuitamente, en razón de una obligación contractual o legal de garantía".\n' +
      '- Destino de la defectuosa: "deberá ser devuelta a origen exenta del pago de los tributos a la exportación, cuando corresponda, o podrá ser sometida a los destinos aduaneros de abandono o destrucción".\n' +
      'Y no es el trámite del carrito. El Decreto 98/015 fija un plazo y exige lo siguiente:\n' +
      '- Plazo (art. 7): un año desde el libramiento de la mercadería importada, prorrogable un año más por resolución fundada.\n' +
      '- Declaración (art. 8): ajustarse a las condiciones de la declaración de importación definitiva.\n' +
      '- Informe técnico (art. 8): tiene que probar que la mercadería es defectuosa o inadecuada.\n' +
      '- Documento de garantía (art. 8): tiene que comprobar la obligación legal o contractual de garantía vigente que implique sustituir la mercadería gratuitamente.\n' +
      'Tercera pregunta, la que nadie contesta en los hilos: el envío de reposición, ¿consume uno de los tres? Si entra por el régimen postal amparado en franquicia, sí. Las normas dicen esto:\n' +
      '- Cómo se cuentan: el Decreto 50/026 art. 4 lit. c cuenta hasta tres veces por año civil "independientemente de sus respectivos montos y características".\n' +
      '- Garantías, reposiciones y reenvíos: no hay excepción para ellos.\n' +
      '- Única excepción del artículo: la de su inciso final, que alcanza a libros y medicamentos de uso personal. La RG DNA 11/2026, en su num. 26, la extiende también a la cuenta de los tres envíos.\n' +
      'Antes de mandar nada al exterior, pedí por escrito a la DNA o a un despachante cuál de las dos vías corresponde a tu caso: el art. 159 no se activa porque el vendedor escriba "warranty replacement" en la guía.',
    category: 'franquicia-impuestos',
    sourceIds: [
      'carou-159',
      'carou-152',
      'decreto-98-015',
      'decreto-50-026',
      'rg-dna-11-2026',
      'ley-17250',
      // The only NEGATIVE half of this answer ("no hay régimen que te reintegre") used to hang on
      // nothing: the two regimes it points at as the exporter's had no link, and dna-regimen-general
      // — cited but unused by the text — was standing in for them. These two are what the reader
      // has to open to check the negative.
      'dna-devolucion-tributos-exportacion',
      'ley-18184-drawback',
    ],
    basis: 'norma',
    tags: [
      'devolver',
      'devolucion',
      'reembolso impuestos',
      'reemplazo',
      'reposicion',
      'garantia',
      'rma',
      'reexportar',
      'me devuelven el iva',
    ],
    related: {
      label: 'Ver tus derechos frente al vendedor',
      to: '/derechos-consumidor-compras-online',
    },
  },
  {
    id: 'libros-cd-dvd-iva',
    question: '¿Los libros y los CD, DVD o Blu-ray pagan IVA al importarlos? ¿Y con el 60%?',
    shortAnswer:
      'El libro está exonerado de todo tributo y tiene canal propio; el CD o DVD de obra musical o cinematográfica, sólo del IVA.',
    answer:
      'La respuesta cambia entera según el régimen que uses, y esa es la parte que casi nadie separa. Con FRANQUICIA la exoneración existe y sí llega a la importación, aunque lo más probable es que te liquiden el 22% igual. Si optás por el 60%, pagás igual.\n' +
      'Con FRANQUICIA, la exoneración sale del art. 38 del Título 10 del Texto Ordenado 2023:\n' +
      '- Libros (lit. H): exonera las enajenaciones de "Diarios, periódicos, revistas, libros y folletos de cualquier naturaleza, con excepción de los pornográficos".\n' +
      '- Música y cine (lit. P): exonera las de "Obras de carácter musical y cinematográfico, en formato de disco compacto (CD), disco de video digital (DVD) u otros soportes digitales y en celuloide".\n' +
      '- Importación (num. 3 lit. B): exonera además las importaciones de "Bienes cuya enajenación se exonera por este artículo".\n' +
      'Ese literal B es el puente: un CD de música o un DVD o Blu-ray de una película entran por la misma puerta que el libro.\n' +
      'Pero la exoneración es por la OBRA, no por el disco: un videojuego o un software en disco no son obra musical ni cinematográfica, así que no los cubre.\n' +
      'Con el libro, además, la exoneración va bastante más lejos que el IVA:\n' +
      '- Título 10, art. 41: exonera la importación de obras literarias, artísticas, científicas, docentes y material educativo de TODO tributo nacional, en cualquier soporte.\n' +
      '- Ley 15.913, art. 8 lit. C: lo repite agregando expresamente "los proventos, precios portuarios, recargos, tasa de movilización de bultos y demás gravámenes aduaneros y tasas consulares".\n' +
      'O sea que el libro no paga IVA, ni arancel, ni tasa consular. El CD y el DVD no llegan tan lejos: lo suyo es la exoneración del IVA.\n' +
      'Hay un detalle fino que conviene conocer. El art. 13 lit. B del mismo Título fija un mínimo de US$ 20 de IVA por envío postal, que funciona así:\n' +
      '- Salvedad: no se aplica cuando el envío está "integrado exclusivamente por bienes cuya importación se encuentra exonerada de este impuesto". Es decir que el mínimo corre siempre, salvo en ese caso.\n' +
      '- Un paquete de puros libros no paga ni ese mínimo; el mismo libro metido en la caja junto con unas zapatillas, sí.\n' +
      '- También con franquicia: ese piso de US$ 20 no es exclusivo del 60%, corre igual cuando usás franquicia, y es la parte que casi nadie publica.\n' +
      '- Compra chica de mercadería gravada: por eso puede terminar pagando US$ 20 de IVA aunque el 22% dé mucho menos.\n' +
      'Si optás por el 60%, el resultado es otro:\n' +
      '- Qué sustituye: el art. 627 de la Ley 20.446 define esa alícuota "en sustitución a toda tributación relativa a la importación definitiva o aplicable en ocasión de la misma, ya sea por concepto arancelario o tributo interno".\n' +
      '- Efecto de la exoneración: si la prestación única sustituye al IVA, exonerar el IVA no te descuenta nada: el 60% se aplica plano, sin mirar qué hay dentro del paquete.\n' +
      '- Es una opción, no un destino: la ley dice que el titular "podrá optar" por esa prestación, y ninguna norma, resolución ni FAQ dice que un libro tenga que pagar el 60% si no usás franquicia.\n' +
      'Para el libro hay un tercer canal que casi nadie nombra. La RG DNA 11/2026, en su num. 28 lit. c, define un campo "Tipo de envío" con estos códigos:\n' +
      '- G: franquicia.\n' +
      '- H: la prestación única.\n' +
      '- J: los envíos que "por su contenido, características, o por aplicación de la normativa vigente se encuentren exceptuados del pago de tributos".\n' +
      '- J/01: la subcategoría de J "Material al amparo de la Ley N.º 15.913/87".\n' +
      'El libro va en J/01: no es franquicia, no es 60% y no toca el cupo. El default del operador es G, así que el J/01 hay que pedirlo expresamente.\n' +
      'Ahora la advertencia honesta, porque es plata tuya y esto lo cobra otro: la cadena normativa es la de arriba, pero ninguna fuente administrativa publica esta exoneración.\n' +
      'No localizamos ningún pronunciamiento de la DNA sobre libros en el régimen postal, y hay tres fuentes que le dicen otra cosa al lector:\n' +
      '- Página del Régimen de Franquicia de la DNA: dice "Se tributa IVA por estas compras salvo, las siguientes situaciones que están exoneradas", lista sólo dos y no nombra libros ni CD ni DVD.\n' +
      '- Preguntas frecuentes del MEF: la guía tampoco menciona libros en ningún punto; su única exoneración de IVA es la de los US$ 200 por el TIFA.\n' +
      '- Mercado Libre: publica que con franquicia se paga IVA 22%, sin excepción por categoría.\n' +
      'Las dos situaciones que lista esa página de la DNA son los envíos desde países con acuerdo comercial (hoy Estados Unidos) hasta US$ 200 con el vendedor registrado, y los obsequios familiares.\n' +
      'Sumale que quien liquida y cobra no sos vos: el art. 8 del Decreto 50/026 pone la liquidación y el pago en cabeza del operador postal que desconsolida y le prohíbe entregarte la mercadería "hasta haber acreditado dicho pago".\n' +
      'Si te liquidan el 22%, tenés con qué discutirlo:\n' +
      '- Documentación: pedí la liquidación discriminada y guardá la factura del envío donde se vea que adentro va sólo un libro o un disco.\n' +
      '- Reclamo por escrito: invocá el art. 38 num. 1 lit. H (o lit. P) y num. 3 lit. B del Título 10 ante el operador postal y, si no lo corrige, ante la DNA.\n' +
      'Es un reclamo con norma detrás, no un capricho, pero contá con tener que hacerlo.\n' +
      'Sobre el cupo, hay tres textos que exceptúan a los libros:\n' +
      '- Decreto 50/026: el inciso final del art. 4 exceptúa "del límite establecido en el literal c) de US$ 800 (dólares de Estados Unidos de América ochocientos) a los libros y medicamentos de uso personal".\n' +
      '- RG DNA 11/2026: va más lejos, porque su num. 26 los exceptúa del num. 25 lit. b) V, que es el requisito donde viven los DOS límites.\n' +
      '- Página de la DNA: la de mercaderías con exoneraciones especiales dice que los libros amparados en la Ley 15.913 ingresan "sin restricción de frecuencia en el año civil" siempre que el valor de factura no supere los USD 1.000.\n' +
      'Los dos límites de ese num. 25 son: "Hasta 3 envíos por año civil por cada persona física, no debiendo la sumatoria de los valores de factura o declaraciones de valor de los EPI exceder los US$ 800… anuales".\n' +
      'Nada de esto alcanza al CD ni al DVD, que no están nombrados: un disco te consume cupo, un libro no.\n' +
      'Contá con tener que pelear la excepción de los libros, por cómo está publicada:\n' +
      '- Noticia oficial de la DNA: la del 28 de abril de 2026 afirma, sin mencionar la excepción, que todos los envíos amparados en franquicia consumen tanto el cupo en dólares como el de los tres envíos.\n' +
      '- Dónde no aparece: ni en la FAQ del MEF, ni en la de la DNA, ni en la página del régimen de franquicia, ni en la de Correo.\n' +
      '- Dónde vive: en una resolución escaneada y en una página secundaria.\n' +
      'Aparte, ese umbral de USD 1.000 no es un tope de exoneración, aunque la DNA lo publique como techo del canal postal.\n' +
      'Sale del inciso 2 del art. 8 de la Ley 15.913 y es la condición para que no sea preceptivo el despachante en el correo internacional.\n' +
      'Y una última aclaración, porque induce a error todo el tiempo. Cuando un courier publica "libros US$ 11,90/kg" o "libros/CD/DVD US$ 1,20/100 g", eso es TARIFA DE FLETE:\n' +
      '- Qué es: un precio por kilo más barato que el operador decide cobrar para esa categoría, no una exoneración de Aduana ni un beneficio fiscal.\n' +
      '- Flete y tributos: son dos líneas distintas de la misma factura y ninguna depende de la otra.',
    category: 'franquicia-impuestos',
    sourceIds: [
      'todgi-t10-38',
      'todgi-t10-41',
      'todgi-t10-13',
      'ley-15913',
      'ley-20446-627',
      'decreto-50-026',
      'rg-dna-11-2026',
      'dna-exoneraciones-especiales',
      // The counterpoint has to be as clickable as the conclusion: neither the DNA's franquicia
      // page nor the MEF guide lists books among the IVA exonerations, and ML publishes a flat 22%.
      'dna-franquicia',
      'mef-faq',
      'ml-compra-internacional',
    ],
    basis: 'norma',
    tags: [
      'libros',
      'cd',
      'dvd',
      'blu ray',
      'vinilo',
      'iva libros',
      'material educativo',
      'exento',
      'tarifa libros',
      'flete libros',
    ],
    related: {
      label: 'Calcular el costo de una compra',
      to: '/herramientas/calculadora-impuestos-importacion',
    },
  },
])

export function normalizeAduanaFaqText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

export function aduanaFaqHaystack(faq: AduanaFaq): string {
  return normalizeAduanaFaqText([faq.question, faq.shortAnswer, faq.answer, ...faq.tags].join(' '))
}

export function aduanaFaqSources(faq: AduanaFaq): AduanaFaqSource[] {
  return faq.sourceIds
    .map(id => ADUANA_FAQ_SOURCES[id])
    .filter((source): source is AduanaFaqSource => Boolean(source))
}

/**
 * The date to publish as the catalogue's last MODIFICATION — the visible "última actualización"
 * label and, above all, the `dateModified` of the FAQPage schema that Google reads.
 *
 * It is the latest of every review stamp, not ADUANA_FAQ_LAST_REVIEWED alone. Splitting the postal
 * pass into its own constant was right (a partial re-read must not backdate the other 90+ answers),
 * but rendering only ADUANA_FAQ_LAST_REVIEWED then published "nothing changed since 2026-07-26"
 * while two answers had been rewritten on 2026-08-10. Reviewed-in-full and modified are different
 * dates: keep ADUANA_FAQ_LAST_REVIEWED for the first, use this for the second, and never hardcode
 * either in a page. Any new partial stamp must be added to the list below.
 */
export function aduanaFaqLastModified(): string {
  const stamps = [
    ADUANA_FAQ_LAST_REVIEWED,
    ADUANA_FAQ_POSTAL_VERIFIED_AT,
    ADUANA_FAQ_IDENTIDAD_Y_TRIBUTOS_VERIFIED_AT,
    ADUANA_FAQ_CARGOS_OPERADOR_VERIFIED_AT,
    ADUANA_FAQ_HECHOS_IMPORTACION_VERIFIED_AT,
    ADUANA_FAQ_REGLAS_OCTUBRE_VERIFIED_AT,
    ADUANA_FAQ_REGISTRO_EMISOR_VERIFIED_AT,
  ]
  // ISO-8601 dates sort lexicographically, so the last one is the most recent.
  return [...stamps].sort().at(-1)!
}

export function aduanaFaqGroups(faqs: readonly AduanaFaq[] = ADUANA_FAQS) {
  return ADUANA_FAQ_CATEGORIES.map(category => ({
    ...category,
    items: faqs.filter(faq => faq.category === category.id),
  })).filter(group => group.items.length > 0)
}
