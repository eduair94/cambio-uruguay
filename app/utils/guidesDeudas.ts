// Deudas privadas: prescripción, cancelación anticipada, cesión de créditos y saldo a favor en la
// tarjeta. Demanda sacada de Reddit: 1w9g0qq (deuda de garantía de alquiler que "no prescribe"),
// 1st1p9d (cancelar un préstamo de app), 1nijnia, 16s6wv1, 1ozz4q8 y 1wc6gin (deudas vendidas a
// estudios) y 1wa5nur y 1s5i0rq (pagar la tarjeta antes del cierre). Verificado el 2026-09-13 en
// IMPO (CC arts. 1189, 1191, 1216, 1217, 1222, 1234-1236, 1757-1761; C. Comercio arts. 1018,
// 1019, 1026; leyes 17.250 art. 15, 18.331 arts. 14 y 22, 18.574 art. 15, 19.889 art. 467, 20.061 art. 1), en la Recopilación del
// BCU (arts. 327, 350, 350.1, 371, 373, 378, 379), en las preguntas frecuentes de Defensa del
// Consumidor (no hay obligación legal de aceptar la cancelación anticipada) y en los documentos
// publicados por BROU, OCA, Itaú y PreXtamo. El Clearing es privado (Ley 18.331), no del BCU.
import type { Guide } from './guides'

const RNRCSF_URL =
  'https://www.bcu.gub.uy/Acerca-de-BCU/Normativa/Documents/Reordenamiento%20de%20la%20Recopilaci%C3%B3n/Sistema%20Financiero/RNRCSF.pdf'
const UDC_FAQ_URL =
  'https://www.gub.uy/ministerio-economia-finanzas/politicas-y-gestion/preguntas-frecuentes-unidad-defensa-del-consumidor'
const PREXTAMO_TYC_URL = 'https://assets.paigo.uy/prextamo/docs/TyC-PreXtamo.pdf'

