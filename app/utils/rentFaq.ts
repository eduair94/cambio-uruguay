// The comprehensive, categorised rental FAQ for /alquilar-en-uruguay.
//
// Single source of truth for every "how does renting in Uruguay work?" question,
// built from the doubts that actually recur on r/uruguay and r/montevideo and
// answered against PRIMARY sources (IMPO for laws, gub.uy for MEF/DGI/MVOT/ANV
// and Defensa del Consumidor, official pages for ANDA/Porto/BHU). Rendered as a
// grouped accordion and mapped into the page's FAQPage schema.
//
// PURE module (no Vue/Nuxt runtime) so it can be unit-tested in plain Node.
// Every fiscal/legal figure carries a source; provider terms are volatile, so
// re-check the links each review. Last reviewed: RENT_FAQ_LAST_REVIEWED.

export const RENT_FAQ_LAST_REVIEWED = '2026-08-10'

export type RentFaqCategoryId =
  | 'garantias'
  | 'deposito'
  | 'costos'
  | 'gastos-comunes'
  | 'precio'
  | 'reparaciones'
  | 'plazo'
  | 'contrato'
  | 'ingresos'
  | 'impuestos'
  | 'derechos'
  | 'situaciones'

export interface RentFaqCategory {
  id: RentFaqCategoryId
  title: string
  icon: string
}

/** Display order of the accordion groups. */
export const RENT_FAQ_CATEGORIES: readonly RentFaqCategory[] = Object.freeze([
  { id: 'garantias', title: 'Garantías', icon: 'mdi-shield-key-outline' },
  { id: 'deposito', title: 'Depósito en garantía', icon: 'mdi-cash-lock' },
  { id: 'costos', title: 'Comisión y servicios', icon: 'mdi-receipt-text-outline' },
  { id: 'gastos-comunes', title: 'Gastos comunes', icon: 'mdi-office-building-outline' },
  { id: 'precio', title: 'Precio y aumentos', icon: 'mdi-trending-up' },
  { id: 'reparaciones', title: 'Reparaciones y mantenimiento', icon: 'mdi-wrench-outline' },
  { id: 'plazo', title: 'Plazo, renovación y rescisión', icon: 'mdi-calendar-clock' },
  { id: 'contrato', title: 'Contrato y cláusulas', icon: 'mdi-file-document-outline' },
  { id: 'ingresos', title: 'Ingresos y sin recibo de sueldo', icon: 'mdi-cash-check' },
  { id: 'impuestos', title: 'Impuestos', icon: 'mdi-percent-outline' },
  { id: 'derechos', title: 'Derechos, desalojo y estafas', icon: 'mdi-scale-balance' },
  { id: 'situaciones', title: 'Situaciones especiales', icon: 'mdi-account-group-outline' },
])

export interface RentFaqEntry {
  q: string
  a: string
  cat: RentFaqCategoryId
  /** Primary source backing the answer, when there is a specific one. */
  sourceUrl?: string
  /** A page of this site that goes on from here. */
  link?: { to: string; label: string }
}

