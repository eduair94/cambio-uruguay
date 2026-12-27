// Guías de vivienda minadas de Reddit: comisión inmobiliaria (hilos 1qpd9yg, 1ti2vtm y 1q2e8us de
// r/uruguay), comprar en remate (1tzj94f), derechos posesorios (1rem79k y 1uutyjm de r/LegalUruguay)
// y el Certificado Único Departamental (1svi2jr). Todo verificado el 2026-09-13 contra: arancel de la
// CIU (setiembre de 2007) y de CIPEM (2023/2025); Código de Comercio art. 112; Ley 20.380 art. 5;
// DGI (IVA 22 %); Ley 19.574 art. 13 (red. Ley 20.469); CGP arts. 387 y 390; Decreto-Ley 15.508;
// página y edicto de remates de la ANV; Acordada SCJ 7.883 (circular 150/2016); Código Civil arts.
// 1204, 1206 y 1211 y Ley 19.889 art. 467; Título 19 del TO 2023 (ITP); Leyes 19.355 art. 247, 16.871
// art. 17 y 17.930 art. 487; Decreto 502/007; fichas del CUD de Montevideo, Canelones y Maldonado.
import type { Guide } from './guides'

export const viviendaGuides: readonly Guide[] = [
  {
    slug: 'comision-inmobiliaria-uruguay',
    title: 'Comisión inmobiliaria: no hay tope legal',
    description:
      'Ninguna ley fija un tope: el 3,66 % con IVA a cada parte en la venta y 1,22 alquileres salen del arancel privado de la Cámara Inmobiliaria, de 2007.',
    tag: 'COMISIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Hay un tope legal para la comisión inmobiliaria?',
        body: 'No. Ninguna ley fija cuánto cobra una inmobiliaria en Uruguay. Lo que vale es lo que dice el papel que te hacen firmar antes de la visita, la reserva o el contrato: eso es lo que después se puede reclamar.',
        blocks: [
          {
            type: 'text',
            text: 'El 3 % más IVA en la venta y un mes más IVA en el alquiler se repiten como si fueran norma, pero salen de un documento privado: el Arancel Oficial de la Cámara Inmobiliaria Uruguaya, de setiembre de 2007.',
          },
          {
            type: 'list',
            items: [
              '**Arancel de la Cámara:** se define como "arancel mínimo" y su incumplimiento lo sanciona la Comisión de Ética de la Cámara. Ordena a sus socios, no a vos.',
              '**Ley 20.380, de 2024:** regula a los operadores inmobiliarios y les reconoce "el cobro de sus honorarios", pero no fija montos ni dice quién los paga.',
              '**Código de Comercio, artículo 112:** es la única regla legal sobre quién paga. Está en el capítulo de los corredores.',
            ],
          },
          {
            type: 'text',
            text: 'Ese artículo dice que todo derecho de corretaje, "no mediando estipulación en contrario, será pagado proporcionalmente por las partes". Es una regla supletoria: rige sólo si no se pactó otra cosa.',
          },
        ],
      },
      {
        heading: 'Cuánto cobra la inmobiliaria cuando vendés o comprás',
        body: 'El arancel de la Cámara fija el 3 % del precio total para cada parte, vendedora y compradora. Con el IVA del 22 %, cada una paga el 3,66 %.',
        blocks: [
          {
            type: 'table',
            caption: 'Comisión por la venta, para cada parte',
            headers: [{ title: 'Arancel' }, { title: 'Sin IVA' }, { title: 'Con IVA' }],
            rows: [
              ['Cámara Inmobiliaria Uruguaya (artículos 1 y 12)', '3 %', '3,66 %'],
              ['Cámara local de Maldonado y Punta del Este (tabla 2023/2025)', '3,28 %', '4 %'],
            ],
          },
          {
            type: 'text',
            text: 'En una venta de 150.000 dólares, con el 3,66 % son 5.490 dólares para el comprador y otros tantos para el vendedor. La tabla de Maldonado y Punta del Este seguía publicada en setiembre de 2026.',
          },
          {
            type: 'list',
            items: [
              '**Si vendés y comprás** con la misma inmobiliaria dentro de noventa días, el arancel de la Cámara Inmobiliaria Uruguaya admite hasta 50 % de bonificación en la operación menor. Casi nadie la pide.',
              '**Si vende la promotora** de un edificio, ese mismo arancel de la Cámara Inmobiliaria Uruguaya permite rebajarle a esa parte hasta la mitad. Casi nadie lo pide.',
              '**Gastos aparte:** los honorarios del escribano y el ITP no están incluidos. Se liquidan en la escritura.',
            ],
          },
        ],
        links: [{ label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' }],
      },
      {
        heading: 'Cuánto cobran por alquilar, y por qué al dueño a veces no',
        body: 'En contratos de un año o más de libre contratación, el arancel fija "un mes de alquiler a cada parte", más IVA. Si al dueño no le cobran nada, es porque las inmobiliarias compiten por conseguir su propiedad para publicarla.',
        blocks: [
          {
            type: 'stats',
            stats: [
              { label: 'Mes de comisión, con IVA', value: '1,22 alquileres' },
              { label: 'Sobre un alquiler de 25.000 pesos', value: '30.500 pesos' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Dueño (arrendador):** en contratos de un año o más de libre contratación, el artículo 6 permite bonificarle hasta el 50 %. Como mínimo, el arancel le cobraría la mitad.',
              '**Inquilino:** en contratos de un año o más de libre contratación, el arancel no le prevé ninguna rebaja.',
              '**Menos de un año:** se cobra a prorrata, más IVA.',
              '**Temporada, hasta cinco meses:** 8 % del monto total del contrato a cada parte, más IVA, con la redacción del contrato incluida.',
              '**Renovaciones:** se cobran igual, más IVA, con rebaja de hasta 50 % para cada parte.',
            ],
          },
        ],
        table: {
          headers: ['Operación', 'Arancel de la Cámara (setiembre de 2007)', 'Con IVA del 22 %'],
          rows: [
            ['Venta, a cada parte', '3 % del precio total', '3,66 % del precio'],
            [
              'Alquiler de un año o más',
              'Un mes de alquiler a cada parte; al dueño, rebaja de hasta 50 %',
              '1,22 meses de alquiler',
            ],
            ['Alquiler de menos de un año', 'El mes, a prorrata del plazo', 'La prorrata más IVA'],
            [
              'Temporada, hasta cinco meses',
              '8 % del monto del contrato a cada parte',
              '9,76 % del contrato',
            ],
            [
              'Renovación',
              'Como el alquiler, con rebaja de hasta 50 % a cada parte',
              'Según lo que se rebaje',
            ],
          ],
        },
        links: [
          { label: 'Comparar portales de alquiler', to: '/comparar-portales-de-alquiler-uruguay' },
        ],
      },
      {
        heading: 'El IVA no aparece por pedir factura',
        body: 'La comisión lleva IVA desde el principio, pidas o no factura: no es un recargo por exigir el comprobante. Compará siempre precios con IVA.',
        blocks: [
          {
            type: 'text',
            text: 'Una queja frecuente es que la inmobiliaria cotice la comisión "limpia" y agregue el IVA cuando pedís factura.',
          },
          {
            type: 'list',
            items: [
              '**Qué dice la DGI:** todos los bienes y servicios están gravados a la tasa básica del 22 %, salvo que estén exonerados o gravados a la tasa mínima del 10 %.',
              '**Qué dice el arancel de la Cámara:** a sus montos "deberá adicionarse el impuesto al valor agregado, de acuerdo con las tasas vigentes".',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Descuento por no documentar el pago',
            text: 'Si lo aceptás, te quedás sin constancia de lo que pagaste. La vas a necesitar si después hay un reclamo por el depósito, por la garantía o por una comisión cobrada dos veces.',
          },
        ],
      },
      {
        heading: 'Cuándo te la cobran y qué pasa si la operación se cae',
        body: 'Depende del documento que firmaste. El arancel de la Cámara no dice en qué momento se gana la comisión ni qué pasa si la venta o el alquiler no se concretan.',
        blocks: [
          {
            type: 'text',
            text: 'La regla del Código de Comercio sobre el corretaje tampoco lo resuelve: sólo lo reparte entre las partes cuando no se pactó otra cosa.',
          },
          {
            type: 'table',
            caption: 'Qué documento decide',
            headers: [{ title: 'Tu caso' }, { title: 'Documento' }],
            rows: [
              ['Sos el dueño y vendés', 'Autorización de venta'],
              ['Comprás', 'Boleto de reserva o promesa'],
              ['Alquilás', 'Contrato'],
            ],
          },
          { type: 'text', text: 'Ese documento tiene que decir:' },
          {
            type: 'list',
            items: [
              '**Momento del pago:** si la comisión se paga al firmar la promesa o al escriturar.',
              '**Devolución:** si te devuelven o no la comisión cuando el estudio de título encuentra un problema.',
              '**Exclusividad:** si hay o no.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Leé la cláusula antes de pagar',
            text: 'Hacelo antes de entregar plata, no después. Si no está, pedí que la agreguen por escrito.',
          },
          {
            type: 'text',
            text: 'Si ya estás alquilando y te querés ir antes de tiempo, lo que te pueden cobrar sale del contrato de arrendamiento, no del arancel.',
          },
        ],
        links: [
          { label: 'Promesa de compraventa y seña', to: '/guias/promesa-de-compraventa-uruguay' },
          {
            label: 'Rescindir un contrato de alquiler',
            to: '/guias/como-rescindir-contrato-alquiler-uruguay',
          },
        ],
      },
      {
        heading: 'Por qué te piden la cédula y el origen de la plata',
        body: 'Porque la ley contra el lavado de activos obliga a las inmobiliarias que intervienen en una compraventa a reportar operaciones inusuales o sospechosas. No es desconfianza personal ni un trámite que se invente la empresa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**La norma:** artículo 13 de la Ley 19.574, en el texto que le dio la Ley 20.469 de 2026.',
              '**A quiénes obliga:** inmobiliarias, promotores inmobiliarios, empresas constructoras y demás intermediarios en transacciones que involucren inmuebles, salvo los arrendamientos.',
              '**A quién reportan:** a la Unidad de Información y Análisis Financiero del Banco Central.',
              '**Qué te pueden pedir:** documentos y la firma de una declaración sobre el origen de los fondos.',
              '**El escribano también:** lo alcanza la misma ley cuando interviene en operaciones inmobiliarias.',
            ],
          },
          {
            type: 'text',
            text: 'Tené a mano los comprobantes de dónde sale la plata antes de firmar la reserva, para que la operación no se demore en el último paso.',
          },
        ],
      },
      {
        heading: 'Cómo negociarla antes de que sea tarde',
        body: 'Negociala antes de la visita. Se puede, porque el arancel es de la Cámara y no de la ley.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pedí por escrito:** el porcentaje o el monto, si incluye IVA, a quién se le cobra y en qué momento.',
              '**Si alquilás:** preguntá si el dueño también paga. El arancel prevé que pague por lo menos la mitad de lo que pagás vos.',
              '**Si buscás trato directo:** es legítimo buscar el mismo inmueble publicado por su dueño, pero hacelo antes de ir a verlo con un agente.',
              '**Costo total de entrada:** a la comisión sumale la garantía, el primer mes y muchas veces un depósito.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No esquives a la inmobiliaria después',
            text: 'Si conociste la propiedad a través de ella, tratar directo con el dueño para evitar la comisión es exactamente el conflicto que la comisión existe para cubrir. La discusión se vuelve mucho más difícil.',
          },
        ],
        links: [{ label: 'Garantías de alquiler', to: '/guias/garantias-de-alquiler-uruguay' }],
      },
    ],
    faqs: [
      {
        q: '¿Es legal que la inmobiliaria le cobre la comisión al inquilino y no al dueño?',
        a: 'Sí: ninguna ley fija quién la paga. El Código de Comercio sólo dice que, si no se pactó otra cosa, el corretaje se reparte proporcionalmente entre las partes (art. 112), y el arancel de la Cámara Inmobiliaria prevé un mes a cada parte con rebaja de hasta 50 % para el dueño. Que el dueño no pague nada es una decisión comercial de la inmobiliaria.',
      },
      {
        q: '¿La comisión del 3 % es más IVA?',
        a: 'Sí. El arancel de la Cámara Inmobiliaria Uruguaya dice que a sus montos se les suma el IVA, y la tasa básica es del 22 %. En la práctica, cada parte paga el 3,66 % del precio de venta.',
      },
      {
        q: '¿Cuánto cobra una inmobiliaria por alquilar un apartamento?',
        a: 'Según el arancel de la Cámara Inmobiliaria (setiembre de 2007), un mes de alquiler a cada parte en contratos de un año o más, más IVA: 1,22 alquileres. En temporada de hasta cinco meses, el 8 % del contrato a cada parte, más IVA.',
      },
      {
        q: '¿Hay un máximo legal para la comisión inmobiliaria?',
        a: 'No. El número de referencia sale de un arancel privado que la propia Cámara Inmobiliaria llama "arancel mínimo" y que obliga a sus socios. La comisión se negocia, y lo que vale es lo que firmes.',
      },
      {
        q: '¿Me devuelven la comisión si la compra no se concreta?',
        a: 'Depende del documento que firmaste, porque el arancel de la Cámara no regula ese caso. Revisá en el boleto de reserva o en la promesa cuándo se devenga la comisión y si se reintegra cuando el estudio de título encuentra un problema.',
      },
      {
        q: '¿Por qué la inmobiliaria me pide justificar de dónde saqué la plata?',
        a: 'Porque en las compraventas es sujeto obligado del sistema contra el lavado de activos (art. 13 de la Ley 19.574) y tiene que reportar las operaciones inusuales o sospechosas al Banco Central. El escribano te va a pedir lo mismo.',
      },
    ],
    related: [
      { label: 'Inmobiliarias de Uruguay', to: '/inmobiliarias-uruguay' },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Primer alquiler', to: '/primer-alquiler-uruguay' },
    ],
    sources: [
      {
        label:
          'Arancel Oficial (setiembre de 2007) — ventas: "el 3% (tres por ciento) sobre el precio total de la venta, a cada parte"; alquiler de un año o más: "un mes de alquiler a cada parte, pudiéndose bonificar al arrendador hasta en un 50%"; temporada: 8 % a cada parte; es un "arancel mínimo" al que "deberá adicionarse el impuesto al valor agregado"',
        url: 'https://ciu.org.uy/wp-content/uploads/2024/05/7_Arancel-Oficial_180907.pdf',
        publisher: 'Cámara Inmobiliaria Uruguaya',
      },
      {
        label:
          'Ley 20.380 (2024) art. 5 — entre los derechos de los operadores inmobiliarios matriculados, literal C: "El cobro de sus honorarios"; el artículo no fija montos ni dice a cargo de quién van',
        url: 'https://www.impo.com.uy/bases/leyes/20380-2024/5',
        publisher: 'IMPO',
      },
      {
        label:
          'Aranceles 2023/2025 — ventas: "4% (Arancel 3,28% + IVA)" a cada parte; temporada: "10% (Arancel 8,2% + IVA)"',
        url: 'https://cipem.org.uy/servicios/aranceles/',
        publisher: 'Cámara Inmobiliaria de Punta del Este y Maldonado',
      },
      {
        label:
          'Código de Comercio art. 112 — "Todo derecho de corretaje, no mediando estipulación en contrario, será pagado proporcionalmente por las partes"',
        url: 'https://www.impo.com.uy/bases/codigo-comercio/817-1865/112',
        publisher: 'IMPO',
      },
      {
        label:
          'Tasa básica de IVA (publicación del 18/06/2024) — "todos los bienes y servicios están gravados a la tasa básica del 22%, salvo que estén exonerados o que se encuentren gravados a la tasa mínima del 10%"',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/son-bienes-servicios-gravados-tasa-basica-del-22',
        publisher: 'DGI',
      },
      {
        label:
          'Ley 19.574 art. 13 (red. Ley 20.469, 2026) — las inmobiliarias, promotores, constructoras "y otros intermediarios en transacciones que involucren inmuebles, con excepción de los arrendamientos" son sujetos obligados del sistema contra el lavado de activos y reportan las operaciones inusuales o sospechosas a la UIAF del Banco Central',
        url: 'https://www.impo.com.uy/bases/leyes/19574-2017/13',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'comprar-en-remate-uruguay',
    title: 'Remate judicial: sin base, al mejor postor',
    description:
      'Seña no menor al 10 % de la oferta, saldo en 20 días corridos, escritura en 30 y 3 % de comisión del comprador. El remate de la ANV va con otras reglas.',
    tag: 'REMATE',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Judicial o de la ANV: dos remates con reglas distintas',
        body: 'El remate judicial lo ordena un juzgado; el de la Agencia Nacional de Vivienda (ANV) se hace sin juez. Antes de mirar precios, averiguá cuál es: cambian la seña, la comisión, los plazos y quién se hace cargo de las deudas.',
        blocks: [
          {
            type: 'text',
            text: 'Casi todo lo que se remata en Uruguay entra por una de estas dos vías.',
          },
          {
            type: 'list',
            items: [
              '**Remate judicial:** se hace dentro de una ejecución de un banco, una intendencia o cualquier acreedor que ejecuta una deuda. Sus reglas están en el Código General del Proceso (CGP).',
              '**Remate de la ANV:** es el extrajudicial que más ve un particular. Vende viviendas de la cartera hipotecaria que administra.',
              '**Base legal de la ANV:** artículos 80 y 81 de la Carta Orgánica del BHU, por remisión de la Ley 18.125, según citan sus propios edictos.',
            ],
          },
          { type: 'text', text: 'Lo que tienen en común es el rematador:' },
          {
            type: 'list',
            items: [
              '**En los dos casos** remata un rematador, regido por el Decreto-Ley 15.508.',
              '**Matrícula:** tiene que estar inscripto en la del Registro Nacional de Rematadores.',
              '**Cómo remata:** personalmente y en voz alta.',
              '**Prohibición:** no puede comprar los bienes que remata.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo funciona un remate judicial: seña, saldo y escritura',
        body: 'Si sos el mejor postor, dejás una seña en el acto y pagás el saldo en veinte días corridos desde que te notifican la aprobación del remate. La escritura se firma en treinta días. Si no cumplís, perdés la seña. Estudiá el título antes de ofertar.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Aviso',
                text: 'El artículo 387 del CGP ordena publicarlo en el Diario Oficial, la plataforma del Poder Judicial y un diario de la zona. Debe decir "sin base y al mejor postor": no hay un precio mínimo garantizado.',
              },
              {
                title: 'Seña',
                text: 'La fija el tribunal y no puede ser menor al 10 % de tu oferta.',
              },
              {
                title: 'Saldo',
                text: 'Se paga dentro de los veinte días corridos siguientes a la notificación del auto que aprueba el remate. El plazo no se corta por la feria judicial ni por la Semana de Turismo.',
              },
              { title: 'Escritura', text: 'Se firma con el escribano designado.' },
            ],
          },
          {
            type: 'stats',
            stats: [
              {
                label: 'Comisión del rematador a cargo del comprador',
                value: '3 %',
                note: 'En inmuebles, sobre el valor obtenido. Acordada 7.883 de 2016 de la Suprema Corte.',
              },
              {
                label: 'Comisión del rematador a cargo del vendedor',
                value: '1 %',
                note: 'En inmuebles, sobre el valor obtenido. Misma acordada.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no pagás o no escriturás',
            text: 'Artículo 390: "se tendrá por no hecha la oferta y perderá la seña", y se llama al segundo postor. Tampoco podés negarte a escriturar "alegando defectos de titulación anteriores al remate".',
          },
        ],
      },
      {
        heading: 'Cómo funciona un remate de la ANV',
        body: 'La base es el 50 % del valor de tasación, la seña es el 5 % de la oferta y la comisión del rematador es el 1 % más IVA, bastante menos que en un remate judicial. Son condiciones a setiembre de 2026.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dónde se publica:** en el Diario Oficial y en el sitio de la ANV.',
              '**Gastos de remate:** se pagan en el acto. La suma figura en el edicto y no forma parte del precio.',
              '**En el interior:** la ANV avisa que se suma otro 1 % por las Leyes 12.700 y 16.694.',
              '**Financiación:** se puede en unidades indexadas, hasta el tope del edicto y sólo para el mejor postor.',
              '**No pueden ofertar:** los funcionarios de la ANV, sus cónyuges ni quien tenga un crédito vigente en el sistema público de vivienda.',
            ],
          },
          { type: 'text', text: 'Los plazos para pagar el saldo y escriturar:' },
          {
            type: 'list',
            items: [
              '**Saldo, según la página de la ANV:** por lo general, cinco días hábiles.',
              '**Saldo, en el edicto de abril de 2026:** diez días desde la aprobación del remate.',
              '**Escritura, en ese edicto:** diez días desde el aviso de la ANV.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Los plazos los fija cada edicto',
            text: 'La propia ANV lo llama la referencia obligatoria. En el de abril de 2026, los pagos del acto se debían acreditar en 72 horas hábiles bajo pena de multa.',
          },
        ],
        table: {
          headers: ['Punto', 'Remate judicial', 'Remate de la ANV'],
          rows: [
            ['Base', 'Sin base, al mejor postor', '50 % del valor de tasación'],
            [
              'Seña en el acto',
              'La fija el tribunal, no menos del 10 % de la oferta',
              '5 % de la oferta',
            ],
            [
              'Comisión a cargo del comprador',
              '3 % del valor obtenido (Acordada 7.883 de 2016)',
              '1 % de la oferta más IVA; en el interior, otro 1 % por ley',
            ],
            [
              'Saldo del precio',
              '20 días corridos desde la notificación de la aprobación',
              'El que fije el edicto: por lo general, cinco días hábiles; diez días en el de abril de 2026',
            ],
            [
              'Escritura',
              'En 30 días, con el escribano designado',
              'El que fije el edicto: diez días desde el aviso de la ANV en el de abril de 2026',
            ],
            [
              'Dónde se publica',
              'Diario Oficial, plataforma del Poder Judicial y un diario local',
              'Diario Oficial y sitio de la ANV',
            ],
          ],
        },
      },
      {
        heading: 'Qué deudas del inmueble pasan a ser tuyas',
        body: 'En la ANV en Montevideo, por lo general, contribución inmobiliaria, tributos de cobro conjunto y Primaria adeudados van en los gastos de remate, que pagás en el acto aparte del precio; las que la ANV no cancela también son tuyas. En un remate judicial, lo dice el edicto.',
        blocks: [
          {
            type: 'text',
            text: 'La ANV cancela las deudas incluidas en esos gastos. El edicto de abril de 2026 precisa que se hace cargo del pago, hasta la fecha del remate y "exclusivamente", de Tasa General Municipal, Contribución Inmobiliaria, Tarifa de Saneamiento e Impuesto de Primaria.',
          },
          {
            type: 'list',
            items: [
              '**ANV en Montevideo, también pagás:** todo lo demás que se deba al escriturar, como consumos, cargas del inmueble y conexión al saneamiento.',
              '**ANV en otros departamentos:** la propia agencia avisa que el procedimiento puede variar.',
              '**Remate judicial:** no hay una respuesta única. El edicto dice qué se paga con el precio y qué queda a tu cargo. Conviene pedir antes la deuda del padrón y la constancia del administrador.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'ANV: gastos comunes a tu cargo',
            text: 'En Montevideo, la ANV aclara que esa deuda es de cargo del comprador: pedila a la administración del edificio antes de ofertar. En un remate judicial, mirá qué dice el edicto. En los dos casos, restá las deudas a tu cargo de lo que estás dispuesto a ofrecer.',
          },
        ],
        links: [{ label: 'Deuda de gastos comunes', to: '/deuda-de-gastos-comunes-uruguay' }],
      },
      {
        heading: 'Si la casa está ocupada',
        body: 'En un remate de la ANV tenés que pagar el total y escriturar en plazo aunque la vivienda siga ocupada. Cuándo te mudás no depende de vos.',
        blocks: [
          {
            type: 'text',
            text: 'Muchos inmuebles se rematan con gente adentro, y el comprador paga antes de recibir las llaves.',
          },
          {
            type: 'list',
            items: [
              '**Qué avisa el edicto de la ANV de abril de 2026:** "Se desconoce el estado ocupacional del bien".',
              '**A qué se compromete la ANV:** a usar las facultades de la Carta Orgánica del BHU para entregarlo libre de ocupantes.',
              '**Qué aclara:** ese trámite "no obstará a la obligación del mejor postor de integrar el precio y otorgar la escritura de compraventa". Su página repite que la escritura es independiente de la entrega.',
              '**Cuánto demora:** la ANV explica que tiene que iniciar un proceso judicial que, estadísticamente, dura entre seis y diez meses.',
              '**En un remate judicial:** antes de ofertar, preguntale al rematador qué surge del expediente sobre los ocupantes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La espera también cuesta',
            text: 'Si no tenés dónde vivir mientras tanto, o pensabas alquilarla para pagar un préstamo, esos meses pueden costarte más de lo que ahorraste en el precio.',
          },
        ],
      },
      {
        heading: 'Lo que no vas a poder revisar antes de ofertar',
        body: 'Muchas veces no vas a poder entrar al inmueble, y no tenés las semanas que da una compraventa común para visitar, estudiar el título y negociar. Hacé la cuenta con el peor escenario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Remate de la ANV:** según el edicto, el bien "se vende en los estados de conservación y situación jurídica en que se encuentre a la fecha de la subasta". La agencia queda exonerada de responsabilidad.',
              '**Remate judicial:** el artículo 390 del CGP te impide negarte a escriturar por defectos de título anteriores.',
            ],
          },
          { type: 'text', text: 'Antes de ofertar:' },
          {
            type: 'list',
            items: [
              '**Lo que sí podés hacer:** leer el edicto completo.',
              'Pedir el número de padrón y consultar la deuda de tributos.',
              'Hablar con la administración, si es propiedad horizontal.',
              'Mirar la zona y la fachada.',
              'Preguntarle al rematador todo lo que sepa del estado.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Qué sumar en la cuenta',
            text: 'Precio, seña, comisión, gastos de remate, escritura e impuestos, arreglos sin haber visto el interior y meses sin poder usarla. Sólo si así sigue siendo barata es una oportunidad.',
          },
        ],
        links: [{ label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' }],
      },
    ],
    steps: [
      {
        name: 'Conseguí el edicto',
        text: 'Leé las condiciones completas: base, seña, comisión, gastos de remate, plazos y quién paga cada deuda.',
      },
      {
        name: 'Investigá el inmueble',
        text: 'Con el padrón, consultá la deuda de tributos, pedí la de gastos comunes al administrador y preguntale al rematador por el estado y los ocupantes.',
      },
      {
        name: 'Llevá el dinero del acto',
        text: 'La seña y lo que indique el aviso por comisión y gastos se pagan en el acto; en el edicto de la ANV de abril de 2026, esos pagos tenían que acreditarse en 72 horas hábiles.',
      },
      {
        name: 'Pagá el saldo en plazo',
        text: 'Veinte días corridos desde la notificación de la aprobación en un remate judicial; en la ANV, el plazo que fije el edicto y te notifique la agencia, que por lo general es de cinco días hábiles.',
      },
      {
        name: 'Escriturá',
        text: 'En treinta días con el escribano designado en el remate judicial, o en el plazo que fije el edicto de la ANV, pagando impuestos y honorarios.',
      },
    ],
    faqs: [
      {
        q: '¿Conviene comprar una casa en un remate de la ANV?',
        a: 'Puede convenir: la base es el 50 % de la tasación y la comisión es el 1 % más IVA. A cambio, comprás sin ver el interior, en el estado en que esté, con los gastos comunes a tu cargo, pagando los gastos de remate aparte del precio y escriturando aunque la vivienda siga ocupada.',
      },
      {
        q: '¿Qué pasa si la casa rematada tiene ocupantes?',
        a: 'En la ANV igual tenés que pagar el saldo y escriturar en plazo: el edicto aclara que el trámite para entregarla libre de ocupantes no suspende esas obligaciones. En un remate judicial, preguntale al rematador qué dice el expediente antes de ofertar.',
      },
      {
        q: '¿Las deudas de contribución las paga el que compra en remate?',
        a: 'En los remates de la ANV en Montevideo, por lo general, están incluidas en los gastos de remate que abonás en el acto, y la ANV las cancela hasta la fecha del remate; lo que se deba después corre por tu cuenta, y en otros departamentos el procedimiento puede variar. En un remate judicial lo define el edicto, así que leelo antes de ofertar.',
      },
      {
        q: '¿Cuánto hay que poner en el momento del remate?',
        a: 'En un remate judicial, la seña que fija el tribunal, que no puede ser menor al 10 % de la oferta, más lo que el aviso indique por comisión e impuestos. En la ANV, el 5 % de seña, el 1 % de comisión más IVA y los gastos de remate que figuran en el edicto, más otro 1 % si el remate es en el interior.',
      },
      {
        q: '¿Qué pasa si no llego a pagar el saldo del remate?',
        a: 'En un remate judicial perdés la seña y se llama al segundo postor (art. 390 del CGP). En la ANV se anula el acta de remate y quedan a tu cargo los gastos del remate y los daños y perjuicios; el edicto de abril de 2026 preveía además una multa igual a la seña más los gastos si los pagos del propio acto no se acreditaban en 72 horas hábiles.',
      },
      {
        q: '¿Puedo financiar una casa comprada en remate?',
        a: 'En la ANV, en principio sí: en unidades indexadas y hasta el monto que fije el edicto, cumpliendo los requisitos de crédito de la agencia, aunque la ANV avisa que en algunos casos puede exigir el pago al contado. La financiación es sólo para el mejor postor, no para quien le compre ese derecho.',
      },
    ],
    related: [
      { label: 'Cómo funciona el BHU', to: '/guias/bhu-como-funciona' },
      { label: 'Deuda de gastos comunes', to: '/deuda-de-gastos-comunes-uruguay' },
      { label: 'Viviendas en venta', to: '/venta-viviendas-uruguay' },
    ],
    sources: [
      {
        label:
          'CGP art. 387 — el remate es "sin base y al mejor postor"; seña "no inferior al 10% (diez por ciento) de la oferta"; saldo en "veinte días corridos" desde la notificación de la aprobación; escritura "en el plazo de treinta días"; comisión "de conformidad con el arancel que establezca la Suprema Corte de Justicia"',
        url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/387',
        publisher: 'IMPO',
      },
      {
        label:
          'CGP art. 390 — si no deposita el saldo o no escritura, "se tendrá por no hecha la oferta y perderá la seña"; el comprador no puede resistirse a escriturar "alegando defectos de titulación anteriores al remate"',
        url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/390',
        publisher: 'IMPO',
      },
      {
        label:
          'Circular 150/2016 — Acordada 7.883 del 5/12/2016, que redacta de nuevo el arancel de la Acordada 7.139 de 1992: remates judiciales de bienes inmuebles, 1 % a cargo del vendedor y 3 % a cargo del comprador, "tomando como base el valor obtenido por los bienes"; no menciona IVA',
        url: 'https://www.poderjudicial.gub.uy/sites/default/files/2025-08/150-16_-_modificacion_acordada_7139_-_arancel_para_los_remates_judiciales.pdf',
        publisher: 'Poder Judicial',
      },
      {
        label:
          'Decreto-Ley 15.508 — matrícula en el Registro Nacional de Rematadores (art. 1), comisiones que se publicitan o convienen "con la debida antelación" (art. 3), remate personal y en voz alta (art. 8) y prohibición de comprar los bienes que remata (art. 9)',
        url: 'https://www.impo.com.uy/bases/decretos-ley/15508-1983',
        publisher: 'IMPO',
      },
      {
        label:
          'Remates de la ANV (setiembre de 2026) — base del "50% del valor de la tasación", "5% de seña", "comisión del rematador (1% de la oferta más IVA)" y otro 1 % en el interior (Leyes 12.700 y 16.694); en Montevideo, "por lo general", la contribución, los tributos de cobro conjunto y Primaria van en los gastos del remate; "La deuda por gastos comunes es de cargo del comprador"; el plazo del saldo "por lo general, es de cinco días hábiles"; recuperar el inmueble dura "entre seis y diez meses"',
        url: 'https://www.anv.gub.uy/remates',
        publisher: 'Agencia Nacional de Vivienda',
      },
      {
        label:
          'Edicto de remate extrajudicial del 28/04/2026 (arts. 80 y 81 de la Carta Orgánica del BHU, por remisión del art. 34 de la Ley 18.125) — "Se desconoce el estado ocupacional del bien"; saldo y escritura en 10 días; la ANV paga hasta la fecha del remate "exclusivamente" Tasa General Municipal, Contribución Inmobiliaria, Tarifa de Saneamiento e Impuesto de Primaria',
        url: 'https://www.anv.gub.uy/sites/default/files/2026-04/28_MDEO_1300_PEREZ_GOMAR_4478_0.pdf',
        publisher: 'Agencia Nacional de Vivienda',
      },
    ],
  },
  {
    slug: 'derechos-posesorios-uruguay',
    title: 'Derechos posesorios: 20 años para titular',
    description:
      'Comprar derechos posesorios no te hace dueño: hacen falta 20 años de posesión (10 con justo título y buena fe), un juicio de prescripción y pagar ITP.',
    tag: 'POSESIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Qué te venden cuando te venden derechos posesorios',
        body: 'No te venden la propiedad: te ceden una situación de hecho, la ocupación que tiene el vendedor y el tiempo que lleva ocupando. El dueño registral sigue siendo otra persona.',
        blocks: [
          {
            type: 'table',
            caption: 'Posesión y propiedad',
            headers: [
              { title: 'Caso' },
              { title: 'Posesión' },
              { title: 'Propiedad de un inmueble' },
            ],
            rows: [
              [
                'Qué es',
                'Tener una cosa con ánimo de dueño, por uno mismo o por otro en nombre propio',
                'Ser dueño',
              ],
              [
                'Cómo se prueba o se cede',
                'Se cede por escrito',
                'Se prueba con un título inscripto en el Registro',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Si fuera el dueño:** quien te vende te haría una compraventa común ante escribano.',
              '**La cesión no figura en el Registro:** no aparece entre los actos que se inscriben en la sección inmobiliaria del Registro de la Propiedad.',
              '**Qué nombra la lista (artículo 17, Ley 16.871):** transmisiones de dominio, promesas, embargos, demandas y sentencias y arrendamientos. No nombra la posesión.',
              '**Para llegar a ser propietario:** se tiene que cumplir el plazo de prescripción y un juez lo tiene que declarar.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pagás por una expectativa',
            text: 'Todo lo que pagues antes de esa sentencia es plata puesta sobre una expectativa.',
          },
        ],
      },
      {
        heading: '¿Cuántos años hacen falta para prescribir un inmueble?',
        body: 'El Código Civil pide diez años con buena fe y justo título, o veinte sin ellos. Si comprás derechos posesorios sabés que el vendedor no es el dueño, así que lo prudente es contar veinte.',
        blocks: [
          {
            type: 'table',
            caption: 'Los dos plazos para inmuebles',
            headers: [{ title: 'Artículo' }, { title: 'Plazo' }, { title: 'Qué dice' }],
            rows: [
              ['1204', 'Diez años', '"por la posesión de diez años con buena fe y justo título"'],
              [
                '1211',
                'Veinte años',
                '"sin necesidad de parte del poseedor, de presentar título y sin que pueda oponérsele la mala fe"',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Para quién es el de diez:** quien compró creyendo que el vendedor era el dueño, con un título que habría transmitido la propiedad si lo hubiera sido.',
              '**Qué cuenta para los veinte:** no cualquier ocupación, sólo la posesión con ánimo de dueño, sin que el titular la haya interrumpido.',
              '**Si leíste 25 o 30 años en un foro:** no es lo que dice el texto vigente. La redacción de los dos artículos es de la Ley 19.889, de julio de 2020.',
            ],
          },
          {
            type: 'text',
            text: 'Los plazos nuevos también valen para posesiones que empezaron antes: el artículo 467 de esa ley los aplicó a las prescripciones en curso. Sólo demoró, hasta dos años después de su vigencia, las que por la rebaja quedaban cumplidas antes. Ese colchón ya pasó.',
          },
        ],
      },
      {
        heading: '¿Te sirven los años del que te vende?',
        body: 'En principio sí: para el plazo de veinte años, los del vendedor se suman a los tuyos, y también los de quien le vendió a él, siempre que cada eslabón esté documentado.',
        blocks: [
          {
            type: 'text',
            text: 'Para el plazo largo del artículo 1211, el artículo 1206 permite completar el tiempo "añadiendo la de aquel o aquellos que le precedieron en la posesión, si la obtuviera de ellos por título universal o particular, oneroso o lucrativo".',
          },
          {
            type: 'text',
            text: 'Una cesión es un título particular, por eso entra. El problema no es la regla, es la prueba.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Hay años que no cuentan',
            text: 'Si en esos veinte años alguien vivió ahí como inquilino, como cuidador o por préstamo del dueño, esos años no son de posesión: tenía la cosa en nombre de otro.',
          },
          {
            type: 'list',
            items: [
              '**Pedí los papeles** de cada traspaso.',
              '**Pedí recibos** de tributos y servicios a lo largo del tiempo.',
              '**Pedí fotos y testigos** que puedan declarar desde cuándo.',
              '**Desconfiá de las cadenas con huecos**, aunque te ofrezcan "derechos posesorios de más de veinte años".',
            ],
          },
        ],
      },
      {
        heading: 'Cómo es el juicio para titular',
        body: 'La prescripción no se tramita en una oficina: se pide en un juicio, donde tenés que probar la posesión durante todo el plazo. Recién tenés título cuando la sentencia se inscribe en el Registro de la Propiedad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Citación por edictos:** se cita a todos los que se consideren con derecho a oponerse, porque puede haber alguien que no conocés: el titular registral, sus herederos o cualquier interesado.',
              '**Si nadie aparece:** el juzgado les nombra un defensor.',
              '**Plano de mensura:** tiene que estar hecho para ese fin.',
              '**Inscripción del plano:** el artículo 247 de la Ley 19.355 manda a la Dirección Nacional de Catastro inscribirlo en un Registro Provisorio. Pasa a definitivo recién con la sentencia firme.',
            ],
          },
          {
            type: 'text',
            text: 'Si el titular aparece y discute tu posesión, el juicio se transforma en un pleito con resultado incierto.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Sin plazo publicado',
            text: 'No hay un plazo publicado para todo esto: depende del juzgado, de la prueba y de si alguien se opone.',
          },
        ],
        links: [{ label: 'Abogado gratis en Uruguay', to: '/guias/abogado-gratis-uruguay' }],
      },
      {
        heading: 'El ITP se paga dos veces',
        body: 'El Impuesto a las Transmisiones Patrimoniales (ITP) se paga en la cesión y otra vez con la sentencia que te declara propietario. Casi nadie cuenta ese costo al comparar precios.',
        blocks: [
          {
            type: 'table',
            caption: 'Cuándo se paga el ITP',
            headers: [{ title: 'Momento' }, { title: 'Quién paga' }, { title: 'Tasa' }],
            rows: [
              ['Cesión de derechos posesorios', 'El que cede', '2 %'],
              ['Cesión de derechos posesorios', 'El que adquiere', '2 %'],
              [
                'Sentencia declarativa de prescripción adquisitiva',
                'Quien resulta declarado propietario',
                '4 %',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Por qué paga la cesión:** el Título 19 del Texto Ordenado de la DGI dice que "a los efectos del impuesto, serán consideradas como enajenación del dominio pleno". Paga como una compraventa.',
              '**Por qué paga la sentencia:** es otro hecho gravado, que se configura el día en que queda ejecutoriada. Se tributa como "los demás contribuyentes".',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Sumá todo antes de decidir',
            text: 'A los dos impuestos agregales los honorarios del juicio, del agrimensor y del escribano. Compará el total con lo que costaría una casa con título en la misma zona, para ver si el precio bajo es realmente una ganga.',
          },
        ],
        links: [{ label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' }],
      },
      {
        heading: 'Si sos heredero y vivís en la casa',
        body: 'Si la casa figura a nombre de alguien que murió y sos uno de sus herederos, lo normal es que el camino sea la sucesión, no la prescripción. Ser heredero y ser poseedor son cosas distintas, aunque a veces se crucen.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué hace la sucesión:** te reconoce como heredero y reparte los bienes entre todos los que tienen derecho.',
              '**Prescribir contra los otros herederos:** no está descartado, pero tenés que probar que durante todo el plazo poseíste como único dueño.',
              '**Qué van a sostener ellos:** que eras uno más de los herederos y vivías ahí con permiso de los demás.',
              '**Si el fallecido poseía sin título:** la herencia es un título universal y el artículo 1206 te deja sumar su tiempo de posesión al tuyo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pagar las cuentas no alcanza',
            text: 'Pagar la contribución, UTE y OSE ayuda a probar que poseíste, pero por sí solo no te hace dueño ni reemplaza el juicio.',
          },
        ],
        links: [
          { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Averiguá quién es el titular',
        text: 'Con el padrón, pedí la información registral: saber quién figura como dueño y si hay herederos te dice quién podría oponerse.',
      },
      {
        name: 'Reconstruí la cadena de posesión',
        text: 'Juntá cada documento de cesión, recibos de tributos y servicios, y testigos que cubran los veinte años sin huecos.',
      },
      {
        name: 'Encargá el plano de mensura',
        text: 'Tiene que hacerse para el juicio e inscribirse en el Registro Provisorio de Catastro que prevé la Ley 19.355.',
      },
      {
        name: 'Iniciá el juicio',
        text: 'Con abogado, demandando al titular registral y citando por edictos a quienes se consideren con derecho.',
      },
      {
        name: 'Inscribí la sentencia y pagá el ITP',
        text: 'La sentencia firme es tu título: se inscribe en el Registro de la Propiedad y genera ITP para quien queda declarado propietario.',
      },
    ],
    faqs: [
      {
        q: '¿Sirve comprar derechos posesorios de un terreno con más de 20 años?',
        a: 'Puede servir: el artículo 1206 del Código Civil te deja sumar a tu posesión la de quienes te la cedieron, y el artículo 1211 fija veinte años. Pero seguís sin ser dueño hasta que un juez lo declare en un juicio de prescripción, y si no podés probar los veinte años de posesión con ánimo de dueño, el titular puede reclamar el inmueble.',
      },
      {
        q: '¿Cuántos años hay que tener para prescribir un terreno?',
        a: 'Veinte años de posesión, sin necesidad de título ni de buena fe (art. 1211 del Código Civil), o diez años con buena fe y justo título (art. 1204). Los dos textos son los que dejó la Ley 19.889 en 2020, y su artículo 467 los aplicó también a las posesiones que ya estaban en curso.',
      },
      {
        q: '¿Los derechos posesorios se heredan?',
        a: 'El heredero puede sumar el tiempo de posesión del fallecido al suyo, porque la herencia es un título universal y el artículo 1206 lo permite en la prescripción de veinte años. Lo que no se hereda es un título de propiedad que el fallecido nunca tuvo.',
      },
      {
        q: '¿Se paga ITP por comprar derechos posesorios?',
        a: 'Sí. El Título 19 grava las cesiones de derechos posesorios como si fueran una enajenación del dominio pleno, 2 % cada parte, y la sentencia de prescripción vuelve a pagar ITP: 4 % a cargo de quien es declarado propietario.',
      },
      {
        q: 'Si pago la contribución, UTE y OSE, ¿ya no me pueden sacar?',
        a: 'No alcanza. Esos pagos sirven como prueba de que poseíste, pero la propiedad se adquiere con el plazo cumplido y una sentencia que la declare. Hasta entonces, el titular registral puede discutir tu posesión.',
      },
      {
        q: '¿La cesión de derechos posesorios se inscribe en el Registro?',
        a: 'No figura entre los actos de la sección inmobiliaria que enumera el artículo 17 de la Ley 16.871. Lo que sí se inscribe son la demanda y la sentencia de prescripción, que es cuando pasás a tener título.',
      },
    ],
    related: [
      { label: 'Comprar un terreno', to: '/guias/comprar-un-terreno-uruguay' },
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
      { label: 'Promesa de compraventa', to: '/guias/promesa-de-compraventa-uruguay' },
    ],
    sources: [
      {
        label:
          'Código Civil art. 1211 (red. Ley 19.889, 2020) — la propiedad de los inmuebles "se prescribe también por la posesión de veinte años, sin necesidad de parte del poseedor, de presentar título y sin que pueda oponérsele la mala fe"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1211',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil art. 1204 (red. Ley 19.889, 2020) — la propiedad de los inmuebles "se adquiere por la posesión de diez años con buena fe y justo título"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1204',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil art. 1206 — en la prescripción de veinte años, el poseedor puede añadir la posesión de "aquel o aquellos que le precedieron en la posesión, si la obtuviera de ellos por título universal o particular, oneroso o lucrativo"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1206',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.889 art. 467 (disposición transitoria) — "Las prescripciones empezadas a la fecha en que esta ley sea obligatoria se determinarán conforme a las disposiciones de ésta"; las que por la rebaja de plazos se consumaran antes de dos años "se consumarán recién al finalizar dicho lapso"',
        url: 'https://www.impo.com.uy/bases/leyes/19889-2020/467',
        publisher: 'IMPO',
      },
      {
        label:
          'Título 19 del Texto Ordenado 2023 (ITP) — art. 1: grava las cesiones de derechos posesorios, "consideradas como enajenación del dominio pleno", y las sentencias declarativas de prescripción adquisitiva; art. 2: la sentencia genera el impuesto cuando "quede ejecutoriada"; art. 7: 2 % enajenante, 2 % adquirente y 4 % los demás contribuyentes',
        url: 'https://www.impo.com.uy/bases/todgi-2023/19-2024',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.355 art. 247 — la Dirección Nacional de Catastro "inscribirá los planos de mensura que serán usados en juicios de prescripción en el Registro Provisorio creado a tales efectos"',
        url: 'https://www.impo.com.uy/bases/leyes/19355-2015/247',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.871 art. 17 — enumera los actos inscribibles en la sección inmobiliaria del Registro de la Propiedad, entre ellos las demandas y sentencias ejecutoriadas sobre derechos en inmuebles, y no incluye la cesión de derechos posesorios',
        url: 'https://www.impo.com.uy/bases/leyes/16871-1997/17',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'certificado-unico-departamental-uruguay',
    title: 'Certificado Único Departamental (CUD)',
    description:
      'El CUD lo presentan quienes tributan IRAE o IMEBA al vender o hipotecar; el particular declara no ser contribuyente. Costo, vigencia y cómo se pide.',
    tag: 'CUD',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Qué es el CUD y qué deudas certifica',
        body: 'El Certificado Único Departamental (CUD) acredita que no debés tributos departamentales, o que tenés un convenio vigente por esas deudas. Es sobre la persona y todos sus bienes del departamento, no un informe completo de un padrón.',
        blocks: [
          {
            type: 'text',
            text: 'El Decreto 502/007, que lo reglamentó, admite el convenio vigente y fija estos puntos:',
          },
          {
            type: 'list',
            items: [
              '**Tributos que certifica, con sus sanciones:** contribución inmobiliaria, impuesto a la concentración de inmuebles rurales y patente de rodados.',
              '**Vigencia:** anual.',
              '**Dónde se pide:** en cada departamento donde el contribuyente tenga bienes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No cubre todas las deudas',
            text: 'El Impuesto de Primaria, las facturas de OSE y UTE y los gastos comunes no forman parte del CUD. Tenerlo no quiere decir que el inmueble no deba nada.',
          },
          {
            type: 'list',
            items: [
              '**Artículo 487 de la Ley 17.930, de 2005:** lo creó. Lo expide "la Intendencia correspondiente a solicitud del interesado" y acredita "que no tiene deudas pendientes en el departamento".',
              '**A quién se le exige:** la misma ley lo limitó a contribuyentes de la DGI y del BPS.',
            ],
          },
        ],
      },
      {
        heading: '¿Lo necesito para vender mi casa?',
        body: 'Si sos un particular que no tributa IRAE ni IMEBA, casi seguro que no: al vender tu casa como persona física, declarás que no sos contribuyente y no hay CUD que tramitar. En Canelones, si tributás IRPF por trabajo independiente, preguntá en la intendencia antes de firmar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A quién se le exige:** a los sujetos pasivos del IRAE, del IMEBA y del impuesto a la concentración de inmuebles rurales (artículo 2 del Decreto 502/007).',
              '**Cuándo no se controla:** "en todos los casos en que se efectúe la declaración de no ser contribuyente" (artículo 3).',
              '**Pueden pedirlo en Montevideo:** contribuyentes de IRAE o IMEBA que además sean sujetos pasivos de contribución inmobiliaria o patente (ficha de la Intendencia, actualizada en febrero de 2026).',
              '**Exceptuados en Montevideo:** quienes declaren no ser contribuyentes de IRAE o IMEBA, según la misma ficha de febrero de 2026.',
            ],
          },
          {
            type: 'text',
            text: 'Las deudas se miran igual: la ficha de Montevideo aclara que el control del CUD es sin perjuicio de la obligación legal del escribano de controlar el pago de la contribución inmobiliaria.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Por qué preguntar en Canelones',
            text: 'Su ficha, de mayo de 2026, suma a quienes tributan IRPF por trabajo independiente, aunque el texto vigente del decreto no los nombra.',
          },
        ],
      },
      {
        heading: 'En qué operaciones te lo van a pedir',
        body: 'Si sos contribuyente, te piden el CUD en préstamos de más de 20.000 unidades indexadas y en compraventas, hipotecas y otras operaciones con inmuebles y vehículos, salvo excepciones.',
        blocks: [
          {
            type: 'text',
            text: 'El Decreto 502/007 obliga a controlarlo a las instituciones financieras, a los escribanos y a los registros públicos:',
          },
          {
            type: 'list',
            items: [
              '**Instituciones financieras:** cuando otorgan o renuevan esos préstamos.',
              '**Escribanos y registros, inmuebles:** en compraventas, permutas, donaciones, daciones en pago, aportes a sociedades, fideicomisos, hipotecas y promesas.',
              '**Escribanos y registros, vehículos:** en las operaciones equivalentes, prendas incluidas.',
            ],
          },
          {
            type: 'text',
            text: 'No se exige en los casos que siguen. Si tu operación es una de estas, el escribano no debería pedírtelo. Si lo hace, preguntale bajo qué supuesto.',
          },
          {
            type: 'list',
            items: [
              '**Bienes del BHU** o de la ANV.',
              '**Ejecuciones forzadas,** judiciales o extrajudiciales.',
              '**Adquisiciones** por sucesión o prescripción.',
              '**Promesa previa:** compraventas que cumplen una promesa inscripta con la ocupación ya entregada.',
              '**Hipotecas** que se firman en el mismo acto de la compra.',
              '**Autos** cero kilómetro.',
            ],
          },
        ],
        links: [
          { label: 'Comprar en remate', to: '/guias/comprar-en-remate-uruguay' },
          { label: 'Derechos posesorios', to: '/guias/derechos-posesorios-uruguay' },
        ],
      },
      {
        heading: 'Cuánto cuesta y cuánto dura, según la intendencia',
        body: 'Cada intendencia fija su tasa y no todas la publican. En Montevideo, según la ficha actualizada el 26 de febrero de 2026, el CUD cuesta 0,10 unidades reajustables, más un timbre profesional en la declaración jurada, y dura un año desde que se expide.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Timbre en Montevideo:** desde el 1.º de enero de 2027 sale 290 pesos. La ficha dice 270, el valor de 2026.',
              '**Canelones:** una unidad reajustable más el timbre profesional, según la ficha actualizada el 21 de mayo de 2026.',
              '**Maldonado:** la ficha del portal nacional de trámites menciona una tasa de servicio y el timbre, sin publicar el monto.',
            ],
          },
          { type: 'text', text: 'Cuándo llega y cuánto dura en Montevideo:' },
          {
            type: 'list',
            items: [
              '**Si pagás en línea en Montevideo:** llega por correo unas 24 horas hábiles después.',
              '**Si pagás en Abitab o Redpagos en Montevideo:** llega por correo unas 72 horas hábiles después.',
              '**Original en papel en Montevideo:** si lo necesitás, tenés 60 días para retirarlo.',
              '**Constancia negativa de expedición en Montevideo:** dura seis meses.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El valor en pesos cambia',
            text: 'La unidad reajustable se actualiza todos los meses. Fijate el valor vigente el día que pagues.',
          },
        ],
        table: {
          headers: ['Intendencia', 'Costo publicado', 'Vigencia', 'Cómo se pide'],
          rows: [
            [
              'Montevideo (ficha del 26/02/2026)',
              '0,10 UR más timbre profesional ($ 290 en 2027)',
              'Un año; la constancia negativa, seis meses',
              'En línea con usuario gub.uy o presencial con agenda',
            ],
            [
              'Canelones (ficha del 21/05/2026)',
              '1 UR más timbre profesional',
              'Anual, según el Decreto 502/007',
              'En línea, con envío por correo, o en la Oficina Central y los municipios',
            ],
            [
              'Maldonado (ficha del 21/01/2026)',
              'Tasa de servicio más timbre profesional, sin monto publicado',
              'Anual, según el Decreto 502/007',
              'En línea o en la Dirección de Tributos',
            ],
          ],
        },
        links: [
          {
            label: 'Timbre profesional: precio y dónde comprarlo',
            to: '/timbre-profesional-uruguay',
          },
          { label: 'UI, UR y BPC: diferencias', to: '/guias/ui-ur-bpc-diferencias' },
        ],
      },
      {
        heading: '¿Lo puede tramitar cualquiera o hace falta un escribano?',
        body: 'Lo pide el propio contribuyente, sin ningún título habilitante. En Montevideo, el escribano hace falta si el trámite es de una empresa, y un apoderado necesita un poder con firmas certificadas.',
        blocks: [
          { type: 'text', text: 'Así es el trámite en Montevideo:' },
          {
            type: 'list',
            items: [
              '**En línea:** con usuario gub.uy o cédula electrónica, cargando los datos y los padrones.',
              '**Presencial:** con agenda previa y hasta tres solicitudes por reserva.',
              '**Persona física:** presenta el formulario de declaración jurada y paga la tasa y el timbre. Si va en persona, lleva fotocopia de la cédula.',
              '**Persona física que declara vehículos:** adjunta el certificado del seguro obligatorio de cada uno.',
              '**Empresa o apoderado:** la persona jurídica presenta certificado notarial de constitución, vigencia y representación, y el apoderado, el poder, con documentación de no más de 90 días.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Declará todos tus bienes',
            text: 'La declaración jurada tiene que incluir todos los inmuebles y vehículos, propios y gananciales, de los que seas sujeto pasivo en el departamento. La Intendencia de Montevideo advierte que una falsedad se denuncia penalmente.',
          },
        ],
      },
      {
        heading: 'Si no sos contribuyente: cómo mirar las deudas igual',
        body: 'En Montevideo podés usar la consulta web de deudas de la Intendencia, que no tiene costo. Si comprás, pedile al vendedor que te la muestre antes de firmar la promesa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué necesitás:** usuario ID Uruguay, los datos del titular y el número de cuenta corriente del inmueble.',
              '**Qué muestra:** entre otros conceptos, contribución inmobiliaria urbana y suburbana, tasa general municipal, tributos domiciliarios y tarifa de saneamiento.',
            ],
          },
          {
            type: 'text',
            text: 'La página no la presenta como un certificado: tomala como información. Para la escritura, el escribano hace sus propios controles.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Averiguá aparte el resto',
            text: 'Que no te pidan el CUD no te exime de saber qué debe el inmueble, sobre todo si comprás. Consultá por separado lo que el CUD nunca cubre, como los gastos comunes del edificio y el Impuesto de Primaria.',
          },
        ],
        links: [
          { label: 'Impuesto de Primaria', to: '/impuesto-de-primaria-uruguay' },
          { label: 'Deuda de gastos comunes', to: '/deuda-de-gastos-comunes-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Confirmá si te corresponde',
        text: 'Si no tributás IRAE ni IMEBA, lo que va es la declaración de no ser contribuyente; si tributás, seguí con el trámite.',
      },
      {
        name: 'Juntá los padrones',
        text: 'Anotá todos los inmuebles y vehículos del departamento de los que sos sujeto pasivo: la declaración jurada tiene que incluirlos a todos.',
      },
      {
        name: 'Iniciá el trámite',
        text: 'En Montevideo, en línea con usuario gub.uy o cédula electrónica, o presencial con agenda; en otros departamentos, en la intendencia donde estén los bienes.',
      },
      {
        name: 'Pagá la tasa y el timbre',
        text: 'Llegan por correo con la confirmación del trámite y se pagan en línea o en Abitab y Redpagos.',
      },
      {
        name: 'Recibí el certificado',
        text: 'En Montevideo llega por correo unas 24 horas hábiles después del pago en línea, o 72 si pagaste en redes de cobranza, y dura un año.',
      },
    ],
    faqs: [
      {
        q: '¿Puede un particular cualquiera tramitar el certificado único departamental?',
        a: 'Lo tramita el propio contribuyente, sin escribano: en Montevideo, en línea con usuario gub.uy o en forma presencial con agenda. Sólo las empresas necesitan un certificado notarial, y un apoderado, un poder con firmas certificadas. Pero si no tributás IRAE ni IMEBA, lo más probable es que no lo necesites.',
      },
      {
        q: '¿Necesito el CUD para vender mi casa?',
        a: 'Si sos persona física y no tributás IRAE ni IMEBA, no: el Decreto 502/007 exceptúa a quien declara no ser contribuyente. El escribano igual controla que la contribución inmobiliaria esté paga.',
      },
      {
        q: '¿Cuánto cuesta el CUD en Montevideo?',
        a: 'Según la ficha de la Intendencia actualizada el 26 de febrero de 2026, 0,10 unidades reajustables más el timbre profesional de la declaración jurada: 270 pesos hasta el 31 de diciembre de 2026 y 290 desde el 1.º de enero de 2027.',
      },
      {
        q: '¿Cuánto dura el certificado único departamental?',
        a: 'Un año desde que se expide, según el Decreto 502/007 y la ficha de Montevideo. La constancia negativa de expedición dura seis meses.',
      },
      {
        q: '¿Qué deudas certifica el CUD?',
        a: 'Contribución inmobiliaria, impuesto a la concentración de inmuebles rurales y patente de rodados del departamento, con sus sanciones. No cubre gastos comunes, UTE, OSE ni el Impuesto de Primaria.',
      },
      {
        q: '¿Me piden el CUD para sacar un préstamo?',
        a: 'Si sos contribuyente de IRAE o IMEBA, sí: las instituciones financieras tienen que controlarlo al otorgar o renovar préstamos de más de 20.000 unidades indexadas.',
      },
    ],
    related: [
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Multas de tránsito y patente', to: '/multas-de-transito-y-patente-uruguay' },
      { label: 'Transferir un auto', to: '/guias/transferir-un-auto-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 17.930 art. 487 — "Créase el Certificado Único Departamental que expedirá la Intendencia correspondiente a solicitud del interesado, el que acreditará que no tiene deudas pendientes en el departamento"; su exigencia se limita a contribuyentes de la DGI y del BPS',
        url: 'https://www.impo.com.uy/bases/leyes/17930-2005/487',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 502/007 — vigencia anual y tributos que certifica (art. 1); exigible a sujetos pasivos de IRAE, IMEBA e ICIR (art. 2); actos, préstamos de más de UI 20.000 y excepciones, entre ellas "la declaración de no ser contribuyente" (art. 3)',
        url: 'https://www.impo.com.uy/bases/decretos/502-2007',
        publisher: 'IMPO',
      },
      {
        label:
          'Ficha del CUD (modificada el 26/02/2026) — "0,10 unidades reajustables" y timbre profesional de $ 270; vigencia de un año y de seis meses para la constancia negativa; entrega en 24 o 72 horas hábiles; exceptúa a las "Personas que declaren no ser contribuyentes de IRAE e IMEBA"',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-unico-departamental-cud',
        publisher: 'Intendencia de Montevideo',
      },
      {
        label:
          'Solicitud del CUD en Canelones (actualizada el 21/05/2026) — costo de "U.R. 1" más timbre profesional; alcanza a sujetos pasivos de IRAE, IRPF por trabajo independiente o IMEBA',
        url: 'https://www.imcanelones.gub.uy/servicios/tr%C3%A1mites-y-servicios/solicitud-certificado-unico-departamental-cud-canelones',
        publisher: 'Intendencia de Canelones',
      },
      {
        label:
          'Certificado Único Departamental en Maldonado (ficha actualizada el 21/01/2026) — acredita no deber contribución inmobiliaria ni patente de rodados; cobra tasa de servicio y timbre profesional, sin monto publicado en la ficha',
        url: 'https://www.gub.uy/tramites/certificado-unico-departamental-maldonado',
        publisher: 'gub.uy',
      },
      {
        label:
          'Información web de deudas — consulta sin costo de contribución inmobiliaria, tasa general municipal, tributos domiciliarios y saneamiento, con usuario ID Uruguay',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/consulta/informacion-web-de-deudas',
        publisher: 'Intendencia de Montevideo',
      },
    ],
  },
]
