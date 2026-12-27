import type { Guide } from './guides'

/**
 * El Impuesto al Patrimonio de las personas físicas: desde cuánto se paga y cómo la DGI valúa cada
 * bien para llegar a ese número.
 *
 * POR QUÉ ESTA GUÍA. El sitio tenía el impuesto nombrado de costado —una línea de `keywords` en
 * `/impuestos-inversiones-uruguay`, que habla del impuesto a las RENTAS— y ninguna página que
 * contestara la única pregunta que la gente hace: «¿me toca a mí?». Medido el 2026-11-01 con el
 * buscador propio del sitio (`scoreDocs('impuesto al patrimonio')` sobre `buildSearchIndex`): el
 * mejor resultado era `/impuestos-inversiones-uruguay` con **38 puntos**, que es la banda más débil
 * del scorer —coincidencia en el pajar, no en el título—. En el mismo commit ese keyword se saca de
 * ahí, para que la consulta tenga un solo dueño y sea el que la contesta.
 *
 * LO QUE ESTA GUÍA NO PUBLICA, Y POR QUÉ. **La tasa.** El artículo 53 del Título 14 (T.O. 2023)
 * trae una escala progresiva del 0,70 % al 2,75 % en múltiplos del mínimo no imponible, y el mismo
 * artículo ordena reducir esas tasas «un 0,10 % anual» desde 2016 con piso de 0,10 %, así que la
 * escala escrita NO es la que se aplica. El instructivo oficial del ejercicio 2025 —que sí trae el
 * mínimo no imponible, las cotizaciones al 31/12 y hasta el coeficiente de reajuste de los
 * inmuebles rurales— no publica la escala efectiva, y tampoco la publica la ficha de contribuyentes
 * ni las preguntas frecuentes de la DGI. Aplicar la reducción año por año y publicar el resultado
 * sería una cuenta NUESTRA presentada como dato oficial, que es justo lo que este repo no hace: la
 * guía dice por qué no hay porcentaje y manda al simulador de la DGI, que es quien tiene la tasa.
 *
 * Tampoco publica el mínimo no imponible del ejercicio 2026 —el que se mide al 31/12/2026—, porque
 * lo fija un decreto anual que al 1/11/2026 no estaba publicado. Lo que se publica es el del
 * ejercicio 2025, con su fecha, que es el último que existe.
 *
 * LO QUE SÍ PUBLICA. El umbral y las REGLAS DE AVALÚO, que es donde está la sorpresa y lo que
 * decide si alguien cruza el mínimo: el auto entra por **25 veces la patente** del año, un
 * apartamento alquilado por **15 veces el alquiler anual**, la casa propia se descuenta a la mitad
 * con tope del propio mínimo, el saldo de la AFAP no cuenta, y al activo se le **suma** un ficto
 * del 10 %/20 % por el ajuar. Todas salen textuales del instructivo 2025 de la DGI, con su URL.
 */
