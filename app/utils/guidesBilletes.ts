// Guías del billete físico: qué billete deteriorado se canjea, quién está obligado y qué pasa si
// no califica.
//
// POR QUÉ ESTA GUÍA. El BCU publica la pregunta en sus propias preguntas frecuentes («Se me rompió
// un billete, ¿dónde lo puedo cambiar?») y la contesta con una línea y un enlace a un ancla de otra
// página, donde el texto que decide —el artículo 57.1 del Libro VII de la Recopilación de Normas de
// Operaciones— está pegado entre circulares y antecedentes. El sitio ya cubre el efectivo por los
// dos lados que importan (`/retirar-efectivo-uruguay`, `/donde-conseguir-monedas-uruguay`,
// `/casas-de-cambio`) y le faltaba el caso del billete que se arruinó teniéndolo en la mano.
//
// LO QUE PONE AL LADO Y NO ESTÁ JUNTO EN NINGUNA OTRA PÁGINA:
//
//   1. El umbral que decide (más del 60 % en UNA sola pieza) con su alternativa, que casi nadie
//      cuenta: un billete en pedazos también se canjea si se reconstituye en su casi totalidad y la
//      numeración y las firmas prueban que las partes son del mismo ejemplar.
//   2. Quién está OBLIGADO. El artículo 57.1 pone el canje en cabeza de los Bancos. Una casa de
//      cambio es, para este Libro, una institución financiera NO bancaria (artículo 56.1), así que
//      ninguna norma del Libro VII le impone canjear; lo que sí le impone el artículo 58 es retener
//      el billete que no califica y darte un recibo.
//   3. Que el billete entintado por un sistema antirrobo NO tiene valor circulatorio (artículo
//      57 bis) y que, presentado por una persona, NO se reemplaza (artículo 58 bis, literal b).
//   4. Que si el billete queda retenido por dudosa autenticidad y la pericia dice que es auténtico,
//      el importe se devuelve (artículo 59.2).
//   5. Que la Recopilación NO prevé un canje de billetes de dólares deteriorados: su Parte Segunda
//      sólo regula el depósito en el BCU y la retención del de dudosa autenticidad.
//
// TODO SALE DE DOCUMENTOS PUBLICADOS, leídos el 2026-11-24 y listados con su URL en `sources`.
// Ni una cifra estimada: el 60 % es el del artículo 57.1, los tres ejemplares del recibo y las dos
// fechas mensuales son los de los artículos 58 y 59.2, y el horario de la caja del BCU es el que su
// propio sitio publicaba ese día.
//
// LO QUE NO SE PUBLICA A PROPÓSITO, porque no está en ninguna norma ni en ninguna página oficial
// legible hoy: cuánto tarda el banco en devolver la plata de un billete retenido; si cobra algo por
// el canje; qué pasa con el tenedor de un billete que no llega al umbral (la norma dice que se
// retiene y se entrega al BCU, no cómo termina para él); qué elementos de seguridad tiene cada
// billete (el enlace que el propio BCU ofrece para eso devolvía «File Not Found» el 2026-11-24); y
// si los billetes de nuevos pesos anteriores a 1993 se siguen canjeando.
import type { Guide } from './guides'

/**
 * El umbral del artículo 57.1 literal a), en por ciento de la superficie del billete completo, en
 * UNA sola pieza.
 *
 * Vive en una constante y no sólo escrito en la prosa porque es la cifra que viaja al título y a la
 * descripción, o sea a los dos renglones que el lector ve en Google:
 * `tests/unit/guiaBilleteRoto.test.ts` ata los tres a este número para que una circular que lo
 * mueva no deje el snippet publicando el viejo.
 */
export const BILLETE_UMBRAL_PIEZA = 60

/** La fecha en que se leyeron las cuatro fuentes. Una cifra vale con su fecha, no sola. */
export const BILLETES_LEIDO_EL = '2026-11-24'

