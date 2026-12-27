// Importación y aduana: la guía del "impuesto Temu", el nombre con el que la prensa bautizó al IVA
// de las compras web del exterior desde el Decreto 50/026.
//
// Las cifras (US$ 800 en tres envíos, IVA 22 %, el piso de US$ 20 por envío, la exoneración de
// US$ 200 del acuerdo con Estados Unidos y el registro de vendedores, exigible desde el 1.º de
// febrero de 2027 y abierto al pedido del operador postal por la RG DNA 26/2026)
// están alineadas a mano con `utils/aduanaFaq.ts` y `pages/franquicia-aduana-uruguay.vue`, que son
// la fuente de verdad del sitio para este régimen: si alguna cambia ahí, cambia acá.
//
// Lo que NO es un número verificado va dicho con su incertidumbre a la vista: los plazos de entrega
// de BFE Express (testimonios, no plazo publicado) y las cifras de recaudación y caída de compras
// (prensa fechada, sin serie oficial reproducible).
import type { Guide } from './guides'

export const importacionGuides: readonly Guide[] = [
  {
    slug: 'impuesto-temu-uruguay',
    // Consolidada en `/impuesto-temu-uruguay` el 2026-11-19: las dos URLs servían la misma
    // intención («Impuesto Temu: cuánto pagás en Uruguay» y «Impuesto Temu: qué es y cuánto
    // pagás») y competían entre sí. Se queda la página raíz porque tiene el nombre popular con el
    // que se busca, dos filas del libro de cambios medidas sobre ella y el gancho del mínimo legal
    // de IVA; esta guía conserva su cuerpo y sus enlaces entrantes y le pasa la señal. El motivo
    // completo está en `tests/unit/slugCollision.test.ts`.
    consolidatedInto: '/impuesto-temu-uruguay',
    title: 'Impuesto Temu: qué es y cuánto pagás',
    description:
      'Desde el 1.º de mayo de 2026 tu compra web del exterior paga IVA 22 %, con un mínimo de US$ 20 por envío, y la franquicia es de US$ 800 en tres envíos.',
    tag: 'ADUANA',
    updatedAt: '2026-09-15',
    sections: [
      {
        heading: 'Qué es el impuesto Temu y desde cuándo rige',
        body: 'Es el nombre de prensa del IVA del 22 % que pagan, salvo excepciones oficiales, las compras en tiendas web del exterior que entran como envío postal. Rige desde el 1.º de mayo de 2026.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No es una figura legal:** "Impuesto Temu" no aparece con esas palabras en ninguna norma. Lo que cambió es el régimen de envíos postales internacionales, que reescribió el Decreto 50/026.',
              '**Sobre qué se calcula:** el 22 % es la tasa básica y va sobre el valor de factura.',
              '**Por qué Temu:** es la plataforma que lo hizo visible. La regla no mira la tienda: mira el origen del envío, el valor y el régimen por el que entra.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La franquicia no exonera del IVA',
            text: 'El decreto separó dos cosas que antes venían juntas: la franquicia te exonera de aranceles, pero no del IVA. Una compra con franquicia igual puede llegarte con una liquidación para pagar antes de la entrega.',
          },
        ],
      },
      {
        heading: 'Cuánto pagás: tres ejemplos',
        body: 'Pagás 22 % de IVA sobre el valor de factura, mínimo US$ 20 por envío, salvo que lleve sólo bienes exonerados. Con el cupo anual agotado (tres envíos o US$ 800), pagás el 60 % si el envío no supera US$ 800 ni 20 kg; si los supera, va al régimen general con despachante.',
        blocks: [
          {
            type: 'text',
            text: 'La base no es lo que te quedó por pagar después de los cupones. El mínimo es el equivalente a esos US$ 20 por envío postal y se aplica en toda compra de menos de US$ 90,91, que es donde el 22 % da menos de US$ 20.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Pedí la liquidación discriminada',
            text: 'Ni la guía del MEF ni las preguntas frecuentes de la Aduana nombran el mínimo de US$ 20 de IVA al explicar la franquicia. Pedile el detalle al operador.',
          },
          {
            type: 'list',
            items: [
              '**Con el cupo agotado:** la compra sale de la franquicia. El 60 % es la prestación única.',
              '**Número final con flete y cargos:** está en la calculadora de impuestos de importación.',
            ],
          },
        ],
        table: {
          headers: ['Compra', 'Origen', 'Qué pagás'],
          rows: [
            [
              'Paquete de US$ 19',
              'China',
              'El 22 % da US$ 4,18, pero se cobra el mínimo de US$ 20 de IVA por envío, más los cargos del operador',
            ],
            [
              'Compra de US$ 150',
              'China',
              'US$ 33 de IVA (22 % del valor de factura); te consume un envío y US$ 150 del cupo anual',
            ],
            [
              'Compra de US$ 150',
              'EE.UU.',
              'Sin IVA por el acuerdo con Estados Unidos, que exonera envíos de hasta US$ 200; igual te consume un envío y US$ 150 del cupo',
            ],
          ],
        },
        links: [
          {
            label: 'Calculadora de impuestos de importación',
            to: '/herramientas/calculadora-impuestos-importacion',
          },
        ],
      },
      {
        heading: 'Cuándo no pagás',
        body: 'No pagás IVA por envíos procedentes de Estados Unidos de hasta US$ 200 por envío (desde el 1.º de febrero de 2027, sólo si el vendedor figura en el registro de la Aduana) ni por obsequios familiares genuinos. Igual te gastan cupo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Estados Unidos:** la Aduana exonera de IVA esos envíos por el acuerdo comercial vigente con ese país.',
              '**Obsequios familiares:** de persona física a persona física, en cantidades razonables, para uso personal y con declaración de valor. Escribir "regalo" sobre una compra comercial no la convierte en obsequio.',
              '**Cupo:** un envío exonerado usa uno de los tres del año y descuenta su valor. Si traés US$ 198 de Estados Unidos sin IVA, te quedan US$ 602 y dos envíos.',
            ],
          },
          {
            type: 'table',
            caption: 'Registro de vendedores para la exoneración de Estados Unidos',
            headers: [{ title: 'Fecha' }, { title: 'Qué pasa' }],
            rows: [
              [
                'Desde el 5 de octubre de 2026',
                'Tu courier puede pedir que agreguen a un vendedor que falta (RG DNA 26/2026)',
              ],
              [
                'Hasta el 1.º de febrero de 2027',
                'El registro no es exigible, según el aviso vigente de Aduanas',
              ],
              [
                'Desde el 1.º de febrero de 2027',
                'El vendedor que emite la factura debe figurar en el registro de empresas extranjeras de la Aduana',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá la lista oficial',
            text: 'Desde el 1.º de febrero de 2027, si el vendedor no está en la lista oficial, el envío de Estados Unidos paga.',
          },
        ],
      },
      {
        heading: 'La franquicia nueva: US$ 800 en tres envíos',
        body: 'Tenés US$ 800 acumulados por año civil, en hasta tres envíos. No son US$ 800 por envío: cada compra consume su valor y uno de los tres usos, por chica que sea.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién puede usarla:** persona física mayor de edad con documento de identidad uruguayo. La franquicia es personal.',
              '**Qué envío entra:** de uso personal, sin fines comerciales y de hasta 20 kg.',
              '**Misma persona:** comprador, titular del medio de pago y destinatario tienen que coincidir.',
              '**Quién lleva el conteo:** no sólo vos. El operador postal informa cada envío a la Aduana.',
            ],
          },
          {
            type: 'text',
            text: 'Antes del 1.º de mayo de 2026 eran tres envíos de hasta US$ 200 cada uno, con un corte de US$ 50 si el paquete venía por correo no exprés. Ese tope por envío quedó derogado.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El cupo no se presta',
            text: 'Tampoco se regala. Usar la cédula de un familiar contradice la titularidad y el uso personal que exige el Decreto 50/026.',
          },
        ],
        links: [
          { label: 'Franquicia de aduana: los topes de hoy', to: '/franquicia-aduana-uruguay' },
        ],
      },
      {
        heading: 'Cómo y cuándo se cobra',
        body: 'Lo pagás cuando el paquete llega y antes de que te lo entreguen, al Correo Uruguayo o al courier. Temu, Shein y AliExpress no te lo cobran en el carrito: ahí pagás sólo la mercadería y el envío.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Llega el paquete',
                text: 'El operador postal que desconsolida el envío se encarga de la liquidación y el pago, según el Decreto 50/026.',
              },
              { title: 'Te avisan', text: 'Recibís el aviso de que hay una liquidación.' },
              {
                title: 'Pagás y te lo entregan',
                text: 'El operador tiene prohibido entregarte la mercadería hasta haber acreditado ese pago ante la Aduana.',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**Tarjeta a tu nombre:** para usar la franquicia, el comprador, el titular del medio de pago y el destinatario tienen que coincidir.',
              '**Factura con el valor real:** guardala. Ese número mira la Aduana y es el que vas a necesitar si te liquidan de más.',
              '**Amazon es distinto:** sí cobra un depósito de impuestos en el checkout, pero es otro mecanismo.',
            ],
          },
        ],
        links: [
          {
            label: 'Cómo declarar una compra del exterior',
            to: '/declarar-compra-exterior-uruguay',
          },
        ],
      },
      {
        heading: 'BFE Express: quién te entrega el pedido de Temu',
        body: 'BFE Express es el operador logístico que aparece en el seguimiento de los pedidos de Temu con destino Uruguay. Mueve el paquete: no es la Aduana ni el Correo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para ver dónde está:** consultá el número de seguimiento en la app de Temu o pegalo en un rastreador como 17track.',
              '**Si pasó la fecha estimada:** en el pedido, desde "Devolución/otra ayuda", Temu ofrece reembolso por artículo no recibido y crédito por entrega tardía.',
              '**Si el seguimiento se quedó quieto porque el paquete está retenido:** el problema ya no es logístico, es aduanero.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No encontramos un plazo publicado',
            text: 'No localizamos un plazo de entrega de BFE Express para Uruguay. En redes y foros uruguayos se reportan demoras de más de un mes: son testimonios de compradores, no una cifra oficial.',
          },
        ],
        links: [
          {
            label: 'Qué hacer si tenés problemas con la Aduana',
            to: '/problemas-con-la-aduana-uruguay',
          },
          { label: 'Dónde te entregan el paquete', to: '/donde-te-entregan-el-paquete-uruguay' },
        ],
      },
      {
        heading: 'Shein y AliExpress pagan lo mismo',
        body: 'Sí: una compra de US$ 60 en Temu, Shein, AliExpress o cualquier tienda china paga el mismo 22 %, con el mismo piso de US$ 20 por envío, y consume el mismo cupo anual.',
        blocks: [
          {
            type: 'text',
            text: 'No existe un impuesto de Temu ni uno de Shein: la regla es del régimen postal y no mira la tienda.',
          },
          {
            type: 'list',
            items: [
              '**Lo que sí cambia es el origen:** si comprás en Estados Unidos y el envío no pasa de US$ 200, hoy no pagás IVA. Eso pesa bastante más que cualquier descuento de plataforma.',
              '**Compará el costo completo:** sumale a cada opción el IVA, el mínimo por envío y los cargos del operador. Una diferencia de US$ 10 en el carrito se da vuelta con facilidad.',
              '**Mirá qué comprás:** hay mercadería que directamente no entra por este régimen.',
            ],
          },
        ],
        links: [
          {
            label: 'Comprar en Amazon desde Uruguay',
            to: '/guias/comprar-en-amazon-desde-uruguay',
          },
          { label: 'Importar de AliExpress', to: '/guias/importar-de-aliexpress-a-uruguay' },
        ],
      },
      {
        heading: 'Qué pasó con las compras',
        body: 'Las compras web al exterior cayeron por tercer mes consecutivo frente al mismo período de 2025, según publicó El País el 20 de agosto de 2026. Nuestra lectura de cifras de prensa, sin serie oficial: una franquicia más grande no compensó la aparición del IVA.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Recaudación:** El Observador publicó el 28 de julio de 2026 que el propio Gobierno estimó la del nuevo esquema.',
              '**Frente a lo esperado:** los números no son los que se esperaban de ninguno de los dos lados.',
              '**Dónde rinde el cupo:** en las compras grandes, porque el 22 % se reparte sobre más plata.',
              '**Dónde no rinde:** en los paquetes de US$ 15, porque el mínimo por envío se come cualquier diferencia de precio.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Son cifras de prensa',
            text: 'No localizamos una serie oficial publicada que permita reproducirlas. Lo que se sostiene es la dirección, no el decimal.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Temu cobra el impuesto al comprar?',
        a: 'No. En el carrito de Temu pagás la mercadería y el envío. El IVA lo liquida el operador postal o el courier que desconsolida el paquete, y te lo cobra antes de entregártelo. Por eso mucha gente se entera del importe con el aviso de llegada y no en el momento de pagar la compra.',
      },
      {
        q: '¿Cuánto es el impuesto Temu?',
        a: 'Es el IVA a la tasa básica: 22 % sobre el valor de factura del envío. Tiene un piso propio, porque el IVA de un envío postal no baja del equivalente a US$ 20, salvo que el paquete lleve sólo bienes exonerados. En compras de menos de US$ 90,91 vas a terminar pagando ese mínimo.',
      },
      {
        q: '¿Qué es BFE Express?',
        a: 'Es el operador logístico que figura en el seguimiento de los pedidos de Temu hacia Uruguay. No cobra impuestos ni resuelve la aduana: transporta. El número de seguimiento se consulta en la app de Temu o en rastreadores como 17track. No localizamos un plazo de entrega publicado por la empresa para Uruguay.',
      },
      {
        q: '¿Cuántas compras puedo hacer por año?',
        a: 'Con franquicia, hasta tres envíos por año civil, y la suma de sus valores de factura no puede pasar de US$ 800. Cada envío consume un uso aunque sea chico y aunque esté exonerado de IVA. Agotado el cupo podés seguir comprando, pero por otro régimen y con otra cuenta.',
      },
      {
        q: '¿Shein también paga?',
        a: 'Sí, igual que Temu, AliExpress o cualquier tienda web del exterior. El régimen postal no distingue plataformas: mira el origen del envío, el valor de factura y si usás o no la franquicia. Con un envío desde China el resultado es IVA del 22 %, con el mínimo de US$ 20 por envío.',
      },
      {
        q: '¿Conviene comprar en EE.UU.?',
        a: 'Para valores bajos, muchas veces sí: los envíos procedentes de Estados Unidos de hasta US$ 200 por envío están exonerados de IVA. Desde el 1.º de febrero de 2027 el vendedor que factura deberá figurar en el registro de la Aduana, según su aviso vigente y, si falta, tu courier puede pedir que lo agreguen (RG DNA 26/2026). Y el envío igual te consume uno de los tres del año.',
      },
    ],
    related: [
      { label: 'Franquicia de aduana', to: '/franquicia-aduana-uruguay' },
      { label: 'Importar de AliExpress', to: '/guias/importar-de-aliexpress-a-uruguay' },
      { label: 'Comprar en Amazon desde Uruguay', to: '/guias/comprar-en-amazon-desde-uruguay' },
      { label: 'Problemas con la Aduana', to: '/problemas-con-la-aduana-uruguay' },
      { label: 'Dónde te entregan el paquete', to: '/donde-te-entregan-el-paquete-uruguay' },
      { label: 'Declarar una compra del exterior', to: '/declarar-compra-exterior-uruguay' },
    ],
    sources: [
      {
        label: 'DNA — registro del emisor exigible desde el 1.º de febrero de 2027',
        url: 'https://www.aduanas.gub.uy/innovaportal/v/28219/9/innova.front/compras-web-y-envios.html',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'Decreto 50/026 — régimen de envíos postales internacionales vigente desde mayo de 2026',
        url: 'https://www.impo.com.uy/bases/decretos-originales/50-2026',
        publisher: 'IMPO',
      },
      {
        label:
          'Desde el 1.º de mayo comienza a regir el nuevo régimen de franquicias de envíos postales internacionales',
        url: 'https://www.aduanas.gub.uy/innovaportal/v/28455/1/innova.front/desde-el-1%C2%BA-de-mayo-comienza-a-regir-el-nuevo-regimen-de-franquicias-de-envios-postales-internacionales.html',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'RG DNA 26/2026 — registro de empresas extranjeras: alta a pedido del operador postal y lista publicada por la DNA (vigente desde el 5/10/2026)',
        url: 'https://www.aduanas.gub.uy/innovaportal/file/28724/1/rg-26-2026-exoneracion-iva-encomiendas-postales.pdf',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'DNA — régimen de franquicia: el registro del emisor de la factura, anunciado "a partir del 3 de noviembre", y la lista de vendedores registrados',
        url: 'https://www.aduanas.gub.uy/innovaportal/v/28221/1/innova.front/',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label: 'Comenzó a regir el "impuesto Temu": cuáles son las claves',
        url: 'https://www.ambito.com/uruguay/comenzo-regir-el-impuesto-temu-cuales-son-las-claves-n6273075',
        publisher: 'Ámbito',
      },
      {
        label:
          'Desde mayo rige el "impuesto Temu": las compras web del exterior pagan IVA y cambian las franquicias',
        url: 'https://www.telenoche.com.uy/nacionales/desde-mayo-rige-el-impuesto-temu-compras-web-del-exterior-pagaran-iva-y-cambian-las-franquicias-n5394059',
        publisher: 'Telenoche',
      },
      {
        label: 'BFE Express — seguimiento de envíos',
        url: 'https://www.17track.net/en/carriers/bfe',
        publisher: '17track',
      },
    ],
  },
]