export const patrimonioGuides: readonly Guide[] = [
  {
    slug: 'impuesto-al-patrimonio-uruguay',
    title: 'Impuesto al Patrimonio: desde $ 6.653.000',
    description:
      'Se declara arriba de $ 6.653.000 al 31/12 ($ 13.306.000 el núcleo familiar). El auto cuenta 25 veces la patente y el alquilado, 15 alquileres anuales.',
    tag: 'PATRIMONIO',
    updatedAt: '2026-11-01',
    sections: [
      {
        heading: '¿A quién le toca declarar?',
        body: 'Para el ejercicio 2025, según la DGI, a quienes al 31 de diciembre de 2025 superan 6.653.000 pesos de patrimonio fiscal (personas físicas y sucesiones indivisas) o 13.306.000 (núcleos familiares).',
        blocks: [
          {
            type: 'list',
            items: [
              '**Sucesiones indivisas:** son contribuyentes mientras no esté ejecutoriado el auto de declaratoria de herederos.',
              '**Foto de un día:** no es un promedio del año. Lo que vendiste el 30 de diciembre no está; lo que cobraste el 29, sí.',
              '**Núcleo familiar:** es una opción de los cónyuges que conviven al 31 de diciembre. Se elige año a año y duplica el mínimo.',
              '**Si no optan:** cada cónyuge declara sus bienes propios más la mitad de los gananciales.',
              '**Hijos menores:** sus bienes nunca entran al núcleo. Declaran por separado, a través de su representante legal.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Optar trae responsabilidad solidaria',
            text: 'Si declaran como núcleo familiar, los dos cónyuges son responsables solidarios del impuesto.',
          },
          {
            type: 'text',
            text: 'Los montos del ejercicio 2025 son los últimos publicados. Los del 2026 los fija un decreto anual que todavía no salió.',
          },
        ],
        table: {
          headers: ['Quién declara', 'Patrimonio fiscal al 31/12/2025 que obliga a declarar'],
          rows: [
            ['Persona física', 'Más de $ 6.653.000'],
            ['Núcleo familiar (cónyuges que conviven)', 'Más de $ 13.306.000'],
            ['Sucesión indivisa', 'Más de $ 6.653.000'],
          ],
        },
      },
      {
        heading: 'El patrimonio fiscal no es el que tenés en la cabeza',
        body: 'No cuenta lo que pagaste por las cosas: cada bien tiene su regla de avalúo en el instructivo de la DGI. Las del auto y del inmueble que tenés alquilado a otro pueden hacerte cruzar el mínimo no imponible, para un lado o para el otro, sin que tu plata haya cambiado.',
        blocks: [
          { type: 'text', text: 'Las dos reglas que más sorprenden:' },
          {
            type: 'list',
            items: [
              '**Vehículos automotores:** la Patente de Rodados que debió pagarse en el año, por el factor 25. No importa dónde estén empadronados ni se consideran bonificaciones o sanciones de mora.',
              '**Ejemplo del auto:** una patente de 12.000 pesos son 300.000 pesos de patrimonio fiscal. No se usa el precio de venta ni el aforo del SUCIVE.',
              '**Inmueble tuyo arrendado a otro:** si lo estaba al 31 de diciembre, vale 15 veces el arrendamiento anual (los doce meses, se haya cobrado o no), sin superar el valor real del padrón.',
              '**Ejemplo del alquiler:** un apartamento tuyo que le alquilás a otro a 30.000 pesos por mes son 5.400.000 pesos, casi el mínimo no imponible entero.',
            ],
          },
          { type: 'text', text: 'Lo demás es más previsible:' },
          {
            type: 'list',
            items: [
              '**Inmuebles urbanos:** el valor base que emite la Dirección Nacional de Catastro según el Decreto 334/025.',
              '**Inmuebles rurales:** el valor real de 2012 reajustado por el índice de la producción agropecuaria del INE.',
              '**Rurales en 2025:** el valor fiscal de 2024 por 1,052894, sin pasar el valor real que fija Catastro.',
              '**Créditos a tu favor:** si están documentados con vales, pagarés, conformes o letras de cambio, están gravados plenamente.',
            ],
          },
          {
            type: 'text',
            text: 'El saldo acumulado en tu cuenta de la AFAP no se computa. La DGI lo contesta expresamente.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Las deudas no siempre restan enteras',
            text: 'El pasivo se deduce. Pero si hay activos en el exterior, exentos, excluidos o no computables, sólo se computa lo que las deudas deducibles exceden el valor de esos activos.',
          },
        ],
        table: {
          headers: ['Bien', 'Cómo se valúa', 'Ejemplo'],
          rows: [
            ['Auto o camioneta', '25 veces la patente del año', 'Patente de $ 12.000: $ 300.000'],
            [
              'Inmueble que alquilás a otro',
              '15 veces el alquiler anual, tope en el valor real',
              'Alquiler de $ 30.000: $ 5.400.000',
            ],
            [
              'Inmueble urbano propio',
              'El valor base que emite Catastro (Dto. 334/025)',
              'Se consulta por padrón',
            ],
            [
              'Inmueble rural',
              'Valor real 2012 reajustado, sin pasar el valor real actual',
              'Para 2025: el de 2024 por 1,052894',
            ],
            [
              'Vales, pagarés y letras a tu favor',
              'Gravados plenamente',
              'Por su valor, documentados o no',
            ],
            ['Saldo de tu AFAP', 'No se computa', 'Queda afuera del activo'],
            ['Tus deudas', 'Se deducen, con la regla de absorción', 'Lo que exceda esos activos'],
          ],
        },
        links: [
          { label: 'Cómo consultar el valor real de un padrón', to: '/valor-catastral-uruguay' },
        ],
      },
      {
        heading: 'La casa en la que vivís se descuenta a la mitad, pero con tope',
        body: 'Se deduce el 50 por ciento del valor real de tu casa-habitación, con un máximo igual al mínimo no imponible que te corresponda.',
        blocks: [
          {
            type: 'text',
            text: 'La deducción crece hasta que el valor real llega al doble del mínimo: 13.306.000 pesos para una persona física en el ejercicio 2025. Ahí deja de crecer: una casa de 20.000.000 descuenta lo mismo que una de 13.306.000.',
          },
          {
            type: 'list',
            items: [
              '**Un solo inmueble:** tiene que ser la vivienda que ocupás como residencia habitual.',
              '**Casa sobre dos padrones:** según la DGI, se toma el 50 por ciento de la suma de los valores reales de los dos.',
              '**Sucesiones indivisas:** no tienen casa-habitación, así que no pueden aplicar la deducción ni, por el mismo motivo, el ficto por ajuar.',
            ],
          },
        ],
      },
      {
        heading: 'El ajuar: el ficto que suma en vez de restar',
        body: 'Los muebles de tu casa no se declaran uno por uno: se suma al activo un valor ficto, que es un porcentaje de tus otros bienes. Por eso puede hacerte cruzar el umbral, sin importar qué tengas adentro.',
        blocks: [
          {
            type: 'table',
            caption: 'Porcentaje del ficto por ajuar',
            headers: [{ title: 'Tramo' }, { title: 'Ficto' }],
            rows: [
              ['Hasta el doble del mínimo no imponible del declarante', '10 por ciento'],
              ['Sobre el monto que lo exceda', '20 por ciento'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Base de cálculo:** los bienes gravados y los exentos, computables a ese solo efecto, menos el pasivo admitido.',
              '**Qué incluye:** el ajuar y los muebles de la casa-habitación. Según la DGI, también obras de arte, colecciones, documentos, repositorios y libros.',
            ],
          },
          { type: 'text', text: 'Hay dos excepciones frecuentes, porque no hay casa-habitación:' },
          {
            type: 'list',
            items: [
              '**Sucesiones indivisas.**',
              '**Domiciliados en el exterior:** personas con un inmueble en Uruguay donde no residen o residen esporádicamente.',
              '**Qué hacer en esos dos casos:** corresponde que una persona idónea avalúe los muebles, aunque la DGI admite usar igual los porcentajes fictos.',
            ],
          },
        ],
      },
      {
        heading: 'Acá no vas a encontrar la tasa, y vale la pena explicar por qué',
        body: 'Ninguna publicación oficial de la DGI imprime la tasa que se aplica hoy, y la escala escrita en la ley ya no es esa. Para estimar el importe, usá el simulador que publica la DGI.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 53 del Título 14 del Texto Ordenado 2023 trae una escala progresiva en múltiplos del mínimo no imponible: del 0,70 por ciento en el primer tramo al 2,75 por ciento sobre el excedente de catorce veces el mínimo. El mismo artículo ordena reducir esas tasas:',
          },
          {
            type: 'list',
            items: [
              '**Los dos últimos tramos:** bajan un 0,25 por ciento anual desde 2008.',
              '**Tramos 2 a 7:** bajan un 0,20 por ciento anual desde 2011.',
              '**Todos los tramos:** bajan un 0,10 por ciento anual desde 2016.',
              '**Piso:** la reducción no puede determinar una tasa inferior al 0,10 por ciento.',
              '**Instructivo del ejercicio 2025:** no trae la tasa. Sí el mínimo no imponible, las cotizaciones al 31 de diciembre y el coeficiente de reajuste de los inmuebles rurales.',
              '**Para qué sirve la escala de la ley:** muestra que el impuesto es progresivo, por tramos del propio mínimo, y no una alícuota única sobre todo el patrimonio.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Por qué no publicamos un número',
            text: 'Podríamos aplicar la reducción año por año, pero sería una cuenta nuestra presentada como dato oficial, y eso no lo hacemos.',
          },
        ],
        table: {
          headers: [
            'Tramo (veces el mínimo no imponible)',
            'Tasa escrita en el art. 53 (antes de las reducciones anuales)',
          ],
          rows: [
            ['Hasta 1 vez', '0,70 %'],
            ['Más de 1 y hasta 2', '1,10 %'],
            ['Más de 2 y hasta 4', '1,40 %'],
            ['Más de 4 y hasta 6', '1,90 %'],
            ['Más de 6 y hasta 9', '2,00 %'],
            ['Más de 9 y hasta 14', '2,45 %'],
            ['El excedente', '2,75 %'],
          ],
        },
      },
      {
        heading: 'Cuándo se declara y cuándo se paga',
        body: 'Para el ejercicio 2025, la DGI publicó el 14 de mayo de 2026 para pagar el saldo y el 15 de mayo de 2026 para presentar la declaración jurada. El impuesto del año en curso se va anticipando con pagos a cuenta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pagos a cuenta del ejercicio 2026:** los dos primeros vencieron el 22 de setiembre y el 21 de octubre. El tercero vence el 22 de diciembre de 2026.',
              '**Anticipo único:** podés optar por pagar el 80 por ciento del impuesto del ejercicio anterior, también hasta el 22 de diciembre de 2026 (artículo 6 del Decreto 30/015).',
              '**Cómo se declara:** con el formulario 2104, en la aplicación Sigma de la DGI. No se puede confeccionar a mano.',
              '**Boleto de pago:** código 321 para personas físicas y 331 para la sobretasa.',
              '**Sobretasa:** sólo alcanza a los propietarios de inmuebles rurales explotados por terceros.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si vas a reducir un anticipo',
            text: 'Podés bajarlo hasta el impuesto estimado, pero presentando una declaración jurada provisoria dentro del plazo del anticipo. Sin ella, lo que no pagaste se considera pagado fuera de fecha.',
          },
        ],
        table: {
          headers: ['Vencimiento', 'Día'],
          rows: [
            ['Pago del saldo del ejercicio 2025', '14 de mayo de 2026'],
            ['Declaración jurada del ejercicio 2025', '15 de mayo de 2026'],
            ['Primer pago a cuenta del ejercicio 2026', '22 de setiembre de 2026'],
            ['Segundo pago a cuenta del ejercicio 2026', '21 de octubre de 2026'],
            [
              'Tercer pago a cuenta, y la opción del anticipo único del 80 %',
              '22 de diciembre de 2026',
            ],
          ],
        },
      },
    ],
    faqs: [
      {
        q: '¿Desde qué patrimonio se paga Impuesto al Patrimonio en Uruguay?',
        a: 'Según la DGI, son contribuyentes las personas físicas cuyo patrimonio fiscal al 31 de diciembre de 2025 supera $ 6.653.000 y los núcleos familiares cuando excede $ 13.306.000. Las sucesiones indivisas tienen el mismo umbral que la persona física mientras no esté ejecutoriado el auto de declaratoria de herederos. Son los montos del ejercicio 2025, los últimos publicados.',
      },
      {
        q: '¿Cuánto cuenta mi auto en el Impuesto al Patrimonio?',
        a: 'El instructivo de la DGI dice que los vehículos automotores, cualquiera sea el lugar de empadronamiento, se computan por el valor por el que debió pagarse la Patente de Rodados del año multiplicado por el factor 25, sin considerar bonificaciones ni sanciones de mora. No es el precio de venta ni el aforo: es la patente por veinticinco.',
      },
      {
        q: '¿La casa en la que vivo se descuenta?',
        a: 'Sí, a la mitad: al valor real del inmueble destinado a casa-habitación se le deduce el 50 %, con un máximo igual al mínimo no imponible que corresponda. Como ese tope existe, la deducción deja de crecer cuando el valor real llega al doble del mínimo. Se aplica a un solo inmueble y tiene que ser la vivienda que ocupás como residencia habitual; las sucesiones indivisas no pueden aplicarlo.',
      },
      {
        q: '¿Qué es el ajuar y por qué me sube el patrimonio?',
        a: 'Es un valor ficto que representa los muebles y enseres de la casa-habitación y se suma al activo en vez de declararse pieza por pieza. Se calcula sobre los bienes gravados y exentos computables a ese solo efecto, menos el pasivo admitido: 10 % hasta el doble del mínimo no imponible y 20 % sobre el excedente. Según la DGI incluye además obras de arte, colecciones, documentos y libros.',
      },
      {
        q: '¿El saldo de mi AFAP entra en el patrimonio?',
        a: 'No. La DGI lo contesta expresamente en sus preguntas frecuentes: los saldos acumulados en las cuentas de ahorro individual administradas por las AFAP no se computan en el activo del Impuesto al Patrimonio.',
      },
      {
        q: '¿Cuál es la tasa del Impuesto al Patrimonio de personas físicas?',
        a:
          'Acá no publicamos un porcentaje: la escala escrita en la ley no es la vigente y ninguna publicación oficial de la DGI imprime la escala efectiva. El importe se estima con el simulador de la DGI.\n' +
          '- Escala escrita: el artículo 53 del Título 14 fija una escala progresiva que va del 0,70 % al 2,75 % según múltiplos del mínimo no imponible.\n' +
          '- Reducción anual: el mismo artículo manda reducir esas tasas un 0,10 % anual desde 2016, con piso de 0,10 %.\n' +
          '- Escala efectiva: no figura ni siquiera en el instructivo del ejercicio.',
      },
      {
        q: '¿Conviene declarar como núcleo familiar?',
        a: 'Es una opción de los cónyuges que conviven al 31 de diciembre y se elige año a año: duplica el mínimo no imponible a $ 13.306.000, pero los hace responsables solidarios del impuesto. Si no optan, cada uno declara sus bienes propios más la mitad de los gananciales. Los bienes de los hijos menores no entran al núcleo: ellos declaran por separado a través de su representante legal.',
      },
      {
        q: '¿Cuándo se presenta la declaración jurada?',
        a: 'La DGI publicó el 15 de mayo de 2026 para la declaración jurada del ejercicio 2025 y el 14 de mayo para el pago del saldo. Los pagos a cuenta del ejercicio 2026 vencieron el 22 de setiembre y el 21 de octubre, y el tercero vence el 22 de diciembre de 2026, el mismo día que la opción del anticipo único del 80 % del artículo 6 del Decreto 30/015. Se declara con el formulario 2104 por la aplicación Sigma.',
      },
    ],
    related: [
      { label: 'El valor real de un padrón', to: '/valor-catastral-uruguay' },
      { label: 'Contribución inmobiliaria', to: '/contribucion-inmobiliaria-uruguay' },
      { label: 'Impuesto de primaria', to: '/impuesto-de-primaria-uruguay' },
      { label: 'Impuestos sobre inversiones', to: '/impuestos-inversiones-uruguay' },
    ],
    sources: [
      {
        label:
          'Contribuyentes del impuesto al patrimonio: persona física más de $ 6.653.000, núcleo familiar más de $ 13.306.000, sucesión indivisa más de $ 6.653.000 (publicada el 16/01/2026)',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/contribuyentes-del-impuesto-patrimonio-persona-fisica-nucleos-familiares',
        publisher: 'DGI',
      },
      {
        label:
          'Instructivo Impuesto al Patrimonio personas físicas 2025: mínimos no imponibles del Cuadro 1, factor 25 de los vehículos, 15 veces el arrendamiento anual, deducción del 50 % de la casa-habitación con tope del mínimo, ficto por ajuar del 10 % y 20 %, coeficiente 1,052894 de los inmuebles rurales y formulario 2104',
        url: 'https://www.gub.uy/direccion-general-impositiva/sites/direccion-general-impositiva/files/documentos/publicaciones/PATRIMONIO%20PF%202025.pdf',
        publisher: 'DGI',
      },
      {
        label:
          'Pagos y vencimientos: saldo 2025 el 14/05/2026, declaración jurada el 15/05/2026, pagos a cuenta 2026 el 22/09, el 21/10 y el 22/12, opción del 80 % del art. 6 del Dto. 30/015 el 22/12, códigos 321 y 331',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/pagos-vencimientos-del-impuesto-patrimonio-personas-fisicas-nucleos',
        publisher: 'DGI',
      },
      {
        label:
          'Preguntas frecuentes: los saldos de las AFAP no se computan, qué incluye el ajuar y sus porcentajes, el 50 % sobre la suma de dos padrones, y cómo se reducen los anticipos',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/preguntas-frecuentes-sobre-impuesto-patrimonio-personas-fisicas-nucleos',
        publisher: 'DGI',
      },
      {
        label:
          'Título 14 T.O. 2023, artículo 53: la escala del 0,70 % al 2,75 % y las reducciones anuales de 0,25 %, 0,20 % y 0,10 % con piso de 0,10 %',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/53_T14',
        publisher: 'IMPO',
      },
      {
        label: 'Simulador del Impuesto al Patrimonio 2025, que es quien aplica la tasa vigente',
        url: 'https://www.gub.uy/direccion-general-impositiva/politicas-y-gestion/simulador-del-impuesto-patrimonio-2025-0',
        publisher: 'DGI',
      },
    ],
  },
]