export const billetesGuides: readonly Guide[] = [
  {
    slug: 'billete-roto-o-manchado-uruguay',
    title: `Billete roto: se canjea arriba del ${BILLETE_UMBRAL_PIEZA} %`,
    description:
      'El banco debe canjearlo si una sola pieza pasa el 60 % del billete, o si los trozos se reconstruyen con igual numeración y firmas. El entintado, no.',
    tag: 'EFECTIVO',
    updatedAt: BILLETES_LEIDO_EL,
    sections: [
      {
        heading: 'La norma mira el pedazo que queda, no el que falta',
        body: 'Un banco te lo tiene que cambiar si queda una sola pieza con más del 60 % del billete completo, o si está partido y se puede reconstituir casi entero con partes del mismo ejemplar.',
        blocks: [
          {
            type: 'text',
            text: 'El Libro VII de la Recopilación de Normas de Operaciones del Banco Central del Uruguay separa dos cosas que suelen confundirse:',
          },
          {
            type: 'list',
            items: [
              '**Billete deteriorado (artículo 57):** todo billete legítimo con la superficie alterada, salvo el entintado, que tiene régimen propio.',
              '**Deteriorado a efectos del canje (artículo 57.1):** el dividido, perforado, escrito, borrado, manchado, descolorido, sucio, quemado o cercenado que además cumpla una de esas dos condiciones.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si se partió, llevá todo',
            text: 'Llevá todos los trozos, sobre todo los que tienen el número de serie: para evidenciar que son del mismo ejemplar se miran numeraciones y firmas.',
          },
        ],
        table: {
          headers: ['Cómo está el billete', '¿Entra en el canje obligatorio?', 'Artículo'],
          rows: [
            [
              'Una sola pieza con más del 60 % de la superficie',
              'Sí, aunque esté escrito, manchado, quemado o sucio',
              '57.1 a)',
            ],
            [
              'En pedazos, reconstituible en su casi totalidad',
              'Sí, si la numeración y las firmas muestran que son del mismo billete',
              '57.1 b)',
            ],
            [
              'Una sola pieza con el 60 % o menos, sin los demás trozos',
              'No: se retiene con recibo y se entrega al BCU',
              '58',
            ],
            [
              'Manchado por la tinta de un sistema antirrobo',
              'No: no tiene valor circulatorio y no se reemplaza a una persona',
              '57 bis y 58 bis b)',
            ],
          ],
        },
      },
      {
        heading: 'El banco está obligado; la casa de cambio, no',
        body: 'Si el billete cumple el literal a) o el b) del artículo 57.1, un banco está obligado a cambiártelo. Una casa de cambio puede aceptarlo por decisión propia, pero ningún artículo del Libro se lo impone.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué dice la norma:** el 57.1 define el billete deteriorado «a los efectos de su canje o renovación obligatoria por parte de los Bancos».',
              '**Cualquier banco:** la norma no exige que sea tu banco ni que tengas cuenta.',
              '**Banco Central del Uruguay:** sus preguntas frecuentes dicen que los que cumplan los requisitos pueden canjearse en los bancos del sistema financiero o en el propio BCU.',
              '**Si no califica:** el artículo 58 obliga tanto al banco como a la casa de cambio a retener el billete y extenderte un recibo.',
            ],
          },
          {
            type: 'text',
            text: 'Para este Libro, la casa de cambio es una institución financiera no bancaria (artículo 56.1), igual que cooperativas de intermediación financiera, casas financieras, administradoras de crédito, empresas de servicios financieros y de transferencia de fondos.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No está escrito de corrido',
            text: 'Esta diferencia no aparece explicada de corrido en ninguna página oficial.',
          },
        ],
        links: [
          { label: 'Las casas de cambio de Uruguay', to: '/casas-de-cambio' },
          { label: 'Sucursales y horarios', to: '/sucursales' },
        ],
      },
      {
        heading: 'Si no califica: el recibo que te tienen que dar',
        body: 'El billete que no llega al umbral queda retenido: no te lo devuelven ni lo descartan. Te tienen que dar un recibo, y el artículo 58 fija qué debe decir.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Fecha** de la presentación.',
              '**Tus datos:** nombre, domicilio y documento de identidad o RUT del tenedor.',
              '**Serie y número** del billete, cuando sea posible.',
              '**Funcionario:** nombre y firma de quien hace el procedimiento.',
              '**Motivo:** constancia de que se retuvo por entenderse que no cumple los requisitos mínimos para circular.',
            ],
          },
          {
            type: 'text',
            text: 'Eso es lo mínimo. Se firman tres ejemplares: uno para vos, otro para la institución y el tercero viaja con el billete al Departamento de Tesoro del Banco Central, en fechas que ese Departamento establece.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No se sabe cómo termina',
            text: 'El artículo 58 no fija plazo ni resultado para el tenedor. El único caso con devolución escrita es el del billete retenido por dudosa autenticidad que la pericia declara auténtico.',
          },
        ],
      },
      {
        heading: 'El billete entintado no se cambia (y no te lo pueden exigir)',
        body: 'Si sos persona física o jurídica, el billete entintado te lo retienen y no te lo reemplazan. No tiene valor circulatorio y nadie está obligado a aceptarlo como pago.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 57 bis llama entintado al billete legítimo manchado por un sistema antirrobo, que los bancos pueden usar en cajeros y transportes de valores. Por no tener valor circulatorio, pierde su poder cancelatorio de obligaciones.',
          },
          {
            type: 'table',
            caption: 'Quién puede recuperarlo (artículo 58 bis)',
            headers: [{ title: 'Quién lo presenta' }, { title: 'Dónde' }, { title: 'Qué pasa' }],
            rows: [
              [
                'Un Banco',
                'BCU',
                'Reemplazo por billetes con pleno valor circulatorio, previa verificación y con copia de la denuncia del hecho delictivo, con detalle de billetes por denominación',
              ],
              [
                'Persona física o jurídica',
                'Sede del BCU o cualquier institución financiera',
                'Retención por el procedimiento del artículo 58, sin reemplazo, dicho expresamente',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si te quieren pagar con uno',
            text: 'No estás obligado a aceptarlo. Si lo tomás, no lo vas a poder cambiar.',
          },
        ],
      },
      {
        heading: 'Si sospechan que es falso, ahí sí hay devolución escrita',
        body: 'Si la pericia dice que el billete es auténtico, te devuelven el importe, acreditado en cuenta o en forma personal bajo recibo. Si es falso, el Banco Central da cuenta a la autoridad correspondiente (artículo 59.2).',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Retención y recibo',
                text: 'La institución retiene el billete y deja constancia del motivo en un recibo. Se firman tres ejemplares y uno es para vos.',
              },
              {
                title: 'Denuncia y entrega',
                text: 'El billete se denuncia y va al Departamento de Tesoro del BCU. Las instituciones tienen dos fechas mensuales para entregarlo, así que la respuesta no es inmediata.',
              },
              { title: 'Pericia', text: 'Define si el billete es falso o auténtico.' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Datos tuyos en el recibo:** nombre, domicilio y documento o RUT.',
              '**Datos del billete:** fecha de emisión, valor, serie y número cuando corresponda.',
              '**Datos del trámite:** fecha, y nombre y firma del funcionario.',
            ],
          },
          {
            type: 'text',
            text: 'Este título del Libro VII abarca los billetes de dudosa autenticidad y los alterados intencionalmente. Alterado intencionalmente es el billete auténtico al que le quitaron alguna seguridad y que sigue manteniendo las condiciones para ser canjeado.',
          },
        ],
        links: [{ label: 'Estafas frecuentes en Uruguay', to: '/estafas-uruguay' }],
      },
      {
        heading: 'Tres billetes que parecen falsos y no lo son',
        body: 'Un asterisco, una estrella o una Z delante del número, o una marca de agua sin Artigas, no indican que el billete sea falso. Y si le falta un pedazo chico, todavía puede servir.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Asterisco o estrella:** es una reposición. Si la firma que imprime detecta errores en un billete, coloca otro en su lugar con esa marca al inicio de la numeración. Es válido.',
              '**Z delante del número:** son casos equivalentes, también válidos.',
              '**Marca de agua sin Artigas:** en las emisiones nuevas va la imagen del personaje homenajeado en el billete. La ficha de cada serie del BCU lo anota billete por billete.',
              '**Le falta un pedazo chico:** la norma mira el pedazo que queda. Alcanza con que una sola pieza pase el 60 % del billete completo.',
            ],
          },
          {
            type: 'text',
            text: 'Lo de la numeración y la marca de agua lo aclara el propio BCU en sus preguntas frecuentes. Lo del pedazo que falta surge de la norma que explica esta guía.',
          },
        ],
      },
      {
        heading: 'Y si el billete roto es un dólar',
        body: 'Para el dólar roto no hay canje obligatorio: la norma no lo define ni lo impone. Lo decide cada banco o casa de cambio, así que conviene preguntar antes de ir.',
        blocks: [
          {
            type: 'text',
            text: 'La Parte Segunda del Libro VII, la de los dólares americanos, tiene sólo dos títulos: el depósito de dólares en el Banco Central y la retención del billete de dudosa autenticidad. La palabra «deteriorado» no aparece en ninguno de sus artículos.',
          },
          {
            type: 'list',
            items: [
              '**Dólar de dudosa autenticidad:** se sigue el mismo procedimiento que con pesos, con retención, recibo en tres ejemplares y denuncia ante el BCU.',
              '**Qué suma el recibo:** país emisor, fecha de emisión y valor de la moneda.',
              '**Entrega:** va al Departamento de Tesoro en dos fechas mensuales.',
              '**Depósitos en el BCU:** sólo recibe dólares en billetes de US$ 100, salvo que pida expresamente otra denominación.',
            ],
          },
        ],
        links: [
          {
            label: 'Dólares deteriorados: por qué te pagan menos',
            to: '/guias/dolares-deteriorados-billetes-rechazados-uruguay',
          },
        ],
      },
      {
        heading: 'Dónde llevarlo, y un dato de horario que cambia el viaje',
        body: 'Llevalo a un banco del sistema financiero, el único con canje obligatorio escrito. El Banco Central del Uruguay también se nombra a sí mismo como lugar de canje: para un canje en mano, el día es el jueves.',
        blocks: [
          {
            type: 'table',
            caption: 'Horarios del Banco Central',
            headers: [{ title: 'Servicio' }, { title: 'Días' }, { title: 'Horario' }],
            rows: [
              ['Atención al público', 'Lunes a viernes', '12 a 16 horas'],
              ['Caja de atención al público', 'Sólo los jueves', '12 a 16'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Fecha del dato:** son los horarios que el sitio del Banco Central publicaba el 24 de noviembre de 2026. Miralos antes de salir.',
              '**Sede del Banco Central:** Diagonal Fabini 777, Montevideo.',
              '**Casa de cambio:** puede aceptarlo, pero no está obligada.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No lo rompas más',
            text: 'El artículo 56.2 del mismo Libro prohíbe expresamente el deterioro intencional de los billetes de moneda nacional de curso legal. No ayudes a que el billete llegue al umbral.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuánto tiene que quedar de un billete roto para que lo canjeen?',
        a: 'Más del 60 % del billete completo en una sola pieza. Así lo define el literal a) del artículo 57.1 de la Recopilación de Normas de Operaciones del Banco Central del Uruguay, que es el que obliga a los Bancos a canjearlo.',
      },
      {
        q: 'Se me rompió el billete en varios pedazos, ¿sirve igual?',
        a: 'Sí, si puede reconstituirse en su casi totalidad de forma que se evidencie que las partes pertenecen al mismo ejemplar; se tienen en cuenta numeraciones y firmas (artículo 57.1, literal b). Llevá todos los trozos, sobre todo los que tienen el número de serie.',
      },
      {
        q: '¿Dónde cambio un billete deteriorado en Uruguay?',
        a: 'En los bancos del sistema financiero o en el propio Banco Central del Uruguay, según sus preguntas frecuentes. Una casa de cambio puede aceptarlo pero no está obligada: el canje obligatorio del artículo 57.1 está escrito para los Bancos.',
      },
      {
        q: 'Me dieron un billete manchado con tinta de un cajero, ¿me lo cambian?',
        a: 'No. El billete entintado por un sistema antirrobo no tiene valor circulatorio (artículo 57 bis) y, presentado por una persona física o jurídica, se retiene y no se reemplaza (artículo 58 bis, literal b). Sólo se reemplaza el que presenta un Banco con copia de la denuncia del delito.',
      },
      {
        q: 'El banco se quedó con mi billete, ¿qué me tiene que dar?',
        a: 'Un recibo con fecha de la presentación, tu nombre, domicilio y documento o RUT, la serie y el número del billete cuando sea posible, y el nombre y la firma del funcionario, más la constancia de que se retuvo por no cumplir los requisitos para circular. Se firman tres ejemplares y uno es para vos (artículo 58).',
      },
      {
        q: 'Retuvieron mi billete por sospechar que era falso y era auténtico, ¿pierdo la plata?',
        a: 'No. El artículo 59.2 dice que si el billete resulta auténtico se devuelve el importe, acreditándolo en cuenta o en forma personal bajo recibo. Las instituciones entregan los billetes retenidos al Departamento de Tesoro del BCU en dos fechas mensuales, así que la pericia lleva su tiempo.',
      },
      {
        q: '¿Y si el billete roto es un dólar?',
        a: 'La Recopilación no prevé el canje de billetes en dólares deteriorados: su Parte Segunda sólo regula el depósito de dólares en el BCU y la retención del billete de dudosa autenticidad. Qué hace un banco o una casa de cambio con un dólar roto queda de su lado; conviene preguntarlo antes de ir.',
      },
      {
        q: '¿Cobran algo por canjear un billete deteriorado?',
        a: 'Ninguna de las normas leídas fija un precio, un tope ni una comisión por el canje, y tampoco dice que sea gratis: el Libro VII regula la clasificación, el canje y la retención, no un arancel. Es un dato que no está publicado y conviene preguntarlo en la ventanilla.',
      },
    ],
    sources: [
      {
        label:
          'Recopilación de Normas de Operaciones, Libro VII — Régimen aplicable a billetes de banco (artículos 56 a 62.4), leído el 24 de noviembre de 2026',
        url: 'https://www.bcu.gub.uy/Acerca-de-BCU/Normativa/Documents/Recopilacion-de-Normas/Operaciones/libro7.pdf',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label:
          'Billetes — Normas sobre billetes deteriorados en pesos uruguayos (artículos 57.1, 58 y 58 bis, Circular 2341 de 29/01/2020)',
        url: 'https://www.bcu.gub.uy/Billetes-Monedas/Paginas/Billetes.aspx#normas-billetes-deteriorados',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label:
          'Billetes y monedas — Preguntas frecuentes: dónde se canjean, la numeración con asterisco y la marca de agua',
        url: 'https://subsitio.bcu.gub.uy/billetes-y-monedas/',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label: 'Billetes en circulación, serie por serie, con las novedades de diseño de cada una',
        url: 'https://subsitio.bcu.gub.uy/billetes/',
        publisher: 'Banco Central del Uruguay',
      },
    ],
    related: [
      { label: 'Dónde conseguir monedas', to: '/donde-conseguir-monedas-uruguay' },
      { label: 'Retirar efectivo en Uruguay', to: '/retirar-efectivo-uruguay' },
      { label: 'El límite de pagos en efectivo', to: '/limite-de-efectivo-uruguay' },
      { label: '¿Banco o casa de cambio?', to: '/banco-o-casa-de-cambio-uruguay' },
    ],
  },
]
