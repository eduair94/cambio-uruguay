// Guías de consumo cotidiano que salen de Reddit y de la cola de demanda: devoluciones en la tienda
// física, vender por Mercado Libre, pagar la patente en SUCIVE, el título del auto y el supergás.
// Hilos: r/Burises 1vu1vzk, 1s97men y 1q2fk9s; r/askuruguay 1strg4e; r/LegalUruguay 1udpjqe, 1pmvkfk y
// 1lfbrsp. Cifras verificadas el 2026-09-13 contra IMPO (leyes 17.250 y 16.871), MEF, DGI, gub.uy, DGR,
// SUCIVE y su Texto Ordenado 2026, Intendencias de Montevideo y Maldonado, MIEM, Presidencia, MIDES, el
// pliego de UTE vigente desde el 01/01/2026 y las páginas de tarifas de cada operador (Mercado Libre,
// Mercado Pago, BROU/tuapp). Lo que no tenía fuente primaria se explica como mecanismo, sin número.
import type { Guide } from './guides'

export const consumoGuides: readonly Guide[] = [
  {
    slug: 'devoluciones-y-cambios-en-tiendas-uruguay',
    title: 'Devolver en el local no es un derecho',
    description:
      'El arrepentimiento del art. 16 es para la compra a distancia. En el local rige la política que el comercio anunció, y el vale de cambio no puede vencer.',
    tag: 'CONSUMO',
    updatedAt: '2026-12-31',
    sections: [
      {
        heading: '¿La ley te da derecho a devolver algo que compraste en el local?',
        body: 'No. Si compraste en el local y no te quedó el talle, no te gustó el color o cambiaste de idea, la ley no obliga al comercio a recibirte el producto ni a devolverte la plata. Es la confusión más extendida.',
        blocks: [
          {
            type: 'text',
            text: 'El derecho de arrepentimiento (artículo 16 de la Ley 17.250) es para la oferta hecha fuera del local empresarial, por medio postal, telefónico, televisivo, informático o similar: compras por internet, por teléfono o en un stand.',
          },
          {
            type: 'text',
            text: 'El Ministerio de Economía lo resume así: en la tienda física el consumidor pudo ver el producto, por lo tanto no aplica el derecho de retracto.',
          },
          {
            type: 'list',
            items: [
              '**Política de cambios:** decide tu caso la que el propio comercio anunció. Suele jugar más a tu favor de lo que parece.',
              '**Garantía legal:** también decide, si el producto sale fallado, y también suele jugar más a tu favor de lo que parece.',
              '**Si compraste online:** esta guía no es la tuya. Ahí sí podés arrepentirte, con las excepciones que enumera el artículo 16 bis. Tenés 10 días corridos si compraste desde el 1/1/2027, o 5 días hábiles si compraste antes. Desde esa fecha, la tienda online tiene que mostrar un «Botón de arrepentimiento» para pedirlo.',
            ],
          },
        ],
        links: [
          {
            label: 'Tus derechos en las compras online',
            to: '/derechos-consumidor-compras-online',
          },
        ],
      },
      {
        heading: 'Lo que sí obliga al comercio: la política que anunció',
        body: 'Según el MEF, el comercio establece libremente si acepta cambios o devoluciones, y puede no aceptarlos. Pero la política que anunció lo obliga.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cuándo informarla:** quien compra tiene que conocerla antes de la transacción.',
              '**Si es un regalo, por ejemplo:** también tiene que poder conocerla quien recibe el producto.',
              '**Por qué lo ata:** según el artículo 14 de la Ley 17.250, toda información difundida por cualquier medio obliga al oferente que ordenó su difusión.',
              '**Ejemplo:** si el cartel de la caja, el ticket o la web dicen que hay cambios dentro de los treinta días, es exigible aunque hoy el vendedor te diga otra cosa.',
            ],
          },
          {
            type: 'text',
            text: 'Si te niegan un cambio, lo primero es sacarle una foto al cartel o guardar la captura de la política publicada, con fecha.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si nunca informó nada',
            text: 'Lo que tenés es la buena voluntad del comercio, no un derecho.',
          },
        ],
      },
      {
        heading: 'Ticket, plazo y liquidaciones: lo que te pueden exigir',
        body: 'Según el MEF, el comercio puede no proponer cambios ni devoluciones, exigir el ticket, fijar un plazo máximo o excluir productos en liquidación o saldos. En todos los casos, tiene que haberlo informado antes de que pagaras.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué ticket:** el de compra o el de cambio. Te lo puede pedir siempre para hacer efectivo el cambio o la devolución.',
              '**Si es un regalo:** el ticket de cambio que te dan al comprar es lo que te permite hacer valer la política.',
              '**Saldos con falla:** si la prenda estaba marcada así, el artículo 19 de la ley obliga a indicar esa circunstancia en forma clara y visible.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Fallas que aceptaste al comprar',
            text: 'El artículo 37 deja fuera del reclamo los vicios aparentes que aceptaste expresamente: esa falla ya no la podés reclamar. Un defecto distinto que aparezca después, sí.',
          },
        ],
      },
      {
        heading: 'Vale o efectivo, y a qué precio se hace el cambio',
        body: 'El MEF tiene tres criterios: si te dan un vale en lugar del dinero, no puede tener vencimiento; si cambiás algo comprado en promoción, se toma el precio de lista; y si corresponde devolverte el dinero, te reintegran lo que pagaste.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué monto se toma, según el MEF',
            headers: [{ title: 'Caso' }, { title: 'Monto' }],
            rows: [
              [
                'Cambio de algo comprado en promoción (descuento del IVA, Black Friday o descuento de una tarjeta, por ejemplo)',
                'Te dan crédito por el precio de lista, sin el descuento',
              ],
              [
                'Devolución de dinero, si corresponde',
                'Te reintegran lo efectivamente pagado, no el precio de lista',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Por qué no vence el vale:** el Ministerio explica que, si venciera sin usarse, habría un enriquecimiento injusto del comercio, que cobró sin entregar nada a cambio.',
              '**Gift cards:** aplica el mismo razonamiento. Si no se usan, la tienda no se puede quedar con esa plata.',
            ],
          },
        ],
      },
      {
        heading: 'Si el producto sale fallado, no dependés de ninguna política',
        body: 'Si el producto tiene un defecto, elegís vos la solución: el comercio no te puede imponer un vale. Pero el reclamo tiene plazo.',
        blocks: [
          {
            type: 'text',
            text: 'Todo lo anterior es para el cambio por gusto. Si hay un defecto, un cartel que diga que no se aceptan cambios no te quita nada. Por el artículo 33 de la Ley 17.250, frente al incumplimiento podés elegir:',
          },
          {
            type: 'list',
            items: [
              '**Exigir el cumplimiento.**',
              '**Aceptar otro producto o la reparación.**',
              '**Resolver el contrato**, con la restitución de lo pagado actualizada.',
              '**Además:** tenés derecho a daños y perjuicios.',
            ],
          },
          {
            type: 'table',
            caption: 'Plazos para reclamar',
            headers: [{ title: 'Caso' }, { title: 'Plazo (artículo 37)' }],
            rows: [
              ['Vicio aparente, producto no duradero', 'Treinta días desde la entrega'],
              ['Vicio aparente, producto duradero', 'Noventa días desde la entrega'],
              [
                'Vicio oculto',
                'Evidenciarse dentro de seis meses; caduca a los tres meses de manifestarse',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            text: 'En los vicios aparentes, reclamar por escrito ante el proveedor interrumpe el plazo hasta que te lo niegue en forma inequívoca.',
          },
        ],
      },
      {
        heading: 'Cómo reclamar si te niegan el cambio',
        body: 'Reclamá primero al comercio, por escrito. Si no te responden o te lo niegan, reclamá ante Defensa del Consumidor en línea en gub.uy, sin costo.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Escribile al comercio',
                text: 'Mandá un mail o un mensaje que diga qué compraste, cuándo, qué política anunciaba la tienda y qué pedís. Adjuntá el ticket y la foto del cartel o la captura de la web.',
              },
              {
                title: 'Mirá qué puede hacer el organismo',
                text: 'Antes de iniciar el trámite, conviene saber qué puede hacer por vos y qué no, porque cambia lo que le pedís. Está explicado en nuestra página de Defensa del Consumidor.',
              },
              {
                title: 'Iniciá el reclamo en gub.uy',
                text: 'Pide Usuario gub.uy de nivel intermedio, cédula digital, Identidad Digital de Abitab o TuID de Antel.',
              },
              {
                title: 'Consultá el estado',
                text: 'Podés llamar al 0800 7005 pasados 15 días hábiles desde que la oficina le envía tu reclamo al proveedor.',
              },
            ],
          },
          {
            type: 'text',
            text: '**Duración total que estima el propio trámite:** 45 días corridos.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si es un defecto',
            text: 'El reclamo escrito al comercio es además lo que interrumpe el plazo de los vicios aparentes.',
          },
        ],
        links: [
          { label: 'Qué puede hacer Defensa del Consumidor', to: '/defensa-al-consumidor-uruguay' },
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Buscá la política anunciada',
        text: 'Cartel, ticket, web o condiciones de la tienda: fotografialo o capturalo con fecha, porque es lo que obliga al comercio.',
      },
      {
        name: 'Separá gusto de defecto',
        text: 'Si es talle, color o arrepentimiento, rige la política de la tienda; si es una falla, rige la garantía legal y elegís vos la solución.',
      },
      {
        name: 'Reclamá por escrito',
        text: 'Mandá un mail o mensaje con el ticket y la prueba; en los vicios aparentes ese reclamo interrumpe el plazo.',
      },
      {
        name: 'Revisá el vale y el precio',
        text: 'Si te dan un vale, no puede vencer; si compraste en promoción, el cambio se toma a precio de lista.',
      },
      {
        name: 'Si no hay respuesta, Defensa del Consumidor',
        text: 'El reclamo es en línea en gub.uy, sin costo, con una duración total estimada de 45 días corridos.',
      },
    ],
    faqs: [
      {
        q: '¿Me tienen que aceptar una devolución si compré en la tienda?',
        a: 'No por ley. El arrepentimiento del artículo 16 de la Ley 17.250 es para compras hechas fuera del local, como las online o telefónicas. En la tienda física rige la política de cambios que el comercio informó antes de la compra, y esa política sí lo obliga.',
      },
      {
        q: '¿Me pueden negar el cambio por talle?',
        a: 'Sí, si su política no acepta cambios y lo informó antes de que compraras. Si en cambio anunció que acepta cambios, por cartel, ticket o web, tiene que cumplirlo: toda información difundida obliga a quien ordenó difundirla (art. 14 de la Ley 17.250).',
      },
      {
        q: '¿El vale de cambio puede tener vencimiento?',
        a: 'No. El MEF sostiene que un vale o una gift card que vence sin usarse deja al comercio con dinero por el que no entregó nada, lo que llama enriquecimiento injusto. Esa plata no puede quedar para la tienda.',
      },
      {
        q: 'Compré en oferta, ¿a qué precio me hacen el cambio?',
        a: 'Según el MEF, para cambiar un producto comprado en promoción se toma el precio sin el descuento, el precio de lista. Si en lugar de cambio hay devolución de dinero, te reintegran lo que efectivamente pagaste.',
      },
      {
        q: '¿Y si lo que compré en liquidación vino fallado?',
        a: 'Si la falla estaba indicada en forma clara y visible y la aceptaste expresamente al comprar, esa falla ya no se reclama (art. 37). Cualquier otro defecto sí se reclama por la garantía legal del artículo 33, con los plazos del artículo 37: 30 días para productos no duraderos y 90 para duraderos en los vicios aparentes.',
      },
      {
        q: '¿Cuánto tengo para reclamar un producto fallado?',
        a: 'Para vicios aparentes, 30 días si el producto no es duradero y 90 si lo es, desde la entrega; reclamar por escrito al proveedor interrumpe ese plazo. Los vicios ocultos tienen que aparecer dentro de los seis meses y se reclaman dentro de los tres meses de manifestarse.',
      },
    ],
    related: [
      { label: 'Compras online: tus derechos', to: '/derechos-consumidor-compras-online' },
      { label: 'Defensa del Consumidor', to: '/defensa-al-consumidor-uruguay' },
      { label: 'A quién le reclamo', to: '/a-quien-le-reclamo-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 17.250, texto vigente — art. 14 (toda información difundida "obliga al oferente que ordenó su difusión"), art. 16 (arrepentimiento para la oferta "que se realice fuera del local empresarial"), art. 19 (saldos defectuosos o usados), art. 33 (opciones ante el incumplimiento) y art. 37 (vicios aparentes: 30 días no duraderos, 90 duraderos; ocultos: evidenciarse en seis meses y caducar a los tres)',
        url: 'https://www.impo.com.uy/bases/leyes/17250-2000',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.531, art. 108 — plazo de arrepentimiento de "diez días corridos" desde el 1/1/2027. Antes eran "cinco días hábiles"',
        url: 'https://www.impo.com.uy/bases/leyes/20531-2026/108',
        publisher: 'IMPO',
      },
      {
        label:
          '¿Estoy obligado a aceptar la devolución de un producto que vendí en mi tienda física? — "En el caso de la tienda física, el consumidor pudo ver el producto, por lo tanto, no aplica el Derecho de Retracto o Arrepentimiento"; la política debe conocerse "previo a la transacción" (22/11/2024)',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/publicaciones/estoy-obligado-aceptar-devolucion-producto-vendi-mi-tienda-fisica',
        publisher: 'MEF — Defensa del Consumidor',
      },
      {
        label:
          'Evitemos conflictos con las políticas de cambio y devolución — puede restringir los cambios a productos que no estén "en liquidación o saldos", pedir ticket y fijar plazo; en promociones el cambio va a "precio de lista", en devoluciones "el efectivamente pago", y el vale de cambio no puede vencer (28/11/2024)',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/publicaciones/evitemos-conflictos-politicas-cambio-devolucion',
        publisher: 'MEF — Defensa del Consumidor',
      },
      {
        label:
          '¿Las gift cards y los vales de cambio pueden tener fecha de vencimiento? — no, porque vencer sin uso "deriva en lo que en el Derecho se denomina enriquecimiento injusto" (28/11/2024)',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/publicaciones/gift-cards-vales-cambio-pueden-tener-fecha-vencimiento',
        publisher: 'MEF — Defensa del Consumidor',
      },
      {
        label:
          'Consulta, reclamo y/o denuncia en materia de defensa del consumidor — sin costo, en línea, "duración total estimada de la gestión: 45 días corridos", consulta de estado al 0800 7005 pasados 15 días hábiles desde que la oficina envía el reclamo al proveedor',
        url: 'https://www.gub.uy/tramites/consulta-yo-reclamo-materia-defensa-consumidor',
        publisher: 'gub.uy',
      },
    ],
  },
  {
    slug: 'vender-por-mercado-libre-uruguay',
    title: 'Mercado Libre cobra 11,5 % a 17 % por venta',
    description:
      'Mercado Libre cobra entre 11,5 % y 17 % del precio más un fijo en productos de menos de $1.000. Cuándo liberan la plata y si te conviene monotributo.',
    tag: 'MERCADO LIBRE',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Cuánto te cobra Mercado Libre por cada venta?',
        body: 'Publicar es gratis. Cuando concretás la venta pagás un cargo de 11,5% a 17% del precio, según la categoría, más un costo fijo por unidad en los productos baratos.',
        blocks: [
          {
            type: 'table',
            caption: 'Costo fijo por unidad (libros exceptuados)',
            headers: [{ title: 'Precio del producto' }, { title: 'Costo fijo' }],
            rows: [
              ['Menos de $ 500', '$ 15'],
              ['Entre $ 500 y $ 750', '$ 25'],
              ['Entre $ 750 y $ 1.000', '$ 40'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Precio mínimo para publicar:** $ 50, o $ 20 en algunas categorías de consumo masivo.',
              '**Ejemplo con $ 800:** el cargo queda entre $ 92 y $ 136 según la categoría, más los $ 40 de costo fijo.',
              '**Productos baratos:** uno de $ 300 puede dejarte bastante menos de lo que imaginabas. La plataforma sugiere armar packs o combos.',
              '**Tu porcentaje exacto:** aparece al publicar y en el simulador de costos de Mercado Libre. Hacé la cuenta antes de fijar el precio.',
            ],
          },
          {
            type: 'text',
            text: 'Datos según la página de costos de Mercado Libre Uruguay, consultada en setiembre de 2026.',
          },
        ],
      },
      {
        heading: '¿Hay publicaciones gratis de verdad?',
        body: 'Sí, pero es una prueba limitada para quien vende poco. Sirve para vender las cosas de tu casa, no para armar un negocio.',
        blocks: [
          {
            type: 'table',
            caption: 'Límites según el tipo de producto',
            headers: [{ title: 'Condición' }, { title: 'Nuevos' }, { title: 'Usados' }],
            rows: [
              ['Ventas concretadas en el último año', 'No más de 5', 'No más de 20'],
              ['Stock por publicación', 'Una unidad', 'Una unidad'],
              ['Publicaciones simultáneas', 'Hasta diez', 'Hasta diez'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Duración:** 60 días.',
              '**Exposición baja:** el artículo aparece menos en el listado.',
              '**Sin cuotas:** resta atractivo frente a una paga, que por defecto ofrece hasta 12 cuotas sin recargo según el banco y la tarjeta del comprador.',
              '**MercadoLíder:** si lo sos, no las podés usar.',
            ],
          },
          { type: 'text', text: 'Condiciones según la misma página de costos de Mercado Libre.' },
        ],
      },
      {
        heading: 'Envíos: qué te pagan si entregás vos con Flex',
        body: 'En productos nuevos y usados de hasta $ 1.000 y en publicaciones gratuitas, Mercado Libre te acredita de $ 169 a $ 290 por venta, según la zona. En nuevos desde $ 1.000 recibís un descuento en la comisión de hasta $ 58, según la zona y tu reputación.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué recibís según la zona de entrega, contada desde tu domicilio',
            headers: [
              { title: 'Zona' },
              { title: 'Hasta $ 1.000 o publicación gratuita' },
              { title: 'Nuevos desde $ 1.000 (descuento)' },
            ],
            rows: [
              ['Cercana', '$ 169', 'Hasta $ 33,8'],
              ['Media distancia', '$ 200', 'Hasta $ 40'],
              ['Lejana', '$ 290', 'Hasta $ 58'],
              ['Quién paga el envío', 'El comprador', 'Gratis para el comprador'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Quién entrega:** vos, con tu propio vehículo o con un servicio que contratás aparte. La idea es ofrecer envíos rápidos.',
              '**Cómo se cuenta:** el monto es por venta, no por producto.',
              '**Cuándo se acredita:** a los dos días de marcar la entrega como realizada.',
              '**Antes de activarlo:** compará esos montos con lo que te cuesta de verdad cada viaje.',
            ],
          },
          {
            type: 'text',
            text: 'Montos según la nota de tarifas de Flex de Mercado Libre, consultada en setiembre de 2026.',
          },
        ],
      },
      {
        heading: '¿Cuándo cobrás y cómo retirás la plata?',
        body: 'La plata entra a tu cuenta de Mercado Pago, pero queda retenida mientras dura la operación. Una vez disponible, retirarla a una cuenta bancaria es gratis y llega al día hábil siguiente.',
        blocks: [
          {
            type: 'table',
            caption: 'Cuándo se libera el dinero',
            headers: [{ title: 'Tu caso' }, { title: 'Situación' }, { title: 'Plazo' }],
            rows: [
              [
                'Envíos de Mercado Libre, ya entregado',
                'Tenés reputación y el producto es nuevo',
                '2 días',
              ],
              ['Envíos de Mercado Libre, ya entregado', 'Demás casos', '6 días'],
              [
                'Envíos por tu cuenta, no MercadoLíder',
                'Con aviso y confirmación del comprador',
                '5 días',
              ],
              ['Envíos por tu cuenta, no MercadoLíder', 'Sin aviso', '22 días'],
              ['Envíos por tu cuenta, MercadoLíder', 'Con aviso y confirmación', 'Inmediato'],
              ['Envíos por tu cuenta, MercadoLíder', 'Sin aviso', '21 días'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Avisá la entrega',
            text: 'Si hacés los envíos por tu cuenta, marcar la entrega te puede ahorrar más de dos semanas de espera.',
          },
          {
            type: 'text',
            text: 'Plazos según la ayuda de Mercado Pago, consultada en setiembre de 2026.',
          },
        ],
      },
      {
        heading: '¿Cuándo tenés que registrarte ante DGI y BPS?',
        body: 'Cuando lo que hacés es una actividad comercial, como comprar para revender todos los meses. Vender de vez en cuando cosas propias que ya no usás no es lo mismo.',
        blocks: [
          {
            type: 'text',
            text: 'Para registrarte hay dos puertas: la empresa unipersonal y el Monotributo.',
          },
          {
            type: 'list',
            items: [
              '**Unipersonal, qué es:** según gub.uy, registra a una persona física como contribuyente antes de empezar una actividad comercial, industrial o de servicios personales no profesionales.',
              '**Unipersonal, trámite:** en línea en BPS, dentro del mes en que empezás o hasta 10 días antes. En 2026 genera un timbre profesional de $ 270.',
              '**Monotributo, qué es:** un único pago mensual que concentra los aportes al BPS y los impuestos de la DGI.',
              '**Monotributo, a quién vendés:** bienes y servicios exclusivamente a consumidores finales, salvo excepciones que prevé la DGI.',
              '**Monotributo, tamaño:** no más de un dependiente y, si tenés local, que no pase de 15 metros cuadrados.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No hay un número de ventas',
            text: 'No encontramos en la normativa un número de ventas a partir del cual te volvés empresa. Desconfiá de quien te dé uno.',
          },
        ],
        links: [
          { label: 'Cómo abrir una unipersonal', to: '/guias/abrir-empresa-unipersonal-uruguay' },
        ],
      },
      {
        heading: 'Monotributo o unipersonal para vender online',
        body: 'El Monotributo es lo más barato para empezar, pero tiene tope de ingresos y exige vender exclusivamente a consumidores finales, salvo excepciones puntuales que enumera la DGI. Si vas a superar el tope o apuntás a empresas, va una unipersonal fuera del Monotributo.',
        blocks: [
          {
            type: 'stats',
            stats: [
              {
                label: 'Tope de ingresos, monotributista unipersonal',
                value: '$ 1.175.537',
                note: 'Anual. DGI, 2026',
              },
              {
                label: 'Tope de ingresos, sociedad de hecho',
                value: '$ 1.959.229',
                note: 'Anual. DGI, 2026',
              },
              { label: 'Tope de activos', value: '$ 979.614', note: 'DGI, 2026' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Ingresos, no ganancia:** para el tope se mira lo que vendés.',
              '**Empresas que te piden factura:** si tu negocio es venderles a ellas, en principio el Monotributo no te sirve. Muchos vendedores pasan por alto esta condición.',
              '**Pequeña empresa del literal E:** unipersonal fuera del Monotributo que paga IVA mínimo y admite más ingresos.',
              '**Régimen general:** la otra opción fuera del Monotributo. Cada una tiene otras obligaciones y otro costo.',
              '**Antes de escalar:** mirá los números de un mes real: ventas, cargo por venta, costo fijo, envíos y el aporte que te tocaría pagar.',
            ],
          },
          {
            type: 'text',
            text: 'La elección tiene más matices: los desarrollamos en las guías enlazadas abajo.',
          },
        ],
        links: [
          {
            label: 'Monotributo: qué es y cuándo conviene',
            to: '/guias/monotributo-uruguay-que-es-y-cuando-conviene',
          },
          { label: 'Qué empresa abrir en Uruguay', to: '/que-empresa-abrir-uruguay' },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Vale la pena vender por Mercado Libre en Uruguay?',
        a: 'Depende del precio y del margen. Publicar es gratis, pero cada venta paga entre 11,5% y 17% según la categoría y, en productos de menos de $ 1.000, un costo fijo de $ 15 a $ 40 por unidad. En artículos baratos esa suma pesa mucho; en artículos de más valor el alcance de la plataforma suele compensarla.',
      },
      {
        q: '¿Se gana dinero o terminás trabajando para ellos?',
        a: 'Se gana si el precio cubre el cargo por venta, el costo fijo, el envío y tu tiempo. Hacé la cuenta con el simulador de costos de Mercado Libre antes de publicar, y contá la espera: la plata puede quedar retenida hasta 22 días según cómo envíes y si avisás la entrega.',
      },
      {
        q: '¿Cuánto tarda en liberarse la plata de una venta?',
        a: 'Con envíos de Mercado Libre, 2 días si tenés reputación y vendés un producto nuevo, 6 en los demás casos. Con envíos por tu cuenta y sin ser MercadoLíder, 5 días si avisás la entrega y el comprador la confirma, 22 si no avisás. Después, el retiro al banco es gratis y llega al día hábil siguiente.',
      },
      {
        q: '¿Tengo que tener RUT para vender por Mercado Libre?',
        a: 'Para vender algo propio de forma ocasional no encontramos una exigencia específica. Si comprás para revender o vendés como actividad comercial, lo que corresponde es inscribirte ante BPS y DGI como unipersonal o en el Monotributo, según tus ingresos y a quién le vendés.',
      },
      {
        q: '¿Puedo vender por Mercado Libre con Monotributo?',
        a: 'Sí, siempre que vendas exclusivamente a consumidores finales, salvo las excepciones que prevé la DGI, y no superes los topes: para 2026, $ 1.175.537 de ingresos anuales si sos unipersonal y $ 979.614 de activos. Si superás el tope o querés venderle a empresas, tenés que pasar a una unipersonal fuera del Monotributo: pequeña empresa de IVA mínimo (literal E) o régimen general, según tus ingresos.',
      },
      {
        q: '¿Cuánto me pagan por hacer yo el envío con Flex?',
        a: 'En productos de hasta $ 1.000 y publicaciones gratuitas, Mercado Libre cobra el envío al comprador y te acredita $ 169, $ 200 o $ 290 según la distancia. En productos nuevos desde $ 1.000 el envío es gratis para el comprador y recibís un descuento en la comisión de hasta $ 33,8, $ 40 o $ 58 según tu reputación y la zona.',
      },
    ],
    related: [
      {
        label: 'Monotributo: qué es y cuándo conviene',
        to: '/guias/monotributo-uruguay-que-es-y-cuando-conviene',
      },
      { label: 'Qué empresa abrir en Uruguay', to: '/que-empresa-abrir-uruguay' },
      { label: 'Facturar en monotributo', to: '/facturar-en-monotributo-uruguay' },
      { label: 'Importar para revender', to: '/importar-para-revender-uruguay' },
    ],
    sources: [
      {
        label:
          'Costos por vender un producto — publicar es gratis; cargo por venta "entre 11,5% y 17%, según la categoría del producto"; costo fijo de $15 (menos de $500), $25 ($500 a $750) y $40 ($750 a $1.000), salvo libros; prueba limitada gratis de 60 días; precio mínimo $50 (consultado el 13/09/2026)',
        url: 'https://www.mercadolibre.com.uy/ayuda/Costos-de-vender-un-producto_870',
        publisher: 'Mercado Libre Uruguay',
      },
      {
        label:
          '¿Cómo funcionan las tarifas de Envíos Flex? — hasta $1.000 recibís $169, $200 o $290 según la zona; desde $1.000, descuento en la comisión de hasta $33,8, $40 o $58; acreditación a los 2 días de la entrega',
        url: 'https://vendedores.mercadolibre.com.uy/nota/envios-flex-tarifas',
        publisher: 'Mercado Libre Uruguay',
      },
      {
        label:
          'Si recibo el pago de una venta, ¿cuánto tiempo tengo que esperar para usar el dinero? — desde inmediato (MercadoLíder que avisa la entrega y el comprador la confirma) hasta 22 días, según envío, reputación y aviso de entrega; retiro "gratis a una cuenta bancaria", en el banco "al siguiente día hábil"',
        url: 'https://www.mercadopago.com.uy/ayuda/cuando-podre-usar-dinero-uy_275',
        publisher: 'Mercado Pago Uruguay',
      },
      {
        label:
          'Monotributo — unipersonales con hasta un dependiente o sociedades de hecho; enajenar bienes y prestar servicios "exclusivamente a consumidores finales" ("Existen excepciones para esta condición"); local de hasta 15 metros cuadrados; tope unipersonal de 183.000 UI, "el 60% del límite establecido en el literal E) del Art. 66, Título 4"; concentra aportes a BPS e impuestos de DGI',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/monotributo',
        publisher: 'DGI',
      },
      {
        label:
          'Tope de ingresos y activos anuales Monotributo 2026 — unipersonal $1.175.537, sociedad de hecho $1.959.229, activos $979.614 (publicado el 12/01/2026)',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/tope-ingresos-activos-anuales-monotributo',
        publisher: 'DGI',
      },
      {
        label:
          'Inscripción de empresa unipersonal — trámite por el que una persona física se inscribe como contribuyente antes de iniciar la actividad; en línea en BPS (actividad comercial e industrial o servicio personal no profesional); "Timbre profesional $ 270 del 01 de enero 2026 al 31 de diciembre 2026"',
        url: 'https://www.gub.uy/tramites/inscripcion-empresa-unipersonal',
        publisher: 'gub.uy (BPS / DGI)',
      },
    ],
  },
  {
    slug: 'pagar-patente-sucive-uruguay',
    title: 'SUCIVE: deuda y vencimiento de la patente',
    description:
      'La deuda del auto se consulta gratis con matrícula y padrón. La patente va en seis cuotas, los meses impares: 20 % menos si pagás el año junto.',
    tag: 'SUCIVE',
    updatedAt: '2026-12-30',
    sections: [
      {
        heading: '¿Cada cuánto se paga la patente y cuándo vence en 2027?',
        body: 'En seis cuotas, una cada dos meses. En 2027 vencen el 20 de enero, el 22 de marzo, el 20 de mayo, el 20 de julio, el 20 de setiembre y el 22 de noviembre.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'El SUCIVE cierra hasta el 7 de enero',
            text: 'No se puede pagar desde el jueves 31 de diciembre de 2026 a las 14:00 hasta el jueves 7 de enero de 2027 a las 00:00. En esos días sólo funciona la consulta de deuda.',
          },
          {
            type: 'text',
            text: 'Las fechas son las que publican las intendencias de Lavalleja y Salto. Marzo y noviembre corren al lunes 22 porque el 20 cae sábado.',
          },
          {
            type: 'text',
            text: 'Los meses salen del artículo 21 del Texto Ordenado del SUCIVE 2027, que el Congreso de Intendentes publicó el 9 de diciembre de 2026. Vale para autos, motos y camionetas.',
          },
          {
            type: 'list',
            items: [
              '**Descuento del 20%:** si pagás el año entero en un solo acto, dentro del plazo de la primera cuota. Por eso, pagar contado se decide en enero.',
              '**Descuento del 10%:** sobre cada cuota que pagues en fecha. No se acumula con el del 20% (artículo 31). Los dos siguen igual que antes.',
            ],
          },
          { type: 'text', text: 'Lo que cambia y lo que no en 2027:' },
          {
            type: 'list',
            items: [
              '**Nafta o gasoil:** el valor no cambia. El plenario del 15 de noviembre de 2026 mantuvo el de 2026 en todas las categorías.',
              '**Eléctricos 0 km:** el valor sí cambia. Es 3% si valen menos de US$ 19.000 sin IVA, 4% hasta US$ 25.000 y 5% de ahí para arriba.',
              '**Reempadronamiento gratuito:** el mismo plenario anunció un mes en 2027 y otro en 2028, para empadronar el vehículo en el departamento donde vive su dueño.',
            ],
          },
        ],
        links: [
          { label: 'Calculadora de patente', to: '/calculadora-de-patente-uruguay' },
          { label: 'Multas de tránsito y patente', to: '/multas-de-transito-y-patente-uruguay' },
        ],
      },
      {
        heading: 'SUCIVE: cómo consultar la deuda del auto o de la moto',
        body: 'Entrá a sucive.gub.uy, en la opción de consulta de deuda. Es gratis, no pide cédula y es la misma consulta para autos y motos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Datos que pide:** origen del vehículo (nacional o extranjero), matrícula, padrón y gobierno departamental donde está empadronado.',
              '**Dónde está el padrón:** en la libreta o en una factura anterior del vehículo.',
              '**Cuánto debe tu moto:** lo ves ahí. Depende de la categoría, el modelo y el año, así que no se estima desde afuera.',
              '**Infracciones de tránsito:** tienen una consulta aparte en el mismo sitio, con los mismos datos.',
              '**Valor de la patente anual:** cuánto es y cómo se calcula está en la página de multas y patente.',
            ],
          },
          {
            type: 'text',
            text: 'A veces el sistema no te deja pagar solo la cuota del mes. Lo explica el artículo 29 del Texto Ordenado:',
          },
          {
            type: 'list',
            items: [
              '**Varios vencimientos impagos:** si hay conceptos vencidos en más de un vencimiento, se pagan primero los más antiguos.',
              '**Patente bloqueada:** no se puede pagar si hay deuda heredada, o un convenio con más de una cuota de atraso o con la última cuota vencida.',
              '**Multas y cuotas de convenio:** se pueden pagar siempre.',
            ],
          },
        ],
        links: [
          { label: 'Multas de tránsito y patente', to: '/multas-de-transito-y-patente-uruguay' },
        ],
      },
      {
        heading: 'Dónde se paga: en línea, en redes de cobranza o por débito',
        body: 'Hay tres caminos: el pago en línea del SUCIVE, las redes de cobranza y el débito automático.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En línea:** en la opción para pagar patente, convenio, infracciones y otros.',
              '**En línea, con medios emitidos en Uruguay:** Banred, otros bancos y Visa, al consultarlo en setiembre de 2026.',
              '**En línea, con medios emitidos en el extranjero:** Visa, en esa misma consulta.',
              '**Redes de cobranza:** la Intendencia de Montevideo menciona Correo Uruguayo, Abitab y Redpagos.',
            ],
          },
          { type: 'text', text: 'Por débito automático:' },
          {
            type: 'list',
            items: [
              '**Si ya tenías débito:** según la Intendencia de Montevideo, quienes pagaban por débito bancario o con tarjeta hasta 2016 siguen sin trámite.',
              '**Para adherirte al débito:** según la Intendencia de Montevideo, las consultas se hacen con la tarjeta, porque la intendencia no interviene en ese proceso.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Las cuotas las cobra la tarjeta',
            text: 'El artículo 32 del Texto Ordenado instituye el pago con tarjetas y débitos bancarios, pero sin financiación del SUCIVE. Si te ofrecen cuotas con una tarjeta, la financiación es de ella: mirá su costo antes de aceptar.',
          },
        ],
      },
      {
        heading: '¿Puedo pagar SUCIVE con OCA?',
        body: 'Depende de por dónde pagues. En el pago en línea del SUCIVE, OCA no aparecía como medio propio al consultarlo en setiembre de 2026. Por débito automático, tenés que preguntarle a OCA o al emisor de tu tarjeta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En línea:** en esa consulta, la única marca de tarjeta que figuraba era Visa, junto con Banred y la opción de otros bancos.',
              '**Débito automático:** la Intendencia de Montevideo deriva las consultas de adhesión a la tarjeta de crédito, porque no interviene en ese proceso.',
              '**Qué preguntar:** si te adhiere al débito de la patente y en qué condiciones.',
            ],
          },
          { type: 'text', text: 'Antes de aceptar cuotas:' },
          {
            type: 'list',
            items: [
              '**Si te ofrecen cuotas:** el SUCIVE no financia (artículo 32), así que el costo lo pone la tarjeta.',
              '**Si buscás el 20% por pago contado:** fijate que el pago llegue en un solo acto y dentro del plazo de tu primera cuota.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo hacer un convenio por la deuda de patente',
        body: 'Firmás el convenio en cualquier departamento, sin importar dónde esté el vehículo, pagás una entrega inicial dentro de los tres días hábiles de firmar (si no, el convenio caduca) y el saldo va en hasta 36 cuotas mensuales.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Por multas de tránsito:** se otorga un convenio por cada multa de la boleta.',
              '**Por patente y conceptos conexos:** se firma uno por cada departamento donde tengas deuda. Si debés en varios, se firman todos en una misma operación.',
              '**En Montevideo:** la Intendencia lo ofrece en línea desde Mi Montevideo o en forma presencial con agenda. El trámite en sí no tiene costo.',
              '**Norma:** artículo 25 del Texto Ordenado del SUCIVE 2026.',
            ],
          },
          {
            type: 'text',
            text: 'La entrega inicial no puede ser menor al total de la deuda dividido la cantidad de cuotas más una. Con 36 cuotas, es un treinta y sieteavo de la deuda.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Bloqueo y atraso en las cuotas',
            text: 'Mientras no pagues la entrega inicial, el convenio queda bloqueado. Después, se cae con tres cuotas de atraso y revive la deuda original.',
          },
        ],
      },
      {
        heading: 'Si ya se te pasó el vencimiento',
        body: 'Pagá dentro de los cinco días hábiles siguientes al vencimiento: la multa es de 2,5% en la práctica y después se duplica. A la multa se suman un recargo mensual y la pérdida de la bonificación del 10% de esa cuota.',
        blocks: [
          {
            type: 'table',
            caption: 'Multa según cuándo pagues',
            headers: [
              { title: 'Cuándo pagás' },
              { title: 'Multa fijada' },
              { title: 'En la práctica' },
            ],
            rows: [
              ['Hasta cinco días hábiles', '5%', '2,5%'],
              ['Hasta noventa días corridos', '10%', '5%'],
              ['Después', '20%', '10%'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Por qué es la mitad:** el artículo 30 del Texto Ordenado fija las multas y el recargo, y reduce esos porcentajes a la mitad para toda deuda que se pague desde 2019.',
              '**Cómo crece el recargo:** se capitaliza día por día.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si debés varios años',
            text: 'La deuda bloquea la transferencia del vehículo y puede terminar en el retiro de las placas. Lo desarrollamos en las páginas de patente y de autos con deuda.',
          },
        ],
        links: [
          { label: 'Multas de tránsito y patente', to: '/multas-de-transito-y-patente-uruguay' },
          { label: 'Comprar un auto con deuda', to: '/comprar-auto-con-deuda-uruguay' },
        ],
      },
      {
        heading: 'El calendario 2026, ya cerrado',
        body: 'El calendario 2026 se cerró con la sexta cuota, la del 20 de noviembre. Lo que viene es la patente 2027, que se explica al principio de esta página.',
        blocks: [
          {
            type: 'table',
            caption: 'Vencimientos 2026: seis cuotas bimestrales',
            headers: [{ title: 'Cuota' }, { title: 'Vencimiento' }],
            rows: [
              ['Primera', '20 de enero'],
              ['Segunda', '20 de marzo'],
              ['Tercera', '20 de mayo'],
              ['Cuarta', '20 de julio'],
              ['Quinta', '21 de setiembre (el 20 cae domingo)'],
              ['Sexta', '20 de noviembre'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Si la fecha cae sábado, domingo o feriado:** la Intendencia de Montevideo aclara que no se aplican multas ni recargos hasta pasado el primer día hábil.',
              '**20% de bonificación:** si pagás el año entero de una vez, en un solo acto, dentro del plazo de la primera cuota que te vence.',
              '**10% de bonificación:** sobre lo que pagues en fecha, si vas cuota por cuota.',
              '**No se acumulan:** las dos bonificaciones son del artículo 31 del Texto Ordenado del SUCIVE.',
              '**Cobro centralizado:** desde 2013, para todo el país.',
            ],
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Juntá matrícula y padrón',
        text: 'Están en la libreta del vehículo o en una factura anterior; con eso y el departamento consultás la deuda en el SUCIVE.',
      },
      {
        name: 'Mirá qué vence y cuándo',
        text: 'Son seis cuotas, en los meses impares. En 2027 la primera vence el 20 de enero.',
      },
      {
        name: 'Elegí cómo pagar',
        text: 'En línea en el SUCIVE, en una red de cobranza o por débito automático gestionado con tu banco o emisor.',
      },
      {
        name: 'Si hay deuda vieja, pedí un convenio',
        text: 'Hasta 36 cuotas mensuales, con una entrega inicial que se paga dentro de los tres días hábiles de firmar.',
      },
      {
        name: 'Guardá el comprobante',
        text: 'El SUCIVE permite pedir un duplicado de pago si lo perdés, pero conviene conservar el original.',
      },
    ],
    faqs: [
      {
        q: '¿Puedo pagar SUCIVE con OCA?',
        a: 'En el pago en línea del SUCIVE, la única marca de tarjeta que figuraba en setiembre de 2026 era Visa, además de Banred y otros bancos. Con OCA, lo que corresponde es preguntarle al emisor si te adhiere al débito automático de la patente, porque la Intendencia de Montevideo remite esas consultas a la tarjeta y no interviene en la adhesión.',
      },
      {
        q: '¿Cada cuánto se paga la patente?',
        a: 'Cada dos meses: son seis cuotas al año, en enero, marzo, mayo, julio, setiembre y noviembre, para autos y para motos. Si el vencimiento cae sábado, domingo o feriado, no se aplican multas ni recargos hasta pasado el primer día hábil.',
      },
      {
        q: 'SUCIVE, ¿cuánto debo?',
        a: 'Lo ves gratis en la consulta de deuda del SUCIVE, con el origen del vehículo, la matrícula, el padrón y el departamento de empadronamiento. El padrón está en la libreta o en una factura anterior. Sirve igual para autos y para motos.',
      },
      {
        q: 'SUCIVE, ¿cómo hacer convenio?',
        a: 'Se firma en cualquier intendencia, uno por cada departamento donde debas patente, en hasta 36 cuotas mensuales. Hay que pagar una entrega inicial dentro de los tres días hábiles, no menor al total dividido la cantidad de cuotas más una, y el convenio caduca con tres cuotas de atraso.',
      },
      {
        q: '¿Cuándo vence la patente 2027?',
        a: 'La primera cuota vence el 20 de enero. Las otras cinco, el 22 de marzo, el 20 de mayo, el 20 de julio, el 20 de setiembre y el 22 de noviembre, según las intendencias de Lavalleja y Salto. Los vehículos a nafta o gasoil pagan lo mismo que en 2026.',
      },
      {
        q: '¿Qué pasa si el vencimiento cae un sábado?',
        a: 'Según la Intendencia de Montevideo, no se aplican multas ni recargos hasta pasado el primer día hábil siguiente. En 2026 el calendario además corrió la quinta cuota al lunes 21 de setiembre, porque el 20 cae domingo.',
      },
      {
        q: '¿Me conviene pagar la patente de una vez o en cuotas?',
        a: 'Pagar el año entero dentro del plazo de la primera cuota, en un solo acto, tiene 20% de bonificación; pagar cada cuota en fecha, 10% sobre lo pagado. No se acumulan (art. 31 del Texto Ordenado del SUCIVE 2026). Pasada la primera cuota, lo que queda es el 10%.',
      },
    ],
    related: [
      { label: 'Multas de tránsito y patente', to: '/multas-de-transito-y-patente-uruguay' },
      { label: 'Comprar un auto con deuda', to: '/comprar-auto-con-deuda-uruguay' },
      { label: 'Cuánto cuesta tener un auto', to: '/guias/costos-de-tener-auto-uruguay' },
      { label: 'Pagar cuentas con tarjeta', to: '/pagar-cuentas-con-tarjeta' },
    ],
    sources: [
      {
        label:
          'Patente de rodados — vencimientos 2026: 20 de enero, 20 de marzo, 20 de mayo, 20 de julio, 21 de setiembre y 20 de noviembre; pago centralizado para todo el país desde 2013',
        url: 'https://montevideo.gub.uy/areas-tematicas/movilidad/patente-de-rodados',
        publisher: 'Intendencia de Montevideo',
      },
      {
        label:
          'Patente de rodados (portal de trámites) — si el vencimiento cae sábado, domingo o feriado "no se aplicarán multas ni recargos hasta pasado el primer día hábil"; pago en Correo Uruguayo, Abitab o Redpagos; quienes pagaban por débito "hasta el año 2016" siguen sin trámite, y por la adhesión al débito automático hay que comunicarse con la tarjeta "ya que la intendencia no interviene en el proceso"',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/patente-de-rodados',
        publisher: 'Intendencia de Montevideo',
      },
      {
        label:
          'Pago en línea — medios emitidos en Uruguay: Banred, otros bancos y Visa; emitidos en el extranjero: Visa (consultado el 13/09/2026)',
        url: 'https://www.sucive.gub.uy/pago_en_linea',
        publisher: 'SUCIVE',
      },
      {
        label:
          'Congreso de Intendentes resolvió valor de patente de rodados 2027 (15/11/2026) — los vehículos a combustión: "se mantiene el valor de la patente 2026 para todas las categorías, sin ajustes"; eléctricos: 3% bajo US$ 19.000 sin IVA y "régimen de transición hacia 2028" con 4% hasta US$ 25.000 y 5% por encima; reempadronamiento gratuito un mes en 2027 y otro en 2028 (leído el 10/12/2026)',
        url: 'https://www.gub.uy/congreso-intendentes/comunicacion/noticias/congreso-intendentes-resolvio-valor-patente-rodados-2027',
        publisher: 'Congreso de Intendentes',
      },
      {
        label:
          'Circular DAV 206/2026, Texto Ordenado del SUCIVE 2027 (9/12/2026) — art. 21 ("en seis (6) cuotas los meses impares") y art. 31 (20% y 10%, "no serán acumulables")',
        url: 'https://www.gub.uy/congreso-intendentes/institucional/informacion-gestion/informacion-publica/nota-circular-20626',
        publisher: 'Congreso de Intendentes',
      },
      {
        label:
          'Cuándo vence la patente de rodados — año 2027: 20 de enero, 22 de marzo, 20 de mayo, 20 de julio, 20 de setiembre y 22 de noviembre (Resolución 4.889/026)',
        url: 'https://www.gub.uy/intendencia-lavalleja/comunicacion/publicaciones/preguntas-frecuentes/preguntas-frecuentes/vence-patente-rodados',
        publisher: 'Intendencia de Lavalleja',
      },
      {
        label: 'Vencimientos 2027 — patente de rodados (SUCIVE), las mismas seis fechas',
        url: 'https://salto.gub.uy/vencimientos',
        publisher: 'Intendencia de Salto',
      },
      {
        label:
          'Sistema informático del SUCIVE inactivo hasta el 7 de enero (30/12/2026) — del 31 de diciembre a las 14:00 al 7 de enero a las 00:00 sólo queda la consulta de deuda',
        url: 'https://www.gub.uy/congreso-intendentes/comunicacion/noticias/sistema-informatico-del-sucive-inactivo-hasta-7-enero',
        publisher: 'Congreso de Intendentes',
      },
      {
        label:
          'Consulta de deuda — pide origen del vehículo, matrícula, padrón ("Puede consultar en la libreta o en una factura del vehículo") y gobierno departamental',
        url: 'https://www.sucive.gub.uy/consulta_deuda',
        publisher: 'SUCIVE',
      },
      {
        label:
          'Texto Ordenado del SUCIVE 2026 — art. 25 (convenios: hasta 36 cuotas, entrega inicial dentro de los tres días hábiles, que "no podrá, ser menor al total de la deuda dividido la cantidad de cuotas más una", caducidad con tres cuotas de atraso), art. 29 (orden de pago), art. 30 (mora del 5%, 10% y 20%, reducida a la mitad desde 2019), art. 31 (20% y 10%, "no serán acumulables") y art. 32 (pago con tarjetas "que no tendrá financiación del SUCIVE")',
        url: 'https://tramites.montevideo.gub.uy/sites/tramites.montevideo.gub.uy/files/tramites/documentos/TOS%202026_0.pdf',
        publisher: 'Congreso de Intendentes (PDF de la Intendencia de Montevideo)',
      },
      {
        label:
          'Convenios de financiación y refinanciación de adeudos — convenio de patente en línea desde Mi Montevideo o presencial con agenda; el trámite no tiene costo',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/convenios-de-financiacion-y-refinanciacion-de-adeudos-por-tributos-y-precios',
        publisher: 'Intendencia de Montevideo',
      },
    ],
  },
  {
    slug: 'titulo-del-auto-uruguay',
    title: 'Hacer el título del auto no es obligatorio',
    description:
      'Inscribir la compraventa es voluntario y carga del comprador (Ley 16.871), pero sin inscribirla un embargo puede anotarse aunque la libreta sea tuya.',
    tag: 'TÍTULO',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Libreta, documento de compraventa e inscripción',
        body: 'Son tres cosas distintas: el documento recoge la compra, la inscripción en la Dirección General de Registros le da publicidad registral y la libreta te identifica como titular ante la intendencia.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'La libreta no alcanza',
            text: 'Cambiar la libreta de nombre no sustituye la inscripción de la compraventa.',
          },
          {
            type: 'list',
            items: [
              '**Auto «sin títulos»:** antes de comprarlo, conviene aclarar qué falta, si la documentación de la compra o su inscripción.',
              '**Qué suele querer decir:** casi siempre, que ninguna de sus ventas se inscribió en el Registro, aunque la libreta haya cambiado de nombre varias veces.',
              '**Qué más se anota:** el Registro de Vehículos Automotores también anota otros actos, como prendas y embargos específicos (artículo 25 de la Ley 16.871).',
            ],
          },
        ],
      },
      {
        heading: '¿Es obligatorio hacer el título?',
        body: 'No. La DGR describe la inscripción como voluntaria, pero si comprás y no inscribís, el riesgo lo asumís vos.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 85 de la Ley 16.871 dice que el adquirente «tiene la carga de la registración y será responsable ante el enajenante si no lo hiciere».',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Voluntaria es sólo la inscripción',
            text: 'Esto no te permite prescindir de la documentación de la compra ni de los requisitos para cambiar la libreta.',
          },
          {
            type: 'list',
            items: [
              '**Montevideo, trámite común:** la ficha de cambio de titularidad pide título inscripto definitivamente o testimonio notarial.',
              '**Montevideo, trámite por la parte vendedora:** sólo para vehículos con afectación Particular, Transporte Profesional de Carga o Turismo. Admite otras opciones documentales.',
              '**Qué admite ese trámite:** entre otras opciones, documentos notariales que acreditan la venta o promesa y la entrega del vehículo.',
              '**Límite de ese trámite:** hay que cumplir las condiciones de su ficha. No es una vía general sin documentos.',
              '**Maldonado:** alcanza con acreditar titularidad o representación. Sirve que se presente el titular, o un apoderado con carta poder certificada (vale hasta un año), o el título original inscripto.',
            ],
          },
          {
            type: 'text',
            text: 'Fuentes sobre inscripción registral y trámites de Montevideo consultadas el 7/11/2026.',
          },
        ],
      },
      {
        heading: 'Qué te protege el título frente a un embargo',
        body: 'La inscripción te permite hacer valer la compra frente a terceros, según las reglas de publicidad y prioridad registral. Pero tenerla o no tenerla no define por sí sola el resultado de un embargo concreto.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Si tu compra no está inscripta',
            text: 'Un embargo sobre el vehículo puede anotarse aunque la libreta ya esté a tu nombre.',
          },
          {
            type: 'list',
            items: [
              '**Desde cuándo protege:** los actos registrados son oponibles a terceros desde su presentación al Registro, con las reglas de prioridad del mismo artículo (artículo 54 de la Ley 16.871).',
              '**Qué se puede inscribir:** embargos específicos y otras medidas cautelares (artículo 25).',
              '**Sin título inscripto anterior:** el manual de la DGR prevé que un oficio de embargo ingrese como primera inscripción.',
              '**Sin control de titular:** en ese caso no se controla que el embargado coincida con el titular municipal, aclara la Resolución 40/2021 de la DGR.',
              '**Ante un embargo concreto:** hay que revisar los antecedentes y las fechas de los actos.',
            ],
          },
        ],
      },
      {
        heading: 'Cuánto sale: lo que cobra el Registro y lo que no está publicado',
        body: 'Pagás la tasa del Registro, la intendencia si además cambiás la libreta, y los honorarios del escribano. Esa última parte, normalmente la más grande, no tiene tarifa oficial publicada.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tasa del Registro:** se paga por inscribir la compraventa. Son $ 2.530 en trámite normal y $ 3.812 en urgentísimo.',
              '**Intendencia, en 2026:** la libreta de circulación cuesta $ 1.779,52 en Montevideo y la transferencia sale $ 1.780 en Maldonado.',
              '**Escribano:** redacta la compraventa, controla los antecedentes, pide los certificados y presenta la inscripción.',
              '**Revisar antes de comprar:** el certificado de información sobre el vehículo y las personas cuesta $ 1.265 en trámite común. Incluye hasta tres automotores o diez personas por formulario.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pedí presupuesto por escrito',
            text: 'Hacelo antes de empezar y desconfiá de los números sueltos que circulan: los honorarios dependen del profesional, del vehículo y del departamento.',
          },
          {
            type: 'text',
            text: 'Los precios de la tasa y del certificado del Registro son según sus fichas en gub.uy, consultadas en setiembre de 2026.',
          },
        ],
        table: {
          headers: ['Concepto', 'Quién lo cobra', 'Monto publicado (setiembre 2026)'],
          rows: [
            [
              'Inscripción de la compraventa, trámite normal',
              'Dirección General de Registros',
              '$ 2.530',
            ],
            ['Inscripción urgentísima', 'Dirección General de Registros', '$ 3.812'],
            [
              'Certificado de información, trámite común',
              'Dirección General de Registros',
              '$ 1.265',
            ],
            ['Libreta a nombre del comprador', 'Intendencia de Montevideo', '$ 1.779,52'],
            ['Transferencia de titularidad', 'Intendencia de Maldonado', '$ 1.780'],
            ['Honorarios del escribano', 'El profesional', 'Sin tarifa oficial publicada'],
          ],
        },
      },
      {
        heading: 'Comprar un usado sin títulos: qué revisar antes de pagar',
        body: 'Revisá el Registro, quién vende, el consentimiento del cónyuge y las deudas. Que la compra no esté inscripta no es en sí una señal de estafa, pero cambia cuánto tenés que verificar vos.',
        blocks: [
          {
            type: 'text',
            text: 'Puede ser un 0 km de único dueño o un usado cuyas ventas nunca se inscribieron.',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Registro',
                text: 'Pedí el certificado de información sobre el vehículo y sobre quien vende, para ver inscripciones, prendas o embargos.',
              },
              {
                title: 'Quién vende',
                text: 'Para la primera inscripción de un usado, el manual de la Dirección General de Registros exige que el titular de la libreta coincida con el vendedor o que el escribano certifique su legitimación.',
              },
              {
                title: 'Cónyuge',
                text: 'El mismo manual indica que se controla el consentimiento conyugal cuando corresponde, en base al artículo 27 de la Ley 16.871.',
              },
              {
                title: 'Deudas',
                text: 'Las del vehículo no están en el Registro sino en el SUCIVE, y traban la transferencia.',
              },
              {
                title: 'Libreta',
                text: 'Antes de cambiarla en Montevideo, revisá qué trámite corresponde y qué documentación exige.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si la libreta no coincide',
            text: 'En la primera inscripción de un usado, si el titular de la libreta y el vendedor no coinciden, el escribano debe comprobar y certificar por qué esa persona está legitimada para vender. No alcanza con dar por supuesto que puede hacerlo.',
          },
        ],
        links: [{ label: 'Comprar un auto con deuda', to: '/comprar-auto-con-deuda-uruguay' }],
      },
      {
        heading: 'Tengo la libreta a mi nombre pero no el título: ¿hago algo?',
        body: 'Empezá por pedir el certificado del Registro, antes de gastar en el título. Lo que corresponde depende de si el auto tiene alguna inscripción, y eso no figura en la libreta.',
        blocks: [
          {
            type: 'text',
            text: 'Es la situación de quien compró en una automotora, pasó la libreta a su nombre y después escuchó que le faltaban los títulos.',
          },
          {
            type: 'list',
            items: [
              '**Si nunca se inscribió:** tu compra se puede inscribir igual.',
              '**Venta de 0 km sin inscripción previa:** el manual del Registro trata la venta del importador o concesionario como primera venta de 0 km.',
              '**Usado que nunca se inscribió:** entra por la vía de la primera inscripción de auto usado, cuando alguien decide hacerla.',
              '**Si ya tiene inscripciones:** el Registro todavía muestra al último titular inscripto, y aplica todo lo del apartado sobre embargos.',
            ],
          },
          {
            type: 'text',
            text: 'En los dos casos, pensá también en la reventa: quien te lo compre va a mirar lo mismo. Con la historia registral en orden, es más fácil venderlo a alguien que quiera hacer las cosas bien.',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Pedí el certificado del Registro',
        text: 'Sobre el vehículo y sobre quien vende: muestra inscripciones, prendas y embargos, y cuesta $ 1.265 en trámite común según su ficha en gub.uy.',
      },
      {
        name: 'Consultá la deuda en el SUCIVE',
        text: 'La deuda de patente y multas no figura en el Registro y traba la transferencia del vehículo.',
      },
      {
        name: 'Verificá quién firma',
        text: 'El vendedor tiene que coincidir con el titular de la libreta, o el escribano debe certificar su legitimación.',
      },
      {
        name: 'Firmá la compraventa ante escribano',
        text: 'El escribano presenta la inscripción en el Registro del departamento donde el vehículo tuvo su primera inscripción.',
      },
      {
        name: 'Pasá la libreta a tu nombre',
        text: 'En la intendencia, con los requisitos del trámite y del departamento; la inscripción en DGR no sustituye este paso.',
      },
    ],
    faqs: [
      {
        q: '¿Hacer título de auto o no?',
        a:
          'No es obligatorio: la inscripción es voluntaria y la carga de hacerla es del comprador (art. 85 de la Ley 16.871).\n' +
          '- Qué da: protección frente a terceros, porque lo inscripto es oponible desde que se presenta al Registro (art. 54).\n' +
          '- De qué es distinta: del documento de compraventa y del cambio de titular en la libreta.\n' +
          '- Trámite común en Montevideo: pide título inscripto o testimonio notarial.\n' +
          '- Vía iniciada por la persona vendedora en Montevideo: tiene otras opciones documentales y un alcance limitado.',
      },
      {
        q: '¿Qué pasa si compro un auto sin títulos?',
        a:
          'Si no existe una inscripción antecedente, la compra de un usado puede presentarse como primera inscripción, con la documentación y certificación notarial que exige la DGR. Si ya hay antecedentes, hay que revisar la historia registral.\n' +
          'La libreta a tu nombre no impide por sí sola un embargo.\n' +
          'El manual admite que un oficio ingrese como primera inscripción sin controlar la coincidencia entre el embargado y el titular municipal.',
      },
      {
        q: '¿Cuánto sale hacer el título de un auto?',
        a: 'La tasa del Registro por inscribir la compraventa es de $ 2.530 en trámite normal, según la ficha de gub.uy consultada en setiembre de 2026. A eso se suman los honorarios del escribano, que no tienen tarifa oficial publicada, y el cambio de libreta en la intendencia: $ 1.779,52 en Montevideo en 2026.',
      },
      {
        q: 'Si embargan al dueño anterior, ¿pierdo el auto?',
        a: 'Ése es el riesgo de no inscribir: un embargo específico puede anotarse sobre el vehículo, incluso como primera inscripción, aunque la libreta ya esté a tu nombre. Con tu compra inscripta antes, tu derecho es oponible a terceros desde su presentación al Registro (art. 54 de la Ley 16.871). Cómo termina un caso concreto depende de los antecedentes y las fechas de cada acto.',
      },
      {
        q: '¿Un 0 km tiene título?',
        a: 'La primera venta de un 0 km, del importador o concesionario al comprador, se puede inscribir en el Registro, pero esa inscripción es voluntaria. La documentación de la compra y su inscripción son cosas distintas. La falta de una compraventa inscripta tampoco asegura que el Registro esté vacío: un embargo puede ingresar como primera inscripción.',
      },
      {
        q: '¿Puedo pasar la libreta a mi nombre sin título?',
        a:
          'Depende del departamento y del trámite.\n' +
          '- Montevideo, ficha común: pide título inscripto definitivamente o testimonio notarial.\n' +
          '- Montevideo, cambio iniciado por la persona vendedora: admite otras opciones documentales y no elimina los demás requisitos de esa ficha. Se limita a vehículos con afectación Particular, Transporte Profesional de Carga o Turismo.\n' +
          '- Maldonado: alcanza con que se presente el titular, un apoderado con carta poder certificada o el título original inscripto.',
      },
    ],
    related: [
      { label: 'Cómo transferir un auto', to: '/guias/transferir-un-auto-uruguay' },
      { label: 'Comprar un auto con deuda', to: '/comprar-auto-con-deuda-uruguay' },
      { label: 'Comprar auto 0 km o usado', to: '/guias/comprar-auto-0km-o-usado-uruguay' },
      { label: 'Estafas en Uruguay', to: '/estafas-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 16.871 de Registros Públicos — art. 25 (actos inscribibles, incluidas las transferencias de dominio y los embargos específicos), art. 54 (efectos y prioridad frente a terceros) y art. 85 (carga de la registración del adquirente)',
        url: 'https://www.impo.com.uy/bases/leyes/16871-1997',
        publisher: 'IMPO',
      },
      {
        label:
          'Manual de calificación del Registro de Vehículos Automotores — "La inscripción no se impone en forma coactiva, es voluntaria"; primera venta de 0 km y primera inscripción de usado; el embargo puede ingresar como primera inscripción y, por la Resolución 40/2021, sin controlar la coincidencia con el titular municipal',
        url: 'https://portal.dgr.gub.uy/requisitos/Manual%20de%20Automotores%202025.pdf',
        publisher: 'Dirección General de Registros',
      },
      {
        label:
          'Inscripción de documentos en el Registro de la Propiedad Mobiliaria, Sección Vehículos Automotores — la presenta el escribano en el Registro del departamento de la primera inscripción; tarifa normal $2.530, urgentísimo $3.812 (consultado el 13/09/2026)',
        url: 'https://www.gub.uy/tramites/inscripcion-documentos-registro-propiedad-mobiliaria-seccion-vehiculos-automotores-minuta-automotores',
        publisher: 'gub.uy — Dirección General de Registros',
      },
      {
        label:
          'Certificados de información de bienes muebles — trámite común "$ 1.265" (la ficha lo expresa como 1,50 UR "equivalentes hoy a $ 1.265", actualizada el 11/02/2026), hasta 3 automotores o 10 personas por formulario, entrega en 24 horas',
        url: 'https://www.gub.uy/tramites/certificados-informacion-bienes-muebles',
        publisher: 'gub.uy — Dirección General de Registros',
      },
      {
        label:
          'Cambio de titularidad de vehículos registrables — exige "Título de propiedad inscripto en forma definitiva en la Dirección General de Registros o testimonio notarial"; libreta de circulación $1.779,52',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/cambio-de-titularidad-de-vehiculos-registrables-automovil-camioneta-camion-omnibus-etc',
        publisher: 'Intendencia de Montevideo',
      },
      {
        label:
          'Transferencia o cambio de titularidad del vehículo en Maldonado — acreditar "Titular, apoderado, o título original inscripto"; carta poder con certificación notarial válida hasta un año; costo $1.780',
        url: 'https://www.gub.uy/tramites/transferencia-cambio-titularidad-vehiculo-maldonado',
        publisher: 'Intendencia de Maldonado — gub.uy',
      },
      {
        label:
          'Cambio de titular en libreta de circulación por parte de la persona vendedora — afectaciones admitidas y opciones documentales; ficha actualizada el 10/07/2026, consultada el 7/11/2026',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/cambio-de-titular-en-libreta-de-circulacion-por-parte-del-vendedor-vehiculos-con-afectacion',
        publisher: 'Intendencia de Montevideo',
      },
    ],
  },
  {
    slug: 'precio-supergas-garrafa-uruguay',
    title: 'Supergás: la garrafa de 13 kg, $1.216,28',
    description:
      'El kilo está en $93,56 desde el 1/7/2026 y el Ejecutivo lo mantuvo en noviembre: la garrafa de 13 kg sale $1.216,28. El MIDES descuenta el 50 % por tuapp.',
    tag: 'SUPERGÁS',
    updatedAt: '2026-12-25',
    sections: [
      {
        heading: '¿Cuánto sale hoy la garrafa de 13 kg?',
        body: 'La garrafa de 13 kg queda en $ 1.216,28, al precio máximo de venta al público de $ 93,56 el kilo. Precio consultado el 7 de noviembre de 2026.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Desde cuándo rige:** desde el 1 de julio de 2026, tras una baja del 7,6%. El Ministerio de Industria, Energía y Minería (MIEM) la tradujo en $ 100 menos para la garrafa de 13 kg.',
              '**Última confirmación:** el 30 de octubre, el MIEM confirmó que ese máximo se mantiene desde el 1 de noviembre de 2026.',
              '**La cuenta es nuestra:** multiplicamos el kilo por 13. Los comunicados oficiales publican el precio del kilo y no siempre el de la garrafa.',
              '**Si te pasan otro precio** por una recarga de 13 kg, preguntá qué incluye antes de pagar.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El precio puede cambiar',
            text: 'Se revisa periódicamente y puede subir o bajar en el próximo ajuste. Antes de hacer cuentas a largo plazo, por ejemplo para decidir qué cocina comprar, mirá el último comunicado oficial.',
          },
        ],
        links: [
          {
            label: 'Precio por kilo, vigencia e histórico de combustibles',
            to: '/precio-de-la-nafta-uruguay',
          },
        ],
      },
      {
        heading: '¿Quién fija el precio y dónde se publica?',
        body: 'Lo fija el Poder Ejecutivo, que anuncia en un comunicado oficial cada ajuste o la decisión de no ajustar. El dato confiable es siempre el del último comunicado, no el que alguien recuerda de hace unos meses.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Metodología:** está en el Decreto 130/025.',
              '**Referencia:** es el precio de paridad de importación que informa todos los meses la Unidad Reguladora de Servicios de Energía y Agua (URSEA).',
              '**Otros componentes:** el precio de referencia suma además los de la cadena, como la distribución y los impuestos.',
            ],
          },
          {
            type: 'table',
            caption: 'Setiembre de 2026, según el comunicado oficial',
            headers: [{ title: 'Precio del GLP' }, { title: 'Por kilo' }],
            rows: [
              ['Lo que habría justificado, según la URSEA', '$ 98,96'],
              ['Lo que fijó el Poder Ejecutivo', '$ 93,56'],
            ],
          },
          {
            type: 'text',
            text: 'El precio final es una decisión de política, no el resultado automático del mercado internacional. Puede quedarse quieto aunque la referencia suba, o bajar, como pasó en julio de 2026.',
          },
        ],
      },
      {
        heading: 'El descuento del 50% para hogares con prestaciones',
        body: 'El MIDES subsidia el 50% de cada recarga de garrafas de 13 kg a titulares de ciertas prestaciones, con un tope de una o dos garrafas por mes, según la época, y doce en el año. Desde el 1 de febrero de 2025 se usa únicamente a través de tuapp.',
        blocks: [
          {
            type: 'table',
            caption: 'Tope mensual de garrafas con descuento',
            headers: [{ title: 'Período' }, { title: 'Tope' }],
            rows: [
              ['Enero a marzo', 'una por mes'],
              ['Abril a setiembre', 'dos por mes'],
              ['Octubre a diciembre', 'una por mes'],
            ],
          },
          {
            type: 'text',
            text: 'Según el comunicado del MIDES, pueden acceder los titulares de cobro de:',
          },
          {
            type: 'list',
            items: [
              '**Asignaciones Familiares** del Plan de Equidad.',
              '**Asignaciones Familiares contributivas** del BPS, en el primer escalón de ingresos.',
              '**Asistencia a la Vejez.**',
              '**Canasta de Servicios.**',
              '**Tarjeta Uruguay Social**, en las categorías que el Ministerio enumera.',
            ],
          },
          { type: 'text', text: 'Cómo se usa el descuento:' },
          {
            type: 'list',
            items: [
              '**Dónde se solicita:** en la web del MIDES o en sus oficinas.',
              '**Dónde se canjea:** en los puntos de venta de DUCSA, RIOGAS, MEGAL y ACODIKE adheridos a tuapp.',
              '**Hasta cuándo:** 31 de diciembre de 2027, por la extensión que dispuso un decreto del 22 de diciembre de 2026.',
              '**Cuánto es:** la mitad de una garrafa son $ 608,14, al precio máximo de setiembre de 2026.',
            ],
          },
        ],
        links: [{ label: 'Asignación familiar', to: '/asignacion-familiar-uruguay' }],
      },
      {
        heading: '¿Cuánto dura una garrafa? Por qué no te damos un número',
        body: 'Depende demasiado de tu casa como para publicar una cifra. Las respuestas que circulan van de semanas a meses, y todas pueden ser ciertas para quien las da.',
        blocks: [
          { type: 'text', text: 'La duración depende de:' },
          {
            type: 'list',
            items: [
              '**Quiénes y cuánto:** cuántas personas cocinan y cuántas veces por día.',
              '**El horno:** si también es a gas.',
              '**El agua:** si la hervís en la hornalla o en una jarra eléctrica.',
              '**La época del año.**',
            ],
          },
          {
            type: 'text',
            text: 'Lo que sí podés es calcular tu propio número, y sale sin esfuerzo:',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Anotá el inicio',
                text: 'Registrá la fecha en que conectás una garrafa nueva.',
              },
              { title: 'Anotá el final', text: 'Registrá la fecha en que se termina.' },
              {
                title: 'Dividí',
                text: 'Precio de la recarga ($ 1.216,28 al precio máximo vigente en setiembre de 2026) por los días que duró. Eso te cuesta el gas por día.',
              },
            ],
          },
          {
            type: 'text',
            text: 'Ese dato te sirve para comparar con la electricidad, mucho más que cualquier promedio ajeno.',
          },
        ],
      },
      {
        heading: 'Cuánto sale el kWh de UTE para cocinar',
        body: 'En la Tarifa Residencial Simple, el kWh cuesta unos $ 8,56, $ 10,73 o $ 13,38 con IVA, según el escalón de consumo mensual. Para la cocina importa el precio del último kWh de tu factura.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Precios sin IVA:** $ 7,016 entre 1 y 100 kWh por mes, $ 8,793 entre 101 y 600 kWh, y $ 10,965 de ahí en adelante.',
              '**De dónde salen:** del pliego tarifario de UTE vigente desde el 1 de enero de 2027, que viene sin IVA.',
              '**IVA:** la energía lo lleva. La DGI explica que en principio todos los bienes y servicios están gravados a la tasa básica del 22%. El cargo fijo mensual está exonerado.',
              '**Tarifa Residencial Doble Horario:** $ 5,009 más IVA fuera de punta y $ 12,611 más IVA en punta. Exige al menos 3,5 kW de potencia contratada.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si ya pasás los 100 kWh',
            text: 'Si tu hogar ya consume más de 100 kWh al mes, cada kWh que sume una cocina eléctrica lo pagás al precio del segundo o del tercer escalón, no al del primero.',
          },
        ],
        table: {
          headers: ['Tarifa y tramo', 'kWh sin IVA', 'kWh con IVA del 22%'],
          rows: [
            ['Residencial Simple, 1 a 100 kWh', '$ 7,016', '$ 8,56'],
            ['Residencial Simple, 101 a 600 kWh', '$ 8,793', '$ 10,73'],
            ['Residencial Simple, 601 kWh en adelante', '$ 10,965', '$ 13,38'],
            ['Doble Horario, fuera de punta', '$ 5,009', '$ 6,11'],
            ['Doble Horario, punta', '$ 12,611', '$ 15,39'],
          ],
        },
        links: [{ label: 'Cómo leer la factura de UTE', to: '/factura-de-ute-uruguay' }],
      },
      {
        heading: 'Cocina a gas o eléctrica: cómo hacer la comparación con tus números',
        body: 'Compará lo que te cuesta el gas por día con lo que gastaría el artefacto eléctrico: su potencia en kilovatios por las horas de uso, al precio de tu kWh.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Costo del gas',
                text: 'Dividí el precio de la recarga por los días que te dura.',
              },
              {
                title: 'Consumo eléctrico',
                text: 'Buscá los kW en la etiqueta y multiplicalos por las horas. Un horno de 2 kW en una hora gasta como máximo 2 kWh, porque el termostato lo corta al llegar a temperatura.',
              },
              {
                title: 'Costo por uso',
                text: 'Pasalo a pesos: esos 2 kWh son unos $ 21,46 con IVA en el segundo escalón de la Residencial Simple.',
              },
              {
                title: 'Costo mensual',
                text: 'Multiplicá por las veces por semana que lo usarías y llevalo al mes.',
              },
            ],
          },
          {
            type: 'text',
            text: 'Compará lo mismo contra lo mismo: si pensás en una cocina combinada, con hornallas a gas y horno eléctrico, sólo se mueve el horno.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Ojo con la Doble Horario',
            text: 'Si cocinás en un horario fijo, puede cambiar mucho el resultado. La hora punta la elegís vos, cuatro horas seguidas entre las 17 y las 23, y esa elección se mantiene al menos doce meses.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuánto sale la garrafa de supergás?',
        a: 'En noviembre de 2026 el precio máximo del supergás es $ 93,56 por kilo, según el comunicado del MIEM del 30 de octubre. Para 13 kg, la multiplicación da $ 1.216,28.',
      },
      {
        q: '¿Quién fija el precio del supergás?',
        a: 'El Poder Ejecutivo, con la metodología del Decreto 130/025, que toma como referencia el precio de paridad de importación informado por la URSEA. La referencia no obliga: en setiembre de 2026 la URSEA calculaba $ 98,96 el kilo y el precio quedó en $ 93,56.',
      },
      {
        q: '¿Cuánto les dura el gas?',
        a: 'Depende de cuántos cocinan, cuánto y con qué, y por eso no publicamos un promedio. Anotá cuándo conectás la garrafa y cuándo se termina, dividí el precio de la recarga por esos días y tenés tu costo diario real.',
      },
      {
        q: '¿Cocina con garrafa o full eléctrica?',
        a: 'Compará tu costo diario de gas con el de la electricidad: potencia del artefacto en kW, por horas de uso, por el precio de tu escalón de UTE. En la Residencial Simple 2027, el kWh entre 101 y 600 kWh cuesta $ 8,793 sin IVA, unos $ 10,73 con IVA. Si sólo cambiarías el horno, compará sólo el horno.',
      },
      {
        q: '¿Cómo accedo al descuento de la garrafa del MIDES?',
        a: 'Si sos titular de cobro de Asignaciones Familiares del Plan de Equidad, de las contributivas del BPS del primer escalón, de Asistencia a la Vejez, de Canasta de Servicios o de ciertas categorías de la Tarjeta Uruguay Social, lo pedís en la web del MIDES o en sus oficinas y lo usás con tuapp: 50% de descuento en cada recarga de 13 kg, hasta 12 por año. Rige hasta el 31 de diciembre de 2027.',
      },
      {
        q: '¿Me conviene la tarifa doble horario para cocinar eléctrico?',
        a: 'Puede convenir si cocinás fuera de punta: en el pliego 2027 la energía fuera de punta cuesta $ 5,009 sin IVA contra $ 12,611 en punta. La punta son cuatro horas seguidas que elegís entre las 17 y las 23, la elección dura al menos doce meses y la tarifa exige 3,5 kW de potencia contratada o más.',
      },
    ],
    related: [
      { label: 'La factura de UTE', to: '/factura-de-ute-uruguay' },
      { label: 'Precios de supermercado', to: '/precios-de-supermercado-uruguay' },
      { label: 'Asignación familiar', to: '/asignacion-familiar-uruguay' },
      { label: 'Vivir con 25.000 pesos', to: '/vivir-con-25000-pesos-uruguay' },
    ],
    sources: [
      {
        label:
          'Precio de combustibles julio 2026 — desde el 1° de julio el supergás baja 7,6% a $93,56 el kilo, "una baja de $100 en la garrafa de 13 kg"; metodología del Decreto N° 130/025 con el precio de paridad de importación informado mensualmente por la URSEA',
        url: 'https://www.gub.uy/ministerio-industria-energia-mineria/comunicacion/noticias/precio-combustibles-julio-2026-baja-principales-combustibles-reduccion-100',
        publisher: 'MIEM',
      },
      {
        label:
          'Poder Ejecutivo mantiene los precios de los combustibles en setiembre — supergás (GLP) a $93,56 el kilo; según la URSEA, la referencia habría justificado $98,96 (31/08/2026)',
        url: 'https://www.gub.uy/presidencia/comunicacion/noticias/poder-ejecutivo-mantiene-precios-combustibles-setiembre',
        publisher: 'Presidencia de la República',
      },
      {
        label:
          'Precios de noviembre de 2026: el máximo del supergás sigue en $93,56/kg desde el 1/11; comunicado del 30/10, consultado el 7/11/2026',
        url: 'https://www.gub.uy/ministerio-industria-energia-mineria/comunicacion/noticias/precios-combustibles-se-mantienen-sin-cambios-noviembre',
        publisher: 'MIEM',
      },
      {
        label:
          'Subsidio de recarga de garrafas de supergás para beneficiarios MIDES — quiénes acceden; 1 garrafa por mes en enero-marzo y octubre-diciembre, 2 de abril a setiembre, tope de 12 anuales; canje en DUCSA, RIOGAS, MEGAL y ACODIKE adheridos a tuapp, única vía desde el 1° de febrero de 2025 (08/01/2025)',
        url: 'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/comunicados/subsidio-recarga-garrafas-supergas-para-beneficiarios-mides',
        publisher: 'MIDES',
      },
      {
        label:
          'Decreto del 22 de diciembre de 2026: el descuento del 50% en recargas de garrafas de 13 kg se extiende hasta el 31 de diciembre de 2027',
        url: 'https://medios.presidencia.gub.uy/legal/2026/decretos/12/miem_264.pdf',
        publisher: 'MIEM',
      },
      {
        label:
          'tuapp, subsidio en recarga de garrafas — "aplicando un 50% de descuento en cada compra", con tope de 12 garrafas anuales',
        url: 'https://www.brou.com.uy/personas/planes-sociales/tuapp-subsidio-en-recarga-de-garrafas',
        publisher: 'BROU',
      },
      {
        label:
          'Decreto del 24/12/2026, pliego de UTE vigente desde el 01/01/2027 — Residencial Simple: $7,016, $8,793 y $10,965 por kWh según escalón; Doble Horario: $5,009 fuera de punta y $12,611 en punta; precios sin IVA y cargo fijo exonerado de IVA',
        url: 'https://medios.presidencia.gub.uy/legal/2026/decretos/12/miem_268.pdf',
        publisher: 'Presidencia de la República',
      },
      {
        label:
          '¿Cuáles son los bienes y servicios gravados a la tasa básica del 22%? — "En principio todos los bienes y servicios están gravados a la tasa básica del 22%" (18/06/2024)',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/son-bienes-servicios-gravados-tasa-basica-del-22',
        publisher: 'DGI',
      },
    ],
  },
]