export const deudasGuides: readonly Guide[] = [
  {
    slug: 'cuando-prescribe-una-deuda-uruguay',
    title: 'Una deuda exigible prescribe a 10 años',
    description:
      'La acción personal prescribe a los diez años (Código Civil, art. 1216), la vía ejecutiva a los cinco y el vale a los cuatro. Nada de eso opera solo.',
    tag: 'PRESCRIPCIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Cuántos años tienen para cobrarte?',
        body: 'La regla general es diez años desde que la deuda es exigible, sea civil o comercial. A los cinco años el acreedor pierde la vía ejecutiva, que es el juicio rápido, pero conserva la acción ordinaria hasta los diez.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Hay plazos más cortos',
            text: 'Los vales y los intereses atrasados tienen un plazo más corto, que se explica en la sección siguiente.',
          },
          {
            type: 'list',
            items: [
              '**Desde cuándo se cuenta:** desde el vencimiento de la cuota impaga o, si tu contrato prevé la caducidad de los plazos, desde el día en que todo el saldo se hizo exigible.',
              '**Qué fecha no cuenta:** ni el día en que sacaste el préstamo ni el día en que te fuiste del apartamento.',
            ],
          },
          { type: 'text', text: 'De qué norma sale cada plazo:' },
          {
            type: 'list',
            items: [
              '**Código Civil, artículo 1216:** "Toda acción personal por deuda exigible se prescribe por diez años", y el tiempo "comenzará a correr desde que la deuda es exigible".',
              '**Código de Comercio, artículo 1018:** dice lo mismo para las obligaciones comerciales.',
              '**Ley 19.889 de 2020:** es el origen de las dos redacciones. Por eso hoy casi no importa si tu préstamo se considera civil o comercial.',
              '**Vía ejecutiva, artículo 1217:** "el derecho de ejecutar por acción personal se prescribe por cinco años".',
            ],
          },
        ],
      },
      {
        heading: 'Por qué una misma deuda puede tener más de un reloj',
        body: 'Porque suele haber un contrato y, además, un vale firmado por vos, y cada documento tiene su propio plazo. Puede pasar que el capital todavía se pueda reclamar y que los intereses atrasados más viejos ya no.',
        blocks: [
          {
            type: 'text',
            text: 'Pasa con las deudas de tarjeta o de financiera, que rara vez son un solo papel. El artículo 1019 del Código de Comercio fija cuatro años en dos casos:',
          },
          {
            type: 'list',
            items: [
              '**Vales, conformes o pagarés:** "las acciones provenientes de vales, conformes o pagarés contra el librador, si la deuda no ha sido reconocida por documento separado". Se cuentan desde el vencimiento.',
              '**Intereses y pagos periódicos:** "los intereses del dinero prestado, y en general cada pago vencido en términos anuales o a plazos periódicos más cortos".',
              '**También en el Código Civil:** el artículo 1222 repite la idea para los atrasos de intereses y de todo lo que se paga por plazos periódicos.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Lo que la ley no resuelve',
            text: 'La letra de la ley no aclara si las cuotas de un préstamo son "pagos periódicos" (cuatro años) o si todo el saldo queda bajo los diez años de la acción personal. Lo termina respondiendo un juez con tu contrato en la mano; no vamos a contestarlo por vos.',
          },
        ],
      },
      {
        heading: 'Los plazos, uno al lado del otro',
        body: 'La tabla junta los plazos de las deudas de todos los días. Cada uno corre desde una fecha distinta, y la fecha manda tanto como el número.',
        blocks: [
          {
            type: 'text',
            text: 'La última fila no es una prescripción: es el tiempo que tu dato puede figurar en una base de antecedentes crediticios. Se cuenta desde que el acreedor te incorporó, no desde que la deuda venció.',
          },
          {
            type: 'list',
            items: [
              '**Prescripción:** mide el derecho del acreedor a que un juez te condene.',
              '**Registro:** mide cuánto tiempo puede una empresa mostrar tu atraso a quien consulte.',
              '**Son independientes:** es muy común salir del Clearing y seguir debiendo, o que la deuda ya no se pueda cobrar en juicio y el registro siga ahí.',
            ],
          },
        ],
        table: {
          headers: ['Qué se reclama', 'Plazo', 'Norma'],
          rows: [
            [
              'Acción personal por una deuda exigible',
              '10 años desde que la deuda es exigible',
              'Código Civil, art. 1216',
            ],
            ['Obligaciones comerciales', '10 años', 'Código de Comercio, art. 1018'],
            [
              'Vía ejecutiva (juicio rápido) de la acción personal',
              '5 años desde que la deuda es exigible',
              'Código Civil, art. 1217',
            ],
            [
              'Vales, conformes o pagarés contra el librador, sin reconocimiento por documento separado',
              '4 años desde el vencimiento',
              'Código de Comercio, art. 1019 num. 1',
            ],
            [
              'Intereses del dinero prestado y pagos a plazos periódicos',
              '4 años',
              'Código de Comercio, art. 1019 num. 4; Código Civil, art. 1222',
            ],
            [
              'Registro de una deuda impaga en una base como el Clearing (no es prescripción)',
              '5 años desde que se incorpora, renovable por única vez por otros 5',
              'Ley 18.331, art. 22',
            ],
          ],
        },
      },
      {
        heading: 'La garantía de alquiler: ANDA, CGN y aseguradoras',
        body: 'No encontramos un plazo especial para "las deudas de ANDA": se aplican las mismas reglas de la tabla, contadas desde que se volvió exigible el reintegro de lo que la garantía le pagó al propietario.',
        blocks: [
          {
            type: 'text',
            text: 'Si dejás de pagar el alquiler, la garantía le paga al propietario y después te reclama a vos. Tu deuda pasa a ser con la entidad de garantía y se rige por lo que firmaste con ella, que puede incluir un contrato y un vale.',
          },
          {
            type: 'list',
            items: [
              '**Por qué parece que no prescribe:** estas garantías suelen cobrar por retención sobre el sueldo o la jubilación, y el saldo crece con los intereses de mora.',
              '**Cómo es la retención:** es un mecanismo aparte, con régimen y topes propios, que se activa cuando volvés a tener un ingreso formal.',
              '**Contaduría General de la Nación:** el acreedor es un organismo del Estado. No des por aplicable lo que explicamos para los impuestos y la patente, que es otro régimen.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Firmar un plan reinicia el plazo',
            text: 'Cualquier plan de pago que firmes sobre ese saldo es un reconocimiento de la deuda.',
          },
        ],
        links: [
          { label: 'Retención y embargo del sueldo', to: '/embargo-de-sueldo-uruguay' },
          {
            label: 'Garantías de alquiler: cuál te conviene',
            to: '/guias/garantias-de-alquiler-uruguay',
          },
          {
            label: 'Prescripción de deudas con el Estado',
            to: '/prescripcion-de-deudas-con-el-estado-uruguay',
          },
        ],
      },
      {
        heading: 'No opera sola: la prescripción hay que oponerla',
        body: 'La deuda no desaparece al cumplirse el plazo. Si te demandan y no alegás la prescripción en el juicio, el juez no la va a aplicar por su cuenta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Hasta cuándo alegarla:** según el artículo 1191 del Código Civil, "puede oponerse en cualquier estado de la causa, hasta que se halle en situación de dictarse sentencia".',
              '**Límite del juez:** el mismo artículo dice que "los Jueces no pueden suplir de oficio la excepción que resulta de la prescripción".',
              '**Qué puede hacer el acreedor:** seguir reclamando y demandarte.',
              '**Qué pierde el acreedor:** la posibilidad de que un juez te condene, si vos la oponés a tiempo y el plazo efectivamente se cumplió.',
              '**Renuncia, artículo 1189:** no se puede renunciar de antemano a la prescripción, pero sí a la que ya se consumó, y la renuncia puede ser tácita.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidado con pagar algo',
            text: 'Pagar algo sobre una deuda que ya había prescripto puede costarte esa defensa. El propio Código pone como ejemplo de renuncia tácita al que debe dinero y paga intereses.',
          },
        ],
        links: [
          {
            label: 'Abogado gratis: qué puerta te corresponde',
            to: '/guias/abogado-gratis-uruguay',
          },
        ],
      },
      {
        heading: 'Qué corta el reloj y qué no',
        body: 'Lo cortan tu reconocimiento de la deuda y ciertos actos judiciales, y el plazo vuelve a empezar de cero. El llamado, el WhatsApp o la carta de un estudio de cobranza no aparecen en las listas de la ley.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Reconocer la deuda (artículo 1234, Código Civil):** se interrumpe "cuando el deudor reconoce expresa o tácitamente la obligación", y desde ese día corre una prescripción nueva.',
              '**Formas de reconocer:** pagar una cuota, firmar un convenio o aceptar por escrito el saldo.',
              '**Emplazamiento judicial (artículo 1235):** tiene que estar notificado al deudor.',
              '**Citación a conciliación (artículo 1236):** sólo si dentro de los treinta días posteriores a la audiencia sin acuerdo viene la demanda con su emplazamiento.',
              '**En lo comercial (artículo 1026, Código de Comercio):** reconocimiento del deudor, emplazamiento judicial, intimación judicial y pretensión concursal del deudor.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidado con lo que respondés',
            text: 'No quiere decir que haya que ignorar los reclamos: que el plazo se reinicie depende mucho más de lo que vos respondas que de lo que ellos manden.',
          },
        ],
        links: [
          { label: 'Te llama un estudio de cobranza', to: '/guias/estudio-de-cobranza-uruguay' },
        ],
      },
      {
        heading: 'El Clearing tiene su propio reloj',
        body: 'Una deuda impaga puede figurar cinco años desde que se incorpora, y el acreedor puede pedir una sola vez otros cinco. Que tu nombre deje de aparecer no extingue la deuda.',
        blocks: [
          {
            type: 'list',
            items: [
              '**La norma:** el artículo 22 de la Ley 18.331, para bases de datos comerciales como el Clearing.',
              '**Personas físicas:** los datos sobre sus obligaciones comerciales "sólo podrán estar registrados por un plazo de cinco años".',
              '**Renovación si sigue impaga:** "por única vez, su nuevo registro por otros cinco años". El acreedor tiene que pedirla en los treinta días anteriores al vencimiento.',
              '**Deuda cancelada:** sigue registrada, con la mención de que se pagó, por un máximo de cinco años que no se renuevan.',
              '**Si pagás:** el acreedor tiene cinco días hábiles para comunicarlo y la base, tres días hábiles para actualizarlo.',
            ],
          },
          {
            type: 'text',
            text: 'De ahí sale el "diez años" que se repite en los foros: es el techo del registro de una deuda impaga, no la prescripción. Que la deuda haya prescripto tampoco borra el registro por sí sola.',
          },
        ],
        links: [{ label: 'Cómo salir del Clearing', to: '/salir-del-clearing' }],
      },
    ],
    steps: [
      {
        name: 'No reconozcas nada todavía',
        text: 'Ni pagos simbólicos ni convenios ni aceptar el saldo por escrito: cualquiera de esos gestos puede reiniciar el plazo o renunciar a una prescripción ya cumplida.',
      },
      {
        name: 'Pedí el detalle por escrito',
        text: 'Quién es el acreedor hoy, qué documento respalda la deuda, cuándo venció la primera cuota impaga y cómo se compone el saldo.',
      },
      {
        name: 'Contá desde la fecha correcta',
        text: 'El plazo corre desde que la deuda fue exigible y se reinicia con cada reconocimiento tuyo o con una demanda que te hayan notificado.',
      },
      {
        name: 'Si te demandan, oponela en el juicio',
        text: 'El juez no la aplica de oficio: hay que alegarla antes de que el caso quede para sentencia, con la asistencia de un abogado.',
      },
      {
        name: 'Revisá el registro por separado',
        text: 'Pedí tu informe en la base de datos y controlá las fechas: el registro caduca por su propio plazo, que no es el de la prescripción.',
      },
    ],
    faqs: [
      {
        q: '¿Las deudas de ANDA por garantía de alquiler prescriben?',
        a:
          'Sí: no encontramos ninguna norma que les dé un plazo propio, así que se aplican los plazos generales. Pero no operan solas, y cualquier convenio o pago que hagas reconoce la deuda y reinicia el plazo.\n' +
          'Los plazos generales, contados en principio desde que el reintegro fue exigible, son, por ejemplo:\n' +
          '- Acción personal: diez años (art. 1216 del Código Civil).\n' +
          '- Si el reclamo se basa en el vale: cuatro años (art. 1019 del Código de Comercio).',
      },
      {
        q: '¿Cuándo prescribe una deuda de tarjeta de crédito en Uruguay?',
        a: 'La acción personal o comercial por el saldo prescribe a los diez años desde que la deuda es exigible (art. 1216 del Código Civil y art. 1018 del Código de Comercio). Si te reclaman con el vale que firmaste, ese plazo es de cuatro años desde el vencimiento (art. 1019), y los intereses atrasados también tienen cuatro años. En todos los casos hay que oponer la prescripción en el juicio.',
      },
      {
        q: 'Me dijeron que las deudas prescriben a los cinco años, ¿es así?',
        a: 'No como regla general. Cinco años es lo que puede figurar una deuda impaga en el Clearing antes de su única renovación (Ley 18.331, art. 22) y el plazo de la vía ejecutiva (art. 1217 del Código Civil). La acción personal por una deuda exigible prescribe a los diez años.',
      },
      {
        q: 'Si pago una cuota de una deuda vieja, ¿empieza todo de nuevo?',
        a: 'Sí. Reconocer la obligación, expresa o tácitamente, interrumpe la prescripción y desde ese día corre un plazo nuevo (art. 1234 del Código Civil). Y si la deuda ya había prescripto, pagar intereses es una renuncia tácita a esa prescripción (art. 1189).',
      },
      {
        q: 'Si la deuda ya prescribió, ¿me pueden seguir reclamando?',
        a: 'Pueden reclamarte e incluso demandarte: la prescripción no borra la deuda de un día para el otro, te da una defensa. Si la oponés en el juicio antes de que quede para sentencia y el plazo se cumplió, el juez no puede condenarte por esa deuda; si no la oponés, no la aplica por su cuenta (art. 1191 del Código Civil).',
      },
      {
        q: 'Salí del Clearing, ¿eso quiere decir que la deuda prescribió?',
        a: 'No. El registro en el Clearing tiene su propio plazo, que se cuenta desde que la deuda se incorpora a la base (Ley 18.331, art. 22), mientras que la prescripción corre desde que la deuda fue exigible y hay que oponerla. Uno puede cumplirse sin el otro.',
      },
      {
        q: 'Mi deuda es de antes de 2020, ¿no eran veinte años?',
        a:
          'Eran veinte años hasta la Ley 19.889 de 2020, pero a setiembre de 2026 una deuda anterior a 2020 también se cuenta con los diez años.\n' +
          'El plazo de veinte años era el de la acción personal del Código Civil. El artículo 467 de esa ley dispone que las prescripciones que ya estaban corriendo se determinan por el plazo nuevo, con un margen.\n' +
          'Ese margen, que a setiembre de 2026 ya terminó en los dos casos, funcionó así:\n' +
          '- Regla general: las prescripciones que el acortamiento daba por cumplidas antes de tiempo se consumaron recién al terminar dos años desde que la ley pasó a regir.\n' +
          '- Deudas con el Ministerio de Vivienda, el BHU y la ANV: sólo para ellas, la Ley 20.061 estiró ese lapso cuarenta y ocho meses más.',
      },
    ],
    related: [
      {
        label: 'Prescripción de deudas con el Estado',
        to: '/prescripcion-de-deudas-con-el-estado-uruguay',
      },
      { label: 'Salir del Clearing', to: '/salir-del-clearing' },
      { label: 'Te llama un estudio de cobranza', to: '/guias/estudio-de-cobranza-uruguay' },
      { label: 'Saldar y negociar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Bien de familia: que no embarguen la casa', to: '/guias/bien-de-familia-uruguay' },
    ],
    sources: [
      {
        label:
          'Código Civil, arts. 1216, 1217 y 1222 — "Toda acción personal por deuda exigible se prescribe por diez años", contados "desde que la deuda es exigible", y "el derecho de ejecutar por acción personal se prescribe por cinco años" (los dos con la redacción de la Ley 19.889; el texto original del 1216 decía veinte años); cuatro años para "los atrasos" de interés de dinero prestado y de todo lo que se paga por plazos periódicos',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1216',
        publisher: 'IMPO',
      },
      {
        label:
          'Código de Comercio, arts. 1018, 1019 y 1026 — diez años para las obligaciones comerciales; cuatro años para "las acciones provenientes de vales, conformes o pagarés contra el librador" y para los intereses y pagos periódicos; la prescripción mercantil se interrumpe por reconocimiento, emplazamiento judicial, intimación judicial o pretensión concursal',
        url: 'https://www.impo.com.uy/bases/codigo-comercio/817-1865/1019',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, arts. 1189, 1191 y 1234 a 1236 — se puede renunciar a la prescripción ya consumada, también tácitamente (el que debe dinero y paga intereses); "los Jueces no pueden suplir de oficio la excepción que resulta de la prescripción"; y se interrumpe "cuando el deudor reconoce expresa o tácitamente la obligación", por el emplazamiento judicial notificado y por la citación a conciliación seguida de demanda dentro de treinta días',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1191',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.331, art. 22 — las deudas de personas físicas "sólo podrán estar registrados por un plazo de cinco años", con una única renovación por otros cinco; las canceladas quedan hasta cinco años con esa mención; cinco días hábiles para comunicar el pago y tres para actualizar',
        url: 'https://www.impo.com.uy/bases/leyes/18331-2008/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.889, art. 467 (disposición transitoria) — "Las prescripciones empezadas a la fecha en que esta ley sea obligatoria se determinarán conforme a las disposiciones de ésta"; las que por la reducción de plazos se consumaran antes de dos años "se consumarán recién al finalizar dicho lapso"',
        url: 'https://www.impo.com.uy/bases/leyes/19889-2020/467',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.061, art. 1 — prorroga "por el término de cuarenta y ocho meses" el plazo del inciso segundo del art. 467 de la Ley 19.889, sólo para las acciones del Ministerio de Vivienda, el Banco Hipotecario y la Agencia Nacional de Vivienda',
        url: 'https://www.impo.com.uy/bases/leyes/20061-2022/1',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'cancelar-prestamo-antes-de-tiempo-uruguay',
    title: 'No hay derecho a cancelar un préstamo antes',
    description:
      'No existe obligación del acreedor de aceptarla, dice Defensa del Consumidor: lo define tu contrato, salvo el hipotecario para vivienda.',
    tag: 'CANCELACIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Te pueden obligar a seguir pagando cuotas?',
        body: 'Sí, pueden. En un préstamo de consumo o una compra en cuotas, si podés cancelar antes y cuánto te cuesta depende de tu contrato. La excepción escrita en la ley es el préstamo hipotecario para vivienda, que tiene su propia sección.',
        blocks: [
          {
            type: 'text',
            text: 'La Unidad Defensa del Consumidor del Ministerio de Economía dice en sus preguntas frecuentes: "No existe obligación por parte del acreedor de aceptar la cancelación anticipada". Sugiere plantearlo ante la institución.',
          },
          {
            type: 'text',
            text: 'En la práctica, muchas entidades lo permiten y publican sus condiciones. Las que encontramos están en la tabla de más abajo.',
          },
          {
            type: 'list',
            items: [
              '**Ley 17.250, de relaciones de consumo:** no da un derecho general a pagar todo antes. Sí obliga a informarte ciertos datos antes de contratar.',
              '**Precio y pagos:** tienen que informarte el precio de contado, el monto financiado y la cantidad y periodicidad de los pagos.',
              '**Tasa y mora:** también los adicionales por mora y, cuando presta un intermediario financiero, la tasa efectiva anual.',
              '**Ley de usura:** pone topes a la tasa, que es otra cosa.',
            ],
          },
        ],
        links: [{ label: 'Ley de usura en Uruguay', to: '/ley-de-usura-uruguay' }],
      },
      {
        heading: '¿Si cancelo antes pago menos o pago lo mismo?',
        body: 'Depende de si el contrato te descuenta los intereses que todavía no vencieron. Si los descuenta, ahorrás esos intereses menos la comisión; si no, pagás lo mismo.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué ahorrás según lo que te cobren',
            headers: [{ title: 'Te cobran' }, { title: 'Ahorrás' }],
            rows: [
              [
                'Sólo el capital pendiente más una comisión',
                'Los intereses de las cuotas que faltaban, menos esa comisión',
              ],
              ['La suma de las cuotas restantes tal como figuran en el vale', 'Nada'],
            ],
          },
          {
            type: 'list',
            items: [
              '**En cuota fija:** el interés de cada mes se calcula sobre el capital que seguís debiendo. Las primeras cuotas son sobre todo interés y las últimas, sobre todo capital.',
              '**Ejemplo, PreXtamo:** si cancelás "en forma anticipada y total" tu único préstamo vigente, "será bonificado con el 100% de los intereses a vencer", según sus términos publicados.',
            ],
          },
          {
            type: 'text',
            text: 'Si el prestamista es supervisado por el Banco Central, el documento de adeudo tiene que mostrar el capital, la tasa efectiva anual, los cargos, la suma total a pagar y cada cuota con su vencimiento.',
          },
          {
            type: 'text',
            text: 'Con esos datos y la calculadora de préstamos podés estimar cuánto interés queda en las cuotas que te faltan.',
          },
        ],
        links: [{ label: 'Calculadora de préstamos', to: '/herramientas/calculadora-prestamo' }],
      },
      {
        heading: 'Qué publican las entidades sobre cancelar antes',
        body: 'Las formas de cobrar la cancelación son muy distintas: dos préstamos con la misma tasa pueden terminar costando distinto si pensás adelantar pagos. La tabla no es un ranking.',
        blocks: [
          {
            type: 'text',
            text: 'Reúne condiciones publicadas por los propios prestamistas y la regla legal del hipotecario, según lo que estaba en línea al 13 de setiembre de 2026.',
          },
          {
            type: 'list',
            items: [
              '**Comisión sobre el capital que queda:** si es un porcentaje, pesa más cuanto antes canceles, porque el capital pendiente es mayor.',
              '**Bonificación de intereses a vencer:** te devuelve más cuanto antes canceles, porque es cuando más intereses faltan.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: '¿Tu entidad no está?',
            text: 'Pedile la condición por escrito antes de firmar. El Banco Central exige que las instituciones supervisadas te informen de antemano todos los intereses, cargos y comisiones del producto, con su concepto, monto y periodicidad.',
          },
        ],
        table: {
          headers: ['Caso', 'Qué se publica', 'Fuente'],
          rows: [
            [
              'Préstamos al consumo del BROU (tarifa a setiembre de 2026)',
              'Comisión sobre el saldo de capital adeudado: 5 % en pesos, 2 % en unidades indexadas y 2,5 % en dólares; no se cuenta el capital vencido ni el que vence antes de 30 días',
              'Página de cancelación anticipada del BROU',
            ],
            [
              'PreXtamo (préstamo de Floder S.A. por la app de Prex)',
              'Bonifica el 100 % de los intereses a vencer si cancelás en forma anticipada y total tu único préstamo; con dos o más, hay que cancelarlos todos juntos',
              'Términos y condiciones de PreXtamo',
            ],
            [
              'Hipotecario para vivienda, cualquier acreedor',
              'Pasados cinco años del otorgamiento, cancelación total o parcial pagando intereses devengados, costos administrativos de hasta 1 % del saldo y costos financieros por reinversión',
              'Ley 18.574, art. 15',
            ],
          ],
        },
      },
      {
        heading: 'La excepción que está en la ley: el hipotecario para vivienda',
        body: 'Si tu hipotecario es para vivienda, podés cancelar todo o parte del capital que debés si pasaron por lo menos cinco años desde el otorgamiento. Además pagás los intereses devengados y los costos administrativos y financieros que la cancelación le genera al acreedor.',
        blocks: [
          {
            type: 'text',
            text: 'Lo dice el artículo 15 de la Ley 18.574, para "todo deudor de un préstamo hipotecario con destino a vivienda". Es la única regla general de cancelación anticipada para personas que encontramos.',
          },
          {
            type: 'list',
            items: [
              '**Intereses:** se cuentan hasta el momento de la cancelación.',
              '**Costos administrativos:** no pueden superar el 1 % del saldo de capital adeudado.',
              '**Costos financieros:** compensan la pérdida de reinversión. Se calculan con las tasas medias para préstamos de vivienda que publica el Banco Central en la moneda del préstamo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No podés renunciar a este derecho',
            text: 'El artículo termina así: "La facultad concedida al deudor en este artículo es irrenunciable". Desde los cinco años del otorgamiento, una cláusula de tu contrato que diga lo contrario no te la quita. Antes de ese plazo manda lo que hayas firmado.',
          },
        ],
        links: [
          {
            label: 'Comparativa de crédito hipotecario',
            to: '/guias/credito-hipotecario-uruguay',
          },
        ],
      },
      {
        heading: 'Compras en cuotas con tarjeta: ¿se pueden adelantar?',
        body: 'Depende de tu contrato, que tiene que decir si podés pagar por anticipado y en qué condiciones. Podés pedir esa cláusula por escrito, sin adivinar ni preguntar por teléfono.',
        blocks: [
          {
            type: 'text',
            text: 'Una compra en cuotas con tarjeta de crédito no es un préstamo aparte. El Banco Central obliga a que el contrato diga "si se admite el pago por anticipado y, en caso afirmativo, de sus condiciones", y cómo se imputan los pagos parciales.',
          },
          {
            type: 'list',
            items: [
              '**Compra sin recargo:** adelantar cuotas no te ahorra intereses, porque no los había.',
              '**Compra con interés:** mirá en esa cláusula si adelantar reduce el interés de las cuotas que faltan o si sólo cambia el momento en que las pagás.',
              '**La próxima vez:** antes de elegir cuotas, compará contra el precio de contado. Lo que más conviene es no financiar lo que podés pagar.',
            ],
          },
        ],
        links: [{ label: '¿Conviene comprar en cuotas?', to: '/conviene-comprar-en-cuotas' }],
      },
      {
        heading: 'Cancelé: ¿me dan otro préstamo enseguida?',
        body: 'No hay garantía: darte o no otro préstamo es una decisión de crédito de la entidad, que mira tu historial y sus propias políticas. No encontramos ninguna norma que lo conteste.',
        blocks: [
          {
            type: 'text',
            text: 'Esta duda aparece mucho con los préstamos de las apps. Lo que sí puede estar escrito es cuánto te cuesta volver a pedir. Por ejemplo, los términos de PreXtamo dicen:',
          },
          {
            type: 'list',
            items: [
              '**Gastos de concesión:** "no se cobrarán nuevamente gastos fijos de concesión hasta transcurridos 60 días de la concesión del crédito anterior".',
              '**Dos o más préstamos en paralelo:** si querés cancelar antes, tenés que cancelarlos todos juntos.',
            ],
          },
          { type: 'text', text: 'Antes de cancelar o de volver a pedir, pensá en esto:' },
          {
            type: 'list',
            items: [
              '**Si te conviene por los intereses:** que puedas pedir otro después no debería decidir por vos. Sacar un préstamo por las dudas es pagar intereses por plata que no usás.',
              '**Si querés juntar varias deudas en una:** eso es refinanciar, que tiene su propia cuenta.',
            ],
          },
        ],
        links: [
          { label: 'Refinanciar o unificar deudas', to: '/guias/refinanciar-deudas-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Buscá la cláusula de cancelación',
        text: 'Leé en el contrato o en la cartilla si se admite cancelar antes, si es total o también parcial, y si hay comisión o bonificación de intereses.',
      },
      {
        name: 'Pedí el saldo de cancelación a una fecha',
        text: 'Por escrito y desglosado en capital, intereses que se descuentan, comisión y cualquier otro cargo, para compararlo con la suma de las cuotas que te faltan.',
      },
      {
        name: 'Hacé la cuenta antes de pagar',
        text: 'Si lo que te cobran se parece a la suma de las cuotas restantes, cancelar no te ahorra intereses y sólo te conviene si querés liberarte de la deuda.',
      },
      {
        name: 'Pagá y pedí el vale o la carta de pago',
        text: 'Las instituciones supervisadas deben entregarte bajo recibo el título que firmaste o una carta de pago, y ponerlo a tu disposición en un máximo de diez días.',
      },
      {
        name: 'Si no te responden, reclamá',
        text: 'Presentá el reclamo en la institución, que tiene hasta quince días corridos para contestar (prorrogables una vez), y si la respuesta no te conforma, andá al Banco Central.',
      },
    ],
    faqs: [
      {
        q: 'Si cancelo el préstamo antes, ¿pago menos o pago lo mismo?',
        a: 'Depende del contrato. Si te cobran sólo el capital pendiente, más una eventual comisión, ahorrás los intereses de las cuotas que faltaban; si te cobran la suma de las cuotas restantes, no ahorrás nada. Los términos de PreXtamo publicados a setiembre de 2026, por ejemplo, bonifican el 100 % de los intereses a vencer si cancelás en forma total tu único préstamo.',
      },
      {
        q: '¿Me pueden cobrar una multa por cancelar antes?',
        a: 'Sí, si está pactada: la Unidad Defensa del Consumidor aclara que el acreedor no está obligado a aceptar la cancelación anticipada, así que las condiciones las fija el contrato. El BROU, por ejemplo, publica para sus préstamos al consumo una comisión del 5 % sobre el saldo de capital en pesos, del 2 % en unidades indexadas y del 2,5 % en dólares (tarifa vigente a setiembre de 2026).',
      },
      {
        q: '¿Puedo cancelar un préstamo hipotecario antes de tiempo?',
        a: 'Sí, una vez que pasaron cinco años desde el otorgamiento: el artículo 15 de la Ley 18.574 lo permite, total o parcialmente, pagando los intereses devengados, costos administrativos de hasta el 1 % del saldo de capital y costos financieros. Es un derecho irrenunciable.',
      },
      {
        q: 'Si cancelo un préstamo de Prex, ¿puedo sacar otro enseguida?',
        a: 'Eso lo decide la entidad según tu perfil; no encontramos ninguna norma que la obligue a darte otro. Sus términos sí dicen que no vuelven a cobrar gastos fijos de concesión hasta pasados 60 días de la concesión anterior, y que si tenés varios préstamos en paralelo hay que cancelarlos todos juntos.',
      },
      {
        q: '¿Puedo adelantar las cuotas de una compra con tarjeta?',
        a: 'Depende del contrato de tu tarjeta, que por norma del Banco Central tiene que indicar si se admite el pago por anticipado y en qué condiciones. Si la compra era sin recargo, adelantar no te ahorra intereses.',
      },
    ],
    related: [
      { label: 'Mejores préstamos de Uruguay', to: '/mejores-prestamos-uruguay' },
      { label: 'Calculadora de préstamos', to: '/herramientas/calculadora-prestamo' },
      { label: 'Ley de usura', to: '/ley-de-usura-uruguay' },
      { label: 'TEA, TNA y CFT', to: '/guias/entender-tea-tna-y-cft' },
    ],
    sources: [
      {
        label:
          'Preguntas frecuentes de la Unidad Defensa del Consumidor — "No existe obligación por parte del acreedor de aceptar la cancelación anticipada"',
        url: UDC_FAQ_URL,
        publisher: 'Unidad Defensa del Consumidor / MEF',
      },
      {
        label:
          'Ley 17.250, art. 15 — antes de contratar hay que informar precio de contado, monto del crédito, cantidad y periodicidad de los pagos, la tasa de interés efectiva anual (intermediarios financieros) y los adicionales por mora',
        url: 'https://www.impo.com.uy/bases/leyes/17250-2000/15',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.574, art. 15 — "Todo deudor de un préstamo hipotecario con destino a vivienda" puede cancelar anticipadamente pasados cinco años del otorgamiento; costos administrativos de hasta 1 % del saldo; "La facultad concedida al deudor en este artículo es irrenunciable"',
        url: 'https://www.impo.com.uy/bases/leyes/18574-2009/15',
        publisher: 'IMPO',
      },
      {
        label:
          'Recopilación de Normas de Regulación y Control del Sistema Financiero — art. 350 (información previa de todos los intereses, cargos y comisiones), art. 371 (contenido del documento de adeudo), art. 373 (entrega del título o carta de pago, a disposición en un máximo de 10 días), art. 327 (respuesta a reclamos en 15 días corridos) y art. 378 lit. h (el contrato de tarjeta indica "si se admite el pago por anticipado")',
        url: RNRCSF_URL,
        publisher: 'Banco Central del Uruguay',
      },
      {
        label:
          'Comisión por cancelación anticipada de los préstamos al consumo: 2,50 % en dólares, 2,00 % en unidades indexadas y 5,00 % en pesos sobre el saldo de capital adeudado, excluido el capital vencido o que vence antes de 30 días (consultado el 13/9/2026)',
        url: 'https://www.brou.com.uy/personas/prestamos/cancelacion-anticipada',
        publisher: 'BROU',
      },
      {
        label:
          'Términos y condiciones de PreXtamo — al cancelar "en forma anticipada y total" se bonifica "el 100% de los intereses a vencer"; con varios préstamos, cancelación total y conjunta; sin nuevos gastos fijos de concesión dentro de 60 días',
        url: PREXTAMO_TYC_URL,
        publisher: 'Prex / Floder S.A.',
      },
    ],
  },
  {
    slug: 'me-compraron-la-deuda-uruguay',
    title: 'Me compraron la deuda: vale si te notifican',
    description:
      'No precisan tu permiso para venderla, pero sin notificación no te obliga (art. 1758) y al comprador podés oponerle las mismas excepciones que al banco.',
    tag: 'CESIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Te la vendieron o te la mandaron a cobrar?',
        body: 'Pueden ser las dos cosas. Antes de discutir montos, preguntá si gestionan por cuenta del acreedor o si compraron el crédito, y pedí la respuesta por escrito, con el nombre de la empresa que hoy es la acreedora.',
        blocks: [
          {
            type: 'text',
            text: 'El mensaje del estudio jurídico puede ser el mismo en los dos casos. La Unidad Defensa del Consumidor los separa así: el acreedor original puede entregar la deuda a otra empresa para que gestione la cobranza, "pero también puede vender la misma a otro acreedor (cartera cedida)".',
          },
          {
            type: 'table',
            caption: 'Quién es el acreedor en cada caso',
            headers: [{ title: 'Situación' }, { title: 'Acreedor' }, { title: 'Qué pasa' }],
            rows: [
              [
                'La mandaron a cobrar',
                'Sigue siendo el banco o la financiera',
                'El estudio actúa en su nombre',
              ],
              [
                'La vendieron',
                'El que compró el crédito',
                'El Código Civil lo llama cesión de créditos',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**De eso depende** a quién le pagás.',
              '**También define** quién puede firmarte que la deuda quedó saldada.',
              '**Si algo sale mal**, define a quién le reclamás.',
            ],
          },
        ],
        links: [
          { label: 'Te llama un estudio de cobranza', to: '/guias/estudio-de-cobranza-uruguay' },
        ],
      },
      {
        heading: '¿Necesitaban tu permiso para venderla?',
        body: 'No. La cesión es un contrato entre el acreedor que vende y el que compra, y el Código Civil no pide tu consentimiento para que exista. Lo que regula es desde cuándo te afecta.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 1758 dice que "la cesión de un crédito es ineficaz en cuanto al deudor, mientras no se le notifique y la consienta o renueve su obligación en favor del cesionario".',
          },
          {
            type: 'list',
            items: [
              '**Hasta que eso pase**, un pago al acreedor original sigue siendo válido.',
              '**Con cualquiera de esas diligencias**, quedás vinculado con el nuevo acreedor y ya no podés pagarle lícitamente a otro.',
              '**Ejemplo de consentimiento por adelantado:** en los términos de PreXtamo, el prestatario "desde ya acepta expresamente la cesión" que el prestamista pueda hacer.',
              '**Según esos mismos términos**, alcanza con comunicársela a su correo electrónico.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá lo que firmaste',
            text: 'Algunos contratos traen tu consentimiento por adelantado. Si el tuyo tiene una cláusula así, la notificación puede ser mucho más simple que la que el Código prevé por defecto.',
          },
        ],
      },
      {
        heading: 'La notificación, y los tres días que casi nadie mira',
        body: 'Si no querés reconocer al comprador como acreedor y pensás oponer una excepción que no resulte de la misma naturaleza del crédito, tenés tres días desde la notificación para hacer conocer tu negativa; si no, se supone que consentiste la cesión.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si no hay una cláusula especial**, te tienen que mostrar el documento de la deuda con la constancia de a quién se transfirió, firmada por quien la vendió.',
              '**Artículo 1757 del Código Civil:** se notifica "con exhibición del título, que llevará anotado el traspaso del derecho con la designación del cesionario y bajo la firma del cedente".',
              '**No es lo mismo** un mensaje que diga "compramos su deuda" sin nada de eso.',
            ],
          },
          {
            type: 'text',
            text: 'El plazo para la negativa sale del artículo 1759, que pide hacerla conocer "dentro de tres días".',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Contestá por escrito enseguida',
            text: 'Si recibís una notificación formal y tenés algo que discutir, respondé y guardá la constancia de que lo hiciste.',
          },
        ],
      },
      {
        heading: '¿El que compró puede cobrarte más que el banco?',
        body: 'El comprador adquiere la misma deuda, con sus condiciones, y, salvo que hayas consentido la cesión, podés oponerle las mismas defensas que al acreedor original. Si el monto es mucho mayor que lo que pediste, suele ser por los intereses moratorios.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tus defensas:** según el artículo 1760 del Código Civil, son "todas las excepciones que habría podido oponer al cedente, aun las meramente personales", salvo que hayas consentido la cesión.',
              '**Viajan con el crédito** las cuotas que pagaste, un error de cálculo o que la deuda ya haya prescripto.',
              '**Garantes:** el comprador también puede reclamarle a quien salió de garante. Según el artículo 1761, la cesión "comprende sus accesorios, como las fianzas, prendas, hipotecas o privilegios".',
              '**Por qué crece el saldo:** Defensa del Consumidor recuerda que los intereses moratorios son capitalizables, y que por eso los saldos pueden distanciarse mucho del monto original.',
              '**Ofertas de pagar la mitad al contado:** son una negociación sobre ese saldo, no un regalo. Si aceptás una, que diga por escrito que cancela la totalidad de la deuda.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Ojo con la aceptación anticipada',
            text: 'Cláusulas como la de PreXtamo se presentan como tu consentimiento expreso. Releela antes de dar por hecho que conservás todas tus defensas.',
          },
        ],
        links: [{ label: 'Ley de usura: topes de interés', to: '/ley-de-usura-uruguay' }],
      },
      {
        heading: 'La venta no reinicia la prescripción, pero tus respuestas sí pueden',
        body: 'La venta no pone el plazo en cero: sigue corriendo desde que la deuda se volvió exigible, porque se transfiere el mismo crédito. Sí puede reiniciarlo que reconozcas la deuda o que te notifiquen una demanda.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Reconocer la deuda** es, por ejemplo, firmar un convenio o pagar una cuota.',
              '**Antes de aceptar cualquier cosa**, sacá la cuenta de cuándo venció la primera cuota impaga.',
              '**Fijate también** si en el medio hubo algún reconocimiento tuyo o alguna demanda notificada.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Deuda muy vieja, plan cómodo',
            text: 'Desconfiá de un plan de pagos cómodo sobre una deuda muy vieja: además de lo que cuesta, puede reiniciar el plazo.',
          },
          {
            type: 'text',
            text: 'La guía sobre cuándo prescribe una deuda privada tiene los plazos con su artículo y la lista de lo que los corta. Es la misma para el banco que para quien le compró el crédito.',
          },
        ],
        links: [
          {
            label: 'Cuándo prescribe una deuda privada',
            to: '/guias/cuando-prescribe-una-deuda-uruguay',
          },
        ],
      },
      {
        heading: 'Por qué la deuda puede desaparecer del BCU y seguir en el Clearing',
        body: 'Porque a cada base le informa gente distinta. Un comprador de carteras puede no reportar a la Central de Riesgos del Banco Central, mientras que el Clearing registra lo que le informa el acreedor.',
        blocks: [
          {
            type: 'text',
            text: 'Es una de las sorpresas más comunes: en la Central de Riesgos la deuda ya no está, o figura por un monto mínimo, pero el reclamo sigue.',
          },
          {
            type: 'table',
            caption: 'Quién informa a cada base',
            headers: [{ title: 'Base' }, { title: 'Quién informa' }],
            rows: [
              [
                'Central de Riesgos (BCU)',
                'Cada mes: instituciones de intermediación financiera, administradoras de crédito y empresas de servicios financieros. Un comprador que no sea una de ellas no reporta',
              ],
              ['Clearing', 'El acreedor. Es una base privada regulada por la Ley 18.331'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Qué dice de vos el Clearing:** la Ley 18.331 te da derecho de acceso, gratuito a intervalos de seis meses, y obliga a entregarte la información dentro de los cinco días hábiles.',
              '**Cuando pagues:** el acreedor tiene cinco días hábiles para comunicar la cancelación, y el Clearing, tres días hábiles para actualizarla.',
              '**Después de pagar:** el registro queda en el Clearing, con la mención de que se pagó, hasta cinco años.',
            ],
          },
        ],
        links: [
          { label: 'Cómo salir del Clearing', to: '/salir-del-clearing' },
          {
            label: 'Cómo saber si tenés deudas y con quién',
            to: '/guias/como-saber-si-tengo-deudas-uruguay',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Confirmá con el acreedor original',
        text: 'Escribile al banco o a la financiera y preguntá si vendió el crédito, a quién y en qué fecha, o si lo tiene en gestión de cobranza.',
      },
      {
        name: 'Pedí la constancia de la cesión',
        text: 'Solicitá la notificación con el documento de la deuda y el traspaso firmado por quien la vendió, o la cláusula de tu contrato que prevé otra forma de aviso.',
      },
      {
        name: 'Pedí el saldo desglosado',
        text: 'Capital, intereses compensatorios, intereses de mora, cargos y pagos imputados, con sus fechas, para compararlo con lo que ya pagaste.',
      },
      {
        name: 'Revisá tus informes',
        text: 'Pedí tu informe en la base de datos privada y consultá la Central de Riesgos del Banco Central para ver quién figura como acreedor y por cuánto.',
      },
      {
        name: 'Pagá sólo contra un acuerdo escrito',
        text: 'El acuerdo tiene que decir que el pago cancela toda la deuda; pagá a la cuenta de la empresa acreedora y guardá el recibo y la carta de pago.',
      },
    ],
    faqs: [
      {
        q: 'Me escribió un estudio diciendo que compró mi deuda del banco, ¿es legal?',
        a: 'Vender créditos está previsto en el Código Civil, que regula la cesión y no exige el consentimiento del deudor. Lo que sí exige es que la cesión se te notifique o que la aceptes para que tenga efecto frente a vos (art. 1758), así que pedí la constancia antes de pagar.',
      },
      {
        q: '¿Le pago al banco o a la empresa que compró la deuda?',
        a: 'Hasta que te notifican la cesión o la aceptás, pagarle al acreedor original es válido; después, tenés que pagarle al nuevo acreedor (art. 1758 del Código Civil). Confirmá con el banco si vendió el crédito y a quién antes de transferir.',
      },
      {
        q: '¿Pueden cobrarme más de lo que le debía al banco?',
        a: 'El comprador recibe el mismo crédito, con las mismas condiciones, y salvo que hayas consentido la cesión podés oponerle las mismas defensas que tenías contra el banco (art. 1760 del Código Civil). El saldo puede haber crecido por intereses moratorios, que son capitalizables, pero no por el hecho de la venta.',
      },
      {
        q: 'Si le pago a la empresa que compró mi deuda, ¿salgo del Clearing?',
        a: 'El registro no se borra en el acto: pasa a figurar como cancelado, con esa mención, por un máximo de cinco años (Ley 18.331, art. 22). El acreedor tiene cinco días hábiles para comunicar el pago y la base, tres para actualizarlo.',
      },
      {
        q: '¿La venta de la deuda reinicia la prescripción?',
        a: 'No: el crédito es el mismo y el plazo sigue corriendo desde que la deuda fue exigible. Lo que sí lo reinicia es que reconozcas la deuda ante el comprador, por ejemplo firmando un convenio o pagando una cuota, o que te notifiquen una demanda.',
      },
    ],
    related: [
      { label: 'Te llama un estudio de cobranza', to: '/guias/estudio-de-cobranza-uruguay' },
      { label: 'Saldar y negociar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Cuándo prescribe una deuda', to: '/guias/cuando-prescribe-una-deuda-uruguay' },
      {
        label: 'Cómo evitar estafas financieras',
        to: '/guias/como-evitar-estafas-financieras-uruguay',
      },
      { label: 'Bien de familia: que no embarguen la casa', to: '/guias/bien-de-familia-uruguay' },
    ],
    sources: [
      {
        label:
          'Código Civil, arts. 1757 y 1758 — la notificación se hace "con exhibición del título, que llevará anotado el traspaso del derecho con la designación del cesionario y bajo la firma del cedente"; la cesión "es ineficaz en cuanto al deudor, mientras no se le notifique y la consienta"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1757',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, arts. 1759 a 1761 — tres días desde la notificación para hacer conocer la negativa; el deudor puede oponer al cesionario "todas las excepciones que habría podido oponer al cedente"; la cesión "comprende sus accesorios, como las fianzas"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1760',
        publisher: 'IMPO',
      },
      {
        label:
          'Preguntas frecuentes de la Unidad Defensa del Consumidor — gestión de cobranza o venta a otro acreedor ("cartera cedida"), el Clearing como base privada regulada por la Ley 18.331 e intereses moratorios capitalizables',
        url: UDC_FAQ_URL,
        publisher: 'Unidad Defensa del Consumidor / MEF',
      },
      {
        label:
          'Ley 18.331, arts. 14 y 22 — acceso gratuito "a intervalos de seis meses" con respuesta en cinco días hábiles; la deuda cancelada queda registrada hasta cinco años con esa mención; cinco días hábiles para comunicar el pago y tres para actualizar',
        url: 'https://www.impo.com.uy/bases/leyes/18331-2008',
        publisher: 'IMPO',
      },
      {
        label:
          'Ayuda de la consulta a la Central de Riesgos — informan mensualmente las instituciones de intermediación financiera, las empresas administradoras de crédito y las empresas de servicios financieros',
        url: 'https://consultadeuda.bcu.gub.uy/consultadeuda/ayuda.html',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label:
          'Términos y condiciones de PreXtamo, cláusula de cesión de crédito — el prestatario "desde ya acepta expresamente la cesión" y basta con comunicársela a su correo electrónico',
        url: PREXTAMO_TYC_URL,
        publisher: 'Prex / Floder S.A.',
      },
    ],
  },
  {
    slug: 'saldo-a-favor-tarjeta-de-credito-uruguay',
    title: 'Saldo a favor en la tarjeta: no se pierde',
    description:
      'No se pierde: se compensa cuando el emisor cierra el período. Con débito automático, lo que pagás después del cierre no se descuenta de ese débito.',
    tag: 'TARJETA',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Pagué antes del cierre y la plata quedó a favor: ¿se pierde?',
        body: 'No se pierde. El pago entra como un crédito a tu favor y se compensa cuando el emisor cierra el período. Si pagaste más de lo que debías, la diferencia queda para los consumos siguientes.',
        blocks: [
          {
            type: 'text',
            text: 'Antes del cierre todavía no existe el estado de cuenta que querías pagar. Por eso, hasta esa fecha, ves los consumos por un lado y el pago por otro, sin descontarse.',
          },
          {
            type: 'list',
            items: [
              '**Cierres en OCA, por ejemplo:** las fechas posibles son el 3, el 11, el 18 o el 26.',
              '**Cuándo ves la resta en OCA:** 48 horas después del cierre, cuando el estado de cuenta está disponible en Mi Cuenta y en la app.',
              '**Contrato de OCA:** autoriza a compensar la deuda del titular "con otros saldos acreedores que él mantenga con OCA".',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Revisá ese primer estado de cuenta',
            text: 'El pago tiene que figurar con su fecha y su monto. El Banco Central exige que se indiquen el monto y la fecha del último pago realizado cuando hay saldos pendientes.',
          },
        ],
      },
      {
        heading: 'La regla está en tu contrato, y el Banco Central obliga a escribirla',
        body: 'Cómo se aplica un pago que no coincide con el total no queda a criterio de quien te atiende: tiene que estar en tu contrato. Buscá ahí qué va a pasar con un pago adelantado.',
        blocks: [
          {
            type: 'text',
            text: 'La Recopilación de normas del Banco Central exige que el contrato de tarjeta estipule:',
          },
          {
            type: 'list',
            items: [
              '**Pagos parciales:** "la forma de imputación de los pagos parciales".',
              '**Pago adelantado:** "la indicación de si se admite el pago por anticipado y, en caso afirmativo, de sus condiciones".',
            ],
          },
          {
            type: 'text',
            text: 'La misma norma obliga a que el estado de cuenta muestre el límite disponible y el monto del pago contado. Ahí podés controlar el resultado.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'OCA: deudas en pesos y dólares',
            text: 'El contrato de OCA prevé que, si debés en las dos monedas y pagás sólo en una, OCA puede imputar parte del pago al pago mínimo de la otra. Esa imputación se entiende aceptada si no te oponés dentro de diez días. Te cambia la cuenta si cargás pesos antes de un viaje pensando en los gastos en dólares.',
          },
        ],
      },
      {
        heading: '¿Pagar antes sube el disponible?',
        body: 'Sí, sube el disponible, que es la parte del límite que todavía no usaste. El límite de crédito pactado no cambia. Si estás cerca del tope, recuperás margen sin esperar al cierre.',
        blocks: [
          {
            type: 'text',
            text: 'El BROU explica en su asistencia que desde eBROU podés hacer pagos totales, mínimos o parciales "e incluso adelantar pagos".',
          },
          {
            type: 'text',
            text: 'Según el banco, "liberan disponible contado en el momento y permiten seguir realizando compras en caso de que hayas alcanzado el límite de compra contado".',
          },
          {
            type: 'note',
            tone: 'info',
            title: '¿Y gastar por encima del límite?',
            text: 'No encontramos publicado como regla general que un saldo a favor lo permita, por ejemplo para una compra grande o un viaje. Depende de cada emisor: preguntalo por escrito antes, para no enterarte con una compra rechazada en el exterior.',
          },
        ],
        links: [{ label: 'Tarjetas de crédito en Uruguay', to: '/tarjetas-de-credito-uruguay' }],
      },
      {
        heading: 'La trampa del débito automático',
        body: 'Si tenés débito automático y pagás a mano entre el cierre y el vencimiento, el débito se ejecuta igual por lo que marcó el estado de cuenta. Lo que pagaste queda a favor para el período siguiente.',
        blocks: [
          {
            type: 'text',
            text: 'El BROU lo advierte: "En caso de realizar pagos posteriores al cierre y anteriores al vencimiento, estos ingresaran en la cuenta/tarjeta pero no se descontarán del monto del débito automático".',
          },
          {
            type: 'list',
            items: [
              '**Si querés pagar a mano:** hacelo antes del cierre. Así el pago entra en la cuenta de ese estado y evitás el doble pago.',
              '**Si ya te pasó:** el saldo debería aparecer restando en el próximo estado de cuenta. Si no aparece, reclamalo por escrito.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Plata inmovilizada un mes',
            text: 'No la perdés, pero si la necesitabas para otra cosa vas a tener un problema de liquidez.',
          },
        ],
      },
      {
        heading: '¿Pagar antes del cierre te ahorra el seguro sobre saldo?',
        body: 'Depende de sobre qué saldo se calcula el seguro de vida de tu tarjeta. Cada emisor tiene su fórmula: buscala en la cartilla antes de organizar tus pagos alrededor del seguro.',
        blocks: [
          {
            type: 'text',
            text: 'Un ejemplo es la cartilla de tarjetas de Itaú vigente a setiembre de 2026. El monto asegurado es el saldo contado del estado de cuenta más las cuotas a vencer o futuras, calculado al procesar el cierre. La prima es del 3 por mil.',
          },
          {
            type: 'table',
            caption: 'Qué pasa al cierre con esa fórmula',
            headers: [{ title: 'Tu situación' }, { title: 'Seguro' }],
            rows: [
              [
                'Pagaste todo lo del mes, con compras en cuotas pendientes',
                'Se cobra igual: sigue habiendo saldo asegurado',
              ],
              ['Sin saldo y sin cuotas', 'La base daría cero'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Qué deben informarte:** el Banco Central obliga a las instituciones a decir "cómo se calculará el monto del seguro a pagar".',
              '**Si la prima es mensual:** también si el porcentaje "se aplicará a la totalidad de lo adeudado, incluidos los créditos a vencer".',
            ],
          },
        ],
      },
      {
        heading: '¿El saldo a favor rinde o cuesta algo?',
        body: 'En el contrato de OCA y en la cartilla de Itaú que revisamos no aparece ni un rendimiento por tener saldo a favor ni un cargo por mantenerlo. En pesos, la inflación lo va achicando.',
        blocks: [
          {
            type: 'text',
            text: 'En el mejor de los casos, esa plata vale lo mismo que el día que la cargaste.',
          },
          {
            type: 'text',
            text: 'Tampoco te ahorra intereses de financiación: no los hay si pagás el total antes del vencimiento. El estado de cuenta tiene que mostrarte el monto del pago contado, que es el que cancela toda la deuda.',
          },
          {
            type: 'list',
            items: [
              '**Cerca del límite:** sirve para recuperar disponible.',
              '**De viaje:** sirve para no depender de un vencimiento.',
              '**Compra grande:** sirve para cubrirla de antemano.',
              '**Plata quieta varios meses:** no conviene dejarla ahí. Rinde más en una cuenta que pague algo.',
            ],
          },
        ],
        links: [{ label: 'Cuentas remuneradas en Uruguay', to: '/cuenta-remunerada-uruguay' }],
      },
      {
        heading: 'Cómo pedir que te devuelvan el saldo a favor',
        body: 'Pedilo por escrito a la institución y guardá la constancia. Podés hacerlo si el saldo es grande o si no pensás volver a usar la tarjeta.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Hacé el pedido',
                text: 'Indicá el monto, la fecha del pago que lo generó y la cuenta en la que querés recibirlo.',
              },
              {
                title: 'Esperá la respuesta',
                text: 'Si no lo resuelven en el momento, el procedimiento de reclamos que exige el Banco Central les da hasta quince días corridos para responder, prorrogables por única vez por otros quince con aviso fundado.',
              },
              {
                title: 'Si no te conforma',
                text: 'Podés acudir a la Superintendencia de Servicios Financieros.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Sin plazo específico de devolución',
            text: 'El plazo de los reclamos es para contestarte, no para devolverte el saldo. No encontramos una norma del Banco Central que fije un plazo específico para esa devolución: el camino es el del contrato y, si hace falta, el del reclamo.',
          },
          {
            type: 'text',
            text: '**Si además das de baja la tarjeta:** el contrato tiene que decir cómo te devuelven el cargo anual o cualquier otro concepto cobrado por adelantado por los meses no usados. Pedí que eso y el saldo a favor se liquiden juntos.',
          },
        ],
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
    ],
    faqs: [
      {
        q: 'Si cargo saldo en OCA antes del cierre, ¿se descuenta después?',
        a: 'Sí: el pago queda a tu favor y se compensa con los consumos cuando cierra el período, y el estado de cuenta de OCA está disponible 48 horas después del cierre. Si pagaste más de lo que debías, la diferencia queda para los consumos siguientes.',
      },
      {
        q: 'Pagué la tarjeta dos veces, ¿pierdo la plata?',
        a: 'No. El pago de más queda como saldo a favor y se aplica al próximo estado de cuenta, o podés pedir por escrito que te lo devuelvan. Si la institución no lo resuelve, tiene hasta quince días corridos para responder un reclamo formal.',
      },
      {
        q: '¿Pagar antes del cierre evita el seguro de saldo deudor?',
        a: 'Depende de cómo calcula el seguro tu emisor. En Itaú, por ejemplo, la base es el saldo contado más las cuotas a vencer al cierre, así que con compras en cuotas pendientes el seguro se cobra aunque hayas adelantado el pago del mes.',
      },
      {
        q: '¿Si pago antes puedo volver a usar el crédito?',
        a: 'En el BROU sí: publica que los pagos adelantados desde eBROU liberan disponible contado en el momento. En otros emisores, y para gastar por encima del límite con un saldo a favor, preguntá antes: depende de cada uno.',
      },
      {
        q: 'Tengo débito automático y pagué a mano, ¿me van a debitar igual?',
        a: 'Puede pasar. El BROU advierte que los pagos hechos después del cierre y antes del vencimiento no se descuentan del monto del débito automático: se debita lo del estado de cuenta y lo que pagaste queda a favor para el mes siguiente.',
      },
    ],
    related: [
      { label: 'Tarjetas de crédito en Uruguay', to: '/tarjetas-de-credito-uruguay' },
      { label: 'Salir de las deudas de tarjeta', to: '/guias/salir-de-deudas-de-tarjeta-uruguay' },
      {
        label: 'Débito o crédito: cuándo usar cada una',
        to: '/guias/tarjeta-debito-vs-credito-uruguay',
      },
    ],
    sources: [
      {
        label:
          'Recopilación de Normas del BCU — art. 378 (el contrato de tarjeta estipula "la forma de imputación de los pagos parciales", "si se admite el pago por anticipado" y, si cancelás la tarjeta, cómo se devuelve lo cobrado por adelantado), art. 379 (el estado de cuenta muestra el límite disponible, el pago contado y el último pago), art. 350.1 (cómo se calcula el seguro de saldo deudor) y art. 327 (respuesta a reclamos en 15 días corridos)',
        url: RNRCSF_URL,
        publisher: 'Banco Central del Uruguay',
      },
      {
        label:
          'Asistencia BROU, "¿Cómo pagar el estado de cuenta de Tarjetas de Crédito?" — los pagos adelantados "liberan disponible contado en el momento"',
        url: 'https://asistencia.brou.com.uy/preguntas',
        publisher: 'BROU',
      },
      {
        label:
          'Asistencia BROU, débito automático — los pagos posteriores al cierre y anteriores al vencimiento "no se descontarán del monto del débito automático"',
        url: 'https://www.asistencia.brou.com.uy/preguntas/categoria/debito-automatico',
        publisher: 'BROU',
      },
      {
        label:
          'Condiciones generales de la tarjeta OCA (protocolizadas en mayo de 2026) — compensación de la deuda "con otros saldos acreedores" e imputación de un pago en una sola moneda al mínimo de la otra, aceptada si no hay oposición en 10 días',
        url: 'https://www.oca.com.uy/download/contratoOCA.pdf',
        publisher: 'OCA',
      },
      {
        label:
          'Preguntas frecuentes de la tarjeta OCA — fechas de cierre 3, 11, 18 o 26 y estado de cuenta disponible 48 horas después del cierre',
        url: 'https://oca.uy/tarjeta-de-credito/preguntas-frecuentes.html',
        publisher: 'OCA',
      },
      {
        label:
          'Cartilla de tarjetas de crédito de Itaú — el seguro de vida cubre el saldo contado más las cuotas a vencer al cierre, con una prima del 3 por mil (consultada el 13/9/2026)',
        url: 'https://www.itau.com.uy/inst/aci/docs/Cartilla_tarjetas_de_credito.pdf',
        publisher: 'Itaú',
      },
    ],
  },
  {
    // La figura del Decreto-Ley 15.597 que saca la casa del alcance de los acreedores, y la que
    // nadie encontraba: el sitio tenía /embargo-de-sueldo-uruguay y quince guías de deuda, y la
    // palabra "bien de familia" no aparecía en ninguna. Lo que la hace una guía y no una ficha de
    // trámite es la fecha: protege para adelante, así que a quien ya lo están ejecutando no le
    // sirve, y eso es exactamente lo que se busca saber. Verificado el 2026-11-14 en IMPO
    // (Decreto-Ley 15.597, arts. 1 a 17; Decreto 504/984, art. 1) y releído el 2026-11-20 contra
    // el texto de IMPO y el Arancel Oficial de la AEU (versión de octubre de 2025): el honorario
    // de la escritura sí tiene arancel publicado (UR 12, art. 2.º literal C), y el art. 16 no
    // cubre la publicación en el diario local que el art. 8 exige.
    slug: 'bien-de-familia-uruguay',
    title: 'Bien de familia: 4.500 UR y deudas nuevas',
    description:
      'El inmueble declarado bien de familia no se embarga por deudas posteriores: tope de 4.500 UR, tasación del BHU, diez días de avisos e inscripción gratis.',
    tag: 'INEMBARGABLE',
    updatedAt: '2026-11-20',
    sections: [
      {
        heading: 'Qué protege, y la fecha que decide todo',
        body: 'El bien de familia es un inmueble que su dueño declara protegido frente a sus propios acreedores. Una vez inscripto como tal, no es embargable por deudas contraídas con posterioridad a su constitución (art. 9); las que ya existían cuando lo declaraste quedan afuera.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Por esas deudas posteriores** tampoco puede ejecutarse, ni siquiera en el concurso o la quiebra del titular (art. 9).',
              '**Si ya está hipotecado o gravado** para garantizar una obligación, no se puede constituir (art. 7), salvo hipoteca a favor del Banco Hipotecario o del tercero que hizo posible la compra.',
              '**Norma:** Decreto-Ley 15.597, de julio de 1984. Derogó la Ley 9.770 de 1938 y es de orden público (art. 17).',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No frena un embargo en camino',
            text: 'Si lo que buscás es frenar un embargo que ya viene, este no es el camino.',
          },
        ],
        links: [{ label: 'Qué te pueden embargar del sueldo', to: '/embargo-de-sueldo-uruguay' }],
      },
      {
        heading: 'Cuánto puede valer el inmueble',
        body: 'Hay un tope en unidades reajustables (UR). El único decreto que encontramos publicado, el 504/984, lo fijó en 4.500 UR para la casa-habitación y 7.000 UR para la finca rústica.',
        blocks: [
          {
            type: 'note',
            tone: 'info',
            title: 'Confirmá el tope vigente',
            text: 'No encontramos ningún decreto posterior que lo actualice. Consultá al Banco Hipotecario antes de ir al escribano.',
          },
          {
            type: 'list',
            items: [
              '**Casa con tienda o taller:** tiene el mismo tope que la casa-habitación.',
              '**Quién lo fija:** el Poder Ejecutivo, todos los años, asesorado por el Banco Hipotecario (art. 5). Puede fijarlo por zonas del país.',
              '**Si no se actualiza,** sigue rigiendo el anterior.',
              '**Si el inmueble después vale más,** el valor fijado al constituirlo no se altera.',
            ],
          },
          {
            type: 'text',
            text: 'Por estar en UR y no en pesos, el tope mantiene sentido más de cuarenta años después: la UR se corrige según la variación del índice medio de salarios (Ley 13.728, art. 38).',
          },
        ],
        links: [
          { label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' },
          { label: 'UI, UR y BPC: en qué se diferencian', to: '/guias/ui-ur-bpc-diferencias' },
        ],
      },
      {
        heading: 'Qué inmueble, y quién lo puede declarar',
        body: 'Lo puede declarar toda persona capaz de contratar, sobre un inmueble propio (art. 1). Tiene que ser una casa o finca rústica ocupada y explotada por la familia (art. 2).',
        blocks: [
          {
            type: 'list',
            items: [
              '**Inmuebles admitidos:** casa habitación, casa con tienda o taller, o finca rústica (art. 2).',
              '**En indivisión:** no se puede declarar (art. 3).',
              '**Uno por titular:** nadie puede ser titular de más de un bien de familia (art. 4).',
            ],
          },
          {
            type: 'text',
            text: 'El art. 6 ordena los casos según quién lo constituye y a quién beneficia.',
          },
          {
            type: 'table',
            caption: 'Quién lo constituye y para quién',
            headers: [{ title: 'Quién' }, { title: 'Para quién o con qué condición' }],
            rows: [
              ['Un cónyuge, sobre su bien propio', 'Los dos cónyuges o los descendientes'],
              [
                'Los dos cónyuges juntos, sobre un bien ganancial',
                'Si uno no da el consentimiento, lo suple el juez',
              ],
              [
                'Cónyuge o concubino sobreviviente, o cónyuges divorciados o separados de hecho',
                'Hijos menores o con discapacidad (redacción de la Ley 18.651 de 2010)',
              ],
              ['Padre o madre natural', 'Sus hijos menores'],
              [
                'Cualquier persona',
                'Otra persona, siempre que no se afecte la legítima de los herederos forzosos',
              ],
            ],
          },
        ],
        links: [
          {
            label: 'Legítima y herederos forzosos',
            to: '/guias/legitima-y-herederos-forzosos-uruguay',
          },
        ],
      },
      {
        heading: 'Los tres pasos, y los dos que no se pueden saltear',
        body: 'Son tres pasos (art. 8): escritura pública o testamento, publicación e inscripción. Sin los dos últimos, no te protege de ningún acreedor.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Escritura o testamento',
                text: 'Lleva la tasación del Banco Hipotecario y la descripción completa del inmueble.',
              },
              {
                title: 'Publicación',
                text: 'Durante diez días en el Diario Oficial y en un diario local, o en uno de la capital si en la localidad no hay.',
              },
              {
                title: 'Inscripción',
                text: 'En el Registro de la Propiedad, Sección Inmobiliaria.',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**Si no aceptás la tasación,** el valor lo fijan peritos: uno designado por el Banco, uno por el reclamante y, si no coinciden, un tercero designado por esos dos.',
              '**Si falta publicar o inscribir,** el art. 8 dice que la constitución no es oponible a terceros.',
              '**Sin costo (art. 16):** tasaciones y certificados del Banco Hipotecario, certificados de los registros públicos, publicaciones en el Diario Oficial e inscripciones en el Registro de la Propiedad.',
              '**Fuera de lo gratuito:** el art. 16 enumera lo que no tiene costo, y la publicación en el diario local no está en esa lista.',
            ],
          },
        ],
      },
      {
        heading: 'Lo que ya no vas a poder hacer con esa casa',
        body: 'El inmueble queda atado: vender, gravar, arrendar o permutar pasa a estar prohibido o muy limitado (arts. 9 a 11). Conviene saberlo antes de firmar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Vender, aun en parte:** no se puede mientras haya hijos menores o cónyuges beneficiarios, salvo con consentimiento del cónyuge y venia judicial, y sólo para comprar otro del mismo destino y calidad.',
              '**Gravar:** exige consentimiento del cónyuge y venia judicial, y sólo por necesidades urgentes de la familia o causas graves.',
              '**Arrendar a terceros:** no se puede mientras lo ocupen el cónyuge o los hijos menores.',
              '**Permutar:** se admite por otro inmueble del mismo destino, con venia judicial previa (art. 11).',
              '**Siniestro o expropiación:** la indemnización tiene que reinvertirse en otro bien de familia (art. 12).',
              '**Frutos:** el 60 % de la producción anual no es embargable (art. 9).',
            ],
          },
          {
            type: 'text',
            text: 'Si se autoriza la venta, el precio se deposita en el Banco Hipotecario, convertido en unidades reajustables y a la orden del juzgado, hasta que se adquiera el reemplazo. Ese depósito es inembargable (art. 10).',
          },
        ],
      },
      {
        heading: 'Si alguien muere o la pareja se separa',
        body: 'Si muere un cónyuge o la pareja se separa, las condiciones no cambian y no hay que volver al escribano. Lo que se define es quién administra el inmueble.',
        blocks: [
          {
            type: 'table',
            caption: 'Quién administra en cada caso',
            headers: [{ title: 'Caso' }, { title: 'Quién administra' }, { title: 'Hasta cuándo' }],
            rows: [
              ['Muere un cónyuge (art. 13)', 'El que sobrevive', 'Esta guía no lo precisa'],
              [
                'Mueren los dos (art. 13)',
                'Un tutor, con el inmueble en indivisión',
                'Que todos los hijos sean mayores',
              ],
              [
                'Divorcio o separación de hecho',
                'El cónyuge al que el juez le confiera la guarda de los hijos; también lo ocupa',
                'Que los hijos lleguen a la mayoría de edad',
              ],
              [
                'Muere el padre natural con hijos menores (art. 14)',
                'El otro progenitor si ejerce la patria potestad, o si no un tutor; queda en indivisión',
                'Que los hijos sean mayores',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Si el bien era ganancial, el cónyuge sobreviviente puede quedarse con el inmueble entero al valor de la tasación aprobada judicialmente. Les paga a los herederos su parte en dinero (art. 15).',
          },
        ],
        links: [
          { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
        ],
      },
      {
        heading: 'Lo que cobra el escribano, y el número que no publicamos',
        body: 'El Arancel Oficial de la Asociación de Escribanos del Uruguay, actualizado a octubre de 2025, fija UR 12 por la escritura de constitución de bien de familia (art. 2.º, literal C).',
        blocks: [
          {
            type: 'list',
            items: [
              '**Sin honorarios:** si la tasación del Banco Hipotecario no supera las UR 1.000 y la escritura la hace la Clínica y Consultoría Notarial de la Facultad de Derecho (art. 29, literal f, del arancel).',
              '**Se suma el diario local:** el art. 16 del decreto-ley no hace gratuita esa publicación.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Falta el tope de valor vigente',
            text: 'El art. 5 del decreto-ley manda actualizar cada año el tope de valor del inmueble, pero el único decreto que encontramos publicado es el de 1984. Publicamos ése con su fecha en vez de inventar el de hoy.',
          },
          {
            type: 'text',
            text: 'Esta guía es información general y no asesoramiento legal: la constitución pasa por escribano y, según el caso, por el juzgado.',
          },
        ],
        links: [{ label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' }],
      },
    ],
    steps: [
      {
        name: 'Pedí la tasación al Banco Hipotecario',
        text: 'El art. 8 la exige para la escritura, y el art. 16 la declara sin costo junto con los certificados.',
      },
      {
        name: 'Firmá la escritura pública o el testamento',
        text: 'Con la tasación y la descripción completa del inmueble; si no aceptás el valor del Banco, lo fijan peritos: uno del Banco, uno tuyo y, si no coinciden, un tercero.',
      },
      {
        name: 'Publicá los avisos durante diez días',
        text: 'En el Diario Oficial y en un diario local, o en uno de la capital si en la localidad no hay.',
      },
      {
        name: 'Inscribilo en el Registro de la Propiedad',
        text: 'Sección Inmobiliaria. Sin la publicación y sin esta inscripción, la constitución no es oponible a terceros.',
      },
    ],
    faqs: [
      {
        q: '¿Me protege de las deudas que ya tengo?',
        a: 'No. El art. 9 del Decreto-Ley 15.597 habla de las deudas contraídas con posterioridad a la constitución, así que la protección corre desde la fecha en que el bien queda constituido e inscripto. Además, el art. 7 impide constituirlo sobre un inmueble ya hipotecado o gravado para garantizar una obligación, con la excepción de la hipoteca a favor del Banco Hipotecario o del tercero que hizo posible la compra.',
      },
      {
        q: '¿Puedo tener dos bienes de familia?',
        a: 'No: el art. 4 dice que nadie puede ser titular de más de uno. Los derechos eventuales como hijo de familia sobre parte de otro inmueble ya constituido no impiden constituir el propio.',
      },
      {
        q: '¿Puedo venderla o alquilarla después?',
        a: 'Venderla, sólo con el consentimiento del cónyuge y venia judicial, y para comprar otro inmueble del mismo destino y calidad; el precio se deposita en el Banco Hipotecario convertido en unidades reajustables, a la orden del juzgado, hasta adquirir el reemplazo (art. 10). Arrendarla a terceros no, mientras la ocupen el cónyuge o los hijos menores.',
      },
      {
        q: '¿Cuánto sale constituirlo?',
        a:
          'Lo que se paga es la publicación en el diario local que exige el art. 8, que el art. 16 no incluye, y los honorarios del escribano.\n' +
          '- Arancel de escribano: el Arancel Oficial de la Asociación de Escribanos del Uruguay fija UR 12 por la escritura de constitución (art. 2.º, literal C).\n' +
          '- Clínica y Consultoría Notarial: la de la Facultad de Derecho no cobra honorarios si la tasación del Banco no supera las UR 1.000.\n' +
          'El art. 16 declara sin costo estos trámites:\n' +
          '- Banco Hipotecario: las tasaciones y certificados.\n' +
          '- Registros públicos: los certificados.\n' +
          '- Diario Oficial: las publicaciones.\n' +
          '- Registro de la Propiedad: las inscripciones.',
      },
      {
        q: '¿Sirve contra el concurso o la quiebra?',
        a: 'El art. 9 dice que el inmueble no puede ejecutarse aun en caso de concurso o quiebra del titular, siempre dentro de la misma regla: por deudas contraídas después de la constitución.',
      },
    ],
    related: [
      { label: 'Qué te pueden embargar del sueldo', to: '/embargo-de-sueldo-uruguay' },
      { label: 'Cuándo prescribe una deuda', to: '/guias/cuando-prescribe-una-deuda-uruguay' },
      {
        label: 'Legítima y herederos forzosos',
        to: '/guias/legitima-y-herederos-forzosos-uruguay',
      },
    ],
    sources: [
      {
        label:
          'Decreto-Ley 15.597 de 19/7/1984 — bien de familia: inembargabilidad por deudas posteriores y 60 % de los frutos (art. 9), tope anual fijado por el Poder Ejecutivo (art. 5), escritura, publicación por diez días e inscripción (art. 8), gratuidad (art. 16) y orden público (art. 17)',
        url: 'https://www.impo.com.uy/bases/decretos-ley/15597-1984',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 504/984, art. 1 — fija el valor máximo en 4.500 unidades reajustables para la casa-habitación o casa con tienda o taller y 7.000 para la finca rústica',
        url: 'https://www.impo.com.uy/bases/decretos/504-1984/1',
        publisher: 'IMPO',
      },
      {
        label: 'Cómo pedir la tasación para constituir un inmueble en bien de familia',
        url: 'https://www.bhu.com.uy/node/258',
        publisher: 'Banco Hipotecario del Uruguay',
      },
      {
        label:
          'Ley 13.728, art. 38 — el Poder Ejecutivo corrige anualmente el valor de la Unidad Reajustable "de acuerdo a la variación registrada en el índice medio de salarios"',
        url: 'https://www.impo.com.uy/bases/leyes/13728-1968/38',
        publisher: 'IMPO',
      },
      {
        label:
          'Arancel Oficial, versión actualizada a octubre de 2025 — art. 2.º, literal C: por la "constitución de bien de familia" "se cobrará como honorario UR 12"; art. 29, literal f: no devenga honorarios en la Clínica y Consultoría Notarial de la Facultad de Derecho "la constitución de bien de familia relativa a bienes inmuebles cuya tasación del Banco no supere las UR 1.000"',
        url: 'https://www.aeu.org.uy/categoria/Documento-actualizado-519',
        publisher: 'Asociación de Escribanos del Uruguay',
      },
    ],
  },
]