// NOTE: entries are appended by category below. The gap topics mined from Reddit
// (servicios, mascotas, subalquiler, extranjeros, temporario, vivienda social,
// regatear, aumento retroactivo, cuotas, cláusulas abusivas, desalojo,
// renovación de garantía, sin recibo) are researched and merged in the same
// shape, each with its primary source.
export const RENT_FAQ: readonly RentFaqEntry[] = Object.freeze([
  // --- Garantías ---
  {
    cat: 'garantias',
    q: 'No tengo garantía, ¿igual puedo alquilar?',
    a: 'Sí existe un régimen legal sin garantía, pero el propietario debe ofrecerlo y el contrato escrito debe acogerse expresamente a la Ley 19.889. La oferta es más escasa y los plazos de desalojo son más breves. También podés evaluar seguro, sumar ingresos de otras personas cuando el proveedor lo admita o acordar un depósito en el BHU.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/421',
  },
  {
    cat: 'garantias',
    q: '¿Puedo usar la garantía de otra persona?',
    a: 'Depende del proveedor. Porto permite componer ingresos de hasta cinco solicitantes y ANDA indica que puede evaluar un garante cuando el ingreso o la antigüedad no alcanzan. Esa persona asume una obligación real: no la agregues sin que entienda y acepte el contrato.',
  },
  {
    cat: 'garantias',
    q: '¿Una habitación o pensión usa las mismas garantías?',
    a: 'No necesariamente. La garantía estatal excluye habitaciones de pensiones e inquilinatos porque exige un área de uso exclusivo con cocina y baño. En pensiones se suelen pactar otras condiciones; pedí recibo, reglas y forma de salida por escrito.',
  },
  {
    cat: 'garantias',
    q: '¿Estoy en el clearing, puedo alquilar igual?',
    a: 'Sí. El seguro de alquiler te rechaza porque revisa tu historial (es excluyente), pero el depósito, el dueño directo, un garante y el régimen sin garantía no dependen de tu clearing, y la garantía estatal FGA lo tolera dentro de límites.',
    link: {
      to: '/alquilar-estando-en-clearing',
      label: 'Guía para alquilar estando en el clearing',
    },
  },

  // --- Depósito ---
  {
    cat: 'deposito',
    q: '¿Cuánto depósito pueden pedirme?',
    a: 'Para vivienda, el depósito en garantía no puede superar los cinco meses de alquiler (Ley 14.219). El depósito formal en garantía acordado entre las partes se canaliza por el BHU, que informa que puede integrarse hasta en diez pagos si ambas partes lo acuerdan y cobra un arancel de apertura del 5% del depósito.',
    sourceUrl: 'https://bhu.com.uy/ahorro/garantia-de-alquiler',
  },
  {
    cat: 'deposito',
    q: '¿El depósito de garantía se devuelve al terminar el contrato?',
    a:
      'Sí: el depósito es tuyo y funciona como respaldo, no como un pago al propietario. Al finalizar, se devuelve si entregás la vivienda en las condiciones pactadas y sin deudas.\n' +
      '- Descuentos: el propietario puede descontar alquileres o servicios impagos y los daños que excedan el desgaste normal por uso.\n' +
      '- Reparaciones a cargo del propietario: las que hacen a la habitabilidad (humedades, cañerías).\n' +
      '- Plazo y forma de devolución: deben figurar en el contrato. Leé esa cláusula antes de firmar.\n' +
      '- Si no te lo devuelven sin motivo: podés reclamar en Defensa del Consumidor.',
    sourceUrl:
      'https://www.gub.uy/ministerio-economia-finanzas/garantia-de-alquileres/derechos-obligaciones-del-inquilino',
  },

  // --- Comisión y servicios ---
  {
    cat: 'costos',
    q: '¿La comisión de la inmobiliaria se calcula sobre el alquiler o también sobre los gastos comunes?',
    a: 'Solo sobre el alquiler. La comisión de intermediación equivale a un mes de alquiler más IVA, en un único pago al firmar, y se calcula sobre el precio del alquiler, no sobre los gastos comunes. Por ejemplo, con un alquiler de $ 1.000 y gastos comunes de $ 500, la comisión se calcula sobre $ 1.000. Pedí siempre factura con el IVA discriminado.',
    sourceUrl: 'https://adiu.uy/articulo.aspx?id=271',
  },
  // La entrada de arriba responde la BASE DE CÁLCULO y se apoya en ADIU, que es
  // la gremial de las inmobiliarias: sirve para describir el uso de plaza, no
  // para decir a quién le toca pagar. Lo que la gente pregunta en los hilos es
  // otra cosa —"¿qué artículo me obliga?"— y la respuesta es que no hay ninguno.
  // Dato con fecha de caducidad: el estado de la reglamentación de la Ley 20.380
  // va ATRIBUIDO Y FECHADO ("al 9 de abril de 2026 el MEC informaba…"), no
  // concluido. La nota del MEC dice que sigue el diálogo para redactar el texto;
  // NO dice que el Registro esté inoperativo, así que eso no se publica. Lo que
  // no caduca es el art. 15 de la 20.380 (90 días para reglamentar), y ese es el
  // ancla normativa. Verificado el 2026-08-10 contra IMPO, DGI y MEC.
  {
    cat: 'costos',
    q: '¿Alguna norma obliga al inquilino a pagar la comisión inmobiliaria?',
    a:
      'No. Ninguna norma pone la comisión a cargo del inquilino. Que caiga entera sobre vos sale del contrato y del uso de plaza, no de la ley, y por eso es negociable.\n' +
      'Esto dicen las normas sobre quién la paga:\n' +
      '- Decreto-Ley 14.219: no dice nada sobre comisiones de intermediación.\n' +
      '- Ley 20.380: regula a los operadores inmobiliarios y les reconoce el derecho "al cobro de sus honorarios" (art. 5, literal C) sin decir quién los paga.\n' +
      '- Regla del corretaje: es la que queda. El art. 112 del Código de Comercio establece que todo derecho de corretaje, no mediando estipulación en contrario, será pagado proporcionalmente por las partes.\n' +
      'Es decir que, si no se pacta otra cosa, la comisión se reparte entre las dos partes.\n' +
      'El porcentaje tampoco es un arancel del Estado. De dónde sale y qué IVA lleva:\n' +
      '- Arancel: el único que la ley previó lo tenía que fijar un tribunal del Código de Comercio de 1865 y no hay uno oficial vigente.\n' +
      '- Uso del sector: por eso, el "mes de alquiler más IVA" es lo que publican las gremiales.\n' +
      '- IVA: la DGI aplica en principio la tasa básica del 22% (art. 34, Título 10 del Texto Ordenado 2023) a todo servicio que no esté exonerado ni gravado al 10%.\n' +
      'La Ley 20.380 sí exige una inscripción para ejercer, y también previó un plazo para reglamentarla:\n' +
      '- Inscripción: hay que estar inscripto en el Registro Nacional de Operadores Inmobiliarios (arts. 4 y 8).\n' +
      '- Plazo para reglamentarla: el art. 15 le dio al Poder Ejecutivo 90 días desde la entrada en vigencia, y ese plazo está largamente vencido.\n' +
      '- Estado de la reglamentación: al 9 de abril de 2026 el MEC informaba que seguía en diálogo con el sector para redactar el texto.',
    sourceUrl: 'https://www.impo.com.uy/bases/codigo-comercio/817-1865/112',
  },

  // --- Gastos comunes ---
  {
    cat: 'gastos-comunes',
    q: '¿Qué son los gastos comunes y quién los paga?',
    a: 'En un apartamento en propiedad horizontal, los gastos comunes ordinarios (limpieza, portería, ascensor, mantenimiento, saneamiento) los paga el inquilino como servicio accesorio, junto con UTE, OSE y tributos municipales. Los gastos extraordinarios y las obras estructurales del edificio corresponden al propietario. Pedí la última liquidación de gastos comunes antes de firmar para no llevarte sorpresas.',
    sourceUrl:
      'https://www.gub.uy/ministerio-economia-finanzas/garantia-de-alquileres/derechos-obligaciones-del-inquilino',
  },

  // --- Precio y aumentos ---
  {
    cat: 'precio',
    q: '¿Cada cuánto y con qué índice aumenta el alquiler?',
    a: 'El alquiler se reajusta cada 12 meses. En los contratos bajo la LUC (Ley 19.889), si no se pacta otra cosa, el ajuste anual es la variación del Índice de Precios al Consumo (IPC). Confirmá en el contrato el índice y la frecuencia antes de firmar y no aceptes una fórmula que no puedas explicar con tus palabras.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/422',
  },

  // --- Reparaciones ---
  {
    cat: 'reparaciones',
    q: '¿Quién paga una humedad o una reparación?',
    a: 'Las reparaciones que hacen a la habitabilidad de la vivienda (humedades, roturas de cañerías) son de cargo del propietario. Las reparaciones locativas que surgen del uso corriente corren por cuenta del inquilino. Documentá el problema con fotos y notificalo por un canal que deje constancia; si no se resuelve, consultá en Defensa del Consumidor.',
    sourceUrl:
      'https://www.gub.uy/ministerio-economia-finanzas/garantia-de-alquileres/derechos-obligaciones-del-inquilino',
  },
  // La regla abstracta de arriba (habitabilidad = propietario, locativas =
  // inquilino) no le sirve a nadie parado frente a la cisterna rota, y la
  // enumeración concreta no está donde todos la buscan: la ley de alquileres no
  // enumera reparaciones, el Código Civil sí. DOS TRAMPAS, las dos de redacción:
  // (1) en el art. 1820 num. 1º la cañería está del lado de CONSERVAR, no de
  // reponer —"reponiendo" rige solo paredes, revoques, baldosas y ladrillos—,
  // así que parafrasearlo al revés contradice la entrada de habitabilidad de acá
  // arriba y la de depósito, que ponen la cañería en el propietario. (2) La
  // pintura: el art. 76 del Decreto-Ley 14.219 tiene lista cerrada (A a E) y
  // "entregar pintado" no está, pero de ahí NO se sigue que la cláusula valga —
  // la nulidad puede venir de otro lado y el propio literal A anula la renuncia
  // anticipada a los derechos de la ley. Se publica la ausencia, no la validez.
  // Verificado el 2026-08-10 contra el texto vigente en IMPO.
  {
    cat: 'reparaciones',
    q: '¿Quién paga cada reparación: la cisterna, la instalación eléctrica, los vidrios, la pintura?',
    a:
      'Una cisterna o una instalación eléctrica que fallan por antigüedad o por cómo se construyeron son del dueño; un vidrio que rompiste o una cerradura que dejaste de mantener son tuyos. La pintura es el caso a mirar aparte.\n' +
      'La ley de alquileres no enumera reparaciones: el art. 1 del Decreto-Ley 14.219 remite al Código Civil, que las reparte así:\n' +
      '- Del propietario: todas las reparaciones necesarias salvo las locativas, e incluso las locativas cuando el deterioro vino de fuerza mayor, caso fortuito o mala calidad de la cosa arrendada (art. 1798).\n' +
      '- Tuyas: las locativas.\n' +
      '- Culpa de otros: también respondés por la de tu familia, dependientes, huéspedes y subarrendatarios (art. 1822).\n' +
      'Para casas, el art. 1820 enumera estas locativas:\n' +
      '- Interior de la casa: conservar la integridad interior de las paredes, azoteas, pavimentos y cañerías, reponiendo las paredes, revoques, baldosas o ladrillos que durante el arrendamiento se destruyan o se desencajen.\n' +
      '- Reponer los cristales (vidrios) quebrados en ventanas, puertas y tabiques.\n' +
      '- Mantener en estado de servicio puertas, ventanas y cerraduras.\n' +
      '- Conservar medianamente aseadas las paredes y pavimentos interiores.\n' +
      'Leelo con cuidado, porque acá se confunde todo el mundo: la cañería está del lado de conservar, no del de reponer ("reponiendo" rige solo paredes, revoques, baldosas y ladrillos).\n' +
      'Por eso una cañería que revienta por vetustez, defecto de construcción o caso fortuito vuelve a ser del propietario por los arts. 1798 y 1819, igual que la humedad.\n' +
      'El art. 1819 pone el techo: las locativas se reducen a mantener el edificio en el estado en que lo recibiste, y no respondés por los deterioros que vengan:\n' +
      '- Del tiempo y uso legítimo.\n' +
      '- De fuerza mayor o caso fortuito.\n' +
      '- De la mala calidad del edificio, su vetustez, la naturaleza del suelo o defectos de construcción.\n' +
      'En la pintura, el desgaste por uso no es tuyo, pero la cláusula de "entregar pintado" hay que mirarla con cuidado:\n' +
      '- Qué dice la ley: no figura entre las cláusulas nulas del art. 76 del Decreto-Ley 14.219, que trae una lista cerrada de cinco literales (A a E).\n' +
      '- Qué implica: no es nula por esa vía, así que no cuentes con que se caiga sola.\n' +
      '- Que no esté en esa lista tampoco significa que sea válida sí o sí: la nulidad podría venir de otro lado, y el propio literal A anula la renuncia anticipada a los plazos y derechos de la ley.\n' +
      'Si es válida o no ya es una discusión para dar con abogado y el contrato en la mano.\n' +
      'Lo práctico: negociá esa cláusula antes de firmar, no el día que entregás las llaves.',
    sourceUrl: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1820',
  },

  // --- Plazo, renovación y rescisión ---
  {
    cat: 'plazo',
    q: '¿Puedo alquilar por menos de un año?',
    a:
      'Depende del régimen. En el común (Ley 14.219) no podés: el plazo mínimo para vivienda es de dos años. Sí podés en el régimen sin garantía de la LUC o con un alquiler temporario.\n' +
      '- Régimen sin garantía (Ley 19.889): las partes pactan el plazo libremente, con prórroga automática si nadie avisa 30 días antes del vencimiento.\n' +
      '- Alquileres temporarios: son para estadías cortas (amueblados, por semanas o meses), se rigen por sus propias condiciones y suelen ser más caros por mes.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'plazo',
    q: '¿Puedo rescindir el contrato antes de tiempo?',
    a: 'Depende del régimen. En el régimen común (Ley 14.219), el inquilino puede rescindir después del primer año, avisando con 60 días de anticipación y pagando la indemnización que fije el contrato. En el régimen sin garantía de la LUC, el contrato suele poder terminarse con un preaviso menor, según lo pactado. Leé la cláusula de rescisión antes de firmar y avisá siempre por un medio que deje constancia.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/422',
  },

  // --- Ingresos y sin recibo ---
  {
    cat: 'ingresos',
    q: 'Trabajo por mi cuenta, ¿cómo pruebo mis ingresos?',
    a:
      'Si no tenés recibo de sueldo, la garantía o la inmobiliaria suele pedir un certificado de ingresos firmado por un contador público, acompañado de facturas, movimientos bancarios o tu situación en DGI y BPS.\n' +
      'Como referencia, las garantías miran que el alquiler no supere cierto porcentaje de tu ingreso.\n' +
      'Por ejemplo, Porto asegura hasta el 30% del ingreso líquido y ANDA pide que el alquiler no pase el 40% del ingreso nominal.',
  },

  // --- Impuestos ---
  {
    cat: 'impuestos',
    q: '¿Puedo descontar el alquiler de mis impuestos (IRPF o IASS)?',
    a:
      'Sí. Si generás IRPF por rentas de trabajo (o cobrás jubilación o pensión gravada por IASS) y alquilás tu vivienda permanente, podés computar un crédito fiscal del 8% del alquiler efectivamente pagado en el año.\n' +
      'Los requisitos son:\n' +
      '- Contrato escrito (aunque esté vencido) con plazo de un año o más.\n' +
      '- Ser titular del contrato.\n' +
      '- Identificar al arrendador con nombre y cédula o RUC.\n' +
      'No hace falta que el contrato esté inscripto.\n' +
      'El crédito se reclama en la declaración jurada de IRPF (formularios 1102 o 1103).\n' +
      'Si el crédito supera tu IRPF y cobrás jubilación gravada, el excedente se imputa al IASS.',
    sourceUrl:
      'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/credito-fiscal-arrendamiento-inmuebles-irpf',
  },

  // --- Derechos, desalojo y estafas ---
  {
    cat: 'derechos',
    q: '¿Qué hago si ya recibí una intimación o aviso de desalojo?',
    a: 'No ignores plazos ni confíes solo en redes. Contactá la Defensoría Pública, un consultorio jurídico gratuito o un abogado y llevá contrato, recibos, mensajes y la notificación completa. Defensa del Consumidor no interviene cuando la acción judicial ya comenzó.',
  },

  // --- Servicios (UTE/OSE/saneamiento/contribución) ---
  {
    cat: 'costos',
    q: 'Si alquilo una vivienda, ¿quién paga la luz (UTE), el agua (OSE), el saneamiento y los gastos comunes?',
    a:
      'Los pagás vos, el inquilino. La ley de alquileres (art. 77 del Decreto-Ley 14.219) dice que el pago de los consumos, gastos comunes u otros servicios accesorios a la locación es de cargo del arrendatario.\n' +
      'El MEF lo confirma: al inicio del contrato tenés que poner a tu nombre la energía eléctrica (UTE) y el agua (OSE), y abonar UTE, OSE, gastos comunes, impuestos municipales y la tarifa de saneamiento.\n' +
      'Ojo: si no los pagás, el arrendador puede gestionar el pago y trasladártelo con un 10% de recargo.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'costos',
    q: '¿La contribución inmobiliaria la pago yo como inquilino o la paga el dueño?',
    a:
      'En principio la paga el dueño: la contribución inmobiliaria es un gravamen a cargo del propietario, no tuyo.\n' +
      'Qué te pueden cobrar y qué no:\n' +
      '- Cláusula nula: el art. 76 del Decreto-Ley 14.219 declara nula la que ponga a cargo del arrendatario el pago de gravámenes que las leyes y ordenanzas pongan a cargo del propietario.\n' +
      '- Excepción: los tributos cuyo presupuesto de hecho sea el uso u ocupación de la finca sí corresponden al inquilino.\n' +
      'Confirmá siempre lo que diga tu contrato.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'costos',
    q: '¿La conexión de internet la tengo que pagar yo o el propietario?',
    a: 'La ley de alquileres no menciona expresamente internet, así que no hay una norma que lo imponga a una parte u otra: se define en lo que pacten en el contrato. En la práctica, como es un servicio que vos contratás y ponés a tu nombre para tu propio uso, lo habitual es que lo pague el inquilino, del mismo modo que UTE y OSE. Revisá tu contrato porque puede establecer algo distinto.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },

  // --- Mascotas ---
  {
    cat: 'situaciones',
    q: '¿El propietario puede ponerme una cláusula de "no mascotas"? ¿Es válida?',
    a:
      'Sí, en un contrato de alquiler de vivienda el propietario puede incluir una cláusula que prohíba tener mascotas y, en principio, es válida.\n' +
      '- Qué dice la ley: el régimen de arrendamientos (Decreto-Ley 14.219) no obliga a aceptar animales ni prohíbe ese tipo de cláusula.\n' +
      '- Qué rige entonces: la libertad contractual, o sea que lo que firmás te obliga.\n' +
      '- Si lo prohíbe el edificio: es distinto el caso de una prohibición impuesta por el reglamento.\n' +
      'Consejo: negociá y dejá por escrito cualquier excepción antes de firmar.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'situaciones',
    q: 'El reglamento de copropiedad prohíbe mascotas. ¿Vale? ¿Me pueden hacer sacar el perro?',
    a:
      'Hoy, un reglamento de copropiedad puede prohibir mascotas. Si lo prohíbe expresamente, la prohibición es en principio exigible, aunque hay una discusión jurídica fuerte.\n' +
      '- A quiénes obliga: al estar otorgado por escritura e inscripto en el Registro, obliga incluso a los sucesores y ocupantes (Ley 10.751 de Propiedad Horizontal).\n' +
      '- Qué se discute: parte de la doctrina sostiene que prohibir mascotas por reglamento sería inválido, porque ciertos derechos solo pueden limitarse por ley de interés general.\n' +
      'No es una postura zanjada, así que ante un conflicto conviene asesorarte con abogado o escribano.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/10751-1946',
  },
  {
    cat: 'situaciones',
    q: '¿Ya hay una ley que "prohíbe prohibir" mascotas en los edificios (2026)?',
    a:
      'Cuidado con eso: al día de hoy NO hay una ley nacional vigente que anule las prohibiciones de mascotas en edificios.\n' +
      'Hubo un proyecto, con este recorrido:\n' +
      '- Qué decía: declaraba nulas las cláusulas que prohíban animales de compañía, y el propio proyecto preveía que NO sería retroactivo.\n' +
      '- En el Parlamento: Diputados lo aprobó, pero quedó sin votarse en el Senado y caducó.\n' +
      '- Después: se retomó la iniciativa sin sanción definitiva confirmada.\n' +
      'Como no es ley vigente, tomalo como proyecto en trámite y verificá el estado actual antes de decidir.',
    sourceUrl:
      'https://www.montevideo.com.uy/Noticias/Diputados-aprobo-ley-que-prohibe-prohibir-tenencia-de-mascotas-en-edificios-uc885056',
  },

  // --- Subalquiler / compartir ---
  {
    cat: 'situaciones',
    q: '¿Puedo subalquilar el apartamento que alquilo o compartirlo con un roommate? ¿Necesito permiso del dueño?',
    a:
      'Por regla general sí podés subarrendar, salvo que el contrato te lo prohíba expresamente. Compartir con un roommate mediante subalquiler parcial entra en esta lógica.\n' +
      'El artículo 1791 del Código Civil dice que el arrendatario puede subarrendar con estas condiciones:\n' +
      '- Objeto: tiene que ser el mismo para el que arrendó.\n' +
      '- Plazo: tiene que estar dentro del suyo.\n' +
      '- Prohibición: no se le tiene que haber prohibido de forma expresa. El artículo aclara que la cláusula de prohibición se interpreta estrictamente.\n' +
      'Revisá tu contrato: si nada dice, en principio podés; si prohíbe subarrendar, necesitás el consentimiento del dueño.',
    sourceUrl: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1791',
  },
  {
    cat: 'situaciones',
    q: '¿Es lo mismo subarrendar que ceder el contrato a otra persona?',
    a:
      'No, son cosas distintas: para ceder el contrato necesitás que el propietario lo autorice; subarrendar sí está permitido, salvo prohibición expresa.\n' +
      '- Ceder el arriendo: es transferirle tu contrato entero a otro para que ocupe tu lugar. Según el artículo 1791 del Código Civil, el arrendatario NO tiene esa facultad, salvo que el propietario lo autorice.\n' +
      '- Subarrendar: es alquilarle a un tercero una parte o el todo, manteniéndote vos como inquilino frente al dueño.\n' +
      'Además, si cobrás por el subarriendo más de lo que pagás, el arrendador puede subirte el alquiler o rescindir (art. 68 del Decreto-Ley 14.219).',
    sourceUrl: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1791',
  },

  // --- Extranjeros ---
  {
    cat: 'situaciones',
    q: 'Soy extranjero recién llegado, sin historia crediticia ni ingresos locales. ¿Qué opciones tengo para alquilar?',
    a:
      'Tu opción más accesible es el depósito de garantía en el BHU: depositás plata como garantía y el banco no te hace estudio de crédito ni revisa el clearing, así que tu falta de historia local no importa.\n' +
      'El tope legal para vivienda es 5 meses de alquiler (Decreto-Ley 14.219, art. 38), aunque podés acordar menos.\n' +
      'Otras salidas:\n' +
      '- Adelantar meses.\n' +
      '- Fondo de Garantía de Alquileres del Estado: exige ingreso líquido formal de 15 a 100 UR.\n' +
      '- Alquiler temporario/amueblado: en general alcanza con depósito.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/38',
  },
  {
    cat: 'situaciones',
    q: '¿Me piden cédula uruguaya para alquilar o sirve el pasaporte o DNI de mi país?',
    a:
      'Para las garantías institucionales sí necesitás cédula uruguaya. En la práctica, la mayoría de inmobiliarias y propietarios también la piden, y el pasaporte no siempre lo aceptan como sustituto.\n' +
      'La cédula uruguaya la sacás al iniciar la residencia.\n' +
      'Qué se pide en cada caso:\n' +
      '- ANDA: pide cédula de identidad vigente.\n' +
      '- FGA del Estado: exige documento nacional de identidad.\n' +
      '- Alquileres temporarios/amueblados o por plataformas: ahí el pasaporte sí suele alcanzar.\n' +
      'Que las inmobiliarias exijan cédula es práctica de mercado, no una obligación legal, así que puede variar.',
    sourceUrl: 'https://www.gub.uy/tramites/fga-garantia-alquiler',
  },

  // --- Temporario / AirBnb ---
  {
    cat: 'situaciones',
    q: '¿Qué diferencia legalmente a un alquiler temporario (amueblado, tipo Airbnb) de uno permanente?',
    a:
      'La diferencia central es el PLAZO y la zona, no los muebles ni el precio: lo que la ley mira es que sea zona turística y plazo corto.\n' +
      'El Decreto-Ley 14.219 saca del régimen general a las viviendas alquiladas por temporada. Las diferencias son estas:\n' +
      '- Temporario: el Decreto-Ley define el contrato por temporada como el arrendamiento en zonas turísticas cuyo plazo no supere los 120 días. Tiene desalojo exprés.\n' +
      '- Permanente de casa-habitación: cae bajo la ley, con plazos mínimos y protección al inquilino.\n' +
      'Los muebles y el precio por mes no están regulados: en el temporario se pactan libremente. "Amueblado" o "AirBnb" es una descripción comercial.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'situaciones',
    q: 'Si soy propietario y alquilo por Airbnb/Booking, ¿cómo tributo?',
    a:
      'Si sos residente fiscal y simplemente cedés el inmueble (aunque amueblado) sin montar una estructura tipo hotel, la renta es rendimiento de capital inmobiliario (IRPF Categoría I).\n' +
      'Los impuestos cambian según lo que ofrezcas:\n' +
      '- Si sólo cedés el inmueble: la DGI aplica el 12% sobre la renta neta computable, con anticipos/retenciones del 10,5% sobre los ingresos brutos. El arrendamiento está exonerado de IVA.\n' +
      '- Si sumás servicios de hospedaje (limpieza durante la estadía, ropa de cama con recambio, desayuno): la actividad puede pasar a hospedaje gravado por IVA (10%) y tributar como IRAE.\n' +
      'También hay obligaciones de declaración y de registro:\n' +
      '- Declaración: desde el 1.º de julio de 2026 las plataformas le informan a la DGI cada alquiler (Resolución 1518/026), así que la renta hay que declararla igual.\n' +
      '- Ministerio de Turismo: aparte de los impuestos, si das algún servicio adicional tenés que inscribirte (Decreto 338/026).\n' +
      'Confirmá tu caso con un contador o la DGI.',
    sourceUrl:
      'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-rendimientos-capital-inmobiliario-0',
  },

  // --- Vivienda social / programas del Estado ---
  {
    cat: 'situaciones',
    q: '¿Qué es el alquiler con opción a compra del MVOT/ANV y quién califica?',
    a:
      'Es un programa que te deja comprar tu vivienda sin ahorro previo: pagás un alquiler que después se toma como el ahorro exigido para el préstamo.\n' +
      'Para calificar tenés que cumplir todo esto:\n' +
      '- Tener entre 18 y 55 años.\n' +
      '- No ser propietario.\n' +
      '- No tener embargos ni categoría 5 en la central de riesgos del BCU.\n' +
      '- Tener a cargo un menor o persona con discapacidad.\n' +
      '- Ingresos del núcleo: no pueden superar 40 UR (1 integrante), 60 UR (2), 72 UR (3), 84 UR (4) o 96 UR (5).\n' +
      'Te inscribís contactando al MVOT o en oficinas del interior con llamados abiertos; hay entrevista y sorteo.',
    sourceUrl:
      'https://www.gub.uy/ministerio-vivienda-ordenamiento-territorial/politicas-y-gestion/alquiler-opcion-compra',
  },
  {
    cat: 'situaciones',
    q: '¿Cómo funciona el Fondo de Garantía de Alquiler (FGA) del Estado y quién puede pedirlo?',
    a:
      'Te dan un certificado de garantía con respaldo del Estado para alquilar sin conseguir un garante particular. El FGA lo gestiona la ANV junto al MVOT y la Contaduría General de la Nación.\n' +
      'El núcleo familiar tiene que cumplir estos requisitos:\n' +
      '- Ingresos: tener un ingreso líquido formal de entre 15 y 100 UR.\n' +
      '- Propiedad: no ser propietario en el mismo departamento.\n' +
      '- Otras garantías: no tener otra garantía del Estado.\n' +
      'El alquiler máximo garantizado es de 18 UR (21 UR para viviendas promovidas).\n' +
      'Se solicita en Montevideo y Canelones en oficinas del MVOT y en el resto del país en la ANV.',
    sourceUrl: 'https://www.anv.gub.uy/fondo-de-garantia-de-alquiler',
  },
  {
    cat: 'situaciones',
    q: '¿Y si no quiero alquilar sino acceder a vivienda propia: cooperativas de ayuda mutua o MEVIR?',
    a:
      'Hay dos caminos según dónde vivas: las cooperativas de vivienda de ayuda mutua (FUCVAM) y, para el medio rural, MEVIR.\n' +
      'Las cooperativas son grupos de familias que construyen en conjunto aportando horas de trabajo. Se registra la cooperativa en INACOOP y se tramita el préstamo ante DINAVI-MVOT.\n' +
      'MEVIR exige:\n' +
      '- Edad: 18 años o más con personas a cargo (o 21 sin).\n' +
      '- Necesidad de vivienda: tiene que ser comprobable.\n' +
      '- Vínculo con la zona: residencia o trabajo en la zona los últimos 3 años.\n' +
      '- Ayuda mutua: disponibilidad para hacerla.\n' +
      'En MEVIR te inscribís en los llamados públicos por localidad. Los topes de ingreso varían por llamado.',
    sourceUrl: 'https://www.gub.uy/mevir/vivienda-nueva',
  },

  // --- Regatear / precio de mercado ---
  {
    cat: 'precio',
    q: '¿Se puede regatear o negociar el precio del alquiler?',
    a:
      'Sí, se puede. El valor publicado es un punto de partida negociable, no una cifra cerrada.\n' +
      'En Uruguay no hay un precio de alquiler fijado por el Estado: el monto lo pactan libremente las partes de común acuerdo (Decreto-Ley 14.219).\n' +
      'Para negociar, tené en cuenta:\n' +
      '- Con quién tratás: tenés más margen con un dueño directo que con una inmobiliaria grande, porque el particular decide solo y suele tener más flexibilidad.\n' +
      '- Cuánto ofertar: no perdés nada en ofertar por debajo de lo pedido, sobre todo si la unidad lleva tiempo publicada.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'precio',
    q: '¿Cómo sé si el precio que me piden es razonable para la zona?',
    a:
      'Compará contra los datos del INE, que publica el promedio real de los contratos vigentes (Indicadores de Actividad Inmobiliaria).\n' +
      'El alquiler promedio del país rondaba los $ 21.000 a comienzos de 2026.\n' +
      'Por barrio de Montevideo hay diferencias grandes:\n' +
      '- Los más caros: Carrasco, Punta Carretas, Malvín y Pocitos.\n' +
      '- Los más baratos: zonas como Casavalle o Manga.\n' +
      'Usá esos datos como referencia relativa (qué zona es cara vs. barata). Si te piden bastante por encima del promedio de la zona, tenés un buen argumento para negociar.',
    sourceUrl: 'https://www.gub.uy/instituto-nacional-estadistica/tematica/iai-alquileres',
  },

  // --- Aumento retroactivo / reajuste ---
  {
    cat: 'precio',
    q: 'Si estuve un tiempo sin que me aumentaran, ¿me pueden cobrar el aumento RETROACTIVO de golpe?',
    a:
      'Depende del régimen y de si el reajuste era legal o pactado.\n' +
      'En los contratos viejos del Decreto-Ley 14.219 (permiso de construcción anterior al 2/6/1968):\n' +
      '- Reajuste: es de orden público y se devenga automáticamente cada 12 meses, así el propietario no lo haya aplicado.\n' +
      '- Diferencias acumuladas: se pueden reclamar (sujetas a la prescripción de las deudas de alquiler).\n' +
      'Si el reajuste dependía de pactarse (régimen LUC o libre) y nunca se pactó ni comunicó, el arrendador no puede inventar un retroactivo por encima de lo acordado.\n' +
      'Ante un reclamo grande, asesorate.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/15',
  },
  {
    cat: 'precio',
    q: 'Mi contrato está vencido pero sigo pagando. ¿Qué pasa con la prórroga y los aumentos?',
    a:
      'Que el contrato esté vencido no borra los reajustes: mientras ocupás y pagás, el reajuste de tu régimen sigue corriendo cada 12 meses.\n' +
      'En el régimen LUC (Ley 19.889):\n' +
      '- Prórroga: el contrato se prorroga automáticamente por igual plazo salvo que una parte avise con preaviso no menor a 30 días.\n' +
      '- Aumentos: durante esa prórroga se sigue aplicando el ajuste pactado (o el IPC anual por defecto si el precio está en pesos).\n' +
      'En el régimen del Decreto-Ley 14.219, durante la prórroga legal el precio se sigue actualizando anualmente.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/422',
  },

  // --- Pagar en cuotas / adelantos ---
  {
    cat: 'deposito',
    q: '¿El depósito en garantía lo puedo pagar en cuotas?',
    a: 'Sí. Si la garantía es del BHU, el monto se puede integrar hasta en 10 pagos, pero tenés que acordarlo con el arrendador; no es un derecho automático. Mientras lo pagás en cuotas, es el arrendador quien controla que vayas depositando, con los comprobantes. El BHU cobra un arancel del 5% del monto del depósito y la cuenta es en Unidades Indexadas. Para vivienda el tope es el equivalente a 5 meses de alquiler.',
    sourceUrl:
      'https://www.bhu.com.uy/preguntas-frecuentes/garantia-de-alquiler/quiero-abrir-una-cuenta',
  },
  {
    cat: 'deposito',
    q: '¿Me pueden exigir pagar varios meses de alquiler por adelantado?',
    a:
      'No. Como máximo, un mes adelantado.\n' +
      'Así funciona cada pago:\n' +
      '- Alquiler adelantado: el artículo 422 de la LUC (Ley 19.889) es tajante: en ningún caso el arrendador puede exigir el pago anticipado de más de una mensualidad.\n' +
      '- Alquiler de cada mes: salvo que se pacte otra cosa, se paga por mes vencido, dentro de los primeros diez días de cada mes.\n' +
      '- Depósito en garantía: ojo, el tope de un mes no se refiere a este depósito, que es una garantía aparte y puede equivaler a varios meses.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/422',
  },

  // --- Cláusulas abusivas / contrato ---
  {
    cat: 'contrato',
    q: '¿La ley de alquileres es de orden público? ¿Puedo renunciar a sus protecciones si me lo ponen en el contrato?',
    a:
      'Sí, es de orden público y no podés renunciar válidamente a sus protecciones.\n' +
      'Esto pasa según el caso:\n' +
      '- Renuncia anticipada: el art. 76 literal A del Decreto-Ley 14.219 declara expresamente nula la de los plazos, derechos y demás disposiciones de la ley.\n' +
      '- Si firmás una cláusula así: aunque renuncies al plazo mínimo o a otros derechos, esa cláusula no vale y se tiene por no puesta.\n' +
      '- Régimen distinto: es el de "arrendamiento sin garantía" de la LUC (2020), de contratación más libre, que el propio inquilino elige al acogerse a él.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/76',
  },
  {
    cat: 'contrato',
    q: '¿Pueden trasladarme gastos que le corresponden al dueño o fijar el alquiler en dólares?',
    a:
      'No en ambos casos, según el art. 76 del Decreto-Ley 14.219, que enumera estipulaciones nulas. Si te metieron alguna de esas cláusulas, es nula aunque la hayas firmado.\n' +
      'Qué anula el artículo:\n' +
      '- Gastos del dueño (literal B): son nulas las cláusulas que te trasladen gravámenes que corresponden al propietario (salvo tributos que graven el uso de la finca).\n' +
      '- Moneda extranjera (literal E): es nulo fijar el alquiler o su pago en esa moneda para vivienda.\n' +
      '- Antena de TV: es nula la cláusula que la prohíbe.\n' +
      '- Aumentos o pagos adelantados: es nulo exigirlos una vez vencido el contrato.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/76',
  },
  {
    cat: 'contrato',
    q: 'Multas enormes, exonerar de responsabilidad al dueño, prohibirme reclamar: ¿son cláusulas abusivas?',
    a:
      'Pueden serlo. La Ley 17.250 de Defensa del Consumidor considera abusiva toda cláusula que genere un desequilibrio claro e injustificado en tu perjuicio o viole la buena fe. La consecuencia es la nulidad de la cláusula.\n' +
      'La ley lista como abusivas las cláusulas que:\n' +
      '- Exoneren o limiten la responsabilidad del proveedor.\n' +
      '- Impliquen renuncia de tus derechos.\n' +
      '- Le permitan al proveedor modificar el contrato unilateralmente.\n' +
      'Salvedad: esa ley aplica a "relaciones de consumo" (cuando el arrendador o la inmobiliaria actúan profesionalmente).\n' +
      'Si alquilás a un particular que arrienda su única propiedad, es discutido que haya relación de consumo, y conviene apoyarse también en el art. 76 de la 14.219.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/17250-2000',
  },

  // --- Desalojo / echar al inquilino ---
  {
    cat: 'derechos',
    q: '¿El propietario puede echarme por su cuenta o necesita juicio?',
    a:
      'Nunca te puede echar por su cuenta: el desalojo en Uruguay es siempre un proceso judicial y solo un juez puede ordenar el lanzamiento con la fuerza pública.\n' +
      'Las causales típicas son falta de pago, vencimiento del contrato y mal uso o daños.\n' +
      'Es ilegal que el dueño, para forzarte a salir:\n' +
      '- Cambie la cerradura.\n' +
      '- Corte los servicios.\n' +
      '- Te saque las cosas.\n' +
      'Eso puede configurar delito, además de invalidar su pretensión. Si te pasa, no estás obligado a irte y podés denunciar.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
  },
  {
    cat: 'derechos',
    q: 'En el régimen común (Ley 14.219), ¿qué plazos de desalojo hay por falta de pago y al vencer el contrato?',
    // El recargo es 40%, no 60%: el 60% es la redacción ORIGINAL de 1974 del artículo 51 y la
    // Ley 15.799 de 30/12/1985, art. 17, le dio nueva redacción. El error no era simétrico —le
    // pedía a un inquilino intimado un 50% más de plata de la que la ley exige para frenar el
    // desalojo—, así que va con el artículo puntual como fuente. El año del buen pagador se saca
    // de acá porque es de las causales del art. 24 (Capítulo VI) y no del desalojo por mora, y el
    // art. 102 deja ese capítulo afuera para las fincas construidas después del 2/6/1968. El
    // detalle completo, con los dos regímenes, vive en /desalojo-de-alquiler-uruguay.
    a:
      'Por falta de pago (mal pagador), el juez concede un plazo de desalojo de 20 días (art. 48), después de la intimación y ya en juicio. Todo pasa por el juzgado.\n' +
      'Los otros plazos por falta de pago son:\n' +
      '- Antes del juicio: primero te intiman el pago y caés en mora si no pagás dentro de los 10 días hábiles siguientes a la intimación (art. 55).\n' +
      '- Lanzamiento: viene recién después del plazo de desalojo y no puede hacerse efectivo hasta pasados 15 días hábiles de notificado (art. 62).\n' +
      'Si consignás lo adeudado más un 40% dentro del plazo para oponer excepciones, el juicio queda clausurado, pero eso lo podés usar una sola vez (art. 51, redacción de la Ley 15.799).\n' +
      'Ojo: el 60% que circula es el texto original de 1974, sustituido en 1985.',
    sourceUrl: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/51',
  },
  {
    cat: 'derechos',
    q: '¿En el régimen sin garantía de la LUC el desalojo es más rápido?',
    a:
      'Sí, bastante más rápido, pero igual es judicial: no te pueden echar por mano propia. Este régimen solo aplica a contratos de casa-habitación pactados sin ningún tipo de garantía.\n' +
      'Los pasos son:\n' +
      '- Mora: caés en mora cuando no pagás dentro de los 3 días hábiles siguientes a la intimación (que puede ir por telegrama colacionado), salvo mora automática pactada.\n' +
      '- Proceso: tramita por vía monitoria.\n' +
      '- Lanzamiento: una vez dictada la providencia de lanzamiento, el Alguacil lo ejecuta dentro de los 5 días hábiles de notificada.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/437',
  },

  // --- Renovación / costo de mantener la garantía ---
  {
    cat: 'garantias',
    q: 'Con la garantía de ANDA, ¿me cobran una prima anual o pago algo todos los meses?',
    a:
      'Con ANDA no hay prima anual ni pago único: pagás una comisión del 3% mensual (IVA incluido) sobre el monto del alquiler, todos los meses, junto con el alquiler, mientras dure el contrato.\n' +
      'Como ANDA es una asociación, a ese 3% puede sumarse la cuota social si sos socio.\n' +
      'Si renovás el contrato sin cambiar las condiciones, no te cobran un nuevo costo de trámite; solo si cambia el monto presentás el formulario con el valor actualizado.',
    sourceUrl: 'https://anda.com.uy/garantia-de-alquiler/propietario/preguntas-frecuentes/',
  },
  {
    cat: 'garantias',
    q: '¿Cuánto cuesta mantener la garantía por CGN o el seguro de Porto en el tiempo?',
    a:
      'Por Contaduría General de la Nación (CGN) se cobra un 3% del alquiler a cada parte, todos los meses. El seguro de fianza de Porto cobra una prima cada año: el 72 % de un mes de alquiler, según su simulador (diciembre de 2026).\n' +
      'La garantía por CGN funciona así:\n' +
      '- Trámite: no se cobra.\n' +
      '- Descuento mensual: una vez que arranca, son 3% al propietario y 3% al inquilino, mientras dure el contrato.\n' +
      '- Tope: garantiza hasta el 50% del ingreso nominal.\n' +
      'El seguro de Porto, en cambio, es una póliza anual de renovación automática: cada año se renueva la cobertura y se cobra la prima mientras siga el contrato.\n' +
      'El precio de Porto puede cambiar: confirmalo en su simulador con tu alquiler.',
    sourceUrl: 'https://www.gub.uy/tramites/alquiler-contaduria-general-nacion',
  },

  // --- Sin recibo de sueldo ---
  {
    cat: 'ingresos',
    q: 'No tengo recibo de sueldo (independiente, changas, monotributista). ¿Con qué garantía puedo alquilar?',
    a:
      'Podés alquilar igual, con ANDA o con el depósito en garantía del BHU: no hace falta recibo de sueldo, sino demostrar ingresos por otra vía. El depósito del BHU está siempre y no evalúa ingresos ni historial.\n' +
      'Con ANDA, todo queda sujeto a aprobación crediticia y funciona así:\n' +
      '- Sin recibo de sueldo: se acepta un Certificado de Ingresos emitido por escribano o contador público, más tus últimos aportes a BPS y DGI.\n' +
      '- Jubilados: entran con el comprobante de pasividad.\n' +
      '- Tope: el alquiler garantizado puede ser hasta el 40% de tu ingreso nominal.\n' +
      '- Si no te da: podés sumar a familiares o amigos como cotitulares.',
    sourceUrl: 'https://anda.com.uy/garantia-de-alquiler/inquilino/',
  },
  {
    cat: 'ingresos',
    q: '¿Existe un régimen legal para alquilar sin ninguna garantía?',
    a:
      'Sí. El artículo 421 de la Ley 19.889 (LUC) creó un régimen de arrendamiento sin garantías: podés alquilar sin dar garante, depósito ni ninguna garantía a favor del propietario.\n' +
      'Para que aplique tienen que cumplirse cinco condiciones a la vez:\n' +
      '- Que sea casa-habitación.\n' +
      '- Que no haya ninguna garantía.\n' +
      '- Que el contrato sea por escrito.\n' +
      '- Que incluya plazo y precio.\n' +
      '- Que ambas partes declaren expresamente su voluntad de regirse por esta ley.\n' +
      'La contracara es un desalojo mucho más rápido si dejás de pagar, así que conviene entender ese riesgo antes de firmar.',
    sourceUrl: 'https://www.impo.com.uy/bases/leyes/19889-2020/421',
  },
])

/** Group the flat FAQ list into the ordered categories, dropping empty groups. */
export function rentFaqByCategory(): Array<{ category: RentFaqCategory; entries: RentFaqEntry[] }> {
  return RENT_FAQ_CATEGORIES.map(category => ({
    category,
    entries: RENT_FAQ.filter(e => e.cat === category.id),
  })).filter(g => g.entries.length > 0)
}
