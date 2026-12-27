// Guías de trámites personales minadas de Reddit: ciudadanía legal (hilos 1uitt4o y 1syqvbd),
// cédula para argentinos por la vía Mercosur (1ouwdt1 y la cola de demanda), casamiento civil y
// testigos (1vc0k8a, 1k5nfk5) y cuánto guardar comprobantes (1l479oh). La guía del certificado de
// antecedentes judiciales se sacó antes de publicar: otra sesión publicó el mismo día la página
// /certificado-de-antecedentes-judiciales-uruguay (4dbf17e3) y las dos competían por la consulta. Todo verificado el 2026-09-13 contra IMPO (Constitución
// arts. 74 a 81; leyes 16.021, 18.250, 19.254, 18.091 y 19.791; Código Civil arts. 91, 112, 1216,
// 1222, 1462 y 1938; Código Tributario art. 38; decretos 501/978, 208/013 y 17/020; Manual de
// Ciudadanía de la Corte Electoral; tarifas del Diario Oficial), fichas de gub.uy y BPS. No
// publica plazo de prescripción para UTE, OSE ni Antel: no hay norma abierta.
import type { Guide } from './guides'

export const tramitesGuides: readonly Guide[] = [
  {
    slug: 'ciudadania-legal-uruguaya',
    title: 'Ciudadanía legal: 3 años con familia, 5 sin',
    description:
      'Se pide en la Corte Electoral con 3 años de residencia habitual si tenés familia constituida y 5 si no. Es gratis, y casarte con un uruguayo no te la da.',
    tag: 'CIUDADANÍA',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Ciudadanía natural, legal o nacionalidad? No son lo mismo',
        body: 'Son tres categorías distintas y cada una tiene su propio camino. Conviene saber cuál es la tuya antes de juntar papeles.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Ciudadanía natural:** la tienen los nacidos en el territorio (art. 74 de la Constitución).',
              '**Hijos nacidos afuera:** los de padre o madre orientales también son ciudadanos naturales, "por el hecho de avecinarse en el país e inscribirse en el Registro Cívico" (art. 74).',
              '**Nietos nacidos afuera:** son ciudadanos naturales, según la Ley 16.021.',
              '**Nacionalidad:** la define la Ley 16.021. Son nacionales los nacidos en el territorio y sus hijos, nazcan donde nazcan.',
              '**Ciudadanía legal:** es para extranjeros que se radican acá (art. 75). No figura en la lista de la Ley 16.021.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La ciudadanía legal se pierde',
            text: 'Según el artículo 81 de la Constitución, la nacionalidad no se pierde ni aun naturalizándose en otro país. En cambio, "la ciudadanía legal se pierde por cualquier otra forma de naturalización ulterior".',
          },
        ],
      },
      {
        heading: 'Si tu padre o tu madre nació en Uruguay, este no es tu trámite',
        body: 'Si naciste afuera y tu padre o tu madre nació en Uruguay, no necesitás la ciudadanía legal ni el camino de la residencia: ya tenés la nacionalidad (art. 2, Ley 16.021). Sos ciudadano natural al avecinarte en el país e inscribirte en el Registro Cívico (art. 74, Constitución).',
        blocks: [
          {
            type: 'text',
            text: 'Es la confusión más frecuente, por ejemplo en nacidos en Brasil o en Argentina con padre uruguayo. La Corte Electoral tiene que constatar como mínimo dos actos de avecinamiento (art. 5 de la Ley 16.021). Entre otros, cuentan:',
          },
          {
            type: 'list',
            items: [
              'Permanecer más de tres meses.',
              'Alquilar o comprar una vivienda para habitarla.',
              'Tomar un empleo.',
              'Cursar al menos dos meses en un centro de estudios.',
            ],
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Sacá la cédula',
                text: 'Va primero, porque te la piden para el certificado.',
              },
              {
                title: 'Juntá las partidas',
                text: 'La tuya, inscripta en el Registro de Estado Civil o la de tu país apostillada o visada, y la de tu padre o madre uruguayo.',
              },
              {
                title: 'Probá el avecinamiento',
                text: 'Con un documento de los tres meses anteriores.',
              },
              {
                title: 'Pedí el certificado de avecinamiento',
                text: 'Lo da la Corte Electoral. Los requisitos están en su Manual de Ciudadanía.',
              },
              {
                title: 'Inscribite en el Registro Cívico',
                text: 'Hacelo con ese certificado, que vale sólo para el período inscripcional en que se tramita.',
              },
            ],
          },
        ],
        links: [
          {
            label: 'Cuánto sale la cédula de identidad',
            to: '/cuanto-sale-la-cedula-de-identidad-uruguaya',
          },
          { label: 'Cuánto sale el pasaporte uruguayo', to: '/cuanto-sale-el-pasaporte-uruguayo' },
        ],
      },
      {
        heading: 'Tres años con familia, cinco sin ella: qué pide el artículo 75',
        body: 'El artículo 75 pide tres años de residencia habitual si tenés familia constituida en la República y cinco si no la tenés. También exige buena conducta y capital, propiedad o una actividad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Conducta:** el artículo habla de extranjeros "de buena conducta".',
              '**Capital o actividad:** tener "algún capital en giro o propiedad en el país" o profesar "alguna ciencia, arte o industria".',
              '**Edad:** acreditar que tenés 18 años, según la ficha de la Corte Electoral.',
              '**Idioma:** la ficha pide comprender y expresarte en español ("de no ser así no se dará curso al trámite").',
              '**Gracia especial:** es una tercera vía, excepcional. La da la Asamblea General por servicios notables o méritos relevantes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Ojo con los viajes largos',
            text: '"Las salidas del país no pueden superar los 6 meses seguidos", dice la ficha. Si las superan, el plazo de tres o cinco años "comenzará de cero" desde que volvés a entrar a Uruguay.',
          },
        ],
      },
      {
        heading: 'Casarte con un uruguayo no te hace uruguayo',
        body: 'Uruguay no da la ciudadanía por matrimonio. Casarte con un uruguayo te abre la residencia y puede bajar el plazo de cinco a tres años si acreditás familia constituida: cónyuge, concubino declarado judicialmente, hijos, padres o hermanos a tu cargo que residan en el país.',
        blocks: [
          {
            type: 'text',
            text: 'Una unión concubinaria reconocida tiene esos mismos dos efectos. Lo que baja por familia constituida es el plazo de residencia habitual del artículo 75, y la libreta sola no alcanza. El Manual de Ciudadanía de la Corte Electoral pide probar:',
          },
          {
            type: 'list',
            items: [
              '**El parentesco:** tiene familia constituida "quien tenga en la República cónyuge, concubino declarado judicialmente, hijos, padres o hermanos a su cargo". No pide que el cónyuge sea uruguayo.',
              '**La residencia:** que esos familiares residan en el país.',
              '**La dependencia:** "el hecho de encontrarse estos a cargo del solicitante".',
            ],
          },
          { type: 'text', text: 'La residencia es un trámite aparte del plazo:' },
          {
            type: 'list',
            items: [
              '**Residencia permanente:** acá el familiar sí debe ser uruguayo. La Ley 18.250 (art. 33) la da a "los cónyuges, concubinos, padres y hermanos de uruguayos bastando que acrediten dicho vínculo".',
              '**Paso obligatorio:** la ficha de la carta pide el certificado de residencia de Migración.',
              '**Mínimo de tres años:** casarte no baja la residencia habitual por debajo de ese plazo.',
            ],
          },
        ],
        links: [
          { label: 'Residencia legal en Uruguay', to: '/mudarme-a-uruguay-residencia' },
          { label: 'Casarse por civil en Uruguay', to: '/guias/casarse-por-civil-uruguay' },
        ],
      },
      {
        heading: 'Qué se presenta y quiénes pueden ser tus testigos',
        body: 'La ficha de la Corte Electoral pide probar nacionalidad, edad, ingreso, residencia y medios de vida. Los testigos no van el primer día: se les fija una audiencia después.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Nacionalidad y edad:** pasaporte o partida de nacimiento, inscripta en el Libro de Extranjeros del Registro Civil o del país de origen apostillada o visada.',
              '**Ingreso y residencia:** certificados de residencia y de movimientos migratorios, que expide la Dirección Nacional de Migración.',
              '**Medios de vida:** por los tres o cinco años, con constancias del BPS (como historia laboral, certificado de jubilación o constancia de empresa unipersonal) o certificados de cajas profesionales.',
              '**Con constancias propias:** estudiantes, religiosos y deportistas, para acreditar los medios de vida.',
              '**Antecedentes judiciales:** el certificado no lo pedís vos. Lo recaba directamente la Sección Ciudadanía Legal.',
            ],
          },
          { type: 'text', text: 'Los testigos:' },
          {
            type: 'list',
            items: [
              '**Cada testigo debe:** ser mayor de 25 años, presentar credencial cívica y conocerte hace tres o cinco años, según tu caso.',
              '**No pueden ser testigos:** familiares, empleados o empleadores, militares, policías en actividad ni funcionarios electorales.',
            ],
          },
        ],
        table: {
          headers: ['Qué hay que probar', 'Con qué', 'Quién lo expide'],
          rows: [
            [
              'Nacionalidad y edad',
              'Partida de nacimiento o pasaporte',
              'Registro Civil, o el país de origen con apostilla o visado',
            ],
            [
              'Ingreso y residencia habitual',
              'Certificado de residencia y de movimientos migratorios',
              'Dirección Nacional de Migración',
            ],
            [
              'Medios de vida por 3 o 5 años',
              'Historia laboral, jubilación o constancia de empresa unipersonal',
              'BPS o la caja profesional que corresponda',
            ],
            [
              'Buena conducta',
              'Certificado de antecedentes judiciales',
              'Lo recaba la propia Corte Electoral',
            ],
          ],
        },
      },
      {
        heading: 'Dónde se hace, cuánto cuesta y cuánto demora',
        body: 'Se hace en la Corte Electoral, en Montevideo o en la oficina de tu departamento. No tiene costo, según la ficha actualizada el 27 de mayo de 2026, que no publica cuánto demora la resolución.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Montevideo:** Sección Ciudadanía Legal, Ituzaingó 1467, planta baja, de lunes a viernes de 10:00 a 14:30. Se agenda por la web.',
              '**Cupos web:** "Los cupos de la agenda web se liberan todos los lunes hábiles alrededor de la hora 10:00 am".',
              '**Interior:** Oficinas Electorales Departamentales, casi todas sin agenda previa.',
              '**Canelones:** sólo atiende la oficina de la ciudad de Canelones, no las de Pando, Las Piedras o Ciudad de la Costa.',
              '**Lo que sí pagás:** los papeles que juntes por tu lado, como apostillas o traducciones.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Sin plazo publicado',
            text: 'No vamos a inventar una demora. El estado del expediente se consulta en la oficina electoral de tu departamento.',
          },
        ],
      },
      {
        heading: 'Después de la carta: tres años para votar y lo que la puede hacer caer',
        body: 'Los derechos de la ciudadanía legal se ejercen recién tres años después de otorgada la carta, según el artículo 75. La ficha del trámite indica que a los tres años presentás la carta para obtener la credencial cívica.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Votar sin ciudadanía:** el artículo 78 lo permite a extranjeros de buena conducta, con familia constituida, con capital, propiedad o profesión en el país y quince años de residencia habitual.',
              '**Pasaporte:** desde el 23 de abril de 2025 el uruguayo rotula el campo como "Nacionalidad/Ciudadanía" y usa el código URY también para los ciudadanos legales. Ayuda en los viajes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Se puede suspender o perder',
            text: 'Se pierde si después te naturalizás en otro país (art. 81). Se puede suspender si dejás de tener la buena conducta que exigió el 75, una causal que el artículo 80 prevé sólo para ciudadanos legales.',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Definí si tu vía es natural o legal',
        text: 'Si tu padre o tu madre nació en Uruguay, tu camino es el certificado de avecinamiento y la ciudadanía natural, no la carta de ciudadanía legal.',
      },
      {
        name: 'Regularizá la residencia ante Migración',
        text: 'La Corte Electoral pide los certificados de residencia y de movimientos migratorios para probar los tres o cinco años.',
      },
      {
        name: 'Cuidá las salidas del país',
        text: 'Ninguna salida puede superar los seis meses seguidos; si la supera, el plazo de residencia vuelve a cero desde tu reingreso.',
      },
      {
        name: 'Juntá la prueba de medios de vida',
        text: 'Pedí al BPS la historia laboral o la constancia que corresponda a tu actividad, que cubra los tres o cinco años que invocás.',
      },
      {
        name: 'Agendá en la Corte Electoral',
        text: 'En Montevideo los cupos web se liberan los lunes hábiles cerca de las 10:00; en el interior, casi todas las oficinas atienden sin agenda.',
      },
      {
        name: 'Presentá los testigos y esperá la carta',
        text: 'Los testigos van a una audiencia posterior con su credencial cívica; a los tres años de otorgada la carta tramitás tu credencial.',
      },
    ],
    faqs: [
      {
        q: '¿Cómo puedo convertirme en uruguayo?',
        a: 'Depende de tu origen. Si tu padre o tu madre nació en Uruguay, ya tenés la nacionalidad (Ley 16.021, art. 2) y te hacés ciudadano natural al avecinarte e inscribirte en el Registro Cívico. Si no, el camino es la ciudadanía legal del artículo 75 de la Constitución: residencia habitual de tres años con familia constituida o cinco sin ella, buena conducta y medios de vida, tramitada en la Corte Electoral.',
      },
      {
        q: 'Si me caso con un uruguayo, ¿me dan la ciudadanía?',
        a: 'No. Uruguay no otorga la ciudadanía por matrimonio. El casamiento puede servir para acreditar familia constituida, que baja el plazo de residencia habitual de cinco a tres años (art. 75 de la Constitución), si tu cónyuge reside en el país y está a tu cargo, como pide el Manual de Ciudadanía de la Corte Electoral. Además le da al cónyuge extranjero la categoría de residente permanente (art. 33 de la Ley 18.250).',
      },
      {
        q: '¿Cuánto sale la carta de ciudadanía?',
        a: 'Nada: la ficha del trámite en gub.uy dice que no tiene costo, en su versión actualizada el 27 de mayo de 2026. Pagás, en todo caso, los documentos que tengas que conseguir por tu cuenta, como apostillas, traducciones o certificados.',
      },
      {
        q: '¿La ciudadanía legal me da la nacionalidad uruguaya?',
        a: 'No según el texto vigente: la Ley 16.021 reconoce la nacionalidad a los nacidos en el territorio y a sus hijos, y la ciudadanía legal no está en esa lista. La diferencia se nota en el artículo 81 de la Constitución: la nacionalidad no se pierde al naturalizarse en otro país, pero la ciudadanía legal sí.',
      },
      {
        q: '¿Cuánto tiempo puedo estar fuera del país mientras junto los años?',
        a: 'La Corte Electoral admite salidas de hasta seis meses seguidos. Si una salida supera ese lapso, el plazo de tres o cinco años comienza de cero cuando volvés a entrar a Uruguay.',
      },
      {
        q: '¿Cuándo puedo votar?',
        a: 'Tres años después de otorgada la carta, cuando la presentás para obtener la credencial cívica (art. 75). Sin ciudadanía, el artículo 78 permite votar a extranjeros con quince años de residencia habitual que cumplan las demás condiciones que fija.',
      },
      {
        q: '¿Cuánto demora el trámite de ciudadanía legal?',
        a: 'La ficha oficial de la Corte Electoral no publica un plazo de resolución. Lo que sí está escrito son los plazos que lo rodean: tres o cinco años de residencia habitual antes de pedirla, y tres años después de la carta para ejercer los derechos.',
      },
    ],
    related: [
      { label: 'Residencia legal en Uruguay', to: '/mudarme-a-uruguay-residencia' },
      { label: 'Cédula uruguaya siendo argentino', to: '/guias/cedula-uruguaya-para-argentinos' },
      { label: 'Casarse por civil en Uruguay', to: '/guias/casarse-por-civil-uruguay' },
      { label: 'Cuánto sale el pasaporte uruguayo', to: '/cuanto-sale-el-pasaporte-uruguayo' },
    ],
    sources: [
      {
        label:
          'Constitución, arts. 74, 75, 78, 80 y 81 — ciudadanía natural de los hijos de orientales que se avecinan; ciudadanía legal con "tres años de residencia habitual" si hay familia constituida y "cinco años" si no; derechos que no se ejercen hasta tres años después de la carta; voto de extranjeros con quince años de residencia; suspensión por falta superviniente de buena conducta; y "La ciudadanía legal se pierde por cualquier otra forma de naturalización ulterior"',
        url: 'https://www.impo.com.uy/bases/constitucion/1967-1967',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.021, arts. 1 a 5 (texto vigente) — son nacionales los nacidos en el territorio y sus hijos "sea cual fuere el lugar de su nacimiento"; los nietos nacidos afuera son ciudadanos naturales (redacción de la Ley 19.362); qué actos cuentan como avecinamiento, entre ellos la permanencia superior a tres meses; y la Corte Electoral debe constatar "como mínimo, dos" de ellos',
        url: 'https://www.impo.com.uy/bases/leyes/16021-1989',
        publisher: 'IMPO',
      },
      {
        label:
          'Carta de ciudadanía (ciudadanía legal uruguaya) — requisitos, testigos mayores de 25 años, "Las salidas del país no pueden superar los 6 meses seguidos", cupos web los lunes hábiles, oficinas y "No tiene costo"; actualizada el 27/05/2026',
        url: 'https://www.gub.uy/tramites/carta-ciudadania-ciudadania-legal-uruguaya',
        publisher: 'Corte Electoral / gub.uy',
      },
      {
        label:
          'Ley 18.250, art. 33 (texto vigente) — son residentes permanentes "los cónyuges, concubinos, padres y hermanos de uruguayos bastando que acrediten dicho vínculo"',
        url: 'https://www.impo.com.uy/bases/leyes/18250-2008/33',
        publisher: 'IMPO',
      },
      {
        label:
          'Manual de Ciudadanía (Circular 11.376 de 2022) — el certificado de avecinamiento de hijos y nietos de orientales, "válido exclusivamente en el período inscripcional en el cual se tramitó", y sus documentos; tiene familia constituida "quien tenga en la República cónyuge, concubino declarado judicialmente, hijos, padres o hermanos a su cargo", con prueba de "el hecho de encontrarse estos a cargo del solicitante"',
        url: 'https://www.impo.com.uy/bases/circulares-corte-electoral/11376-2022?verOriginal=1',
        publisher: 'Corte Electoral / IMPO',
      },
      {
        label:
          'Ministerio del Interior — desde el 23 de abril de 2025 el pasaporte rotula "Nacionalidad/Ciudadanía" y usa el código URY tanto para ciudadanos naturales como legales',
        url: 'https://www.gub.uy/ministerio-interior/comunicacion/noticias/uruguay-actualiza-introduce-cambios-pasaporte-para-mejorar-movilidad',
        publisher: 'Ministerio del Interior',
      },
    ],
  },
  {
    slug: 'cedula-uruguaya-para-argentinos',
    title: 'Cédula para argentinos: residencia Mercosur',
    description:
      'No hay cédula para argentinos: hay residencia permanente Mercosur, que se acredita con la nacionalidad. La cédula sale antes: certificado en trámite.',
    tag: 'MERCOSUR',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'No existe una cédula para argentinos: existe la residencia Mercosur',
        body: 'No hay un trámite de cédula para argentinos: la cédula sale de un trámite migratorio, la residencia Mercosur. Tiene pocos requisitos: acreditar la nacionalidad y cumplir una base documental corta.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 33 de la Ley 18.250 da la categoría de residentes permanentes a "los nacionales de los Estados Partes del Mercosur y Estados Asociados que acrediten dicha nacionalidad".',
          },
          {
            type: 'list',
            items: [
              '**Qué no te piden:** la ficha de Migración no exige demostrar contrato de trabajo ni medios de vida.',
              '**Países que entran, según la ficha:** Argentina, Brasil, Chile, Bolivia, Paraguay, Perú, Ecuador, Colombia, Venezuela, Surinam y Guyana.',
              '**Origen de la norma:** el artículo tiene esa forma desde la Ley 19.254 de 2014. Su texto vigente es el que le dio la Ley 20.075 en 2022.',
              '**Otros casos:** esta guía cubre sólo este camino y su cédula. Si no sos del Mercosur o querés comparar, mirá la página de residencia legal del sitio, que tiene todas las residencias.',
            ],
          },
        ],
        links: [
          {
            label: 'Residencia legal en Uruguay: todas las vías',
            to: '/mudarme-a-uruguay-residencia',
          },
        ],
      },
      {
        heading: 'Qué papeles pide Migración',
        body: 'Foto carné, documento de identidad, certificado de antecedentes penales y certificado de vacunas. Todo en original y vigente.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Antecedentes penales:** "a nivel nacional del país de donde residió los últimos 5 años (por más de 6 meses)".',
              '**Vacunas:** certificado vigente según el Decreto 136/2018.',
              '**Menores:** se suman la partida de nacimiento y la autorización expresa de quienes ejercen la patria potestad.',
              '**Documentos extranjeros:** van apostillados o legalizados, salvo los de Brasil, y traducidos por traductor público uruguayo cuando corresponda.',
              '**Documentos electrónicos:** si se pueden verificar, no necesitan apostilla.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si ya vivís en Uruguay',
            text: 'Si pasaste acá los últimos cinco años, confirmá con Migración qué certificado de antecedentes te corresponde antes de la audiencia. La documentación faltante se recibe en una única instancia.',
          },
          {
            type: 'text',
            text: 'Fuente: ficha de la Residencia Legal Permanente Mercosur, actualizada el 12 de marzo de 2026.',
          },
        ],
      },
      {
        heading: 'Cuánto cuesta en 2026',
        body: 'Según la ficha de Migración actualizada el 12 de marzo de 2026, la residencia permanente Mercosur cuesta 557,30 UI y se reajusta cada semestre. Aparte pagás el certificado migratorio, 55,70 UI, y la cédula por primera vez, $ 456 desde el 1 de julio de 2026.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Certificado migratorio:** te lo pide la Dirección Nacional de Identificación Civil.',
              '**Permiso de reingreso:** 225,60 UI por cada uno, si salís del país mientras el trámite sigue abierto.',
              '**Exentos de la residencia:** los nacionales de Paraguay y Brasil, por reciprocidad. Los argentinos no.',
              '**Importe en pesos:** el arancel de la residencia está en Unidades Indexadas (UI), así que cambia con la UI.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No faltes a la audiencia',
            text: 'Si no comparecés en el horario agendado, perdés lo que pagaste. Este costo no figura en ninguna tabla.',
          },
        ],
        table: {
          headers: ['Concepto', 'Importe', 'Vigencia'],
          rows: [
            [
              'Residencia permanente Mercosur',
              '557,30 UI (Brasil y Paraguay exentos)',
              'Ficha de Migración del 12/03/2026',
            ],
            [
              'Certificado migratorio para la DNIC',
              '55,70 UI',
              'Ficha de Migración del 12/03/2026',
            ],
            [
              'Permiso de reingreso durante el trámite',
              '225,60 UI por cada salida',
              'Ficha de Migración del 12/03/2026',
            ],
            ['Cédula de identidad por primera vez', '$ 456', 'Desde el 01/07/2026'],
          ],
        },
        links: [
          { label: 'Conversor de unidad indexada', to: '/herramientas/conversor-unidad-indexada' },
          { label: 'Cuánto sale la cédula', to: '/cuanto-sale-la-cedula-de-identidad-uruguaya' },
        ],
      },
      {
        heading: 'La cédula no espera a que salga la residencia',
        body: 'No hace falta esperar la resolución: si naciste en el exterior, sacás la primera cédula (provisoria) con el certificado de residencia en trámite de Migración y tu partida de nacimiento inscripta en el Registro Civil. Si no está inscripta, hay una alternativa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Nombre del trámite:** Documento Nacional de Identidad por primera vez para personas nacidas en el exterior.',
              '**Partida inscripta:** te piden el testimonio, y la inscripción va en la sección extranjeros.',
              '**Si todavía no está inscripta:** la ficha admite un documento provisorio con el certificado de residencia y la partida traducida y apostillada, o un certificado consular.',
              '**Retiro:** los mayores de 10 años la retiran a partir de 5 días hábiles, con un máximo de 90 días.',
            ],
          },
          {
            type: 'text',
            text: 'La cédula que sacás con la residencia en trámite es provisoria por norma: el artículo 15 del Decreto 501/978 dice que al extranjero con el trámite de Migración sin terminar se le expide "con carácter de provisoria".',
          },
          {
            type: 'text',
            text: 'El Decreto 208/013 fijó la vigencia inicial de esa cédula provisoria en dos años, "pudiendo renovarse hasta en dos oportunidades, por el plazo de un año cada una".',
          },
        ],
      },
      {
        heading: '¿Cuánto tarda Migración en resolver?',
        body: 'La ficha del trámite no publica un plazo. La ley sí: el Ministerio del Interior tiene hasta noventa días hábiles para expedirse.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué dice la ficha:** sólo que la Dirección Nacional de Migración analizará la solicitud y la documentación enviada.',
              '**Qué dice la ley:** "El Ministerio del Interior deberá expedirse sobre el otorgamiento de la residencia solicitada en un plazo no mayor a noventa días hábiles".',
              '**Dónde está:** artículo 33 de la Ley 18.250, texto vigente. Te sirve para medir un expediente que se estira.',
            ],
          },
          {
            type: 'text',
            text: 'La cédula provisoria dura dos años y se puede renovar dos veces más. El Decreto 208/013 explica en sus considerandos que amplió el plazo porque el anterior no alcanzaba para obtener la residencia permanente.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No dejes papeles pendientes',
            text: 'Según la ficha de Migración, la cédula de residente en trámite no se renueva si no cumpliste con la totalidad de los requisitos.',
          },
        ],
      },
      {
        heading: 'Viví años sin regularizar: ¿me pueden expulsar?',
        body: 'Quedarte con el plazo de permanencia vencido es causal de expulsión, pero antes la Dirección Nacional de Migración está obligada a intimarte a regularizar tu situación.',
        blocks: [
          {
            type: 'list',
            items: [
              '**La causal:** literal C del artículo 51 de la Ley 18.250.',
              '**Plazo de la intimación:** "en un plazo perentorio de sesenta días corridos", según el artículo 52, con la redacción de la Ley 20.212.',
              '**Qué se atiende:** las circunstancias del caso, como el parentesco con un nacional y tus condiciones personales y sociales.',
              '**Justicia y salud:** el artículo 9 aclara que la irregularidad migratoria no te impide acceder a la justicia ni a los establecimientos de salud.',
            ],
          },
          {
            type: 'text',
            text: 'Para un argentino, la categoría de residente permanente sale de la nacionalidad, no de cuánto tiempo estuvo en regla. Cuanto antes empieces, antes tenés cédula.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Recargos por el tiempo irregular',
            text: 'La ficha de la residencia Mercosur no los menciona.',
          },
        ],
        links: [
          {
            label: 'Ciudadanía legal: requisitos y plazos',
            to: '/guias/ciudadania-legal-uruguaya',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Juntá la base documental',
        text: 'Documento vigente, foto carné, antecedentes penales del país donde viviste los últimos cinco años (por más de seis meses) y vacunas al día.',
      },
      {
        name: 'Iniciá el trámite en línea',
        text: 'Entrá con usuario gub.uy, completá el formulario, adjuntá los documentos en PDF y pagá por transferencia o red de cobranza.',
      },
      {
        name: 'Esperá el correo y agendá',
        text: 'Migración responde por mail con la aceptación o las observaciones; después agendás la audiencia presencial.',
      },
      {
        name: 'Presentate con los originales',
        text: 'En Mercedes 1004 (Montevideo) o en la oficina de Migración del interior que corresponda, con una tolerancia máxima de diez minutos.',
      },
      {
        name: 'Sacá la cédula en la DNIC',
        text: 'Con el certificado de residencia en trámite y tu partida inscripta en la sección extranjeros del Registro Civil, agendá el documento.',
      },
      {
        name: 'Completá antes de renovar',
        text: 'La cédula provisoria dura dos años y se renueva hasta dos veces por un año, pero no se renueva si quedaron requisitos sin cumplir.',
      },
    ],
    faqs: [
      {
        q: '¿Cómo saco la cédula uruguaya siendo argentino?',
        a: 'Primero iniciás la residencia permanente Mercosur ante la Dirección Nacional de Migración, que para los argentinos se basa en acreditar la nacionalidad (art. 33 de la Ley 18.250). Con el certificado de residencia en trámite y tu partida inscripta en el Registro Civil, sacás la cédula en la Dirección Nacional de Identificación Civil.',
      },
      {
        q: '¿Tengo que esperar a que me aprueben la residencia para tener cédula?',
        a: 'No. La ficha del Documento Nacional de Identidad para nacidos en el exterior acepta el certificado de residencia en trámite de Migración. La cédula sale como provisoria (art. 15 del Decreto 501/978) y dura dos años, renovable dos veces por un año (Decreto 208/013).',
      },
      {
        q: '¿Cuánto sale la residencia Mercosur para un argentino en 2026?',
        a: '557,30 UI según la ficha de Migración actualizada el 12 de marzo de 2026, más 55,70 UI del certificado migratorio para la cédula. Brasil y Paraguay están exentos; Argentina no. La cédula por primera vez cuesta $ 456 desde el 1 de julio de 2026.',
      },
      {
        q: 'Hace cinco años que vivo en Uruguay sin papeles, ¿me pueden deportar?',
        a: 'Quedarse con el plazo de permanencia vencido es causal de expulsión (art. 51 de la Ley 18.250), pero el artículo 52 obliga a Migración a intimarte primero a regularizar en sesenta días corridos, atendiendo a tus circunstancias. Como la ley te da la categoría de residente permanente por tu nacionalidad, el paso es iniciar el trámite.',
      },
      {
        q: '¿Cuánto tarda Migración en darme la residencia?',
        a: 'La ficha no publica un plazo. El artículo 33 de la Ley 18.250 obliga al Ministerio del Interior a expedirse "en un plazo no mayor a noventa días hábiles".',
      },
      {
        q: '¿Tengo que demostrar ingresos o un trabajo?',
        a: 'La ficha de la residencia permanente Mercosur no lo pide. Pide foto carné, documento vigente, antecedentes penales del país donde residiste los últimos cinco años (por más de seis meses) y certificado de vacunas vigente.',
      },
    ],
    related: [
      { label: 'Residencia legal en Uruguay', to: '/mudarme-a-uruguay-residencia' },
      { label: 'Cuánto sale la cédula', to: '/cuanto-sale-la-cedula-de-identidad-uruguaya' },
      { label: 'Ciudadanía legal uruguaya', to: '/guias/ciudadania-legal-uruguaya' },
      {
        label: 'Certificado de antecedentes judiciales',
        to: '/certificado-de-antecedentes-judiciales-uruguay',
      },
    ],
    sources: [
      {
        label:
          'Ley 18.250 (texto vigente) — art. 33: son residentes permanentes "los nacionales de los Estados Partes del Mercosur y Estados Asociados que acrediten dicha nacionalidad" y el Ministerio debe expedirse "en un plazo no mayor a noventa días hábiles"; art. 51 lit. C: permanecer vencido el plazo es causal de expulsión; art. 52: intimación previa a regularizar "en un plazo perentorio de sesenta días corridos"; art. 9: la irregularidad no impide el acceso a la justicia ni a la salud',
        url: 'https://www.impo.com.uy/bases/leyes/18250-2008',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.254 (2014) — modificó los artículos 27 y 33 de la Ley 18.250 sobre la residencia permanente de familiares de uruguayos y de nacionales del Mercosur y Estados Asociados',
        url: 'https://www.impo.com.uy/bases/leyes/19254-2014',
        publisher: 'IMPO',
      },
      {
        label:
          'Residencia Legal Permanente Mercosur — requisitos, 557,30 UI (Paraguay y Brasil exentos), 55,70 UI de certificado migratorio para la DNIC, 225,60 UI por permiso de reingreso, y "No se procederá a la renovación de la Cédula de identidad como residente en trámite, si no se ha cumplido con la totalidad de los requisitos"; actualizada el 12/03/2026',
        url: 'https://www.gub.uy/tramites/residencia-legal-permanente-mercosur',
        publisher: 'Dirección Nacional de Migración / gub.uy',
      },
      {
        label:
          'Documento Nacional de Identidad, primera vez, nacidos en el exterior con residencia en trámite — certificado de residencia de Migración, partida inscripta en la sección extranjeros, "456" pesos desde el 01/07/2026, retiro desde 5 días hábiles y con un máximo de 90 días',
        url: 'https://www.gub.uy/tramites/documento-nacional-identidad-primera-vez-personas-nacidas-exterior-residencia-tramite-legal-definitiva-definitiva-mercosur',
        publisher: 'DNIC / gub.uy',
      },
      {
        label:
          'Decreto 501/978, art. 15 — al extranjero que no terminó el trámite ante Migración la cédula "se le expedirá con carácter de provisoria"',
        url: 'https://www.impo.com.uy/bases/decretos/501-1978/15',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 208/013, art. 1 — la cédula provisoria dura "dos años, pudiendo renovarse hasta en dos oportunidades, por el plazo de un año cada una"',
        url: 'https://www.impo.com.uy/bases/decretos/208-2013',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'casarse-por-civil-uruguay',
    title: 'Casarse por civil: trámite, testigos, costo',
    description:
      'Casarse por civil cuesta $1.149 en la oficina y $35.130 a domicilio (mayo 2026): dos etapas, cuatro testigos mayores de 18 y edictos en el Diario Oficial.',
    tag: 'REGISTRO CIVIL',
    updatedAt: '2026-10-25',
    sections: [
      {
        heading: 'Dónde se reserva: un trámite en dos etapas',
        body: 'Se reserva en el Registro de Estado Civil y lleva dos visitas: una para comenzar el expediente y otra para fijar la fecha. En Montevideo empezás por internet; en el interior vas directo al Registro Civil.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Comenzar el expediente',
                text: 'Van la pareja y los cuatro testigos. En ese momento sólo se pagan los edictos que se publican en el Diario Oficial.',
              },
              {
                title: 'Fijar la ceremonia',
                text: 'Se agenda otra visita "como mínimo después de los 8 días hábiles contados desde la primera publicación del Edicto". Se paga el resto y se fija la fecha ante el Oficial del Registro, que celebra el casamiento.',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**Montevideo:** agenda en Sarandí 428 y oficina asignada según la inicial del primer apellido.',
              '**Interior:** Registro Civil del municipio o, en las localidades sin municipio, el de la capital departamental.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No empieces un año antes',
            text: 'La inscripción se hace "como máximo dentro de los tres (3) meses previos a la fecha de celebrar el matrimonio".',
          },
        ],
      },
      {
        heading: 'Los testigos: cuántos, quiénes y qué les preguntan',
        body: 'Son cuatro, mayores de 18 años, y pueden ser "parientes o amigos". Declaran el domicilio de los contrayentes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué llevan:** cada uno, su documento de identidad.',
              '**Cuándo van:** a la primera etapa y el día de la ceremonia.',
              '**Si uno falla el día del casamiento:** "puede ser otro el testigo compareciente que se registrará en el mismo acto", sin reiniciar el trámite.',
              '**Si querés más de cuatro:** cada adicional cuesta $ 1.436 según la ficha de mayo de 2026, sin importar dónde se celebre el matrimonio.',
            ],
          },
          {
            type: 'text',
            text: 'La ficha dice: "El domicilio de los contrayentes, sean éstos uruguayos o extranjeros, se probará mediante la declaración de los testigos propuestos".',
          },
          {
            type: 'text',
            text: 'Es todo lo que la ficha les atribuye. No hay nada que estudiar antes, más allá de conocer los datos que van a declarar.',
          },
        ],
      },
      {
        heading: '¿Y si no tenés a quién llevar de testigo?',
        body: 'La ficha no prevé un casamiento civil sin testigos: los cuatro son requisito de la primera etapa y del acto. Sí da flexibilidad sobre quiénes pueden ser.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No tienen que ser familiares:** pueden ser "parientes o amigos". La ficha sólo les exige la edad y el documento de identidad.',
              '**No tienen que ser siempre los mismos:** el que no puede ir a la ceremonia se sustituye en el mismo acto.',
              '**A quién elegir:** conviene que conozcan de verdad el domicilio de los contrayentes, porque es lo que declaran, y puedan declararlo sin dudar.',
            ],
          },
          {
            type: 'text',
            text: 'Si la pareja viene de afuera y no conoce a nadie en Uruguay, conseguir los cuatro testigos es lo primero que hay que resolver, antes de agendar la primera etapa.',
          },
        ],
      },
      {
        heading: 'Cuánto cuesta: oficina, domicilio y edictos',
        body: 'Cuesta $ 1.149 en la oficina o $ 35.130 a domicilio, más de treinta veces lo que sale en la oficina. Los edictos en el Diario Oficial se pagan aparte.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En la oficina:** $ 670 de expediente y certificado y $ 479 de libreta matrimonial.',
              '**A domicilio:** el precio incluye expediente, certificado y libreta.',
              '**Testigos extra:** $ 1.436 por cada uno por encima de los cuatro.',
              '**Copia del expediente matrimonial:** $ 153.',
            ],
          },
          {
            type: 'text',
            text: 'Estos costos son de la ficha del Registro Civil, actualizada el 29 de mayo de 2026.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'La ficha no cifra los edictos',
            text: 'Se pagan en la primera etapa. IMPO, que edita el Diario Oficial, publica una tarifa de $ 712 con IVA incluido para edictos matrimoniales desde el 4 de febrero de 2026. Los de matrimonio in extremis se publican sin costo.',
          },
        ],
        table: {
          headers: ['Concepto', 'Importe', 'Fuente y vigencia'],
          rows: [
            [
              'Matrimonio en la oficina',
              '$ 1.149 ($ 670 expediente y certificado + $ 479 libreta)',
              'Registro Civil, ficha del 29/05/2026',
            ],
            [
              'Matrimonio a domicilio',
              '$ 35.130 (incluye expediente, certificado y libreta)',
              'Registro Civil, ficha del 29/05/2026',
            ],
            [
              'Testigo adicional, por encima de cuatro',
              '$ 1.436 cada uno',
              'Registro Civil, ficha del 29/05/2026',
            ],
            ['Copia del expediente matrimonial', '$ 153', 'Registro Civil, ficha del 29/05/2026'],
            [
              'Edictos matrimoniales en el Diario Oficial',
              '$ 712 con IVA (in extremis, sin costo)',
              'Tarifa de IMPO desde el 04/02/2026',
            ],
          ],
        },
      },
      {
        heading: 'Qué documentos llevar',
        body: 'La ficha del trámite pide agenda previa y documento de identidad de contrayentes y cuatro testigos. Según el caso se suman partidas, sentencia extranjera de divorcio o traductor. La viuda o divorciada espera 301 días, salvo excepción.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Divorcio:** testimonio de la partida del matrimonio anterior con la constancia del divorcio.',
              '**Divorcio en el extranjero:** la sentencia original, legalizada o apostillada y traducida.',
              '**Viudez:** partida de matrimonio y partida de defunción.',
              '**Hijos a legitimar después del matrimonio:** sus partidas al inscribirse, con el reconocimiento de ambos padres.',
              '**Extranjeros solteros y mayores de edad:** la ficha menciona el documento de identidad y, si no hablan español, la presencia de un traductor público uruguayo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Espera sólo para mujeres',
            text: 'El artículo 112 del Código Civil no les permite volver a casarse hasta 301 días después de la viudez o el divorcio, salvo que hayan pasado noventa días y presenten un certificado médico que acredite que no hay embarazo.',
          },
        ],
      },
      {
        heading: 'Edad mínima y quién no se puede casar',
        body: 'Según la ficha del trámite, los menores de 16 no pueden casarse, y entre los 16 y los 18 hace falta autorización judicial. Tampoco puede casarse quien tenga otro de los impedimentos del artículo 91 del Código Civil.',
        blocks: [
          {
            type: 'text',
            text: 'Desde la Ley 20.443, de diciembre de 2025, el primer impedimento dice: "Ser cualquiera de los contrayentes menor de dieciocho años de edad o tener dieciséis años de edad y no contar, en este último caso, con previa autorización judicial".',
          },
          { type: 'text', text: 'El mismo artículo 91 enumera los demás impedimentos dirimentes:' },
          {
            type: 'list',
            items: [
              '**Consentimiento:** que falte el consentimiento libre.',
              '**Matrimonio anterior:** que no esté disuelto.',
              '**Parentesco en línea recta:** por consanguinidad o afinidad.',
              '**Hermanos:** el parentesco entre ellos.',
              '**Homicidio:** la condena por el homicidio de un cónyuge, respecto del sobreviviente.',
            ],
          },
          {
            type: 'text',
            text: 'Para todo lo demás, la ficha dirige el trámite a mayores de 16 años, "no importando su sexo ni nacionalidad". La ficha aclara que el matrimonio civil se puede celebrar en cualquier lugar del país, sin importar dónde residan los contrayentes.',
          },
        ],
      },
      {
        heading: 'Antes de firmar: el régimen de bienes se decide antes',
        body: 'Si no firman nada antes de casarse, el día del Registro Civil quedan en el régimen legal, la sociedad conyugal, aunque no lo hablen. Si prefieren separación de bienes, tienen que pactarla antes del casamiento.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 1938 del Código Civil permite convenciones especiales, las capitulaciones matrimoniales, pero "Antes de la celebración del matrimonio". La ley rige la asociación conyugal en cuanto a los bienes "sólo a falta de convenciones especiales".',
          },
          {
            type: 'list',
            items: [
              '**Escritura pública (artículo 1943):** si los bienes que aporta cualquiera de los dos pasan de 500 unidades reajustables o se constituyen derechos sobre inmuebles.',
              '**Documento privado (artículo 1943):** alcanza en los demás casos, firmado por los dos y tres testigos.',
              '**Si uno es extranjero:** casarse no le da la ciudadanía uruguaya. Le sirve para la residencia y puede acortar el plazo de la ciudadanía legal, que tiene su propia guía con los requisitos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Después es por juzgado',
            text: 'Ya casados, el camino para separar bienes es otro y pasa por el juzgado.',
          },
        ],
        links: [
          {
            label: 'Régimen patrimonial del matrimonio',
            to: '/guias/regimen-patrimonial-matrimonio-uruguay',
          },
          { label: 'Separación de bienes', to: '/guias/separacion-de-bienes-uruguay' },
          {
            label: 'Ciudadanía legal: requisitos y plazos',
            to: '/guias/ciudadania-legal-uruguaya',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Iniciá el trámite',
        text: 'En Montevideo, en línea y con la oficina que te toca por la inicial del primer apellido; en el interior, en el Registro Civil del municipio.',
      },
      {
        name: 'Primera etapa con los cuatro testigos',
        text: 'Van la pareja y los cuatro testigos mayores de 18 con documento; en esta etapa sólo se pagan los edictos del Diario Oficial.',
      },
      {
        name: 'Esperá la publicación del edicto',
        text: 'La segunda etapa se agenda como mínimo 8 días hábiles después de la primera publicación en el Diario Oficial.',
      },
      {
        name: 'Segunda etapa: pagá y fijá la fecha',
        text: 'Se abona el resto ($ 1.149 en la oficina o $ 35.130 a domicilio, según la ficha de mayo de 2026) y se fija la fecha ante el Oficial.',
      },
      {
        name: 'El día del casamiento',
        text: 'Van la pareja y los testigos; si uno no puede ir, lo reemplaza otro que se registra en el mismo acto.',
      },
    ],
    faqs: [
      {
        q: '¿Qué les preguntan a los testigos en el Registro Civil?',
        a: 'La ficha del trámite dice que el domicilio de los contrayentes, uruguayos o extranjeros, se prueba con la declaración de los testigos. No les atribuye otra prueba: tienen que ser mayores de 18 años y presentar su documento de identidad.',
      },
      {
        q: '¿Se puede casar por civil sin testigos?',
        a: 'No. La ficha exige cuatro testigos mayores de 18 años, que pueden ser parientes o amigos, en la primera etapa y en la ceremonia. Si alguno no puede ir el día del casamiento, se lo sustituye por otro en el mismo acto.',
      },
      {
        q: '¿Cuánto sale casarse por civil en 2026?',
        a: '$ 1.149 en la oficina y $ 35.130 a domicilio, según la ficha del Registro Civil actualizada el 29 de mayo de 2026, más la publicación de los edictos en el Diario Oficial, cuya tarifa en IMPO es de $ 712 con IVA desde el 4 de febrero de 2026.',
      },
      {
        q: '¿Con cuánta anticipación hay que reservar?',
        a: 'Como máximo tres meses antes de la fecha del casamiento, y la segunda etapa no puede agendarse antes de 8 días hábiles desde la primera publicación del edicto en el Diario Oficial.',
      },
      {
        q: '¿Pueden casarse extranjeros en Uruguay?',
        a: 'La ficha dirige el trámite a los mayores de 16 años, "no importando su sexo ni nacionalidad", y no enumera un requisito de residencia. A los extranjeros solteros y mayores les pide documento de identidad, y traductor público si no hablan español.',
      },
      {
        q: 'Si me caso con una persona uruguaya, ¿me dan la ciudadanía?',
        a: 'No. Uruguay no otorga la ciudadanía por matrimonio. El casamiento ayuda con la residencia y puede acortar el plazo de la ciudadanía legal, que se tramita aparte en la Corte Electoral.',
      },
    ],
    related: [
      {
        label: 'Régimen patrimonial del matrimonio',
        to: '/guias/regimen-patrimonial-matrimonio-uruguay',
      },
      { label: 'Separación de bienes', to: '/guias/separacion-de-bienes-uruguay' },
      { label: 'Ciudadanía legal uruguaya', to: '/guias/ciudadania-legal-uruguaya' },
      { label: 'Unión concubinaria', to: '/guias/union-concubinaria-uruguay' },
    ],
    sources: [
      {
        label:
          'Inscripción de matrimonio — dos etapas, cuatro testigos mayores de 18 "parientes o amigos", el domicilio de los contrayentes "se probará mediante la declaración de los testigos propuestos", segunda etapa "como mínimo después de los 8 días hábiles contados desde la primera publicación del Edicto", mayores de 16 "no importando su sexo ni nacionalidad", "Matrimonio total en la oficina. $ 1.149", "Matrimonio total a domicilio: $ 35.130" y $1.436 por testigo adicional; actualizada el 29/05/2026',
        url: 'https://www.gub.uy/tramites/inscripcion-matrimonio',
        publisher: 'Registro de Estado Civil / gub.uy',
      },
      {
        label:
          'Código Civil, art. 91 (redacción de la Ley 20.443 de 12/12/2025) — "Ser cualquiera de los contrayentes menor de dieciocho años de edad o tener dieciséis años de edad y no contar, en este último caso, con previa autorización judicial", y los demás impedimentos dirimentes',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/91',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, art. 112 — la mujer no puede volver a casarse hasta 301 días después de la viudez o la separación, salvo que hayan transcurrido noventa días y presente certificado médico de que no hay embarazo',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/112',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, art. 1938 — las capitulaciones se hacen "Antes de la celebración del matrimonio", y la ley rige los bienes "sólo a falta de convenciones especiales"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1938',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, art. 1943 — las convenciones matrimoniales "deben hacerse en escritura pública, so pena de nulidad", si los bienes aportados pasan de 500 unidades reajustables o se constituyen derechos sobre bienes raíces; si no, alcanza con escritura privada "firmada por las partes y tres testigos"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1943',
        publisher: 'IMPO',
      },
      {
        label:
          'Tarifas del Diario Oficial vigentes desde el 4 de febrero de 2026 — edictos matrimoniales $712 con IVA incluido; los de matrimonio in extremis se publican sin costo',
        url: 'https://www.impo.com.uy/tarifas-avisos-y-documentos/',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'cuanto-tiempo-guardar-recibos-y-facturas-uruguay',
    title: 'Recibos: 5 años la DGI, 10 el Código Civil',
    description:
      'No hay un plazo único: la DGI, 5 años desde el fin del año civil; un reclamo laboral, 1 año desde el cese; el alquiler, 4; el Código Civil, 10.',
    tag: 'PRESCRIPCIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Hay una ley que diga cuánto hay que guardar?',
        body: 'No hay una regla general si sos una persona que no factura. Lo que existe son plazos de prescripción, distintos para cada tipo de papel.',
        blocks: [
          {
            type: 'text',
            text: 'La prescripción marca durante cuánto tiempo te pueden reclamar un pago, o podés reclamar vos algo que te deben. Mientras corre, el comprobante prueba que pagaste o lo que te correspondía cobrar. Pasado el plazo, deja de ser necesario para esa deuda.',
          },
          {
            type: 'list',
            items: [
              '**Impuestos:** Código Tributario.',
              '**Laboral:** Ley 18.091.',
              '**Alquiler y deudas en general:** Código Civil.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Excepción: recibos de sueldo',
            text: 'Conviene guardarlos mucho más allá de cualquier plazo de reclamo, por la jubilación.',
          },
        ],
        table: {
          headers: ['Papel', 'Cuánto guardarlo', 'Norma'],
          rows: [
            [
              'Comprobantes de impuestos de la DGI',
              '5 años desde el fin del año civil del hecho gravado; 10 si no declaraste estando obligado o hubo defraudación',
              'Código Tributario, art. 38',
            ],
            [
              'Recibos de sueldo, para reclamar',
              'La acción: 1 año desde el día siguiente al cese. Los créditos: 5 años desde que fueron exigibles',
              'Ley 18.091, arts. 1 y 2',
            ],
            [
              'Recibos de sueldo, para la jubilación',
              'Sin fecha de descarte: son prueba de años trabajados ante el BPS',
              'BPS',
            ],
            [
              'Recibos de alquiler',
              '4 años desde cada vencimiento, y el último siempre',
              'Código Civil, arts. 1222 y 1462',
            ],
            [
              'Constancias de cancelación de deudas',
              '10 años desde que la deuda fue exigible, salvo ley especial',
              'Código Civil, art. 1216',
            ],
            [
              'Facturas de UTE, OSE y Antel',
              'No publicamos un plazo: no encontramos una norma específica',
              'Ver la sección de servicios',
            ],
          ],
        },
      },
      {
        heading: 'Impuestos: cinco años, pero contados desde el 31 de diciembre',
        body: 'Guardalos cinco años desde el cierre del año en que ocurrió lo que genera el impuesto, no desde que declaraste o pagaste. En algunos casos el plazo es de diez.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 38 del Código Tributario dice que el derecho al cobro de los tributos "prescribirá a los cinco años contados a partir de la terminación del año civil en que se produjo el hecho gravado".',
          },
          {
            type: 'list',
            items: [
              '**Ejemplo:** los comprobantes del IRPF por lo que ganaste en 2021 conviene tenerlos hasta que termine 2026.',
              '**Qué papeles:** los que respaldan lo que declaraste o lo que te retuvieron.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuándo son diez años',
            text: 'Según el mismo artículo, si hubo defraudación o si no cumpliste con la obligación de inscribirte, de denunciar el hecho generador o de presentar las declaraciones. Si debías declarar y no lo hiciste, te corre el de diez.',
          },
        ],
        links: [
          { label: 'Declaración de IRPF', to: '/declaracion-de-irpf-uruguay' },
          {
            label: 'Prescripción de deudas con el Estado',
            to: '/prescripcion-de-deudas-con-el-estado-uruguay',
          },
        ],
      },
      {
        heading: 'Recibos de sueldo: el reloj del reclamo y el de la jubilación',
        body: 'Guardalos siempre, aunque sea escaneados. Para reclamarle a un empleador corren dos plazos de la Ley 18.091, pero ante el BPS te pueden servir muchos años después.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tiempo para reclamar después de irte (artículo 1):** las acciones "prescriben al año, a partir del día siguiente a aquél en que haya cesado la relación laboral".',
              '**Cuánto para atrás podés reclamar (artículo 2):** los créditos laborales "prescriben a los cinco años, contados desde la fecha en que pudieron ser exigibles".',
              '**Si te fuiste hace más de un año:** ya no te sirven para demandar, salvo que antes hayas cortado el plazo, por ejemplo pidiendo audiencia de conciliación en el Ministerio de Trabajo (art. 3).',
            ],
          },
          {
            type: 'text',
            text: 'El BPS los acepta como prueba cuando tu historia laboral tiene huecos. Para los períodos posteriores al 1º de abril de 1996, se adjuntan a la denuncia por diferencias de salario o actividades no declaradas.',
          },
        ],
        links: [
          {
            label: 'Cómo entender tu recibo de sueldo',
            to: '/guias/entender-tu-recibo-de-sueldo-uruguay',
          },
          { label: 'Trabajo en negro: cómo comprobarlo', to: '/guias/trabajo-en-negro-uruguay' },
        ],
      },
      {
        heading: 'Alquiler: cuatro años, y el último recibo vale doble',
        body: 'Conservá todos los recibos cuatro años, contados para cada mes desde que venció ese pago. El último recibo, además, hace presumir que pagaste los meses anteriores.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Artículo 1222 del Código Civil:** fija ese plazo para "la obligación de pagar los atrasos" del precio de los arriendos, sea la finca rústica o urbana.',
              '**También alcanza** a los intereses de dinero prestado y a "todo lo que debe pagarse por años o plazos periódicos más cortos".',
              '**Depósito de garantía:** guardá el comprobante hasta que lo recuperes.',
              '**Gastos comunes:** tienen una regla propia, que explica la página dedicada.',
            ],
          },
          {
            type: 'text',
            text: 'El artículo 1462 dice que, cuando el pago "deba hacerse en prestaciones parciales y en períodos determinados, el recibo o carta de pago correspondiente al último período hace presumir el pago de los anteriores, salvo la prueba en contrario".',
          },
          {
            type: 'text',
            text: 'Si el mismo arrendador te reclama un mes viejo, el recibo del último mes que le pagaste juega a tu favor y él tiene que probar lo contrario. La presunción vale entre los mismos acreedor y deudor.',
          },
        ],
        links: [
          { label: 'El depósito de alquiler', to: '/guias/deposito-de-alquiler-uruguay' },
          { label: 'Deuda de gastos comunes', to: '/deuda-de-gastos-comunes-uruguay' },
        ],
      },
      {
        heading: 'UTE, OSE y Antel: el plazo que no te vamos a inventar',
        body: 'No encontramos una norma que fije un plazo de prescripción propio y expreso para las facturas de UTE, OSE o Antel, así que no publicamos uno. Guardá siempre el comprobante de la última factura paga de cada servicio.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Convenios y constancias:** guardá también los convenios de pago que firmes y cualquier constancia de reclamo o de baja. Son los papeles que cortan una discusión.',
              '**Débito automático o app del banco:** el estado de cuenta ya funciona como comprobante, y cuesta poco bajarlo en PDF.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Por qué no hay un número',
            text: 'Podrían entrar en juego dos reglas generales del Código Civil: cuatro años para lo que se paga por plazos periódicos y diez para toda acción personal por deuda. Cuál corresponde a una factura de un ente público es una discusión jurídica que no zanjamos acá.',
          },
        ],
        links: [
          { label: 'La factura de UTE', to: '/factura-de-ute-uruguay' },
          { label: 'La factura de OSE', to: '/factura-de-ose-uruguay' },
          { label: 'Qué pasa si no pago Antel', to: '/que-pasa-si-no-pago-antel' },
        ],
      },
      {
        heading: 'La regla general: diez años, no veinte',
        body: 'Si no hay una regla más específica, las deudas prescriben a los diez años desde que son exigibles. Los veinte años que quizás escuchaste ya no están vigentes.',
        blocks: [
          {
            type: 'text',
            text: 'Desde la Ley 19.889, de julio de 2020, el artículo 1216 del Código Civil dice: "Toda acción personal por deuda exigible se prescribe por diez años, sin perjuicio de lo que al respecto dispongan leyes especiales. El tiempo comenzará a correr desde que la deuda es exigible".',
          },
          {
            type: 'text',
            text: 'Ese es el techo razonable para los papeles que prueban que cancelaste algo:',
          },
          {
            type: 'list',
            items: [
              'La constancia de cancelación de un préstamo.',
              'El recibo de un pago a un particular.',
              'El acuerdo que cerró una deuda.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Fijate si hay otra regla',
            text: 'El artículo cede ante las leyes especiales, como pasa con los impuestos y lo laboral. El propio Código fija plazos más cortos, como los cuatro años del alquiler (artículo 1222).',
          },
        ],
      },
      {
        heading: 'Cómo guardar sin llenarte la casa de papel',
        body: 'Para el uso cotidiano alcanza una foto legible o el PDF descargado. Armá una carpeta por año y, dentro, una por tipo de papel.',
        blocks: [
          {
            type: 'text',
            text: 'Se tiene que ver quién cobró, cuánto, por qué concepto y en qué fecha: es lo que se discute cuando alguien reclama un pago.',
          },
          {
            type: 'table',
            caption: 'Qué podés descartar y qué no',
            headers: [{ title: 'Papel' }, { title: 'Cuándo se descarta' }],
            rows: [
              ['Recibos de alquiler', 'Cada enero, los que vencieron hace más de cuatro años'],
              [
                'Respaldos de impuestos',
                'Con el cierre del año, si terminó su plazo de cinco años y declaraste cuando correspondía',
              ],
              [
                'Recibos de sueldo, constancias de cancelación de deudas y escrituras',
                'No se descartan con el calendario',
              ],
              ['Todo lo de la jubilación o de una herencia', 'No se descarta con el calendario'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Escaneá pronto el papel térmico',
            text: 'Muchos tickets usan ese papel. La impresión se borra con el tiempo y queda en blanco justo cuando lo necesitás.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuánto tiempo hay que conservar los comprobantes de pago en Uruguay?',
        a: 'No hay un plazo único: depende de qué prueba cada papel. Los respaldos de impuestos, cinco años desde el fin del año civil del hecho gravado (art. 38 del Código Tributario); los recibos de alquiler, cuatro años (art. 1222 del Código Civil); las constancias de cancelación de deudas, diez años (art. 1216); y los recibos de sueldo, siempre, por la jubilación.',
      },
      {
        q: '¿Cuánto tiempo tiene la DGI para reclamarme un impuesto?',
        a: 'Cinco años contados desde la terminación del año civil en que ocurrió el hecho gravado. Son diez si hubo defraudación o si no te inscribiste, no denunciaste el hecho generador o no presentaste las declaraciones a las que estabas obligado (art. 38 del Código Tributario).',
      },
      {
        q: '¿Cuánto tiempo guardo los recibos de sueldo?',
        a: 'Para reclamarle al empleador, la acción prescribe al año del cese y los créditos a los cinco años de exigibles (Ley 18.091). Pero el BPS los acepta como prueba si tu historia laboral tiene huecos, así que conviene guardarlos hasta jubilarte.',
      },
      {
        q: '¿Y los recibos del alquiler?',
        a: 'Cuatro años desde cada vencimiento, que es lo que tarda en prescribir el atraso del precio del arriendo (art. 1222 del Código Civil). Además, el recibo del último período hace presumir el pago de los anteriores, salvo prueba en contrario (art. 1462).',
      },
      {
        q: '¿Cuándo prescribe una factura de UTE, OSE o Antel?',
        a: 'No encontramos una norma que fije un plazo propio para esas facturas, así que no publicamos uno. Lo prudente es guardar la última factura paga de cada servicio y todo convenio de pago o constancia de reclamo.',
      },
      {
        q: '¿Las deudas prescriben a los 20 años?',
        a: 'No es la regla vigente. Desde la Ley 19.889 de 2020, el artículo 1216 del Código Civil fija diez años para toda acción personal por deuda exigible, salvo que una ley especial diga otra cosa.',
      },
    ],
    related: [
      {
        label: 'Prescripción de deudas con el Estado',
        to: '/prescripcion-de-deudas-con-el-estado-uruguay',
      },
      { label: 'Deuda de gastos comunes', to: '/deuda-de-gastos-comunes-uruguay' },
      { label: 'Me deben el sueldo', to: '/guias/me-deben-el-sueldo-uruguay' },
      { label: 'Declaración de IRPF', to: '/declaracion-de-irpf-uruguay' },
    ],
    sources: [
      {
        label:
          'Código Tributario, art. 38 — el cobro de los tributos "prescribirá a los cinco años contados a partir de la terminación del año civil en que se produjo el hecho gravado", y a los diez si hubo defraudación o no se cumplió con inscribirse, denunciar el hecho generador o presentar las declaraciones',
        url: 'https://www.impo.com.uy/bases/codigo-tributario/14306-1974/38',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.091, arts. 1 a 3 — las acciones laborales "prescriben al año, a partir del día siguiente a aquél en que haya cesado la relación laboral", los créditos "prescriben a los cinco años, contados desde la fecha en que pudieron ser exigibles", y la presentación ante el MTSS "solicitando audiencia de conciliación" interrumpe la prescripción',
        url: 'https://www.impo.com.uy/bases/leyes/18091-2007',
        publisher: 'IMPO',
      },
      {
        label:
          'Denuncias de trabajadores — para irregularidades en la historia laboral posteriores al 1º de abril de 1996 se adjuntan "recibos de sueldo, sentencia judicial, documentos públicos o privados" por "diferencias de salarios y actividades no declaradas"; última modificación el 11/09/2026',
        url: 'https://www.bps.gub.uy/11439/denuncias-de-trabajadores.html',
        publisher: 'BPS',
      },
      {
        label:
          'Código Civil, art. 1222 — "Se prescribe por cuatro años la obligación de pagar los atrasos" del precio de los arriendos, del interés de dinero prestado y de "todo lo que debe pagarse por años o plazos periódicos más cortos"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1222',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, art. 1462 — en los pagos por períodos determinados, "el recibo o carta de pago correspondiente al último período hace presumir el pago de los anteriores, salvo la prueba en contrario"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1462',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, art. 1216 (redacción de la Ley 19.889 de 2020) — "Toda acción personal por deuda exigible se prescribe por diez años, sin perjuicio de lo que al respecto dispongan leyes especiales"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1216',
        publisher: 'IMPO',
      },
    ],
  },
]
