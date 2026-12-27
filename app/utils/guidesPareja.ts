// Couple & family money guides: how to manage money with the person you live
// with, plus the Uruguayan patrimonial-regime questions (sociedad conyugal vs
// separación de bienes, unión concubinaria, división de bienes en el divorcio).
// Same `Guide` shape as `guides.ts`, spread into it there. Rioplatense Spanish,
// adversarially fact-checked against the Código Civil / Ley 18.246 / escribanos.
import type { Guide } from './guides'

export const parejaGuides: readonly Guide[] = [
  {
    slug: 'regimen-patrimonial-matrimonio-uruguay',
    title: 'Al casarte rige la sociedad conyugal',
    description:
      'En Uruguay, al casarte rige la sociedad conyugal salvo que pactes capitulaciones: qué son los bienes propios, los gananciales y la separación de bienes.',
    tag: 'MATRIMONIO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'El régimen que rige si no firmás nada',
        body: 'En Uruguay, si te casás sin firmar capitulaciones matrimoniales, se aplica automáticamente la sociedad conyugal: lo que cada uno traía sigue siendo suyo y lo que construyen juntos durante el matrimonio se considera de ambos por mitades.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Otros nombres:** sociedad legal de bienes o régimen de gananciales.',
              '**Trámite:** ninguno, te alcanza con casarte.',
              '**A quiénes rige:** a la enorme mayoría de las parejas, porque corre por defecto.',
            ],
          },
          {
            type: 'text',
            text: 'Conviene entender bien qué implica antes de casarte, porque estás eligiendo aunque no elijas.',
          },
        ],
      },
      {
        heading: 'Bienes propios: lo que sigue siendo tuyo',
        body: 'Son tuyos, en principio, los bienes que ya tenías antes de casarte y los que recibís durante el matrimonio por herencia, legado o donación. No se reparten: quedan del cónyuge titular.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Comprado de soltero:** por ejemplo, un apartamento. Es tuyo aunque estés casado bajo sociedad conyugal.',
              '**Heredado:** por ejemplo, el campo de tus padres. También es tuyo bajo ese régimen.',
              '**Cómo probar el origen:** con escrituras, sucesiones y documentos de la donación. Conviene tenerlos ordenados.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no podés probarlo',
            text: 'Si hay que liquidar la sociedad y no demostrás que un bien era propio, la normativa presume que es ganancial.',
          },
        ],
      },
      {
        heading: 'Bienes gananciales: lo que construyen juntos',
        body: 'Son gananciales los bienes adquiridos durante el matrimonio con el esfuerzo común, estén a nombre de quien estén, salvo los bienes propios, como lo recibido por herencia, legado o donación. Al disolverse la sociedad, los gananciales en principio se reparten por mitades.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Ingresos y ahorros:** sueldos, ahorros generados en la pareja e inversiones hechas en ese período.',
              '**Compras:** la casa comprada estando casados, el auto y los muebles.',
            ],
          },
          {
            type: 'text',
            text: 'El régimen busca proteger: reconoce que el patrimonio de la pareja se arma entre ambos, incluso cuando uno aporta ingresos y el otro aporta de otras maneras.',
          },
        ],
      },
      {
        heading: 'La alternativa: la separación de bienes',
        body: 'La sociedad conyugal no es obligatoria: antes de casarte, podés pactar la separación de bienes con capitulaciones matrimoniales ante escribano. Bajo ese régimen no se forman gananciales. Ya casados, el camino es disolver la sociedad ante el juzgado.',
        blocks: [
          {
            type: 'text',
            text: 'Con la separación, lo que gana o compra cada uno queda de cada uno. Suele interesar a segundas parejas, a quienes tienen empresa o a quienes llegan al matrimonio con patrimonios muy distintos.',
          },
          {
            type: 'list',
            items: [
              '**Capitulaciones:** una vez casados, ya no sirven para salir de la sociedad conyugal.',
              '**Abogado:** la disolución se pide con su asistencia.',
              '**Escribano:** también interviene en la disolución, para inscribirla y repartir los bienes.',
            ],
          },
        ],
      },
      {
        heading: 'Por qué conviene decidirlo con información',
        body: 'Elegir régimen no es desconfiar de la pareja: es ordenar de antemano algo que, si un día se complica, evita conflictos largos y caros.',
        blocks: [
          {
            type: 'text',
            text: 'La mayoría no decide nada y queda en sociedad conyugal, que para muchas parejas está perfecto. Vale la pena conversarlo antes de casarte si hay:',
          },
          {
            type: 'list',
            items: [
              'Bienes previos importantes.',
              'Una empresa.',
              'Hijos de otra relación.',
              'Aportes muy desiguales.',
            ],
          },
          {
            type: 'text',
            text: 'La decisión se toma de a dos y el régimen de separación se formaliza ante escribano. Hablarlo temprano y con calma sale mejor que descubrir las reglas con la relación en crisis.',
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento legal',
        body: 'Esta guía es información general con fines educativos y no constituye asesoramiento legal. Cada situación familiar tiene sus particularidades y conviene analizarla caso a caso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Antes de casarte o de definir el régimen:** consultá con un escribano de tu confianza, que es quien otorga las capitulaciones matrimoniales.',
              '**Si ya estás casado y querés cambiar:** el camino es la disolución de la sociedad ante el juzgado, con un abogado y la intervención de un escribano.',
            ],
          },
          {
            type: 'text',
            text: 'El régimen patrimonial toca cuestiones sensibles. Una consulta a tiempo te ahorra problemas y te permite decidir con tranquilidad.',
          },
        ],
      },
    ],
    related: [
      { label: 'Separación de bienes', to: '/guias/separacion-de-bienes-uruguay' },
      {
        label: 'División de bienes en el divorcio',
        to: '/guias/division-de-bienes-en-el-divorcio-uruguay',
      },
      { label: 'Hacer un testamento', to: '/guias/hacer-un-testamento-uruguay' },
    ],
  },
  {
    slug: 'separacion-de-bienes-uruguay',
    title: 'Separación de bienes: se pacta antes',
    description:
      'Qué es el régimen de separación de bienes en Uruguay, cómo pactarlo por capitulaciones ante escribano y cuándo conviene elegirlo.',
    tag: 'BIENES',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es la separación de bienes',
        body: 'Es un régimen patrimonial en el que no se forma sociedad conyugal: cada cónyuge conserva la propiedad, administración y disposición de sus propios bienes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué bienes abarca:** los que cada uno traía y los que adquiera durante el matrimonio.',
              '**Lo que ganás, comprás o invertís:** queda a tu nombre y bajo tu control. Lo mismo para tu pareja.',
              '**Gananciales:** no hay, así que no se reparte nada por mitades. Las cuentas patrimoniales de cada uno corren por separado.',
            ],
          },
          {
            type: 'text',
            text: 'Es la principal alternativa al régimen de gananciales, que rige por defecto en Uruguay.',
          },
        ],
      },
      {
        heading: 'Cómo se pacta antes de casarte',
        body: 'La forma clásica es firmar capitulaciones matrimoniales por escritura pública ante escribano, antes de casarte. Es un trámite relativamente sencillo.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Declaración',
                text: 'En el documento, la pareja declara que se casa bajo separación de bienes en lugar del régimen ganancial.',
              },
              {
                title: 'Redacción y control',
                text: 'El escribano redacta el acuerdo y verifica que esté todo en regla.',
              },
              {
                title: 'Inscripción',
                text: 'El escribano lo inscribe en el Registro Nacional de Actos Personales, para que tenga efecto frente a terceros.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Capitulaciones: solo antes de casarte',
            text: 'Una vez celebrado el matrimonio, ya no se pueden otorgar ni modificar capitulaciones.',
          },
        ],
      },
      {
        heading: 'Ya casados: la disolución judicial',
        body: 'Si ya te casaste bajo sociedad conyugal y querés pasar a separación de bienes, el camino es pedir la disolución de la sociedad conyugal ante el juzgado. Las capitulaciones ya no sirven, porque solo se otorgan antes del matrimonio.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién puede pedirla:** cualquiera de los cónyuges, incluso en forma unilateral.',
              '**Quién la tramita:** un abogado.',
              '**Desde cuándo rige:** a partir de la sentencia, la separación de bienes vale entre ustedes hacia el futuro.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Se liquidan los gananciales',
            text: 'El proceso disuelve y liquida los gananciales acumulados hasta ese momento. De ahí en más, el patrimonio de cada uno es independiente.',
          },
        ],
      },
      {
        heading: 'Cuándo suele convenir',
        body: 'Interesa sobre todo si hay hijos de relaciones anteriores, una empresa, activos muy desiguales o deudas previas. No es mejor ni peor que la sociedad conyugal: se ajusta mejor a ciertas realidades.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Segundas parejas:** con hijos de relaciones anteriores, que quieren mantener patrimonios claros.',
              '**Quienes tienen o van a abrir una empresa:** prefieren que el riesgo del negocio no se mezcle con el patrimonio familiar.',
              '**Situaciones distintas al casarse:** parejas que llegan al matrimonio con activos muy desiguales o con deudas previas.',
              '**Autonomía:** quienes simplemente valoran administrar lo suyo.',
            ],
          },
          {
            type: 'text',
            text: 'Lo que define cuál les sirve es una conversación honesta de a dos.',
          },
        ],
      },
      {
        heading: 'Qué NO cambia con este régimen',
        body: 'No cambian los deberes propios del matrimonio ni las responsabilidades familiares. Este régimen solo cambia cómo se reparte el patrimonio.',
        blocks: [
          { type: 'text', text: 'Siguen vigentes:' },
          {
            type: 'list',
            items: [
              '**Asistencia recíproca:** la obligación entre cónyuges se mantiene.',
              '**Hogar y crianza:** hay que contribuir a los gastos del hogar y a la crianza de los hijos, según las posibilidades de cada uno.',
              '**Obligación alimentaria:** la que tenés hacia los hijos no depende del régimen patrimonial.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Deudas de la familia',
            text: 'La separación de bienes no te exime de responder por ciertas deudas contraídas en interés de la familia.',
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento legal',
        body: 'Esta guía es información general con fines educativos y no constituye asesoramiento legal. Cada pareja tiene una realidad patrimonial distinta y conviene analizarla en detalle.',
        blocks: [
          {
            type: 'table',
            caption: 'A quién consultar',
            headers: [{ title: 'Tu situación' }, { title: 'Profesional' }, { title: 'Por qué' }],
            rows: [
              [
                'Querés pactarla antes de casarte',
                'Escribano',
                'Otorga las capitulaciones matrimoniales e informa costos y efectos',
              ],
              [
                'Ya estás casado y querés pasar a separación de bienes',
                'Abogado',
                'El camino es la disolución judicial de la sociedad conyugal',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Decidir con asesoramiento profesional te da tranquilidad y evita errores que después son difíciles de corregir.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Régimen patrimonial del matrimonio',
        to: '/guias/regimen-patrimonial-matrimonio-uruguay',
      },
      {
        label: 'Proteger tu patrimonio en pareja',
        to: '/guias/proteger-tu-patrimonio-en-pareja-uruguay',
      },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
    ],
  },
  {
    slug: 'union-concubinaria-uruguay',
    title: 'Unión concubinaria: 5 años y sentencia',
    description:
      'La unión concubinaria de la Ley 18.246: convivencia de al menos cinco años, reconocimiento judicial y los derechos patrimoniales y de pensión que genera.',
    tag: 'CONCUBINATO',
    updatedAt: '2026-11-20',
    sections: [
      {
        heading: 'Qué es la unión concubinaria',
        body: 'Es la convivencia de dos personas en pareja, sin estar casadas entre sí, que puede generar derechos y obligaciones parecidos en varios aspectos a los del matrimonio. La regula la Ley 18.246, vigente en Uruguay desde 2008.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tipo de relación (art. 2):** afectiva de índole sexual, exclusiva, singular, estable y permanente.',
              '**Quiénes:** parejas del mismo sexo y de distinto sexo.',
            ],
          },
          {
            type: 'text',
            text: 'La ley dio amparo jurídico a una realidad muy común: mucha gente en Uruguay arma su vida en pareja sin pasar por el Registro Civil. Esa convivencia, cumplidos ciertos requisitos, tiene consecuencias legales.',
          },
        ],
      },
      {
        heading: 'El requisito de convivencia',
        body: 'Tenés que haber convivido al menos cinco años sin interrupciones para que la unión genere los derechos y obligaciones de la ley.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Estable:** una relación sostenida en el tiempo, no un vínculo pasajero.',
              '**Exclusiva y singular:** quedan descartados los vínculos paralelos.',
            ],
          },
          {
            type: 'text',
            text: 'Con ese plazo y las demás condiciones cumplidas, la pareja está en posición de que su unión sea reconocida jurídicamente.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El plazo solo no alcanza',
            text: 'Cumplir los cinco años no dispara automáticamente todos los efectos patrimoniales: para eso hace falta el reconocimiento.',
          },
        ],
      },
      {
        heading: 'El reconocimiento no es automático',
        body: 'No. Convivir muchos años no equivale a estar casado ni crea por sí solo una sociedad de bienes. Para los efectos patrimoniales hace falta, en general, un reconocimiento judicial.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién lo pide:** uno o ambos concubinos, en vida, o incluso después.',
              '**Frente a terceros:** la comunidad de bienes se vuelve efectiva a partir del reconocimiento inscripto.',
              '**Seguridad social:** el camino es otro. Los requisitos se prueban en principio ante el organismo previsional (art. 20, en la redacción de la Ley 20.212).',
              '**Qué pide el BPS:** probar un mínimo de cinco años de convivencia hasta la fecha del fallecimiento o la desaparición.',
              '**Cómo se prueba ante el BPS:** testigos, declaraciones de los domicilios compartidos y documentos como recibos de servicios, contratos de arrendamiento o estados de cuenta.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si vas a usar una sentencia',
            text: 'Para hacerla valer ante el BPS u otro instituto de previsión, tenés que emplazarlo en el proceso. El art. 20 exige que haya sido citado como parte en el juicio para que el fallo le sea vinculante.',
          },
        ],
      },
      {
        heading: 'Qué derechos genera',
        body: 'Reconocida la unión, genera una sociedad de bienes, asistencia recíproca y derechos sucesorios. En ciertos casos, también uso y habitación de la vivienda.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Bienes (art. 5):** la sociedad nace con el reconocimiento inscripto y se rige, en lo aplicable, por las normas de la sociedad conyugal, salvo que opten de común acuerdo por otra administración.',
              '**Durante la unión (art. 3):** se deben asistencia personal y material, y contribuyen a los gastos del hogar según su situación económica.',
              '**Disuelta la unión (art. 3):** siguen los auxilios sólo si uno los necesita para subsistir, por un plazo no mayor al de la convivencia.',
              '**Herencia (art. 11):** no dice "algo parecido": da al concubino sobreviviente los mismos derechos que el art. 1026 del Código Civil consagra para el cónyuge.',
              '**Si también hay cónyuge supérstite (art. 11):** los dos integran la misma parte, en proporción a los años de convivencia.',
            ],
          },
          {
            type: 'text',
            text: 'El art. 11 agrega un derecho real de uso y habitación sobre la vivienda del causante o común. Es para el concubino mayor de sesenta años, sin medios propios suficientes, que convivió los últimos diez años en forma ininterrumpida.',
          },
        ],
      },
      {
        heading: 'En qué se diferencia del matrimonio',
        body: 'El matrimonio produce efectos desde el día de la boda. La unión concubinaria exige antes al menos cinco años de convivencia y, para su plenitud patrimonial, el reconocimiento.',
        blocks: [
          {
            type: 'table',
            caption: 'Otras diferencias',
            headers: [
              { title: 'Aspecto' },
              { title: 'Matrimonio' },
              { title: 'Unión concubinaria' },
            ],
            rows: [
              ['Origen', 'Acto formal', 'Convivencia previa'],
              [
                'Bienes',
                'Sociedad conyugal desde la boda',
                'Comunidad plenamente efectiva recién con el reconocimiento (ver salvedad abajo)',
              ],
              ['Ciertos trámites y protecciones', 'Más automáticos', 'Menos automáticos'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Salvedad sobre los bienes:** aunque la comunidad sea plenamente efectiva recién con el reconocimiento, la sentencia debe fijar la fecha de comienzo de la unión.',
              '**Qué comprende la comunidad:** aun con esa salvedad, en principio, los bienes adquiridos a título oneroso durante la vigencia de la unión. Sobre este punto hay discusión doctrinaria.',
              '**Certezas desde el inicio:** quienes las quieren a veces optan por casarse o por documentar bien su situación.',
            ],
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento legal',
        body: 'Esta guía es información general con fines educativos y no constituye asesoramiento legal. Los requisitos y efectos dependen de cada caso, y el reconocimiento suele necesitar un trámite judicial.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Abogado:** consultalo para saber si tu situación encuadra en la Ley 18.246 y cómo obtener el reconocimiento y los derechos que genera, incluida la pensión ante el BPS.',
              '**Escribano:** también puede asesorarte para definir la forma de administrar los bienes.',
            ],
          },
          {
            type: 'text',
            text: 'Un profesional evalúa tu caso concreto y evita errores costosos, sobre todo si hay bienes o hijos de por medio.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Régimen patrimonial del matrimonio',
        to: '/guias/regimen-patrimonial-matrimonio-uruguay',
      },
      {
        label: 'Legítima y herederos forzosos',
        to: '/guias/legitima-y-herederos-forzosos-uruguay',
      },
      { label: 'Jubilación y AFAP', to: '/guias/jubilacion-y-afap-como-funciona-uruguay' },
      // El art. 6 c) del Decreto-Ley 15.597 deja al concubino sobreviviente constituir bien de
      // familia a favor de los hijos menores o con discapacidad de la unión.
      { label: 'Bien de familia: que no embarguen la casa', to: '/guias/bien-de-familia-uruguay' },
    ],
    // Esta guía afirmaba reglas legales —cinco años, sociedad de bienes, derechos sucesorios— y no
    // citaba ni una norma, que es justo lo que el campo `sources` existe para evitar (ver su
    // comentario en `guides.ts`). Verificado el 2026-11-14 artículo por artículo en IMPO y releído
    // el 2026-11-20 (art. 2 y art. 20 contra IMPO; la prueba ante el BPS contra su propia página).
    sources: [
      {
        label:
          'Ley 18.246 de 27/12/2007 — convivencia ininterrumpida de al menos cinco años (art. 1), caracteres e impedimentos (art. 2), asistencia recíproca y auxilios por un plazo no mayor al de la convivencia (art. 3), sociedad de bienes desde el reconocimiento inscripto (art. 5) y derechos sucesorios del art. 1026 del Código Civil, con uso y habitación a los sesenta años y diez de convivencia (art. 11); la prueba se hace "en principio en el organismo previsional", y quien invoque el fallo judicial ante un instituto "deberá necesariamente emplazarlo" o no le será vinculante (art. 20, en la redacción de la Ley 20.212)',
        url: 'https://www.impo.com.uy/bases/leyes/18246-2007',
        publisher: 'IMPO',
      },
      {
        label:
          'Qué necesito para probar un concubinato — "un mínimo de 5 años de convivencia hasta la fecha de fallecimiento o desaparición", con testigos, domicilios y documentos; "en caso de que el BPS haya sido citado como parte en el proceso judicial, la sentencia dictada es válida y suficiente"',
        url: 'https://www.bps.gub.uy/20593/que-necesito-para-probar-un-concubinato.html',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'como-dividir-gastos-en-pareja-uruguay',
    title: 'Gastos en pareja: 50/50, proporcional, pozo',
    description:
      'Métodos prácticos para dividir los gastos en pareja: 50/50, proporcional al ingreso o pozo común, con sus ventajas y cómo elegir sin conflictos.',
    tag: 'PAREJA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'No existe una única forma correcta',
        body: 'No hay una fórmula obligatoria ni una única correcta: dividir los gastos del día a día es, en los hechos, más un acuerdo de convivencia que un tema legal. Un buen sistema es el que los dos sienten justo.',
        blocks: [
          {
            type: 'text',
            text: 'Lo que funciona para una pareja puede ser un desastre para otra. Más que cuál elijan, importa que sea conversado, transparente y revisable. Las tres formas más usadas:',
          },
          {
            type: 'list',
            items: [
              '**Por la mitad:** parten todo en dos.',
              '**En proporción:** cada uno aporta según lo que gana.',
              '**Pozo común:** juntan plata para los gastos compartidos y cada uno maneja lo suyo aparte.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El régimen patrimonial es otra cosa',
            text: 'El del matrimonio o de una unión concubinaria reconocida sí tiene efectos legales sobre los bienes. Esto es información general: para lo patrimonial conviene asesorarse con un escribano o abogado.',
          },
        ],
      },
      {
        heading: 'Método 50 y 50',
        body: 'Dividen cada gasto compartido por la mitad: alquiler, supermercado, cuentas, salidas. Si los sueldos están alineados, suele ser la opción más clara y sin discusiones.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A favor:** es simple, transparente y fácil de llevar.',
              '**Con ingresos parecidos:** funciona muy bien, porque el esfuerzo relativo es similar.',
              '**Con una brecha grande de ingresos:** el 50/50 suena justo en el papel, pero termina generando tensión.',
            ],
          },
          {
            type: 'text',
            text: 'Esa tensión aparece porque, para quien gana bastante menos, la mitad puede representar casi todo su sueldo. Para el otro es una fracción menor.',
          },
        ],
      },
      {
        heading: 'Método proporcional al ingreso',
        body: 'Cada uno aporta a los gastos compartidos según lo que gana. Si uno trae el 60% de los ingresos del hogar y el otro el 40%, los gastos se reparten así.',
        blocks: [
          {
            type: 'text',
            text: 'La idea es igualar el esfuerzo, no el monto: a ambos les queda libre una proporción parecida del sueldo después de los gastos comunes.',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Sumen', text: 'Junten los dos ingresos.' },
              {
                title: 'Saquen el porcentaje',
                text: 'Calculen qué parte del total aporta cada uno.',
              },
              {
                title: 'Aplíquenlo',
                text: 'Usen ese porcentaje para repartir los gastos comunes.',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**A favor:** muchas parejas lo sienten más justo cuando hay diferencias reales de ingresos.',
              '**Lo que pide:** algo más de conversación y confianza, porque hay que poner los números sobre la mesa.',
            ],
          },
        ],
      },
      {
        heading: 'Pozo común más gastos personales',
        body: 'Cada uno deposita una parte de su sueldo en un fondo común para los gastos del hogar y maneja el resto libremente.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cómo se junta:** por transferencia o en una cuenta compartida.',
              '**Cuánto pone cada uno:** puede ser 50/50 o proporcional.',
              '**Casa cubierta:** los gastos del hogar quedan pagos y ordenados.',
              '**Autonomía:** cada uno conserva su plata para sus cosas, sin rendir cuentas de cada café.',
              '**Menos fricciones:** separa claramente lo nuestro de lo mío, una de las principales fuentes de discusión.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo elegir y evitar conflictos',
        body: 'Miren tres cosas: cuán parecidos son sus ingresos, cuánta autonomía quiere cada uno y qué tan cómodos están compartiendo información financiera.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué método va con cada pareja',
            headers: [{ title: 'Si ustedes...' }, { title: 'Método' }],
            rows: [
              ['Ganan parecido y les gusta la simpleza', 'El 50/50 alcanza'],
              ['Tienen brecha de ingresos', 'El proporcional suele sentirse más justo'],
              ['Valoran la independencia', 'Pozo común más gastos personales, ideal'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Por escrito:** anoten los números y definan quién paga qué.',
              '**Revisión:** vuelvan al acuerdo cada tanto o cuando cambie un sueldo, y ajusten el sistema.',
              '**Regla de oro:** háblenlo sin dramas antes de que un gasto se transforme en un reproche. El diálogo sostiene el sistema.',
            ],
          },
        ],
      },
    ],
    related: [
      {
        label: '¿Cuenta conjunta o separada?',
        to: '/guias/cuenta-conjunta-o-separada-pareja-uruguay',
      },
      { label: 'Hablar de dinero en pareja', to: '/guias/hablar-de-dinero-en-pareja-uruguay' },
      { label: 'Armar un presupuesto', to: '/guias/armar-un-presupuesto-personal-uruguay' },
    ],
    steps: [
      {
        name: 'Listá los gastos compartidos',
        text: 'Anotá todo lo común: alquiler, cuentas, supermercado, transporte, salidas. Separá los fijos de los variables para tener el panorama completo antes de decidir.',
      },
      {
        name: 'Pongan los ingresos sobre la mesa',
        text: 'Compartan cuánto gana cada uno. Sin ese dato no se puede definir un reparto justo, sobre todo si eligen el método proporcional al ingreso.',
      },
      {
        name: 'Elijan el método',
        text: 'Decidan entre 50/50, proporcional al ingreso, o pozo común más gastos personales, según cuán parecidos sean sus sueldos y cuánta autonomía quieran.',
      },
      {
        name: 'Definan quién paga qué',
        text: 'Asignen cada gasto a una persona o a la cuenta común y acuerden cómo se transfiere lo que corresponde para saldar entre ustedes.',
      },
      {
        name: 'Revisen cada tanto',
        text: 'Cuando cambie un sueldo, se muden o aparezca un gasto grande, vuelvan a mirar el acuerdo y ajústenlo sin dramas.',
      },
    ],
  },
  {
    slug: 'cuenta-conjunta-o-separada-pareja-uruguay',
    title: 'Cuenta conjunta: cualquiera retira todo',
    description:
      'Cuenta conjunta, separada o mixta: cómo organizar las finanzas de pareja en Uruguay, cómo funciona una cuenta conjunta y qué riesgos tiene.',
    tag: 'FINANZAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Tres formas de organizar la plata',
        body: 'Hay tres modelos: todo junto, todo separado o mixto. No hay respuesta única: depende de cuánto quieran compartir y cuánta autonomía valoren.',
        blocks: [
          {
            type: 'table',
            caption: 'Los tres modelos básicos',
            headers: [{ title: 'Modelo' }, { title: 'Cómo es' }],
            rows: [
              ['Todo junto', 'Una sola cuenta para ambos'],
              ['Todo separado', 'Cada uno con lo suyo, pasándose lo que corresponde'],
              ['Mixto', 'Una cuenta común para los gastos compartidos, más las cuentas propias'],
            ],
          },
          {
            type: 'text',
            text: 'La pregunta aparece tarde o temprano cuando una pareja convive. Cada modelo tiene ventajas y riesgos concretos, y ninguno es más maduro que otro. Lo que importa es que la decisión sea conversada y revisable.',
          },
        ],
      },
      {
        heading: 'Todo junto',
        body: 'Los dos ingresos entran a una cuenta común y de ahí sale todo. Es cómodo, pero pide mucha confianza y comunicación.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A favor:** es simple y da sensación de proyecto compartido. No hay tu plata y mi plata, hay nuestra plata.',
              '**Para quién funciona bien:** parejas consolidadas, con mucha confianza y objetivos alineados.',
            ],
          },
          { type: 'text', text: 'Las contras:' },
          {
            type: 'list',
            items: [
              '**Menos privacidad:** se pierde algo de privacidad y autonomía.',
              '**Acceso total:** cualquiera de los dos puede disponer de todo.',
              '**Si la relación se complica:** desenredar la cuenta puede ser incómodo.',
              '**Gastos personales:** exige acuerdos claros para que cada compra no se convierta en tema.',
            ],
          },
        ],
      },
      {
        heading: 'Todo separado',
        body: 'Cada uno mantiene su cuenta y sus ingresos, y los gastos compartidos se reparten con transferencias. Es el modelo con más autonomía y privacidad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si la relación termina:** es el más simple de deshacer.',
              '**A quién suele gustarle:** a quienes recién empiezan a convivir, a segundas parejas o a quienes valoran mucho su independencia financiera.',
              '**Puede ser engorroso:** hay que calcular quién puso qué, y a veces esa contabilidad constante cansa.',
              '**Proyecto común:** esa sensación puede faltar si nunca hay nada compartido.',
            ],
          },
          {
            type: 'text',
            text: 'Funciona mejor con un buen sistema para registrar y saldar los gastos comunes.',
          },
        ],
      },
      {
        heading: 'El modelo mixto',
        body: 'Una cuenta común sólo para los gastos compartidos, y cada uno conserva su cuenta propia con el resto de su sueldo. Es el término medio y, para muchas parejas, el más equilibrado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué se paga en común:** gastos compartidos como alquiler, supermercado, cuentas y ahorro conjunto.',
              '**Cuánto pone cada uno:** una cantidad acordada, que puede ser 50/50 o proporcional al ingreso.',
              '**Qué combina:** orden y proyecto compartido para lo común, autonomía y privacidad para lo personal.',
              '**Menos discusiones:** separa claramente los dos mundos.',
            ],
          },
          {
            type: 'text',
            text: 'Es un buen punto de partida si quieren compartir sin resignar del todo su independencia.',
          },
        ],
      },
      {
        heading: 'Cómo funciona una cuenta conjunta y qué riesgos tiene',
        body: 'En Uruguay podés abrir una cuenta bancaria conjunta, habitualmente indistinta (a la orden recíproca): cualquiera de los dos titulares opera con su sola firma. Es cómodo, pero tiene riesgos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Retiros sin consulta:** cualquiera puede retirar o gastar todo el saldo sin consultar al otro.',
              '**Deudas o embargo de un titular:** los fondos pueden quedar expuestos, porque el saldo suele presumirse de ambos (en principio por partes iguales).',
              '**Proteger tu parte:** en ese caso, el titular sin deudas podría tener que acreditar cuál es la suya.',
              '**Conflicto o separación:** el acceso compartido puede complicarse.',
              '**Resto de tu patrimonio:** abrir la cuenta no lo mezcla por sí sola ni cambia el régimen de bienes de la pareja.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Usala sólo para lo compartido',
            text: 'El dinero de esa cuenta queda al alcance de los dos: poné montos acordados. Esto es información general. Por las implicancias legales, sucesorias o de embargo, conviene consultar con un escribano o abogado.',
          },
        ],
      },
      {
        heading: 'Qué modelo para qué pareja',
        body: 'Depende de la etapa de la pareja y de cuánta autonomía quieran. El mixto suele ser el mejor equilibrio para compartir sin perderla, y el que menos conflictos genera.',
        blocks: [
          {
            type: 'table',
            caption: 'Guía general según la pareja',
            headers: [{ title: 'Si ustedes...' }, { title: 'Modelo' }],
            rows: [
              [
                'Son una pareja consolidada, con años juntos y objetivos comunes',
                'Todo junto: puede resultar natural',
              ],
              [
                'Recién arrancan a convivir, son segunda pareja o valoran mucho su independencia',
                'Todo separado: da tranquilidad',
              ],
              ['Quieren compartir sin perder autonomía', 'Mixto'],
            ],
          },
          {
            type: 'text',
            text: 'No es para siempre: pueden empezar separado e ir juntando a medida que crece la confianza, o al revés. Lo esencial es hablarlo, dejar claros los aportes y revisar el esquema cuando cambien los ingresos o la etapa de la pareja.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cómo dividir los gastos en pareja',
        to: '/guias/como-dividir-gastos-en-pareja-uruguay',
      },
      { label: 'Abrir una cuenta bancaria', to: '/guias/abrir-una-cuenta-bancaria-uruguay' },
      { label: 'Mejores bancos de Uruguay', to: '/mejores-bancos-uruguay' },
    ],
  },
  {
    slug: 'hablar-de-dinero-en-pareja-uruguay',
    title: 'Dinero en pareja: no esconder las deudas',
    description:
      'Cómo hablar de dinero en pareja sin conflictos: transparencia, objetivos comunes, presupuesto compartido y cómo manejar estilos distintos.',
    tag: 'PAREJA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Por qué cuesta hablar de plata',
        body: 'Cuesta por pudor, por historias familiares y a veces por vergüenza. Pero evitar el tema no lo desactiva: se acumula hasta que estalla en una discusión.',
        blocks: [
          {
            type: 'text',
            text: 'En muchas parejas el dinero es el último tabú. Se habla de todo menos de esto:',
          },
          {
            type: 'list',
            items: [
              'Cuánto gana cada uno.',
              'Qué deudas arrastra.',
              'Qué miedos tiene con la plata.',
            ],
          },
          {
            type: 'text',
            text: 'La pelea suele parecer por una compra cualquiera, pero viene de algo más grande. Hablar de forma abierta y sin juzgar es una de las mejores inversiones en la relación: no es controlar al otro, es decidir juntos con la información sobre la mesa.',
          },
        ],
      },
      {
        heading: 'Transparencia sobre ingresos y deudas',
        body: 'Cuéntense cuánto gana cada uno, qué gastos fijos tiene y, sobre todo, qué deudas trae. Con ese panorama general ya pueden planificar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Privacidad:** no hace falta fusionar todo ni renunciar a ella.',
              '**Cómo empezar:** elegí un momento tranquilo, sin reproches, y contá tu situación real.',
              '**Si uno tiene deudas:** encárenlo como un problema del equipo, no como una culpa individual. Cambia por completo la conversación.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No ocultes deudas',
            text: 'Son una de las mayores fuentes de crisis: cuando aparecen, rompen la confianza más que el monto en sí. La transparencia temprana evita sorpresas caras.',
          },
        ],
      },
      {
        heading: 'Definir objetivos comunes',
        body: 'Pónganse metas concretas, con monto y plazo. Le dan sentido al esfuerzo y alinean las decisiones del día a día.',
        blocks: [
          {
            type: 'list',
            items: ['Un viaje.', 'La seña de una casa.', 'Un colchón de emergencia.', 'Los hijos.'],
          },
          {
            type: 'text',
            text: 'Hablar de plata es más lindo con metas que solo para controlar gastos. Si los dos saben para qué ahorran, resignar un gasto deja de ser un sacrificio impuesto y pasa a ser una elección compartida.',
          },
          {
            type: 'text',
            text: 'Anoten las metas, priorícenlas y revisen el avance cada tanto. Un objetivo común es lo que más une las finanzas de la pareja.',
          },
        ],
      },
      {
        heading: 'Armar un presupuesto compartido',
        body: 'Anoten cuánto entra, cuánto sale y en qué. Así deciden con datos y no con la sensación de que no alcanza.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Registren', text: 'Anoten un par de meses de gastos reales.' },
              {
                title: 'Agrupen',
                text: 'Sepárenlos en vivienda, comida, transporte, salidas y ahorro.',
              },
              { title: 'Repartan', text: 'Definan cuánto quieren destinar a cada rubro.' },
              {
                title: 'Revisen juntos',
                text: 'Ajústenlo cuando cambie un ingreso y celebren cuando logran una meta.',
              },
            ],
          },
          {
            type: 'text',
            text: 'No apunten a la perfección: un presupuesto simple que sí usan vale más que uno detallado que abandonan a la semana. Tiene que orientarlos y trabajar para ustedes, no encerrarlos.',
          },
        ],
      },
      {
        heading: 'Cuando uno ahorra y el otro gasta',
        body: 'Acuerden metas de ahorro claras y, a la vez, un margen de dinero personal que cada uno use como quiera, sin rendir cuentas.',
        blocks: [
          {
            type: 'text',
            text: 'Es de los choques más comunes, y ninguno de los dos está mal. Son estilos, muchas veces heredados de cómo se vivió la plata en cada casa. La clave es no demonizar al otro.',
          },
          {
            type: 'list',
            items: [
              '**Quien ahorra** aporta seguridad y previsión.',
              '**Quien gasta** aporta disfrute y presente.',
            ],
          },
          {
            type: 'text',
            text: 'Cuando cada estilo tiene su espacio, dejan de pelear por quién tiene razón y empiezan a complementarse.',
          },
        ],
      },
      {
        heading: 'Mantener la conversación viva',
        body: 'Háganlo un hábito, no una charla única: una pequeña reunión financiera periódica, por ejemplo una vez al mes, regular y sin reproches.',
        blocks: [
          { type: 'text', text: 'Muchas parejas ya lo hacen. En la reunión revisan:' },
          {
            type: 'list',
            items: [
              'Cómo vino el presupuesto.',
              'Cómo van las metas.',
              'Qué gasto grande se viene.',
              'Si hay que ajustar algo.',
            ],
          },
          {
            type: 'text',
            text: 'No tiene que ser solemne: puede ser con un café y en veinte minutos. Es para decidir en equipo, no para pasar factura. Con el tiempo, el tema deja de generar tensión y se vuelve parte natural de construir un proyecto juntos.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cómo dividir los gastos en pareja',
        to: '/guias/como-dividir-gastos-en-pareja-uruguay',
      },
      { label: 'Armar un presupuesto', to: '/guias/armar-un-presupuesto-personal-uruguay' },
      { label: 'Salud financiera', to: '/salud-financiera' },
    ],
  },
  {
    slug: 'division-de-bienes-en-el-divorcio-uruguay',
    title: 'Los gananciales se reparten por mitades',
    description:
      'Los gananciales se reparten por mitades y los propios quedan de cada uno, pero antes se descuentan las deudas. La pensión a los hijos va aparte.',
    tag: 'DIVORCIO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué pasa con los bienes al divorciarse',
        body: 'Si regía la sociedad conyugal, el régimen por defecto, se disuelve y hay que liquidarla. En principio, los gananciales se reparten por mitades y los bienes propios quedan de cada uno.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Inventario', text: 'Se hace la lista de los bienes.' },
              {
                title: 'Clasificación',
                text: 'Se define cuáles son gananciales y cuáles propios. Acá está el detalle: clasificar bien cada bien.',
              },
              { title: 'Reparto', text: 'Se reparte según esa clasificación.' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Quién pide la disolución:** cualquiera de los cónyuges, sin necesidad de expresar causa. Incluso puede decretarse por vía judicial durante el matrimonio.',
              '**Liquidación con acuerdo:** puede hacerse ante escribano.',
              '**Liquidación sin acuerdo:** va por vía judicial.',
            ],
          },
        ],
      },
      {
        heading: 'Qué es ganancial y qué es propio',
        body: 'Es ganancial lo adquirido durante el matrimonio con el esfuerzo común, sin importar a nombre de quién figure. Es propio lo que cada uno traía de antes o recibió por herencia, legado o donación.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué entra al reparto',
            headers: [{ title: 'Tipo' }, { title: 'Ejemplos' }, { title: '¿Se reparte?' }],
            rows: [
              [
                'Ganancial',
                'Casa comprada estando casados, auto, ahorros e inversiones generados en ese período',
                'Sí',
              ],
              [
                'Propio',
                'Bienes de antes de casarse; herencia, legado o donación recibidos durante el matrimonio',
                'No, queda del cónyuge titular',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá la prueba del origen',
            text: 'Si hay bienes de origen propio mezclados con la vida en común, poder probar ese origen con escrituras o sucesiones es determinante para no perder lo que era tuyo.',
          },
        ],
      },
      {
        heading: 'La regla de las mitades, las deudas y la vivienda',
        body: 'Los gananciales se dividen en principio por mitades, pero antes se descuentan las deudas de la sociedad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Casa con hipoteca:** esa deuda también es de la sociedad. Al vender, primero se cancela la hipoteca y el resto se reparte.',
              '**Vivienda familiar:** suele ser el punto más sensible. Se puede vender y repartir, o acordar que uno la ocupe.',
              '**Uso exclusivo:** si uno usa en exclusiva un bien común, el otro puede reclamar una compensación.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Lo propio hay que probarlo',
            text: 'La normativa vigente presume que lo que existe al disolverse es ganancial, salvo que se demuestre lo contrario. Quien afirma que un bien es propio debe probarlo.',
          },
        ],
      },
      {
        heading: 'La pensión alimenticia a los hijos',
        body: 'Ambos padres deben seguir contribuyendo a la manutención de los hijos según sus posibilidades. Esa obligación es distinta del reparto de bienes e independiente del régimen patrimonial.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién la paga:** habitualmente se fija a cargo del progenitor que no queda al cuidado diario.',
              '**Qué cubre:** alimentación, vivienda, salud, educación y demás necesidades.',
              '**Cómo se define:** puede acordarse entre las partes u homologarse y fijarse judicialmente.',
            ],
          },
          {
            type: 'text',
            text: 'La pensión es un derecho de los hijos, no de los adultos. No desaparece porque el matrimonio se haya disuelto ni porque no hubiera gananciales, y se sostiene sin importar cómo se dividió el patrimonio.',
          },
        ],
      },
      {
        heading: 'Y si habían pactado separación de bienes',
        body: 'Si se casaron bajo separación de bienes, con capitulaciones otorgadas ante escribano antes del casamiento, el divorcio es mucho más simple en lo patrimonial: nunca se formaron gananciales, así que no hay una masa común que liquidar. Cada uno se queda con lo suyo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Bienes en condominio:** puede haber que aclarar la situación de alguno comprado entre los dos, pero sin reparto de gananciales por mitades.',
              '**Hijos:** la obligación con ellos sigue intacta.',
            ],
          },
          {
            type: 'text',
            text: 'Durante todo el matrimonio los patrimonios corrieron por separado. Por eso algunas parejas eligen este régimen de entrada: no por desconfianza, sino para que las cuentas ya estén claras si un día se separan.',
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento legal',
        body: 'Esta guía es información general con fines educativos y no constituye asesoramiento legal. Si vas a divorciarte, consultá con un abogado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Abogado:** te representa en el divorcio y en los acuerdos sobre hijos y alimentos.',
              '**Escribano:** interviene en las escrituras para la liquidación y el reparto de bienes.',
            ],
          },
          {
            type: 'text',
            text: 'La liquidación de la sociedad conyugal y la pensión alimenticia dependen de los bienes, las deudas y la situación de cada familia. Asesorarte a tiempo te ayuda a proteger tus derechos y a llegar a acuerdos más justos y ordenados.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Régimen patrimonial del matrimonio',
        to: '/guias/regimen-patrimonial-matrimonio-uruguay',
      },
      { label: 'Separación de bienes', to: '/guias/separacion-de-bienes-uruguay' },
      {
        label: 'Las tres vías del divorcio',
        to: '/guias/divorcio-por-sola-voluntad-uruguay',
      },
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
    ],
  },
  {
    slug: 'proteger-tu-patrimonio-en-pareja-uruguay',
    title: 'En pareja, sin prueba se presume ganancial',
    description:
      'Herramientas legítimas para proteger tu patrimonio en pareja en Uruguay: capitulaciones, separación de bienes, testamento y documentar aportes.',
    tag: 'PATRIMONIO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Proteger no es esconder',
        body: 'Proteger tu patrimonio en pareja es ordenar de antemano qué es de cada uno, qué es común y cómo quieren manejarlo. No significa desconfiar ni ocultarle cosas al otro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué evita:** conflictos, malentendidos y juicios largos si algún día la relación se complica.',
              '**Problemas externos:** también sirve si aparece una deuda o una empresa que anda mal.',
              '**Cómo se hace:** a la luz, de común acuerdo y con herramientas legítimas y transparentes, nunca con maniobras para perjudicar a nadie.',
              '**Cuándo:** hoy, con la relación sana. Siempre es más fácil y más justo que improvisar en una crisis.',
            ],
          },
          {
            type: 'text',
            text: 'Hecho así, es un gesto de madurez y de cuidado mutuo, no de egoísmo.',
          },
        ],
      },
      {
        heading: 'Situaciones donde conviene ordenarse',
        body: 'Conviene especialmente si los aportes son muy desiguales, si tenés bienes previos importantes, si hay hijos de otras relaciones o si uno tiene o va a abrir una empresa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aportes muy desiguales:** por ejemplo, uno pone la casa y el otro no.',
              '**Bienes previos:** los que traés a la pareja y querés preservar.',
              '**Hijos de otras relaciones:** para proteger su herencia.',
              '**Empresa:** para que el riesgo del negocio no se lleve puesto el patrimonio familiar.',
            ],
          },
          {
            type: 'text',
            text: 'Con reglas claras desde el principio, evitás que un día se discuta qué era de quién. Cuanto más desigual o compleja la situación, más vale la pena preverlo.',
          },
        ],
      },
      {
        heading: 'Capitulaciones y separación de bienes',
        body: 'La herramienta más directa es elegir el régimen patrimonial: antes de casarte, podés firmar capitulaciones matrimoniales ante escribano y optar por la separación de bienes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Con separación de bienes:** cada uno conserva lo suyo y no se forman gananciales. Es lo habitual para empresarios, segundas parejas o patrimonios muy dispares.',
              '**Ya casados bajo sociedad conyugal:** el camino para separar patrimonios es la disolución judicial de la sociedad, que tramita un abogado.',
              '**Si conviven sin casarse:** el concubinato no genera bienes comunes de forma automática.',
            ],
          },
          {
            type: 'text',
            text: 'La sociedad de bienes entre concubinos nace recién con el reconocimiento judicial de la unión, tras al menos cinco años de convivencia (Ley 18.246). Se rige por reglas parecidas a las de la conyugal, así que también ahí conviene asesorarse.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Después no se modifican',
            text: 'Una vez celebrado el matrimonio, las capitulaciones ya no se pueden modificar.',
          },
        ],
      },
      {
        heading: 'Testamento respetando la legítima',
        body: 'Con un testamento podés decidir qué pasa con tus bienes, pero no con todos: en Uruguay, una porción llamada legítima está protegida para ciertos herederos forzosos, en general los hijos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Legítima:** no se la podés quitar a esos herederos.',
              '**Parte de libre disposición:** sobre esta sí podés decidir.',
              '**Para quiénes sirve más:** familias ensambladas o con hijos de distintas relaciones.',
              '**Qué te permite:** ordenar tu sucesión, evitar peleas entre herederos y cuidar a quienes querés, sin saltear derechos que la ley garantiza.',
            ],
          },
          {
            type: 'text',
            text: 'Hacelo con asesoramiento, para que sea válido y respete esos límites.',
          },
        ],
      },
      {
        heading: 'Documentar aportes y aclarar bienes propios',
        body: 'Guardá los papeles que prueban qué es tuyo y dejá constancia de lo que aportás o prestás. La prueba ordenada es tu mejor protección.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Bien que tenías antes:** guardá la escritura.',
              '**Bien heredado o donado:** guardá la sucesión o la documentación de la donación. También es un bien propio.',
              '**Plata para una compra común:** dejá constancia de cuánto pusiste.',
              '**Préstamo a la pareja o a su emprendimiento:** documentalo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Sin prueba, se presume ganancial',
            text: 'Si mañana hay que liquidar, la normativa presume ganancial lo que no puedas probar como propio.',
          },
          {
            type: 'text',
            text: 'Nada de esto es desconfiar: es que nadie tenga que reconstruir de memoria, en el peor momento, quién puso qué.',
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento legal',
        body: 'Esta guía es información general con fines educativos y no constituye asesoramiento legal. Para tu caso concreto, consultá con un escribano o un abogado, según el tema.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Con un escribano:** capitulaciones, testamentos y escrituras.',
              '**Con un abogado:** divorcios, reconocimiento de unión concubinaria o conflictos.',
              '**Qué hay que mirar:** régimen de bienes, hijos, empresa y herencia.',
            ],
          },
          {
            type: 'text',
            text: 'Se trata de usar herramientas legales y transparentes, nunca de perjudicar a tu pareja ni a terceros. Un buen asesoramiento te permite ordenar todo con tranquilidad y prevenir problemas antes de que aparezcan.',
          },
        ],
      },
    ],
    related: [
      { label: 'Separación de bienes', to: '/guias/separacion-de-bienes-uruguay' },
      { label: 'Hacer un testamento', to: '/guias/hacer-un-testamento-uruguay' },
      {
        label: 'Legítima y herederos forzosos',
        to: '/guias/legitima-y-herederos-forzosos-uruguay',
      },
    ],
  },
  {
    slug: 'divorcio-por-sola-voluntad-uruguay',
    title: 'Divorcio por sola voluntad: una audiencia',
    description:
      'El divorcio por sola voluntad lleva un escrito y una audiencia desde el 1/1/2026; el de mutuo consentimiento, tres audiencias y dos plazos de tres meses.',
    tag: 'DIVORCIO',
    updatedAt: '2026-11-20',
    sections: [
      {
        heading: 'Las tres vías del artículo 187',
        body: 'El divorcio se puede pedir de tres maneras: por causal, por mutuo consentimiento o por la sola voluntad de uno de los cónyuges. Las tres terminan en una sentencia que disuelve el vínculo.',
        blocks: [
          {
            type: 'text',
            text: 'El matrimonio se disuelve por la muerte de uno de los cónyuges o «por el divorcio legalmente pronunciado» (Código Civil, artículo 186). Según el artículo 187, «el divorcio solo puede pedirse»:',
          },
          {
            type: 'list',
            items: [
              '**Por causal:** «por las causas enunciadas en el artículo 148 de este Código».',
              '**De común acuerdo:** «por el mutuo consentimiento de los cónyuges». Se tramita ante «el Juez Letrado de su domicilio».',
              '**Por sola voluntad:** «por la sola voluntad de cualquiera de los cónyuges». También ante «el Juez Letrado de su domicilio».',
              '**Ante escribano, no:** el Código no prevé ese divorcio.',
            ],
          },
          {
            type: 'text',
            text: 'Entre una vía y otra cambia cuántas veces hay que comparecer, cuánto se espera y qué hay que probar.',
          },
        ],
      },
      {
        heading: 'Por sola voluntad: un escrito y una audiencia',
        body: 'Es la vía que menos pide: presentás un escrito ante el juez y vas a una audiencia. Si ahí mantenés tu voluntad de divorciarte, se dicta la sentencia.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Escrito',
                text: '«será necesario que el cónyuge comparezca por escrito ante el Juez Letrado de su domicilio, expresando su voluntad de poner fin al vínculo matrimonial» (numeral 3).',
              },
              {
                title: 'Separación provisional',
                text: '«el juez decretará la separación provisional de los cónyuges y convocará a audiencia».',
              },
              {
                title: 'Audiencia',
                text: '«se consultará al cónyuge que inició el proceso si persiste en su voluntad de divorciarse». Si la mantiene, «se dictará sentencia decretando el divorcio».',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**La norma no exige** acuerdo de la otra persona, causa, antigüedad mínima del matrimonio ni tiempo de separación previa.',
              '**Desde cuándo rige:** 1.º de enero de 2026. La redacción es del artículo 474 de la Ley 20.446, del 16 de diciembre de 2025.',
              '**Por qué esa fecha:** la ley «regirá a partir del 1° de enero de 2026» salvo donde fije otra (artículo 3), y para el numeral 3 no fijó ninguna.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si iniciaste y no vas',
            text: '«se lo tendrá por desistido del proceso» (artículo 227 del Código General del Proceso). Eso «coloca a las situaciones jurídicas objeto del mismo en el estado que tenían antes de la demanda y no impide la renovación de aquél» (artículo 227.2): podés volver a pedirlo.',
          },
        ],
      },
      {
        heading: 'Por mutuo consentimiento: tres comparecencias y seis meses de plazos',
        body: 'Es la vía más larga de las tres: hay que comparecer tres veces y esperar dos plazos de tres meses. Esos seis meses los fija la ley, no son demora del juzgado.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Primera comparecencia',
                text: 'El numeral 2 exige «que los cónyuges comparezcan personalmente en el mismo acto ante el Juez Letrado de su domicilio, a quien expondrán su deseo de separarse».',
              },
              {
                title: 'Conciliación y separación',
                text: 'El juez propone los medios conciliatorios. Si no dan resultado, «decretará desde luego la separación provisoria de los cónyuges». Se labra un acta y «fijará nueva audiencia con plazo de tres meses».',
              },
              {
                title: 'Segunda comparecencia',
                text: 'Los cónyuges manifiestan que persisten. Sale otra acta y se los cita «en un nuevo plazo de tres meses, a fin de que hagan manifestación definitiva de su voluntad de divorciarse».',
              },
              { title: 'Tercera comparecencia', text: 'Hacen la manifestación definitiva.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no van a la última',
            text: 'Si no comparecen a hacer la manifestación definitiva, «se dará por terminado el procedimiento».',
          },
          {
            type: 'text',
            text: 'Por eso, aun habiendo acuerdo, hay parejas que eligen la vía de la sola voluntad, que no tiene ninguna espera escrita.',
          },
        ],
      },
      {
        heading: 'Por causal: las once del artículo 148',
        body: 'Tenés que probar una de las once causas del artículo 148, al que remite el numeral 1. Es la única vía que obliga a probar algo, y por eso hoy casi nadie la usa pudiendo usar el numeral 3.',
        blocks: [
          { type: 'text', text: 'Causas por violencia o delitos:' },
          {
            type: 'list',
            items: [
              '**Tentativa contra la vida** del otro, «pronunciada la sentencia criminal condenatoria».',
              '**«sevicias o injurias graves»**. La norma agrega: «la violencia basada en género contra la cónyuge y el abuso sexual contra hijas e hijos se considerarán, en todos los casos, injurias graves».',
              '**Propuesta para prostituir** al otro cónyuge.',
              '**Conato de prostituir** a los hijos o menores a cargo.',
              '**Condena a penitenciaría** por más de diez años.',
            ],
          },
          { type: 'text', text: 'Causas por la convivencia o su ruptura:' },
          {
            type: 'list',
            items: [
              '**Adulterio** de cualquiera de los cónyuges.',
              '**«riñas y disputas continuas»** que hagan insoportable la vida común.',
              '**Abandono voluntario del hogar** que «haya durado más de tres años».',
              '«la separación de hecho, ininterrumpida y voluntaria de por lo menos uno de los cónyuges durante más de tres años, sea cual fuere el motivo».',
            ],
          },
          { type: 'text', text: 'Causas por cambios personales:' },
          {
            type: 'list',
            items: [
              '**Incapacidad declarada** por enfermedad mental permanente e irreversible, con los requisitos del propio numeral.',
              '**Cambio de identidad de género** posterior al matrimonio.',
            ],
          },
          {
            type: 'text',
            text: 'Hay un camino aparte: «transcurridos tres años de una sentencia de separación personal, cualquiera de los cónyuges podrá solicitar la conversión en divorcio» (artículo 185).',
          },
        ],
      },
      {
        heading: 'Con hijos menores no hay sentencia sin guarda, visitas y pensión',
        body: 'Podés pedir el divorcio sin acuerdo sobre nada, pero no hay sentencia hasta que estén resueltas la guarda, las visitas y la pensión de los hijos menores o incapaces.',
        blocks: [
          {
            type: 'text',
            text: 'Es el requisito que más sorprende y el que más demora los divorcios con hijos.',
          },
          {
            type: 'text',
            text: 'Artículo 167: «En los autos no se dictará sentencia definitiva si antes no se acredita que se ha resuelto la situación de los hijos menores de edad o incapaces, en cuanto a su guarda, régimen de visitas y pensión alimenticia».',
          },
          {
            type: 'list',
            items: [
              '**No es sólo para la vía del acuerdo:** el artículo 189 lo extiende a las dos, «en los casos previstos por los numerales 2º y 3º del artículo 187».',
              '**El expediente no se cae** mientras se resuelve: el mismo artículo aclara que ese tiempo «no se computará a los efectos de la perención de la instancia».',
            ],
          },
        ],
        links: [
          { label: 'Cuánto es la pensión y cómo se fija', to: '/pension-alimenticia-uruguay' },
        ],
      },
      {
        heading: 'Lo que no se puede pactar, y lo que pasa después',
        body: 'No podés renunciar por contrato a pedir el divorcio. Después de la sentencia podés volver a casarte, incluso con la misma persona, pero no seguir usando el apellido del otro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Renuncia nula:** «para la ley es nula toda renuncia o reserva que se establezca en las capitulaciones matrimoniales, respecto de la facultad de pedir el divorcio» (artículo 188).',
              '**Nuevo matrimonio:** «disuelto legalmente el matrimonio, los cónyuges quedan facultados para contraer nueva unión matrimonial» (artículo 190).',
              '**Entre ustedes:** «los cónyuges divorciados podrán volver a unirse entre sí, celebrando nuevo matrimonio» (artículo 190).',
              '**Apellido, un efecto que suele olvidarse:** «ejecutoriada la sentencia de divorcio, no podrá el excónyuge, usar el apellido del otro» (artículo 191).',
            ],
          },
          {
            type: 'text',
            text: 'Los bienes no se liquidan en el mismo trámite. La sociedad conyugal se disuelve y se liquida, con los gananciales en principio por mitades. Eso tiene su propia guía.',
          },
        ],
        links: [
          {
            label: 'Cómo se reparten los bienes',
            to: '/guias/division-de-bienes-en-el-divorcio-uruguay',
          },
        ],
      },
      {
        heading: 'Hace falta abogado, y la norma no dice cuánto sale',
        body: 'Necesitás abogado en cualquiera de las vías. Ninguna norma fija cuánto cuesta el divorcio. Si no podés pagar uno particular, están los consultorios jurídicos gratuitos.',
        blocks: [
          {
            type: 'text',
            text: '«la parte deberá comparecer a todos los actos del proceso asistida por abogado, debiendo el tribunal rechazar los escritos que no lleven firma letrada» (artículo 37.1 del Código General del Proceso). Eso incluye el escrito inicial.',
          },
          {
            type: 'list',
            items: [
              '**Excepciones del 37.2:** no alcanzan al divorcio.',
              '**Para qué son:** Juzgados de Paz y de Conciliación en asuntos menores a 20 UR, y localidades del interior donde no haya tres abogados.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Por qué no damos una cifra',
            text: 'Los honorarios no son un precio público. Esta guía no publica una cifra que no pueda sostener con una fuente.',
          },
        ],
        links: [
          { label: 'Dónde conseguir un abogado gratis', to: '/guias/abogado-gratis-uruguay' },
        ],
      },
      {
        heading: 'Información general, no asesoramiento legal',
        body: 'Esta guía resume el texto vigente del Código Civil y del Código General del Proceso. No constituye asesoramiento legal. El enlace a cada artículo está en las fuentes.',
        blocks: [
          {
            type: 'text',
            text: 'Cada divorcio tiene su propia historia de bienes, hijos, deudas y domicilios. En algunas situaciones, el camino concreto lo define un abogado mirando el caso:',
          },
          {
            type: 'list',
            items: [
              'Violencia.',
              'Bienes en el exterior.',
              'Un matrimonio celebrado fuera del país.',
            ],
          },
          {
            type: 'text',
            text: 'La guía sí te sirve para llegar a esa consulta sabiendo qué vía te sirve, qué plazos fija la ley y qué tiene que estar resuelto antes de que haya sentencia.',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Presentá el escrito ante el Juez Letrado de tu domicilio',
        text: 'El numeral 3 del artículo 187 pide un escrito en el que expreses tu voluntad de poner fin al vínculo matrimonial, con firma de abogado (artículo 37.1 del Código General del Proceso).',
      },
      {
        name: 'El juez decreta la separación provisional y convoca a audiencia',
        text: 'Es lo que manda el mismo numeral 3: la separación provisional de los cónyuges y una audiencia, en la que se dictan las medidas provisionales que correspondan.',
      },
      {
        name: 'Resolvé la situación de los hijos menores',
        text: 'Sin guarda, régimen de visitas y pensión alimenticia acreditados no hay sentencia definitiva (artículos 167 y 189), aunque el expediente no se cae mientras eso se resuelve.',
      },
      {
        name: 'Comparecé a la audiencia y confirmá tu voluntad',
        text: 'Si mantenés la voluntad de poner fin al vínculo, se dicta sentencia de divorcio; si no comparecés, se te tiene por desistido del proceso (artículo 227 del Código General del Proceso).',
      },
    ],
    faqs: [
      {
        q: '¿Puedo divorciarme si mi pareja no quiere?',
        a: 'Sí. El artículo 187 admite el divorcio «por la sola voluntad de cualquiera de los cónyuges»: se presenta un escrito ante el Juez Letrado del domicilio y el juez convoca a una audiencia en la que se consulta a quien inició el proceso si persiste. No se le pide conformidad a la otra parte ni se le exige una causa a quien pide.',
      },
      {
        q: '¿Cuánto demora un divorcio en Uruguay?',
        a: 'Depende de la vía. El mutuo consentimiento tiene dos plazos de tres meses escritos en el artículo 187, o sea seis meses de esperas legales entre la primera audiencia y la manifestación definitiva. La vía de la sola voluntad no tiene ninguna espera escrita: es un escrito y una audiencia. Con hijos menores, en las dos vías la sentencia espera a que estén resueltas guarda, visitas y pensión (artículo 167).',
      },
      {
        q: '¿Se puede divorciar ante escribano?',
        a: 'No. El artículo 187 prevé tres vías y todas terminan en una sentencia judicial; las dos de acuerdo o de voluntad unilateral se tramitan ante el Juez Letrado del domicilio. Tampoco se puede pactar lo contrario: es nula toda renuncia a la facultad de pedir el divorcio puesta en las capitulaciones matrimoniales (artículo 188).',
      },
      {
        q: '¿Hay que estar separados tres años para divorciarse?',
        a: 'Sólo si vas por causal. Los tres años son el requisito del numeral 9 del artículo 148, «la separación de hecho, ininterrumpida y voluntaria de por lo menos uno de los cónyuges durante más de tres años», y de la conversión de una separación personal en divorcio (artículo 185). Las vías de mutuo consentimiento y de sola voluntad no piden ningún tiempo de separación previa.',
      },
      {
        q: '¿Puedo volver a casarme después del divorcio?',
        a: 'Sí, y también con la misma persona: «disuelto legalmente el matrimonio, los cónyuges quedan facultados para contraer nueva unión matrimonial» y «los cónyuges divorciados podrán volver a unirse entre sí, celebrando nuevo matrimonio» (artículo 190). Lo que no se conserva es el apellido: ejecutoriada la sentencia, el excónyuge no puede usar el apellido del otro (artículo 191).',
      },
    ],
    sources: [
      {
        label:
          'Código Civil, artículo 187 — «el divorcio solo puede pedirse» por las causas del artículo 148, «por el mutuo consentimiento de los cónyuges» o «por la sola voluntad de cualquiera de los cónyuges», con el procedimiento de cada vía: tres comparecencias y dos plazos de tres meses en el mutuo consentimiento, escrito y una audiencia en la sola voluntad',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/187',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículo 186 — el matrimonio se disuelve «por la muerte de uno de los cónyuges» o «por el divorcio legalmente pronunciado»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/186',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.446, artículo 474 — dio nueva redacción al numeral 3º) del artículo 187 del Código Civil',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025/474',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.446, artículo 3 — «esta ley regirá a partir del 1° de enero de 2026, excepto en aquellas disposiciones para las cuales, en forma expresa, se establezca otra fecha de vigencia»',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025/3',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículo 148 — las once causales, con el plazo de tres años del numeral 9 y la violencia basada en género como injuria grave «en todos los casos»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/148',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículo 167 — «en los autos no se dictará sentencia definitiva si antes no se acredita que se ha resuelto la situación de los hijos menores de edad o incapaces, en cuanto a su guarda, régimen de visitas y pensión alimenticia»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/167',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículo 189 — «en los casos previstos por los numerales 2º y 3º del artículo 187, se cumplirá también con lo previsto por el artículo 167»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/189',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículo 185 — «transcurridos tres años de una sentencia de separación personal, cualquiera de los cónyuges podrá solicitar la conversión en divorcio»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/185',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículo 188 — «es nula toda renuncia o reserva que se establezca en las capitulaciones matrimoniales, respecto de la facultad de pedir el divorcio»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/188',
        publisher: 'IMPO',
      },
      {
        label:
          'Código Civil, artículos 190 y 191 — los divorciados «quedan facultados para contraer nueva unión matrimonial», incluso entre sí, y «ejecutoriada la sentencia de divorcio, no podrá el excónyuge, usar el apellido del otro»',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/190',
        publisher: 'IMPO',
      },
      {
        label:
          'Código General del Proceso, artículo 37 — «la parte deberá comparecer a todos los actos del proceso asistida por abogado», con las excepciones del 37.2 para los Juzgados de Paz y de Conciliación y para el interior sin tres abogados',
        url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/37',
        publisher: 'IMPO',
      },
      {
        label:
          'Código General del Proceso, artículo 227 — el desistimiento del proceso «coloca a las situaciones jurídicas objeto del mismo en el estado que tenían antes de la demanda y no impide la renovación de aquél»',
        url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/227',
        publisher: 'IMPO',
      },
    ],
    related: [
      {
        label: 'División de bienes en el divorcio',
        to: '/guias/division-de-bienes-en-el-divorcio-uruguay',
      },
      { label: 'Pensión alimenticia', to: '/pension-alimenticia-uruguay' },
      {
        label: 'Régimen patrimonial del matrimonio',
        to: '/guias/regimen-patrimonial-matrimonio-uruguay',
      },
      { label: 'Abogado gratis', to: '/guias/abogado-gratis-uruguay' },
    ],
  },
]
