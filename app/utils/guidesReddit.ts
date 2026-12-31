// Reddit-mined educational guides: respuestas a las preguntas de economía, finanzas y derecho que
// los uruguayos hacen de verdad (alquiler, herencias, crédito, sueldo, inversión, jubilación,
// reclamos...). Same `Guide` shape as the core catalogue in `guides.ts`, spread into it there.
// Bodies are plain Spanish prose (rioplatense), mechanism-first and conservative on volatile
// figures, adversarially fact-checked against DGI / BPS / BCU / MTSS / escribanos before publishing.
//
// TANDA DEL 2026-08-11 — cinco guías nuevas para los dos temas que /mapa-de-temas publicaba como
// flojos («Derechos y reclamos», con UNA guía y sin hub mapeado; «Sueldo y trabajo», con tres).
// No se escribió sobre lo que el sitio ya cubre: la Ley 17.250 (retracto, vicios, remedios, cláusulas
// abusivas y la renovación automática del art. 31 lit. I) ya vive en `consumerRights.ts` y
// `consumerDefense.ts`, así que estas guías van a lo que faltaba, con fuente primaria al lado:
//   - `me-deben-el-sueldo-uruguay`: plazo legal de pago y constancia con valor de TÍTULO EJECUTIVO
//     (Ley 10.449 art. 31), recargo automático del 10 % (Ley 18.572 art. 29), conciliación previa
//     con la regla de las 20 UR (Ley 18.572 art. 3) y los DOS plazos que todo el mundo mezcla
//     (Ley 18.091: un año para la acción desde el cese, cinco años para los créditos; y la sola
//     solicitud de audiencia INTERRUMPE). Dato que ordena el ruteo: la denuncia en la IGTSS es para
//     quien sigue EN ACTIVIDAD, así que a quien ya cesó no le sirve esa puerta.
//   - `abogado-gratis-uruguay`: las cuatro puertas reales. El tope del Consultorio Jurídico va con
//     su año ($ 55.000 nominales, 2026) porque se actualiza, y NO se publica umbral de ingresos para
//     la Defensoría Pública: lo resuelve la oficina, e inventarlo haría desistir a quien sí entra.
//   - `estudio-de-cobranza-uruguay`: la trampa acá era copiar las listas de "lo que un cobrador no
//     puede hacer", que son ARGENTINAS. Se buscó la norma uruguaya que limite frecuencia de llamados
//     o contacto con terceros y NO EXISTE: se publica la ausencia. Lo que sí está escrito es el piso
//     de la Ley 17.829 (arts. 1 y 3: nómina cerrada de retenciones y no dejar al trabajador con menos
//     del 35 % del nominal, 30 % en garantía de alquiler y cooperativas) y el plazo del Clearing, que
//     lo publica la Unidad Defensa del Consumidor (10 años, y la base NO actualiza saldos) — el
//     Clearing es privado y de la Ley 18.331, nunca atribuirlo al BCU.
//   - `feriados-en-uruguay-como-se-pagan`: las cinco fechas del art. 18 de la Ley 12.590 son el
//     régimen general; los convenios pueden reconocer otros feriados pagos. Carnaval y Semana de
//     Turismo son comunes en ese régimen. El traslado al lunes es de la Ley 16.805 (ampliada por
//     la 17.414) y los cinco pagos están en la lista de excepciones, así que nunca se mueven.
//   - `trabajo-en-negro-uruguay`: la historia laboral nominada arranca el 1/4/1996 y ese es el
//     alcance del servicio de denuncia del BPS. No se publican montos de multas ni plazos de
//     resolución, y se dice explícitamente que la denuncia de aportes NO cobra lo adeudado.
// Guardadas por `tests/unit/guides.test.ts` › «contenido nuevo» y por `tests/unit/topicMap.test.ts`.
//
// CUATRO CORRECCIONES DEL 2026-08-10 (y una segunda pasada de auditoría sobre tres de ellas,
// marcada `.bis`), cada una porque el texto anterior decía algo falso
// (guardadas por `tests/unit/guides.test.ts` › «correcciones verificadas»):
//
//  1. IVA y exportación de SERVICIOS (`trabajar-para-el-exterior-desde-uruguay`, 5 lugares).
//     Decía "IVA a tasa cero". Esa alícuota no existe: el Título 10 art. 34 publica dos, 22% y
//     10%. La operación NO ESTÁ GRAVADA por territorialidad (art. 5), que delega la definición
//     en el Poder Ejecutivo, y el Dto. 220/998 art. 34 la resuelve con una LISTA CERRADA — o sea
//     que "el cliente está afuera" no alcanza. El criterio ya estaba sourceado en
//     `companyTypes.ts` (`ivaExportacionNotes`) y esta guía lo contradecía de frente. La
//     diferencia importa en plata: al no estar gravado conservás el crédito del IVA de compras
//     entero (art. 14); si fuera una exención habría que prorratearlo.
//
//  2. El 15% jubilatorio (`entender-tu-recibo-de-sueldo-uruguay` y `salario-minimo-uruguay-cuanto-es`).
//     Decía que los tres aportes personales "van al BPS". El sistema es mixto: el 15% se PARTE
//     por tramos entre reparto y cuenta AFAP. Los cortes en pesos los mueve el BPS, así que van
//     con fecha de consulta al lado y nunca sin ella.
//     2.bis (misma fecha, segunda pasada): la corrección de arriba se pasó de largo LA PUERTA DE
//     ENTRADA del art. 22 y presentó el reparto 10+5 como el régimen de todos, con la 16.713
//     marcada como "todavía". Es al revés. El art. 22 arranca: "Los aportes personales de las
//     personas cuyo PRIMER INGRESO AL MERCADO DE TRABAJO ocurra a partir de la vigencia prevista
//     en el numeral 4) del artículo 6º…" — vigencia que el BPS ubica el 1/12/2023. O sea que el
//     10+5 alcanza sólo a quien empezó a trabajar después de esa fecha; a casi todo el que hoy
//     mira un recibo le rige la Ley 16.713, donde SIN la opción del art. 8 el aporte va entero
//     al BPS hasta el tope A y nada a la AFAP. Cada juego de cortes va con su cohorte al lado.
//
//  3. Patente (`costos-de-tener-auto-uruguay`). Decía en la MISMA oración que la patente es
//     pareja entre departamentos y que cada intendencia aplica sus propias bonificaciones. Lo
//     segundo es falso además de autocontradictorio: el Texto Ordenado del SUCIVE fija
//     bonificaciones "únicas" a nivel nacional y el contrato de fideicomiso les prohíbe a los
//     gobiernos departamentales romper la homogeneidad del monto por su cuenta.
//     3.bis: esa corrección pegó "aprobado el 14 de noviembre de 2025" AL ARTÍCULO 31, y no es
//     de ahí. El art. 31 cierra con "FUENTE: CI Sesión 41 (30/11/12)": la regla del 20/10% es de
//     2012. Del 14/11/2025 es la aprobación del Texto Ordenado 2026 completo (6.ª Sesión
//     Plenaria). La fecha va pegada al documento, no a la regla.
//
//  4. Licencia (`licencia-y-salario-vacacional-uruguay`). La escala por antigüedad estaba
//     escrita SIN UN SOLO NÚMERO ("cierta cantidad de años", "cierto tramo"), que es la pregunta
//     que la gente viene a hacer. Está en la Ley 12.590 art. 2 y el MTSS la ejemplifica.
//     4.bis, dos afirmaciones sin norma que quedaron dentro de "la escala completa":
//       · "no se computan los domingos": NINGUNA de las fuentes citadas lo dice para el régimen
//         general. El MTSS excluye los domingos sólo para el trabajador RURAL. Sí están
//         sourceados los feriados (art. 1: "dentro del que no se computarán los feriados") y los
//         sábados (MTSS: "deben ser computados por no ser feriados", Dec. 497/78). Se publica la
//         ausencia, no un dato inventado.
//       · "comunicar las fechas" sin destinatario se leía como un aviso al trabajador. El art. 5
//         dice a quién: "al Instituto Nacional del Trabajo y Servicios Anexados". Y hoy se
//         instrumenta por Decretos 648/990 y 658/991 (listados firmados en el Libro Único), no
//         ante la Inspección General del Trabajo.
//
// TERCERA PASADA (2026-08-10). Las dos correcciones `.bis` de arriba arreglaron la guía donde
// se encontró el error y dejaron la MISMA afirmación falsa publicada en otras, con el sitio
// contradiciéndose de frente:
//
//  5. La AFAP no es obligatoria para todos (`jubilacion-y-afap-como-funciona-uruguay`,
//     `reforma-jubilatoria-uruguay-que-cambia`, `elegir-o-cambiar-de-afap-uruguay` y, de refilón,
//     `planificar-tu-retiro-uruguay`). Decían "el aporte a la AFAP es obligatorio", "el régimen
//     mixto pasa a ser obligatorio" y "parte de tu aporte va sí o sí a una AFAP" mientras la guía
//     del recibo —que la de la reforma linkea— ya decía lo contrario ("hoy no está entrando nada
//     a tu cuenta AFAP"), y `utils/afapRevocation.ts` también ("aportás a la AFAP sólo por la
//     parte del sueldo que supera el tope"). Verificado en el art. 22 de la Ley 20.130 (IMPO,
//     texto vigente): el reparto 10+5 alcanza a quien tuvo su "primer ingreso al mercado de
//     trabajo" desde el 1/12/2023, y su inciso final deja los arts. 7 y 8 de la Ley 16.713
//     "aplicables exclusivamente a los afiliados al Banco de Previsión Social que, antes de la
//     fecha indicada en el numeral 4) del artículo 6°, estuvieren comprendidos en los Títulos I a
//     IV". O sea: viejo + por debajo del tope A + sin la opción del art. 8 = NADA a la AFAP.
//     El guard es ahora de CATÁLOGO, no de dos slugs: ningún bloque puede llamar obligatorio al
//     aporte a la AFAP (ni dar el reparto por universal) sin nombrar la cohorte al lado.
//
//  6. El corte por cohorte estaba escrito en absoluto (`entender-tu-recibo-de-sueldo-uruguay`,
//     `salario-minimo-uruguay-cuanto-es`): "el artículo 22 no te aplica". Tiene excepción en la
//     propia norma — "Las personas afiliadas antes de la fecha de vigencia […] a cualquier
//     entidad previsional que, con posterioridad a dicha fecha, ingresen por primera vez en
//     actividades comprendidas en el ámbito de afiliación de otra, se regirán por lo dispuesto en
//     el presente artículo en la nueva actividad" —, así que el "no te aplica" va acotado a
//     mientras sigas en el BPS.
//
//  7. Sobrecorrección del 4.bis en `licencia-y-salario-vacacional-uruguay`: "está obligado a
//     comunicar esas fechas, pero no a vos" le hacía leer al trabajador que no existe deber
//     alguno de avisarle. El art. 5 no se agota en la comunicación al INT: sigue con "La
//     reglamentación fijará […] y todo lo relativo a la notificación a los trabajadores y la
//     documentación que acredite el cumplimiento de la ley". El deber existe; está delegado.
//
// GUÍA NUEVA (2026-08-10): `me-certifique-subsidio-por-enfermedad-uruguay`.
// El sitio tenía 350 líneas sobre el subsidio por DESEMPLEO (`utils/unemploymentBenefit.ts` +
// `/seguro-de-paro-uruguay`) y ni una sobre el subsidio por ENFERMEDAD, que es la otra mitad de
// la misma pregunta. Todo lo publicado se leyó en fuente primaria: BPS 4774 y el texto VIGENTE
// («Documento Actualizado», no `/bases/decretos-ley-originales/`) del Decreto-Ley 14.407 y su
// reglamento, el Decreto 7/976.
//
// DOS COSAS QUE LA GUÍA NO PUBLICA, a propósito:
//
//  a. «Excepción por intervención quirúrgica». Se buscó y NO EXISTE como causal autónoma. El
//     art. 14 habla de hospitalización ("En los casos que el beneficiario haya sido hospitalizado
//     no habrá período de pérdida del subsidio, a partir de la internación") y BPS lo extiende al
//     domicilio ("En caso de internación, en la mutualista o en el domicilio, se abonará a partir
//     del primer día"). El Decreto 7/976 no la menciona: la palabra "quirúrgica" aparece ahí sólo
//     en "asistencia médica, quirúrgica y medicación", que es la prestación de salud, no el
//     disparador del pago. Se publica LA REGLA (internación) y LA AUSENCIA, no la tranquilidad
//     inventada de que una cirugía ambulatoria cobra desde el día uno.
//
//  b. «Quién paga los tres primeros días». Ni el decreto-ley ni el Decreto 7/976 los ponen a
//     cargo del empleador. La guía dice eso —que ninguna de las dos normas los cubre— y manda a
//     mirar el convenio; no inventa una obligación patronal que no está escrita.
//
// LA TRAMPA DEL TOPE, la misma que ya mordió a `unemploymentBenefit.ts` (ver ahí `BENEFIT_FLOOR`):
// el art. 27 escribe el máximo como "el triple del monto del salario mínimo nacional en su valor
// nominal" y ESA UNIDAD YA NO GOBIERNA. La cadena tiene TRES eslabones y el del medio es el que se
// saltea: art. 27 (triple del SMN, 1975) → LEY 18.725 art. 1, que "fija el monto máximo del
// subsidio por enfermedad a que refiere el artículo 27 del Decreto-Ley Nº 14.407" EN BPC (4 BPC
// desde el 1/1/2011, +1 por año hasta 8 BPC desde el 1/1/2015) → Ley 19.003, que sólo INDEXA un
// tope ya expresado en BPC: su art. 2 lit. A nombra "los montos máximos del subsidio por enfermedad
// previsto por el Decreto-Ley Nº 14.407 […] con las modificaciones de la Ley Nº 18.725" —esa
// coletilla es el eslabón— y su art. 1 EN LA REDACCIÓN VIGENTE —la del art. 739 de la Ley 19.924—
// los ajusta desde el 1/1/2021 por la variación de la BPC, convirtiendo a BPC los topes vigentes al
// 31/12/2020. (El texto ORIGINAL de 2012 decía U.R.; caso de manual de por qué se lee el
// actualizado.) Conclusión operativa: el tope no se calcula, se copia de BPS, con su fecha al lado.
//
// LA MISMA LEY 18.725 ZANJA LA BASE (corrección 2026-08-10). La guía publicaba como divergencia sin
// resolver que el art. 13 num. 2 describe una base angosta ("sueldo o jornal básico o habitual",
// sin locomoción, viáticos, horas extras…) mientras el BPS liquida sobre materia gravada, y mandaba
// al lector a pedir liquidaciones para dirimirlo. No hay nada que dirimir: el art. 2 de la Ley
// 18.725 dice que "a partir del 1º de enero de 2011, serán remuneraciones computables […] todas las
// que constituyan materia gravada". El 13.2 es la base ORIGINAL de 1975; el BPS no aplica criterio
// propio, aplica la ley vigente. Lección: si una fuente que citás nombra otra norma de refilón
// (acá, DOS veces: la lista del MTSS y la coletilla del art. 2 lit. A de la 19.003), abrila.
//
// EL RANGO DEL RÉGIMEN PÚBLICO (misma corrección). Decía "arts. 13 a 19 de la Ley 20.075" y la
// Sección II va del 13 al 29. Lo que quedaba afuera era justo la respuesta a la pregunta del
// título: el art. 20 ("Responsable de la cobertura del subsidio por enfermedad") pone el pago "a
// cargo del organismo al que pertenece el funcionario" —o sea que en el Estado NO paga el BPS,
// exactamente al revés de la premisa de la primera sección—, el 21 da la supervisión a la ONSC y el
// 22 le da potestades de control al organismo empleador.
//
// TRES RECORTES MÁS, corregidos el mismo día:
//  · BPS 4774 escribe el plazo DE DOS FORMAS y la guía citaba sólo la ambigua ("hasta 4 años
//    interrumpidos por la misma dolencia"), que leída suelta duplica el techo. El párrafo de
//    apertura de la MISMA página lo acota: "2 años alternados dentro de los últimos 4 años". Los
//    cuatro años son la VENTANA DE ACUMULACIÓN del art. 15, no el máximo a cobrar.
//  · Los requisitos de cotización van separados como los separa BPS: al jornalero/destajista, 75
//    jornales "en el año anterior a la fecha del último día trabajado"; al mensual, 3 meses "en el
//    año inmediato anterior a la enfermedad, en una o más empresas, ya sea consecutivos o
//    interrumpidamente". La coletilla de las varias empresas es SÓLO del mensual.
//  · Dos elisiones sin marcar dentro de comillas del art. 23: "dado de alta POR ASSE" (se caía el
//    sujeto, en una guía que dedica un párrafo a explicar cuál ASSE es cuál) y la admisión temporaria
//    se comunica a la IGTSS "Y AL SERVICIO NACIONAL DE EMPLEO (SENADEMP)".
//
// TRES AMPLIACIONES A GUÍAS EXISTENTES (2026-08-10), todas huecos medidos contra el barrido de
// Reddit y todas con el mismo problema de fondo: la respuesta no estaba donde la persona la busca.
//
//  A. DESPIDO INDIRECTO, en `despido-y-liquidacion-uruguay`. El término existía en el repo dos
//     veces, las dos de pasada y las dos dentro de la guía de llegadas tarde; en la guía que
//     alguien abre cuando le está pasando, no figuraba. Se publica con la salvedad de construcción
//     jurisprudencial, como el sitio ya hace con el ius variandi, porque LA AUSENCIA DE NORMA ES EL
//     DATO: el MTSS no lo lista entre los temas de su Derecho Laboral Uruguayo y su ficha de
//     "Despido (régimen común)" no lo menciona. La definición, la gravedad exigida, el "agotar los
//     medios antes" y la carga de la prueba salen de sentencias de los Tribunales de Apelaciones
//     del Trabajo leídas en la Base de Jurisprudencia Nacional Pública del Poder Judicial — no de
//     la Suprema Corte, que en materia laboral sólo ve casación, así que la atribución va al
//     tribunal que efectivamente lo dijo.
//     LOS NÚMEROS DE SENTENCIA NO SE PUBLICAN, y esto se corrigió el 2026-08-10. La primera
//     versión citaba "116/2011 del 2.º Turno" y "174/2025 del 4.º" contra una sola URL: la de la
//     BJN. Esa URL es el FORMULARIO de búsqueda —una app JSF con jsessionid que sin sesión ni JS no
//     devuelve un solo resultado—, o sea que ninguna de las frases citadas estaba en la página que
//     las respaldaba, y la BJN no da enlace permanente por sentencia. Peor: las dos frases de la
//     definición aparecen atribuidas públicamente por los estudios uruguayos que las citan a
//     T.A.T. 2.º T. Nº 389/2002 y T.A.T. 3.º T. Nº 380/2011 — otra sentencia, otro año y otro
//     turno—, y ni 116/2011 ni 174/2025 aparecen en la web abierta ni en vLex. No pudiendo
//     confirmar cuál es el número correcto, se publica la ausencia: el criterio va atribuido al
//     tribunal y al canal donde se busca, y el cuerpo dice por qué no hay número. Sí hay dos normas
//     que escriben la figura para casos puntuales, y ahí los números están: Ley 18.561 arts. 11 y
//     12 (acoso sexual: seis mensualidades acumulables + presunción de represalia a 180 días) y
//     Decreto-Ley 15.180 art. 9 en su redacción vigente (Ley 18.399).
//     El paso previo al juicio va con su norma: Ley 18.572 art. 3 ("Antes de iniciarse juicio en
//     materia laboral, deberá tentarse la conciliación previa") y Ley 18.091 art. 3, que es el que
//     manda la interrupción de la prescripción. Ojo con la cadena: la 18.091 remite al art. 10 del
//     Decreto-Ley 14.188, que es el que la Ley 18.572 sustituyó; la remisión vieja no vuelve
//     inexistente al efecto interruptivo, sólo hay que leerlo contra el régimen que hoy rige.
//     El contraste probatorio es el corazón de la sección: en el despido común la Ley 12.597 art.
//     10 pone la prueba en el EMPLEADOR ("deberá probar los hechos constitutivos de la notoria mala
//     conducta"); en el indirecto se invierte y es el trabajador quien prueba (CGP art. 139.1). Si
//     eso no queda escrito, el lector se va de la empresa creyendo que cobra seguro.
//
//  B. TRABAJO DOMÉSTICO, en la misma guía. Es la única familia del corpus donde quien pregunta es
//     el EMPLEADOR. OJO CON EL MAPA DEL CORPUS: la primera versión de este encabezado decía que la
//     única mención del sitio vivía en un JSDoc de `wageCouncils.ts` que no se renderiza, y es
//     falso. El sitio ya trataba el doméstico en tres lugares que SÍ se renderizan —
//     `unemploymentBenefit.ts` (requisitos propios del seguro de paro doméstico: 180 días / 150
//     jornales / 6 BPC, y otra vez en COVERAGE_RULES), `pages/cuanto-me-tienen-que-pagar-uruguay.vue`
//     (el doméstico como ámbito de negociación aparte) y `moneyApps.ts` (la app BPS Trabajo
//     Doméstico)—. Lo que faltaba no era el sector: era el ángulo despido/registro/aportes escrito
//     para quien contrata. Va todo con la Ley 18.065 y el Decreto 224/007 al lado (jornada,
//     descansos propios con y sin retiro, indemnización DESDE LOS 90 DÍAS CORRIDOS, inspección
//     domiciliaria sólo con orden judicial) más BPS para el registro y los aportes.
//     EL TOPE DE SEIS MENSUALIDADES ES DEL MENSUAL, NO DEL JORNALERO. El art. 7 de la 18.065
//     nombra a los dos ("tanto mensuales como jornaleros") y remite "en lo demás" al régimen
//     general — y el régimen general son DOS regímenes, no uno. La ficha del MTSS que esta guía ya
//     citaba lo dice: el jornalero cobra 25 jornales por año si completó 240 jornadas (2 jornales
//     cada 25 trabajados si no las completó), con 150 jornales de tope y SIN derecho por debajo de
//     100 jornales. En el doméstico eso no es un detalle: la jornalera de dos o tres días por
//     semana es justo quien puede quedar por debajo de las 100 jornadas.
//     EL MÍNIMO EN PESOS NO SE PUBLICA: lo fija el laudo del Grupo 21 del Consejo de Salarios y
//     caduca por ronda —desde el 1/7/2026 hay tres categorías, cuidados/general/cocina, cada una
//     con el suyo—, así que se publica el canal (BPS/MTSS) y no la cifra.
//
//  C. DEEL / PAYONEER Y EL BPS, en `trabajar-para-el-exterior-desde-uruguay`. El mito a desarmar
//     era "sólo una entidad local puede inscribirse como empleador": el BPS tiene un trámite
//     específico para empresas extranjeras SIN establecimiento permanente (formulario REC. 211,
//     dentro del mes en curso de inicio de actividades) y el timbre "será incluido en la cuenta de
//     la empresa", o sea que la firma del exterior queda con cuenta propia. Lo verificable después
//     es la historia laboral nominada (Consultar mis aportes, constancia con QR). NO se comparan
//     plataformas —eso cambia por producto y por país— y se dice explícitamente por qué. Del lado
//     de DGI va la obligación de documentar y el calendario del CFE (Resolución 2548/2023: desde el
//     1/1/2025 todo contribuyente de IVA, incluso IVA mínimo).
//     LA LISTA DE EXCEPTUADOS VA COMPLETA O NO VA: son SIETE en la página de efactura y la primera
//     versión publicaba cinco, presentadas como si fueran todas. Faltaban los que realizan
//     exclusivamente actos de agregación de valor en la construcción sobre inmuebles y los
//     exonerados de todos los impuestos de DGI por todas sus operaciones (salvo usuarios de zona
//     franca) — o sea, alguien que agrega valor en construcción leía que le tocaba emitir CFE
//     cuando la resolución lo exceptúa. Corregido el 2026-08-10 en el cuerpo, en la FAQ y en la
//     etiqueta de la fuente, que es donde el lector la ve presentada como cita.
import type { Guide } from './guides'
import { SMN_TABLA, SMN_TRAMOS, smnPesos } from './salarioMinimo'

const [smnJulio27, smnEnero27, smnJulio26] = SMN_TRAMOS as [
  (typeof SMN_TRAMOS)[number],
  (typeof SMN_TRAMOS)[number],
  (typeof SMN_TRAMOS)[number],
]

export const redditGuides: readonly Guide[] = [
  {
    slug: 'no-pagar-prestamo-e-irse-del-pais-uruguay',
    title: '¿Qué pasa si no pago un préstamo y me voy?',
    description:
      'No pagar un préstamo no es delito: la Constitución prohíbe la prisión por deudas (art. 52). Hay juicio ejecutivo y embargo, e irte del país no lo borra.',
    tag: 'DEUDA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'La regla: no pagar no es delito, y no hay cárcel por deudas',
        body: 'En Uruguay no pagar un préstamo no es delito: es un incumplimiento civil de un contrato, como no pagar el alquiler o una factura. No existe la prisión por deudas, con una única excepción: la deuda de alimentos (pensión alimenticia).',
        blocks: [
          {
            type: 'list',
            items: [
              '**Constitución, artículo 52:** «Nadie podrá ser privado de su libertad por deudas».',
              '**Pacto de San José de Costa Rica, artículo 7.7:** repite la regla. Uruguay lo ratificó por la Ley 15.737.',
              '**Deudas bancarias, comerciales o de tarjeta:** nunca llevan a la cárcel por el solo hecho de no pagarlas.',
            ],
          },
          {
            type: 'text',
            text: 'Entonces «me van a meter preso» es falso para un préstamo común. Pero sí hay consecuencias, y bastantes, por la vía civil.',
          },
        ],
      },
      {
        heading: 'Lo que sí pasa: mora, juicio ejecutivo y embargo',
        body: 'El banco no llama a la policía: activa el cobro civil. Corren intereses, suele venir un juicio ejecutivo con embargo y quedás en el registro negativo.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Mora',
                text: 'Primero corren la mora y los intereses moratorios sobre el saldo vencido.',
              },
              {
                title: 'Estudio jurídico',
                text: 'Después el banco suele ceder el vale a un estudio jurídico, que promueve el juicio ejecutivo.',
              },
              {
                title: 'Condena y embargo',
                text: 'El pagaré que firmaste al sacar el préstamo es «título ejecutivo»: el juez condena a pagar y decreta el embargo genérico de tus bienes.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Te enterás con el embargo trabado',
            text: 'El juez decreta el embargo ANTES de notificarte la demanda (Código General del Proceso, arts. 353 a 355).',
          },
          {
            type: 'list',
            items: [
              '**Tope de intereses:** si superan los topes que publica el BCU se configura usura (Ley 18.212) y el acreedor pierde el derecho a cobrar esos intereses y cargos.',
              '**Registro negativo:** para muchos es la consecuencia más dura y más larga.',
            ],
          },
        ],
      },
      {
        heading: '«No tengo bienes ni ingresos, vivo con mi madre»: qué pueden embargar',
        body: 'Sólo tu propio patrimonio responde por tu deuda: los bienes de tu madre no se tocan, salvo que hayas puesto bienes tuyos a su nombre para esconderte. Si no tenés nada registrable ni ingresos formales, puede no haber nada útil para embargar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Casa y cuenta de tu madre:** están fuera. La garantía del acreedor son «los bienes todos del deudor», no los de un tercero (Código Civil, art. 2372).',
              '**Bienes tuyos a nombre de ella:** si los pusiste así para esconderte, hay acción revocatoria.',
              '**Sueldo, jubilación y pensión:** son inembargables por deuda bancaria común, aunque consigas un empleo en blanco.',
              '**Tributos o alimentos:** sólo por estas deudas se retiene hasta un tercio de esos ingresos (CGP art. 381).',
              '**Muebles y herramientas:** también son inembargables los muebles del hogar y las herramientas de tu oficio.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La deuda sigue',
            text: '«no tener nada hoy» no borra la deuda.',
          },
        ],
      },
      {
        heading: 'La deuda no desaparece, y la prescripción no corre por irte',
        body: 'Que hoy no haya nada para embargar no extingue la deuda: sigue sumando intereses y la sentencia conserva fuerza ejecutiva por años. La prescripción existe, pero no opera sola, e irte del país no suspende ni acelera el plazo.',
        blocks: [
          {
            type: 'text',
            text: 'Si mañana comprás un auto, heredás o cobrás en blanco, te lo pueden ejecutar reiterando el embargo (CGP arts. 371 y ss.).',
          },
          {
            type: 'stats',
            stats: [
              {
                value: '4 años',
                label: 'Prescripción de la acción del vale',
                note: 'Según el instrumento. Código Civil art. 1216, reforma de la LUC',
              },
              {
                value: '10 años',
                label: 'Prescripción de la acción personal ordinaria',
                note: 'Mismo artículo',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**Hay que oponerla:** se plantea como excepción en el juicio. El juez no puede declararla de oficio (art. 1191).',
              '**Vuelve a cero si te demandan:** la demanda del banco la interrumpe.',
              '**Vuelve a cero si reconocés la deuda:** por ejemplo, si pagás una cuota o refinanciás.',
              '**Fugarte no la «asegura»:** el plazo corre igual.',
            ],
          },
        ],
      },
      {
        heading: 'Irte a Brasil no borra nada (y puede complicarlo)',
        body: 'Mudarte al exterior no extingue la deuda ni frena el juicio, que sigue acá. Cobrarte en Brasil es posible pero engorroso, y apenas volvés a Uruguay te ejecutan directo. Además, irte «para no pagar» puede llegar a ser delito.',
        blocks: [
          {
            type: 'text',
            text: 'Por el costo, para montos chicos casi nunca se persigue afuera, pero el acreedor conserva ese derecho. Para cobrarte en Brasil, el banco necesitaría:',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Sentencia', text: 'Una sentencia firme uruguaya.' },
              {
                title: 'Reconocimiento',
                text: 'Pedir que se reconozca por el Protocolo de Las Leñas del Mercosur (Ley 16.971), con homologación exclusiva del Superior Tribunal de Justiça.',
              },
              { title: 'Ejecución', text: 'Ejecutarla después, con abogado allá.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Riesgo de insolvencia fraudulenta',
            text: 'El Código Penal (art. 255) contempla al deudor que «se traslada al extranjero» para sustraerse al pago. Es un delito de instancia privada: lo denuncia el acreedor, y recién tras fracasar el cobro civil.',
          },
        ],
      },
      {
        heading: 'Cuándo el impago se vuelve penal, y las salidas legítimas',
        body: 'No pagar no alcanza para que haya estafa: tiene que haber engaño o ardid desde el inicio, con intención de no devolver ya al contratar (Código Penal art. 347). Si no podés pagar, la salida es renegociar, no irte.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Puede ser estafa:** por ejemplo, declarar ingresos falsos o usar identidad ajena.',
              '**En principio queda en lo civil:** tomar un preaprobado real, con tus datos verdaderos, y después no poder pagar.',
              '**El riesgo no es sólo teórico:** es casuístico y de prueba difícil, pero existe.',
              '**Si te fugás:** la deuda no se borra, te arruina el crédito por años y puede escalar de lo civil a lo penal.',
            ],
          },
          { type: 'text', text: 'Las salidas legítimas:' },
          {
            type: 'list',
            items: [
              '**Si estás sin ingresos:** no tomes el préstamo.',
              '**Si ya estás endeudado:** renegociá o refinanciá con el banco antes de caer en mora.',
              '**Canales legítimos:** Defensa del Consumidor del MEF (Ley 17.250), los topes de usura del BCU y el Consultorio Jurídico gratuito de la UdelaR.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Consultá a un abogado',
            text: 'Esto es información general, no asesoramiento legal para tu caso.',
          },
        ],
      },
    ],
    related: [
      { label: 'Saldar y negociar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Salir del Clearing', to: '/salir-del-clearing' },
      { label: 'Refinanciar deudas', to: '/guias/refinanciar-deudas-uruguay' },
      {
        label: 'Ser garante o codeudor: riesgos',
        to: '/guias/ser-garante-o-codeudor-riesgos-uruguay',
      },
    ],
    faqs: [
      {
        q: '¿Puedo ir preso por no pagar un préstamo en Uruguay?',
        a:
          'No. No pagar un préstamo es un incumplimiento civil, no un delito, y en Uruguay no existe prisión por deudas: lo garantizan la Constitución (art. 52) y el Pacto de San José de Costa Rica (art. 7.7).\n' +
          'La única excepción es la deuda de alimentos, no las deudas bancarias o de tarjeta.\n' +
          'Otra cosa son estas figuras penales, que son excepcionales y hay que probarlas, pero existen:\n' +
          '- Estafa: si desde el inicio hubo engaño.\n' +
          '- Insolvencia fraudulenta: si te fugás del país ocultando bienes para no pagar.',
      },
      {
        q: 'Si no tengo bienes ni trabajo formal, ¿pueden embargarme algo?',
        a:
          'Si no tenés bienes registrables ni ingresos formales, en los hechos puede no haber nada útil para embargar. Pero la deuda no desaparece: sigue con intereses y te la pueden ejecutar si en el futuro adquirís bienes o ingresos.\n' +
          'Hay cosas que son inembargables:\n' +
          '- Sueldo, jubilación y pensión: aunque consigas empleo en blanco, no se embargan por una deuda bancaria común. Solo se retiene hasta un tercio por deudas tributarias o pensión alimenticia (CGP art. 381).\n' +
          '- Muebles y herramientas: también son inembargables los muebles del hogar y las herramientas de tu oficio.',
      },
      {
        q: '¿Pueden embargar la casa o la cuenta de mi madre por mi deuda?',
        a:
          'No. Solo tu propio patrimonio responde por tu deuda: la casa, la cuenta y los bienes de tu madre están fuera de alcance por una deuda que es tuya.\n' +
          '- Qué dice la norma: la garantía del acreedor son «los bienes todos del deudor», no los de un tercero (Código Civil art. 2372).\n' +
          '- La única salvedad: que le hayas traspasado bienes tuyos a nombre de ella para esconderte del acreedor. En ese caso se puede atacar ese traspaso con la acción revocatoria (pauliana).\n' +
          '- Qué alcanza esa acción: bienes que eran tuyos, no el patrimonio propio de tu madre.',
      },
      {
        q: 'Si me voy a Brasil y no vuelvo, ¿se borra la deuda?',
        a:
          'No. Irte del país no extingue la deuda ni frena el juicio, que sigue su curso en Uruguay, y la prescripción tampoco corre a tu favor por ausentarte.\n' +
          'Esto es lo que puede pasar:\n' +
          '- Si te quedás en Brasil: cobrarte ahí es posible pero costoso. El banco necesita sentencia firme uruguaya y homologación ante el STJ vía Protocolo de Las Leñas (Ley 16.971), algo que rara vez se hace por montos chicos.\n' +
          '- Si reingresás a Uruguay: apenas lo hacés te ejecutan directo, y el antecedente en el Clearing y el BCU te espera.\n' +
          '- Si te vas «para no pagar»: peor aún, puede configurar insolvencia fraudulenta (Código Penal art. 255).',
      },
      {
        q: '¿La deuda prescribe si dejo pasar el tiempo?',
        a:
          'Puede prescribir, pero no es tan simple. Según el instrumento, la acción del vale/pagaré prescribe a los 4 años y la acción personal ordinaria a los 10 (Código Civil art. 1216, reforma de la LUC).\n' +
          'Tres advertencias:\n' +
          '- No opera sola: hay que oponerla como excepción en el juicio (el juez no la declara de oficio, art. 1191).\n' +
          '- Se interrumpe y vuelve a cero: si el banco te demanda o si vos reconocés la deuda (pagar una cuota, refinanciar).\n' +
          '- Irte del país: no la suspende ni la acelera.\n' +
          'No es una estrategia para «esperar y evadir».',
      },
      {
        q: '¿Qué conviene hacer si tengo un preaprobado pero no puedo pagarlo?',
        a:
          'Si estás sin ingresos, lo más sano es no tomarlo. Si ya tenés deudas, lo mejor es renegociar o refinanciar con la institución antes de caer en mora.\n' +
          '- Qué es un preaprobado: una oferta comercial del banco, no plata que te sobre.\n' +
          '- Sin capacidad de pago: solo te endeuda y te arruina el historial en el Clearing y el BCU por años.\n' +
          '- Al renegociar o refinanciar: reprogramar plazos, bajar la cuota, unificar.\n' +
          'Y tenés canales legítimos:\n' +
          '- El Área de Defensa del Consumidor del MEF (Ley 17.250).\n' +
          '- Los topes de usura del BCU.\n' +
          '- El Consultorio Jurídico gratuito de la Facultad de Derecho de la UdelaR.',
      },
    ],
  },
  {
    slug: 'como-rescindir-contrato-alquiler-uruguay',
    title: 'Rescindir alquiler: preaviso y garantía',
    description:
      'El preaviso y la salida anticipada dependen del contrato y régimen. Telegrama, trámite de CGN, entrega de llaves y retiro del depósito.',
    tag: 'ALQUILER',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Salir antes y no renovar son situaciones distintas',
        body: 'Para irte durante el plazo, revisá si hay una cláusula que lo permita, un acuerdo con el arrendador o una causa legal aplicable. Si el contrato va a vencer, revisá por separado cómo evitar una renovación o prórroga.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Antes de fijar la mudanza:** identificá el régimen del alquiler, su vencimiento y la cláusula de salida anticipada.',
              '**Base legal:** el contrato obliga a las partes y puede terminarse de común acuerdo, según los artículos 1291 y 1294 del Código Civil.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Seis meses o un año',
            text: 'No des por hecho que cumplir ese tiempo te habilita a salir sin otras condiciones.',
          },
          {
            type: 'text',
            text: 'Fuentes sobre régimen de salida, comunicaciones y trámite CGN consultadas el 8/11/2026; documentación BHU consultada el 3/11/2026.',
          },
        ],
      },
      {
        heading: 'Qué significan los 30 días del régimen sin garantía',
        body: 'En el régimen especial sin garantía de la LUC, los treinta días son para avisar que no querés la prórroga al vencer. No son una autorización general para irte en cualquier momento.',
        blocks: [
          {
            type: 'text',
            text: 'No todo alquiler sin depósito pertenece a ese régimen. El artículo 421 de la Ley 19.889 exige todo esto en conjunto:',
          },
          {
            type: 'list',
            items: [
              'Destino de vivienda.',
              'Ausencia de garantías de cualquier naturaleza.',
              'Contrato escrito.',
              'Plazo y precio expresos.',
              'Que las partes hayan manifestado su voluntad de acogerse a ese régimen.',
            ],
          },
          {
            type: 'text',
            text: 'Para esos contratos, el artículo 422 prevé la prórroga si ninguna parte notifica lo contrario dentro de los treinta días anteriores al vencimiento.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Otro régimen o salida anticipada',
            text: 'Verificá la cláusula y la norma aplicable; no traslades automáticamente ese plazo.',
          },
        ],
      },
      {
        heading: 'Preaviso y penalidad: pedí el fundamento de cada importe',
        body: 'No apliques por defecto sesenta días de preaviso ni uno o dos meses de penalidad. Antes de aceptar una liquidación, pedí un detalle de cada concepto y su fundamento.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En el contrato**, buscá qué cláusula permite terminar antes, desde cuándo puede usarse, cómo exige comunicarlo y qué costo establece.',
              '**Si acordás la salida** con el arrendador, dejá por escrito la fecha de finalización, la entrega de llaves y los saldos que se reconocen.',
              '**La penalidad por salida anticipada** es distinta de los alquileres, servicios o daños que se reclamen.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Artículo 1785 del Código Civil',
            text: 'Prevé que el arrendatario pague el precio del tiempo que falta si devuelve la cosa antes del término convenido. No todos los contratos deben liquidarse igual: aplicarlo requiere revisar el régimen, las cláusulas de salida y los acuerdos o causas legales que correspondan.',
          },
        ],
      },
      {
        heading: 'Cómo comunicar la salida y conservar prueba',
        body: 'Usá el medio que corresponda según el contrato, el régimen y el trámite de la garantía, y guardá las respuestas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En la comunicación**, identificá el contrato y dejá clara la fecha que proponés.',
              '**Si se exige telegrama colacionado** o actuación notarial, cumplí esa formalidad y conservá la constancia de contenido y recepción.',
            ],
          },
          {
            type: 'text',
            text: '**Correo o WhatsApp:** la Ley 18.600 reconoce valor jurídico a los documentos electrónicos, pero mantiene las reglas que rigen cada acto. No permite afirmar que cualquiera sea suficiente para rescindir, ni que nunca pueda servir como prueba.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si hay discusión',
            text: 'Si se discuten la recepción, la firma o el plazo, consultá antes de dar por terminado el alquiler.',
          },
        ],
      },
      {
        heading: 'Con garantía CGN hay que tramitar la rescisión',
        body: 'No basta con avisar informalmente al garante ni con mudarte para considerar cerrado el contrato: hay que tramitar la rescisión ante la CGN.',
        blocks: [
          {
            type: 'text',
            text: 'Según la ficha de CGN actualizada el 4/11/2026, el camino depende del plazo del contrato. Seguí la ficha y su documentación según tu situación.',
          },
          {
            type: 'list',
            items: [
              '**Plazo vencido:** la ficha permite gestionar la entrega.',
              '**Contrato vigente:** pide autorización del arrendador o, cuando corresponda, la aplicación de la cláusula de rescisión anticipada emitida por sus inspectores.',
              '**Vía con inspección:** se presenta el formulario firmado y se entregan las llaves con la finca vacía y limpia. La agenda es en línea y la presentación continúa presencialmente.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Las deudas siguen',
            text: 'La CGN aclara que rescindir no extingue las deudas pendientes.',
          },
        ],
      },
      {
        heading: 'Entrega de llaves, depósito y otras garantías',
        body: 'Coordiná la entrega y guardá una constancia con la fecha, el estado de la vivienda y los saldos que queden pendientes. El fin del alquiler no libera automáticamente el depósito en el BHU.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Depósito en el BHU:** usá los requisitos de retiro de esa cuenta. La documentación consultada el 3/11/2026 distingue el retiro autorizado y el desacuerdo que requiere la vía judicial.',
              '**Otra garantía:** consultá su procedimiento de cierre y conservá la confirmación.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuánto se retira del BHU',
            text: 'El fin del alquiler no habilita a una parte a decidir por sí sola cuánto retirar. La guía específica explica el trámite y sus límites.',
          },
        ],
        links: [
          {
            label: 'Retirar el depósito de alquiler y resolver desacuerdos',
            to: '/guias/deposito-de-alquiler-uruguay',
          },
        ],
      },
    ],
    related: [
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Derechos del inquilino', to: '/guias/derechos-del-inquilino-uruguay' },
      { label: 'El depósito de alquiler', to: '/guias/deposito-de-alquiler-uruguay' },
    ],
    steps: [
      {
        name: 'Identificá régimen y vencimiento',
        text: 'Leé la cláusula de salida anticipada y separala de las condiciones para no renovar al vencimiento.',
      },
      {
        name: 'Revisá fechas y saldos',
        text: 'Comprobá el preaviso y los importes aplicables a tu contrato. Si pactás una salida, dejá sus condiciones por escrito.',
      },
      {
        name: 'Comunicá por el medio correspondiente',
        text: 'Seguí la formalidad del contrato o trámite y guardá el contenido, la constancia de recepción y la respuesta.',
      },
      {
        name: 'Tramitá el cierre de la garantía',
        text: 'Con CGN, consultá la ficha de rescisión y presentá la autorización, formulario y demás documentación que corresponda. Con otro garante, revisá su procedimiento.',
      },
      {
        name: 'Documentá la entrega y el retiro',
        text: 'Conservá la entrega de llaves, el estado de la vivienda y la liquidación de saldos. Gestioná por separado el retiro del depósito si existe.',
      },
    ],
    sources: [
      {
        label: 'Artículo 1785: devolución antes del término y precio del tiempo restante',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1785',
        publisher: 'IMPO — Código Civil',
      },
      {
        label: 'Artículo 1291: efectos del contrato y buena fe',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1291',
        publisher: 'IMPO — Código Civil',
      },
      {
        label: 'Artículo 1294: extinción de obligaciones por mutuo consentimiento',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1294',
        publisher: 'IMPO — Código Civil',
      },
      {
        label: 'Artículo 421: requisitos conjuntos del régimen sin garantía',
        url: 'https://www.impo.com.uy/bases/leyes/19889-2020/421',
        publisher: 'IMPO — Ley 19.889',
      },
      {
        label: 'Artículo 422: plazo y prórroga del contrato sin garantía',
        url: 'https://www.impo.com.uy/bases/leyes/19889-2020/422',
        publisher: 'IMPO — Ley 19.889',
      },
      {
        label: 'Artículo 458: normas complementarias del régimen sin garantía',
        url: 'https://www.impo.com.uy/bases/leyes/19889-2020/458',
        publisher: 'IMPO — Ley 19.889',
      },
      {
        label: 'Artículo 1: documentos electrónicos y conservación de las reglas del acto',
        url: 'https://www.impo.com.uy/bases/leyes/18600-2009/1',
        publisher: 'IMPO — Ley 18.600',
      },
      {
        label: 'Rescisiones de contratos con garantía CGN: requisitos y entrega de la finca',
        url: 'https://www.gub.uy/tramites/rescisiones-contratos-alquiler-relacionados-servicio-garantia-alquileres-cgn',
        publisher: 'MEF — Contaduría General de la Nación',
      },
      {
        label: 'Inquilinos: rescisión, inspección, servicios y deuda pendiente',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/politicas-y-gestion/inquilinos',
        publisher: 'MEF — Servicio de Garantía de Alquileres',
      },
    ],
  },
  {
    slug: 'garantias-de-alquiler-uruguay',
    title: 'Garantía de alquiler: 3 % mensual o prima',
    description:
      'Contaduría, ANDA y el fondo estatal cobran 3 % mensual; las aseguradoras, del 50 al 72 % de un mes por año. Topes del 30 al 50 % del sueldo.',
    tag: 'GARANTÍAS',
    updatedAt: '2026-12-29',
    sections: [
      {
        heading: 'Qué es una garantía y por qué te la piden',
        body: 'Es un tercero que responde por vos si dejás de pagar el alquiler. Te la piden porque el propietario quiere seguridad de que va a cobrar, y sin ella casi ninguna inmobiliaria te toma la solicitud.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Garantía:** la emite una institución que cobra por el riesgo. Si tiene que pagar, después te lo reclama a vos.',
              '**Garante propietario:** una persona con un inmueble en Uruguay que responde por vos. No cuesta plata, pero depende de a quién conozcas y el propietario puede rechazarla.',
              '**Depósito:** no es lo mismo que la garantía. Es plata tuya inmovilizada, que vuelve al final del contrato si no dejás deudas ni daños.',
            ],
          },
          {
            type: 'text',
            text: 'Qué garantía podés usar no lo elegís del todo: cada una pide un tipo de ingreso y una antigüedad mínima, y pone un tope al alquiler que te garantiza, atado a lo que ganás.',
          },
        ],
        links: [
          {
            label: 'Cuál conviene, para tu alquiler y tu sueldo',
            to: '/mejores-garantias-de-alquiler-uruguay',
          },
          { label: 'El depósito de alquiler', to: '/guias/deposito-de-alquiler-uruguay' },
        ],
      },
      {
        heading: 'La comparativa, en una tabla',
        body: 'Éstas son las siete garantías que más se piden en Uruguay, en tres familias: las que descuentan de tu sueldo o pasividad, los seguros de fianza y el fondo del Ministerio.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Retención (Contaduría, ANDA y FIDECIU):** sin prima adelantada. Te descuentan el alquiler y se quedan con un porcentaje mensual.',
              '**Seguros (Porto Seguro, Sura y Mapfre):** pagás una prima. Le cubren al propietario alquiler impago, daños y consumos, y después te lo reclaman a vos.',
              '**Fondo de Garantía de Alquiler del Ministerio:** no compite con las demás. Es para ingresos formales bajos y te excluye si ya calificás en la Contaduría.',
            ],
          },
          { type: 'text', text: 'Qué precio publica cada una:' },
          {
            type: 'list',
            items: [
              '**Cobran el 3 %:** la Contaduría, ANDA y el fondo del Ministerio. En los dos programas estatales se cobra a cada parte.',
              '**Tiene simulador público:** Porto Seguro. En diciembre de 2026 daba el 72 % de un mes de alquiler por año.',
              '**No publican su precio:** FIDECIU, Sura y Mapfre. Hay que pedir cotización.',
            ],
          },
        ],
        table: {
          headers: ['Garantía', 'Cuánto cuesta', 'Cuánto podés alquilar', 'Quién puede', 'Demora'],
          rows: [
            [
              'Contaduría (SGA)',
              '3 % del alquiler a cada parte, más retención de IRPF salvo exoneración',
              'hasta el 50 % del sueldo o pasividad nominal',
              'públicos con 6 meses, privados de empresas inscriptas en el SGA con 6 meses, jubilados',
              'no publica el plazo',
            ],
            [
              'ANDA',
              '3 % mensual del alquiler más la cuota social',
              'hasta el 40 % del ingreso nominal',
              'privados con 4 meses, públicos con 1 mes, jubilados, independientes con certificado',
              '24 a 48 horas hábiles',
            ],
            [
              'Porto Seguro',
              '72 % de un mes de alquiler por año, según su simulador',
              'hasta el 30 % del ingreso líquido (se suman hasta 5 personas)',
              'inquilinos sin fiador; el análisis vale 60 días',
              'análisis en el día',
            ],
            [
              'Sura',
              'no publica el costo: cotizá por la app o garantia@segurossura.com.uy',
              'no publica el tope',
              'dependientes, independientes con 1 año, jubilados menores de 80, rentistas',
              'no publica el plazo',
            ],
            [
              'Mapfre',
              'no publica el costo (entre el 65 y el 80 % de un mes por año, según corredores)',
              'hasta el 30 % de los ingresos declarados (se suman hasta 5 personas)',
              'dependientes con 3 meses, independientes y rentistas con 1 año, jubilados',
              'resultado en plazo breve; 30 días para contratar',
            ],
            [
              'Fondo de Garantía de Alquiler (MVOTMA/ANV)',
              'trámite gratis; después 3 % mensual a cada parte más un depósito único',
              'hasta 18 UR (21 UR en vivienda promovida); jóvenes 22,5 UR',
              'núcleos con ingresos formales de 15 a 100 UR; jóvenes de 18 a 29',
              '120 días para conseguir vivienda una vez aprobado',
            ],
            [
              'FIDECIU',
              'no publica el costo',
              'hasta el 40 % del ingreso (30 % jubilados)',
              'dependientes con 6 meses, pasivos, independientes con documentación',
              'precalificación en el día; garantía en 48 horas',
            ],
          ],
        },
      },
      {
        heading: 'Contaduría General de la Nación: la del Estado',
        body: 'El Servicio de Garantía de Alquileres (SGA) de la Contaduría General de la Nación no es sólo para funcionarios públicos: también entran jubilados y pensionistas, y empleados de empresas privadas inscriptas en el registro del SGA, con 6 meses de antigüedad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Costo:** la solicitud no tiene costo, pero una vez que arranca el descuento se cobra el 3 % del alquiler a cada parte.',
              '**Tope:** el alquiler puede llegar al 50 % del sueldo, jubilación o pensión nominal.',
              '**IRPF:** sobre el alquiler se retiene el 10,5 %, salvo que tramites la exoneración.',
              '**Pago al propietario:** sólo por transferencia bancaria, en los primeros días hábiles del mes. Las propias páginas oficiales no coinciden en el día exacto.',
              '**Antigüedad del servicio:** es el trámite más viejo del país.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No lo pidas antes de tiempo',
            text: 'Necesitás el Informe de Líquido Disponible, que vence a los 30 días corridos de emitido.',
          },
        ],
      },
      {
        heading: 'ANDA: afiliarte y descontar del sueldo',
        body: 'ANDA es una asociación mutual: primero te hacés socio y después pedís la garantía. Cuesta el 3 % mensual del alquiler garantizado, más la cuota social.',
        blocks: [
          {
            type: 'table',
            caption: 'Antigüedad según cómo trabajes',
            headers: [{ title: 'Tu situación' }, { title: 'Qué piden' }],
            rows: [
              ['Dependiente privado', '4 meses'],
              ['Público presupuestado', '1 mes'],
              ['Jubilado o pensionista', 'Ninguna'],
              ['Independiente', 'Certificado de contador o escribano'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Tope:** hasta el 40 % de tu ingreso nominal, más que las aseguradoras y menos que Contaduría.',
              '**Respuesta:** en 24 a 48 horas hábiles, con la documentación completa.',
              '**Contrato:** de 1 año como mínimo.',
              '**Qué cubren:** el alquiler, los daños según su propia tabla de desperfectos y los gastos del inmueble que te tocan a vos.',
              '**Cobro del propietario:** el 14 de cada mes.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Sumá la cuota social',
            text: 'El simulador de ANDA la mostraba en $ 831 por mes en diciembre de 2026. Agregala al 3 % antes de comparar contra un seguro.',
          },
        ],
      },
      {
        heading: 'Porto Seguro: análisis en el día',
        body: 'Porto Seguro es de las que resuelven antes: hace el análisis de crédito en el día y no te pide fiador solidario. Podés empezar sin tener el apartamento elegido, porque el análisis queda vigente 60 días.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué le cubre al propietario',
            headers: [{ title: 'Concepto' }, { title: 'Hasta' }],
            rows: [
              [
                'Alquiler impago, con honorarios de abogado y costas judiciales incluidos',
                '36 meses',
              ],
              ['Daños al inmueble', '5 veces el valor del alquiler'],
              ['Gastos comunes, tributos domiciliarios y saneamiento', '30 % del alquiler mensual'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Costo:** el 72 % de un mes de alquiler por año, según su simulador en diciembre de 2026.',
              '**Formas de pago:** por el portal, en Abitab o Redpagos, por débito automático o en cuotas con tarjeta.',
            ],
          },
        ],
      },
      {
        heading: 'Sura: 24 meses y consumos',
        body: 'Sura cubre hasta 24 meses de alquiler impago, menos que Porto y Mapfre, pero detalla bien los consumos: OSE, UTE y gas hasta el 25 % del alquiler mensual, con tope de 6 meses.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Gastos comunes:** hasta el 35 % del alquiler mensual, con tope de 24 meses.',
              '**Daños:** hasta 5 veces el valor del alquiler.',
              '**También incluye:** una cobertura de accidentes personales y la gestión del desalojo por incumplimiento.',
            ],
          },
          { type: 'text', text: 'A quiénes aceptan y qué les piden:' },
          {
            type: 'list',
            items: [
              '**Dependientes:** trabajadores nacionales y extranjeros.',
              '**Independientes:** con 1 año de actividad.',
              '**Jubilados y pensionistas:** menores de 80 años.',
              '**Perceptores:** de renta o pensión alimenticia.',
              '**Unipersonal o sociedad de hecho:** 1 año y certificados de BPS y DGI al día.',
              '**Empresas:** 2 años.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El costo no está publicado',
            text: 'Se cotiza por la app de Sura o escribiendo a garantia@segurossura.com.uy. Relevamientos de terceros hablan de alrededor del 70 % de un mes de alquiler, cifra que la compañía no confirma.',
          },
        ],
      },
      {
        heading: 'Mapfre: 30 % de los ingresos, hasta cinco personas',
        body: 'Mapfre exige que el alquiler mensual no sea mayor al 30 % del total de ingresos declarados. Para llegar podés sumar los ingresos de hasta 5 personas: tu pareja, amigos o un codeudor.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Regla de ingreso:** es la más explícita que publica una aseguradora.',
              '**Antigüedad:** 3 meses si sos dependiente; 1 año si sos independiente o vivís de rentas.',
              '**Pasivos:** aceptan jubilados y pensionistas.',
              '**Póliza:** anual y renovable.',
              '**Costo:** sale del simulador. Los corredores informan entre el 65 y el 80 % de un mes por año.',
              '**Plazo para contratar:** 30 días desde que se aprueba el análisis.',
            ],
          },
          {
            type: 'table',
            caption:
              'Qué le cubre al propietario, con todos los costos del proceso legal a cargo de la aseguradora',
            headers: [{ title: 'Concepto' }, { title: 'Hasta' }],
            rows: [
              ['Alquiler', '36 meses'],
              ['Gastos comunes', '3 meses'],
              ['Cada servicio', '3 meses'],
              ['Tributos domiciliarios', '4 meses'],
              ['Daños', '6 meses de alquiler'],
            ],
          },
        ],
      },
      {
        heading: 'Si tus ingresos son bajos o tenés entre 18 y 29: el fondo del Ministerio',
        body: 'El Fondo es para núcleos con ingreso líquido formal de 15 a 100 UR, salvo jubilados, pensionistas, funcionarios públicos y empleados de empresas con convenio con la Contaduría. El certificado es gratis; después se paga el 3 % mensual a cada parte y un depósito único.',
        blocks: [
          {
            type: 'table',
            caption: 'Los dos planes del Fondo',
            headers: [
              { title: 'Dato' },
              { title: 'Plan general' },
              { title: 'Plan joven (18 a 29 años)' },
            ],
            rows: [
              [
                'Alquiler máximo',
                '18 UR, o 21 en vivienda promovida',
                '22,5 UR y hasta el 40 % del ingreso',
              ],
              ['Depósito único, sobre el monto de la garantía', '24 %', '12 %'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Quiénes lo llevan:** el Fondo de Garantía de Alquiler es del Ministerio de Vivienda, la Agencia Nacional de Vivienda y la Contaduría.',
              '**Los excluidos:** ya tienen el programa general de la Contaduría (SGA).',
              '**Grupos en el plan joven:** hasta 5 personas, con 30 UR de ingreso colectivo.',
              '**Plazo para buscar:** aprobado el certificado, tenés 120 días para conseguir vivienda.',
              '**Si no entrás en ninguno:** FIDECIU retiene del sueldo y resuelve en 48 horas, sin publicar su costo.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Una duda sobre el depósito',
            text: 'Las páginas oficiales no aclaran si la diferencia entre 24 % y 12 % es un beneficio del plan joven.',
          },
        ],
      },
      {
        heading: 'Cuál te conviene, según tu caso',
        body: 'Si calificás en la Contaduría, empezá por ahí: no hay prima adelantada y el 3 % mensual es de lo más barato que vas a encontrar. Si no, depende de tu antigüedad, tu apuro y el alquiler que busques.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para la Contaduría:** funcionarios públicos, pasivos o empleados de una empresa inscripta en el SGA con 6 meses de antigüedad.',
              '**Privado con poca antigüedad:** mirá ANDA, que pide 4 meses, o Mapfre, que pide 3.',
              '**Tenés que firmar ya:** Porto Seguro analiza en el día.',
              '**Alquiler dentro de las 18 UR:** el fondo del Ministerio sale más barato que cualquier privado.',
              '**Otros casos:** hay caminos propios si tu ingreso no está formalizado, si estás en el clearing o si no tenés ninguna garantía a mano.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Entre ANDA y Mapfre, cotizá ambas',
            text: 'Pedí las dos cotizaciones antes de decidir: el seguro se paga por adelantado y la mutual, mes a mes.',
          },
        ],
        links: [
          { label: 'Alquilar sin recibo de sueldo', to: '/alquilar-sin-recibo-de-sueldo' },
          { label: 'Alquilar estando en clearing', to: '/alquilar-estando-en-clearing' },
          { label: 'Alquilar sin garantía', to: '/guias/alquilar-sin-garantia-uruguay' },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuánto cuesta una garantía de alquiler?',
        a: 'Depende de la familia. La Contaduría, ANDA y el fondo del Ministerio se quedan con un 3 % mensual del alquiler, cobrado a cada parte en los dos programas estatales. De las aseguradoras, el simulador de Porto Seguro da el 72 % de un mes de alquiler por año. Sura y Mapfre no publican el precio: los corredores informan cerca del 70 % y entre el 65 y el 80 %. FIDECIU tampoco publica el suyo.',
      },
      {
        q: '¿La Contaduría es sólo para funcionarios públicos?',
        a: 'No. También pueden usarla los jubilados y pensionistas, y los empleados de empresas privadas inscriptas en el registro del Servicio de Garantía de Alquileres. A los empleados les piden 6 meses de antigüedad. Lo que no admite, según lo publicado, son los trabajadores independientes: para ellos quedan ANDA, FIDECIU o un seguro de fianza.',
      },
      {
        q: '¿Qué garantía aprueba más rápido?',
        a: 'Porto Seguro hace el análisis de crédito en el día y FIDECIU precalifica en el día y emite la garantía en 48 horas como máximo. ANDA contesta en 24 a 48 horas hábiles desde que subís toda la documentación. La Contaduría y Sura no publican un plazo, y el fondo del Ministerio suma una entrevista previa.',
      },
      {
        q: '¿La garantía cubre gastos comunes y UTE?',
        a: 'Los seguros sí, con topes. Porto Seguro cubre gastos comunes, tributos y saneamiento hasta el 30 % del alquiler mensual, y UTE, OSE y gas hasta el 25 %. Sura llega al 35 % en gastos comunes y al 25 % en consumos, con tope de 6 meses. Mapfre cubre 3 meses de cada servicio y 4 de tributos. ANDA incluye los gastos del inmueble que están a tu cargo.',
      },
      {
        q: '¿Puedo cambiar de garantía con el contrato firmado?',
        a: 'Sí, pero no es automático: la garantía es parte del contrato, así que el propietario tiene que aceptar la nueva y el cambio se documenta por escrito. Conviene tener aprobada la nueva antes de dar de baja la anterior, y revisar si la que dejás te cobra algo por cancelar antes de tiempo.',
      },
      {
        q: '¿Qué pasa si dejo de pagar el alquiler?',
        a: 'La garantía le paga al propietario y después te lo reclama a vos: no es un perdón, es un cambio de acreedor. ANDA, la Contaduría y FIDECIU lo descuentan de tu sueldo o tu pasividad. Porto Seguro y Mapfre gestionan el cobro y el desalojo con honorarios y costas a su cargo, y Sura gestiona el desalojo por incumplimiento; la deuda te queda igual.',
      },
      {
        q: '¿Hay garantía para jóvenes?',
        a: 'Sí. El Fondo de Garantía de Alquiler para Jóvenes, de la Agencia Nacional de Vivienda, es para personas de 18 a 29 años que estudien o trabajen. Admite grupos de hasta 5 personas con 30 unidades reajustables de ingreso colectivo, garantiza alquileres de hasta 22,5 unidades reajustables y exige que el alquiler no supere el 40 % del ingreso.',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler de la Contaduría General de la Nación: costos y requisitos',
        url: 'https://www.gub.uy/tramites/alquiler-contaduria-general-nacion',
        publisher: 'gub.uy',
      },
      {
        label: 'Garantía de alquiler de ANDA para el inquilino',
        url: 'https://www.anda.com.uy/garantia-de-alquiler/inquilino/',
        publisher: 'ANDA',
      },
      {
        label: 'Garantía de alquiler de Porto Seguro: cotizador y coberturas',
        url: 'https://www.portoseguro.com.uy/',
        publisher: 'Porto Seguro',
      },
      {
        label: 'Garantía de alquiler de Sura: requisitos y coberturas',
        url: 'https://www.segurossura.com.uy/',
        publisher: 'Seguros Sura',
      },
      {
        label: 'Garantía de alquiler de Mapfre: regla del 30 % y coberturas',
        url: 'https://www.mapfre.com.uy/seguros-garantia-alquiler/',
        publisher: 'Mapfre',
      },
      {
        label: 'Fondo de Garantía de Alquiler: montos y condiciones',
        url: 'https://www.anv.gub.uy/fondo-de-garantia-de-alquiler',
        publisher: 'Agencia Nacional de Vivienda',
      },
      {
        label: 'Fondo de Garantía de Alquiler para Jóvenes de 18 a 29 años',
        url: 'https://www.anv.gub.uy/fondo-de-garantia-de-alquiler-para-jovenes',
        publisher: 'Agencia Nacional de Vivienda',
      },
      {
        label: 'Trámite del Fondo de Garantía de Alquiler: requisitos y exclusiones',
        url: 'https://www.gub.uy/tramites/fga-garantia-alquiler',
        publisher: 'gub.uy',
      },
      {
        label: 'Requisitos y plazos de la garantía de FIDECIU',
        url: 'https://fideciu.uy/',
        publisher: 'FIDECIU',
      },
    ],
    related: [
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Alquilar sin recibo de sueldo', to: '/alquilar-sin-recibo-de-sueldo' },
      { label: 'Alquilar estando en clearing', to: '/alquilar-estando-en-clearing' },
      { label: 'Tu primer alquiler', to: '/primer-alquiler-uruguay' },
      { label: 'Alquilar sin garantía', to: '/guias/alquilar-sin-garantia-uruguay' },
      { label: 'Ser garante o codeudor', to: '/guias/ser-garante-o-codeudor-riesgos-uruguay' },
    ],
  },
  {
    slug: 'deposito-de-alquiler-uruguay',
    title: 'Depósito de alquiler: monto y devolución',
    description:
      'Depósito de alquiler en Uruguay: topes según destino, cuenta en UI, comisión del BHU y retiro con autorización o por orden judicial.',
    tag: 'DEPÓSITO',
    updatedAt: '2026-11-03',
    sections: [
      {
        heading: 'Qué garantiza y de quién es el dinero',
        body: 'El depósito respalda posibles adeudos del alquiler. En la cuenta del BHU el dinero es del depositante, pero tenerlo a tu nombre no permite retirarlo libremente: hay condiciones para liberarlo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Depositante:** puede ser el inquilino u otra persona que aporte los fondos.',
              '**Beneficiario:** puede ser el arrendador, administrador o propietario que figure en la cuenta.',
            ],
          },
          {
            type: 'text',
            text: 'Esta guía explica el depósito comprendido en el Decreto-Ley 14.219 y, por separado, el trámite del BHU. Estas otras modalidades tienen reglas diferentes de las que se explican acá:',
          },
          {
            type: 'list',
            items: [
              'El alquiler adelantado.',
              'Los seguros de fianza.',
              'Las garantías personales.',
              'El régimen especial de alquiler sin garantía.',
            ],
          },
        ],
      },
      {
        heading: 'Cuánto pueden pedir y en qué moneda',
        body: 'El artículo 38 del Decreto-Ley 14.219 fija estos máximos para el depósito en garantía. El monto concreto se acuerda: cinco meses no es un mínimo obligatorio. Se deposita en Unidades Indexadas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Ley 18.795, artículo 25:** fija esa moneda y que el depósito no genera intereses.',
              '**Dónde:** el mismo artículo 25 también habilita a bancos y cooperativas de intermediación financiera a recibir estos depósitos; no da exclusividad al BHU.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Regímenes especiales',
            text: 'Si tu contrato pertenece a uno, verificá su encuadre antes de aplicar esta regla.',
          },
        ],
        table: {
          headers: ['Destino', 'Máximo del depósito'],
          rows: [
            ['Vivienda', 'Cinco meses de alquiler'],
            ['Otros destinos', 'Diez meses de alquiler'],
          ],
        },
      },
      {
        heading: 'Qué cobra el BHU y qué documentación pide',
        body: 'Según la documentación del BHU consultada el 3/11/2026, la comisión de constitución es del 5% sobre los montos depositados, no gravada por IVA. Para abrir la cuenta pide identificación vigente y constancias de domicilio e ingresos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Comisión:** es un costo distinto del dinero que queda como garantía.',
              '**Mantenimiento administrativo:** la cuenta no tiene.',
              '**Cuotas:** podés acordar hasta diez con el arrendador.',
              '**Documentación:** las especificaciones detallan alternativas según quién intervenga. Consultá los requisitos antes de iniciar la solicitud.',
            ],
          },
          {
            type: 'table',
            caption: 'Posibles cargos al retirar por el medio de pago, según publica el BHU',
            headers: [{ title: 'Medio de pago' }, { title: 'Cargo' }],
            rows: [
              ['Transferencia', '10 UI'],
              ['Letra de cambio', '100 UI'],
            ],
          },
        ],
      },
      {
        heading: 'Cómo retirar cuando hay acuerdo',
        body: 'Para retirar total o parcialmente en el BHU, el depositante necesita autorización expresa del beneficiario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Antes de ir:** coordiná la cita y el formulario FO.AHR.39 de autorización de retiro. Revisá también el medio de cobro y sus cargos.',
              '**Qué llevar:** documento vigente.',
              '**Si algún firmante no concurre:** el formulario requiere certificación notarial de su firma.',
              '**Poderes y fallecimientos:** tienen requisitos propios.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La cuenta no se libera sola',
            text: 'El final del contrato no libera automáticamente la cuenta.',
          },
        ],
      },
      {
        heading: 'Qué ocurre si hay deudas o desacuerdo',
        body: 'En la cuenta del BHU, si no hay acuerdo, el retiro se tramita ante el juzgado competente y se realiza con la orden judicial correspondiente. No alcanza con que una parte decida cuánto descontar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Adeudos derivados de la ocupación:** el contrato del BHU prevé que se entreguen al beneficiario los fondos que el depositante autorice expresamente.',
              '**Si hay un reclamo:** pedí el detalle y sus comprobantes, conservá tu documentación y consultá asesoramiento para tu caso.',
              '**Supuestos especiales:** existen casos, como un embargo, que requieren revisar las reglas aplicables.',
            ],
          },
          {
            type: 'text',
            text: 'Los Centros de Mediación del Poder Judicial ofrecen una vía gratuita y voluntaria de diálogo. No son una mediación obligatoria ni sustituyen el trámite judicial que corresponda.',
          },
        ],
      },
      {
        heading: 'Qué guardar para discutir daños o saldos',
        body: 'Guardá contrato, comprobantes de cada depósito, pagos y constancia de entrega de llaves. Documentá con inventario y fotos fechadas el estado al entrar y al salir: comparar ayuda a discutir hechos concretos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Desgaste o daño:** el Código Civil distingue el deterioro por tiempo y uso legítimo de los daños que correspondan al inquilino.',
              '**Marcas y roturas:** no toda marca permite un descuento ni toda rotura queda exenta.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si falta el estado inicial',
            text: 'Si el contrato no lo describe, el artículo 1827 establece una presunción de buena conservación, salvo prueba en contrario.',
          },
          {
            type: 'text',
            text: 'Esta guía no fija un plazo universal de devolución ni resuelve la responsabilidad por un daño particular.',
          },
        ],
      },
    ],
    sources: [
      {
        label: 'Artículo 38: máximo del depósito según el destino del inmueble',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974/38',
        publisher: 'IMPO — Decreto-Ley 14.219',
      },
      {
        label: 'Artículo 25: depósitos en UI, sin intereses e instituciones habilitadas',
        url: 'https://www.impo.com.uy/bases/leyes/18795-2011/25',
        publisher: 'IMPO — Ley 18.795',
      },
      {
        label: 'Garantía de alquiler: agenda, requisitos y documentos vigentes',
        url: 'https://www.bhu.com.uy/ahorro/garantia-de-alquiler',
        publisher: 'BHU',
      },
      {
        label: 'Preguntas frecuentes: arancel y mantenimiento de la cuenta',
        url: 'https://www.bhu.com.uy/garantia-de-alquiler',
        publisher: 'BHU',
      },
      {
        label: 'Especificaciones ES.AHR.04, versión 21: titulares, costos y retiros',
        url: 'https://www.bhu.com.uy/sites/default/files/2023-04/ES.AHR.04.pdf',
        publisher: 'BHU',
      },
      {
        label: 'Contrato FO.AHR.04, versión 13: liberación y ejecución de la garantía',
        url: 'https://www.bhu.com.uy/sites/default/files/2023-04/FO.AHR.04_-_Contrato_de_dep_sito_en_garant_a_de_alquiler_-_reducido_menor_a_5MB.pdf',
        publisher: 'BHU',
      },
      {
        label: 'Formulario FO.AHR.39: autorización para retirar la garantía',
        url: 'https://bhu.com.uy/sites/default/files/2023-04/FO.AHR.39_Autorizaci_n_para_retiro_de_garant_a_de_alquiler.pdf',
        publisher: 'BHU',
      },
      {
        label: 'Comisiones aplicables por retiro: transferencias y letras de cambio',
        url: 'https://bhu.com.uy/comisiones-aplicables-por-retiro',
        publisher: 'BHU',
      },
      {
        label: 'Artículo 1819: deterioros por tiempo y uso legítimo',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1819',
        publisher: 'IMPO — Código Civil',
      },
      {
        label: 'Artículo 1827: estado de entrega y devolución del inmueble',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/1827',
        publisher: 'IMPO — Código Civil',
      },
      {
        label: 'Centros de Mediación: servicio gratuito y voluntario',
        url: 'https://www.poderjudicial.gub.uy/institucional/centros-de-mediacion',
        publisher: 'Poder Judicial',
      },
    ],
    related: [
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Garantías de alquiler', to: '/guias/garantias-de-alquiler-uruguay' },
      { label: 'Rescindir el contrato', to: '/guias/como-rescindir-contrato-alquiler-uruguay' },
    ],
    steps: [
      {
        name: 'Identificá el depósito',
        text: 'Revisá quién figura como depositante y beneficiario, dónde está la cuenta y cuánto se integró.',
      },
      {
        name: 'Documentá el cierre',
        text: 'Conservá la entrega de llaves, el inventario de salida y los comprobantes de pagos o saldos reclamados.',
      },
      {
        name: 'Acordá el retiro',
        text: 'Si hay acuerdo, definí el importe que se liberará y coordiná con la contraparte la autorización requerida por el BHU.',
      },
      {
        name: 'Consultá los requisitos',
        text: 'Revisá la agenda, el formulario FO.AHR.39, la identificación, las firmas y el costo del medio de retiro.',
      },
      {
        name: 'Si hay desacuerdo',
        text: 'Pedí asesoramiento sobre el trámite judicial para la liberación de los fondos; la mediación es una opción voluntaria.',
      },
    ],
  },
  {
    slug: 'alquilar-sin-garantia-uruguay',
    title: 'Alquilar sin garantía: seguro, ANDA o LUC',
    description:
      'Cinco vías sin garante propietario: seguro de fianza, adelanto de meses, ANDA, la garantía de la Contaduría y el régimen de la LUC, que acorta el desalojo.',
    tag: 'SIN GARANTÍA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'El problema del garante propietario',
        body: 'Si no tenés a alguien con un inmueble que responda por vos, igual podés alquilar: hoy hay varias alternativas legítimas al garante propietario.',
        blocks: [
          {
            type: 'text',
            text: 'El garante propietario es la garantía tradicional en Uruguay. Mucha gente no tiene a quién pedírselo, y esa traba deja a personas solventes sin poder alquilar.',
          },
          {
            type: 'list',
            items: [
              '**Algunas alternativas** te salen dinero.',
              '**Otras** te piden adelantar meses.',
              '**Otras** cambian las reglas del contrato.',
            ],
          },
          {
            type: 'text',
            text: 'Conocerlas te da margen para negociar y no depender de la única condición que te ponga la inmobiliaria.',
          },
        ],
      },
      {
        heading: 'Seguro de fianza',
        body: 'Pagás una prima y una aseguradora le garantiza el alquiler al propietario. No necesitás garante ni ser funcionario público. Para muchos es la vía más directa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién lo ofrece:** el Banco de Seguros del Estado o compañías privadas, por ejemplo.',
              '**Costo:** depende del alquiler y de la cobertura. Hay diferencias entre compañías, así que conviene pedir varias cotizaciones.',
              '**A favor:** es rápido y le da al propietario una garantía formal y sólida.',
              '**En contra:** la prima no la recuperás.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La deuda sigue siendo tuya',
            text: 'Si la aseguradora termina pagando por vos, después te lo reclama.',
          },
        ],
      },
      {
        heading: 'El régimen de arrendamiento sin garantía de la LUC',
        body: 'La LUC permite alquilar sin garantía si hay un contrato escrito en el que las dos partes declaran expresamente que se amparan a ese régimen, con destino casa habitación y plazo y precio pactados. A cambio, si dejás de pagar, el propietario tiene un desalojo más rápido.',
        blocks: [
          {
            type: 'text',
            text: 'Es un régimen específico para vivienda, creado por la Ley de Urgente Consideración (LUC). Para vos, la ventaja es entrar sin garante.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Menos margen si te atrasás',
            text: 'El margen ante un atraso es mucho más corto que en el régimen común. Entendé bien esos plazos antes de firmar y cumplí los pagos con rigor.',
          },
        ],
      },
      {
        heading: 'Adelanto de meses y depósito',
        body: 'Podés ofrecer varios meses de alquiler por adelantado o un depósito mayor como respaldo. A muchos propietarios les alcanza, sobre todo entre particulares y sin inmobiliaria.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A favor:** no pagás una prima a fondo perdido. Es plata tuya que en buena parte se aplica a alquiler o se devuelve.',
              '**En contra:** necesitás capital disponible de entrada, y ese dinero queda inmovilizado.',
              '**Cuándo conviene:** si tenés ahorros y encontrás un propietario flexible, suele ser la opción más económica a la larga.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Dejalo siempre por escrito',
            text: 'Anotá cuánto adelantás y a qué se imputa cada peso.',
          },
        ],
      },
      {
        heading: 'ANDA y otras garantías institucionales',
        body: 'Sin garante ni seguro, podés recurrir a ANDA, si te asociás y cumplís sus condiciones de ingresos y antigüedad, o a la Contaduría General de la Nación, si sos funcionario público, pasivo del Estado o empleado de una empresa privada inscripta en el registro del servicio.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Garantía de ANDA:** tiene un costo. Es un respaldo formal ante el propietario y te habilita en inmobiliarias que exigen garantía institucional.',
              '**Garantía de la Contaduría:** es estatal y suele ser una opción muy accesible.',
            ],
          },
          {
            type: 'text',
            text: 'Los costos de las dos cambian y son parecidos. Compará las condiciones vigentes de cada una antes de decidir. Casi siempre hay una vía institucional que te sirve, según tu situación laboral.',
          },
        ],
      },
      {
        heading: 'Cómo elegir y una aclaración',
        body: 'Depende de si tenés ahorros, de tu flujo de dinero y de la estabilidad de tus ingresos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Sin capital para adelantar:** lo más accesible suele ser un seguro de fianza, ANDA o, si calificás, la garantía de la Contaduría.',
              '**Con ahorros:** el adelanto de meses te evita gastos a fondo perdido.',
              '**Régimen sin garantía de la LUC:** te permite entrar, pero exige puntualidad absoluta.',
            ],
          },
          {
            type: 'text',
            text: 'Esta guía es información general. Los costos, requisitos y condiciones cambian con el tiempo y entre entidades.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de firmar',
            text: 'Pedí las condiciones vigentes a la aseguradora, a ANDA o a la Contaduría. Si vas por el régimen de la LUC, consultá a un escribano o abogado para entender bien qué estás firmando.',
          },
        ],
      },
    ],
    related: [
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Garantías de alquiler', to: '/guias/garantias-de-alquiler-uruguay' },
      { label: 'Qué revisar antes de firmar', to: '/contrato-de-alquiler-uruguay' },
    ],
    steps: [
      {
        name: 'Definí con qué contás',
        text: 'Mirá si tenés capital para adelantar meses, si sos funcionario público o pasivo del Estado, o si preferís pagar una prima. Eso descarta o habilita cada opción.',
      },
      {
        name: 'Pedí cotizaciones de fianza',
        text: 'Consultá al Banco de Seguros del Estado y a compañías privadas el costo y la cobertura del seguro de fianza para tu alquiler.',
      },
      {
        name: 'Compará ANDA y la garantía estatal',
        text: 'Evaluá la garantía de ANDA según tus ingresos y antigüedad y, si calificás, la garantía de la Contaduría General de la Nación; compará las condiciones y costos vigentes de cada una.',
      },
      {
        name: 'Evaluá el régimen de la LUC',
        text: 'Si el propietario ofrece contrato sin garantía bajo la LUC, entendé los plazos de desalojo más cortos antes de aceptar; consultá a un escribano.',
      },
      {
        name: 'Dejá todo por escrito',
        text: 'Cualquiera sea la vía, que el contrato indique la garantía elegida, los montos adelantados y a qué se imputa cada pago.',
      },
    ],
    sources: [
      {
        label:
          'Ley 19.889 (LUC) art. 421, «Régimen de arrendamiento sin garantía» — destino casa habitación, "la ausencia de garantías de cualquier naturaleza a favor del arrendador", contrato escrito con plazo y precio, y que las partes hagan constar "su voluntad de someterse a esta ley"',
        url: 'https://www.impo.com.uy/bases/leyes/19889-2020/421',
        publisher: 'IMPO',
      },
      {
        label:
          'ANDA — servicio de garantía de alquiler para inquilinos, propietarios e inmobiliarias',
        url: 'https://anda.com.uy/garantia-de-alquiler/',
        publisher: 'ANDA',
      },
    ],
  },
  {
    slug: 'derechos-del-inquilino-uruguay',
    title: 'Inquilino: la renta sube una vez al año',
    description:
      'Derechos del inquilino en Uruguay: topes al aumento de renta, reparaciones, privacidad, causas de desalojo y qué no puede exigirte el propietario.',
    tag: 'DERECHOS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'El aumento de la renta y su índice',
        body: 'En Uruguay, el alquiler de vivienda se reajusta, por regla, una vez al año, en la fecha aniversario del contrato y con el índice objetivo pactado ahí. El propietario no elige ni el momento ni el monto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué manda:** lo que figura en tu contrato.',
              '**Índices habituales:** Índice de Precios al Consumo, Unidad Indexada o Unidad Reajustable.',
              '**Mercado libre:** el índice lo fijan las partes, e incluso puede pactarse en dólares o en otra unidad.',
              '**Aviso:** el propietario debe comunicarte el nuevo valor con antelación, según lo acordado.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Aumentos no exigibles',
            text: 'Un aumento fuera de fecha, sin aviso o por encima del índice pactado no es exigible.',
          },
          {
            type: 'text',
            text: 'Además del coeficiente pactado hay uno legal: el Coeficiente de Reajuste de Alquileres del artículo 15 del Decreto-Ley 14.219. Lo publica el Poder Ejecutivo, no el INE, en el Diario Oficial, en un decreto por mes.',
          },
        ],
      },
      {
        heading: 'Reparaciones: quién paga qué',
        body: 'Como regla, el propietario paga las reparaciones importantes y estructurales. Vos pagás el mantenimiento menor y los daños que provoques por mal uso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A cargo del propietario:** filtraciones graves, problemas del techo, instalaciones esenciales y humedades de fondo.',
              '**El motivo:** él debe entregar y mantener una vivienda habitable; vos debés cuidarla y no romperla.',
            ],
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Avisá por escrito',
                text: 'Si surge un problema estructural, comunicalo de forma fehaciente. Así el reclamo queda documentado.',
              },
              { title: 'Dale plazo', text: 'Tiene que ser un plazo razonable para resolver.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No descuentes por tu cuenta',
            text: 'No podés descontar el arreglo del alquiler por tu cuenta y sin más. Conviene encauzarlo por la vía correspondiente para que no se lea como falta de pago.',
          },
        ],
      },
      {
        heading: 'Tu derecho a la privacidad',
        body: 'Mientras dure el contrato y pagues, el propietario no puede entrar a la vivienda sin aviso ni sin tu consentimiento.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Revisar la casa:** no puede hacerlo a su gusto.',
              '**Inspecciones y visitas:** si necesita inspeccionar algo o mostrar la propiedad hacia el fin del contrato, debe coordinar con vos con anticipación razonable.',
              '**Recuperar la posesión:** sólo por las vías legales, nunca por mano propia.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Presionarte así es ilegal',
            text: 'No puede cambiar la cerradura, cortarte servicios ni sacarte cosas para presionarte, aunque le debas plata.',
          },
        ],
      },
      {
        heading: 'Desalojo: causas y proceso',
        body: 'El propietario no puede echarte por su cuenta. El desalojo es un proceso judicial con causa y plazos, y siempre hay intimación y resolución judicial antes de cualquier lanzamiento.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Causas típicas:** falta de pago, vencimiento del plazo o mal uso del inmueble.',
              '**Plazos en el régimen común:** son más largos.',
              '**Plazos sin garantía (LUC):** son marcadamente más cortos, tanto por vencimiento como por falta de pago.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No ignores una intimación',
            text: 'Si te llega una, consultá de inmediato con un abogado: los plazos corren y actuar a tiempo puede cambiar el resultado.',
          },
        ],
      },
      {
        heading: 'Qué NO puede exigirte el propietario',
        body: 'No puede cobrarte nada que no esté previsto en el contrato, pasarte gastos o impuestos que son suyos ni presionarte. Si algo de esto pasa, dejá constancia por escrito.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aumentos:** no puede cobrarlos por fuera del índice y la fecha pactados.',
              '**Depósito:** no puede quedárselo sin justificar deudas o daños reales.',
              '**Reparaciones:** no puede obligarte a pagar las estructurales que le corresponden.',
              '**Desgaste normal:** no puede cobrarte por el de la vivienda.',
              '**Impuestos suyos:** no puede cargarte, por ejemplo, el IRPF sobre el alquiler que percibe. Lo paga él ante la DGI.',
              '**Presiones:** no puede cortarte servicios, cambiar la cerradura ni entrar sin permiso.',
            ],
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento',
        body: 'Esta guía es orientativa y no reemplaza el consejo profesional. Tus derechos concretos dependen del régimen de tu contrato y de sus cláusulas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cuándo consultar:** cuanto antes, si enfrentás un desalojo, un aumento abusivo o un conflicto serio.',
              '**A quién consultar:** a un abogado o a una liga o asociación de inquilinos, que suelen dar asesoramiento accesible.',
              '**Qué guardar:** tu contrato, los recibos y toda comunicación fehaciente. Son la base para hacer valer tus derechos.',
            ],
          },
          {
            type: 'table',
            caption: 'Dónde se publica cada índice',
            headers: [{ title: 'Índice' }, { title: 'Fuente' }],
            rows: [
              ['Índice de Precios del Consumo', 'Lo publica el Instituto Nacional de Estadística'],
              [
                'Coeficiente legal de reajuste de alquileres',
                'Lo fija un decreto del Poder Ejecutivo y sale en el Diario Oficial',
              ],
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Rescindir el contrato', to: '/guias/como-rescindir-contrato-alquiler-uruguay' },
      { label: 'Qué revisar antes de firmar', to: '/contrato-de-alquiler-uruguay' },
      {
        label: 'El coeficiente legal, mes por mes',
        to: '/coeficiente-de-reajuste-de-alquileres-uruguay',
      },
    ],
  },
  {
    slug: 'que-revisar-antes-de-firmar-alquiler',
    // Consolidada en la página raíz el 2026-12-24: misma intención, y ésta no citaba ninguna norma.
    consolidatedInto: '/contrato-de-alquiler-uruguay',
    title: 'Alquiler: el contrato manda, no lo hablado',
    description:
      'Checklist antes de firmar un alquiler en Uruguay: cláusulas clave, estado del inmueble, gastos comunes, reajuste, plazo, garantía y quién paga qué.',
    tag: 'CHECKLIST',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Leé el contrato entero antes de firmar',
        body: 'El contrato es la ley entre vos y el propietario: manda por encima de lo que te dijeron de palabra. Leelo entero y nunca firmes lo que no entendés.',
        blocks: [
          {
            type: 'text',
            text: 'Mucha gente firma sin leer y después reclama por algo que aceptó. Prestá atención a:',
          },
          {
            type: 'list',
            items: [
              '**Plazo** del contrato.',
              '**Reajuste:** índice y fecha.',
              '**Rescisión anticipada:** qué penalidad tiene.',
              '**Garantía:** de qué tipo es.',
              '**Gastos:** quién paga cada uno.',
              '**Algo no está claro o falta:** si te prometieron algo que no figura o hay dudas, exigí que se escriba.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Alquiler sin garantía',
            text: 'Si el contrato invoca el régimen de arrendamiento sin garantía de la LUC, los plazos de desalojo son más cortos.',
          },
        ],
      },
      {
        heading: 'El estado real del inmueble',
        body: 'Antes de firmar, recorré la vivienda con calma, probá lo que puedas y registrá todo lo que ya esté deteriorado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Agua:** canillas, presión y calefón.',
              '**Calefacción y electricidad:** estufas y enchufes.',
              '**Cierres:** aberturas y cerraduras.',
              '**Humedad:** humedades y filtraciones.',
              '**Estado general:** pisos, paredes y artefactos.',
              '**Reparaciones estructurales pendientes:** fijate cuáles deberías exigir que el propietario resuelva antes o durante el contrato.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Dejá registro de los daños',
            text: 'Hacé un inventario con fotos fechadas y, si es posible, un acta firmada por las dos partes. Sin ese registro, al irte te pueden imputar daños que ya existían.',
          },
        ],
      },
      {
        heading: 'Gastos comunes y servicios: quién paga qué',
        body: 'Como regla general, vos pagás tus consumos y el propietario paga los impuestos de la propiedad y el IRPF sobre el alquiler. Pedí que el contrato detalle cada concepto con nombre y responsable.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Gastos comunes:** en un edificio, dejá por escrito quién los paga y si el monto que te dicen incluye o no reservas y gastos extraordinarios.',
              '**Mejoras estructurales del edificio:** suelen ser cargo del propietario, no del inquilino.',
              '**Servicios y contribución:** confirmá cómo quedan UTE, OSE, gas, internet y la contribución inmobiliaria o municipal.',
            ],
          },
          {
            type: 'text',
            text: 'Un contrato que mezcla todo sin detallar es una fuente segura de conflictos.',
          },
        ],
      },
      {
        heading: 'Plazo, reajuste y salida',
        body: 'Confirmá el plazo, el reajuste y las condiciones de salida: definen cuánto vas a pagar en el tiempo y qué flexibilidad tenés para irte.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Salida:** desde cuándo podés rescindir sin penalidad, con cuánto preaviso y qué indemnización se pacta si te vas antes.',
              '**Índice de reajuste:** revisá cuál se pacta; habitualmente es el IPC del INE, la Unidad Indexada (UI) o la Unidad Reajustable (UR).',
              '**Periodicidad:** revisá cada cuánto se reajusta; por regla, es anual, en el aniversario.',
              '**Aviso previo:** revisá si te avisan el nuevo valor antes de aplicarlo y con cuánta anticipación.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Negociá antes de firmar',
            text: 'Después, estas cláusulas ya no se cambian. Un preaviso muy largo o una penalidad muy alta pueden atarte a un lugar que quizás quieras dejar.',
          },
        ],
      },
      {
        heading: 'Garantía y depósito',
        body: 'Verificá qué garantía acepta el propietario y elegí la que menos te cueste según tu situación. Confirmá también que estás firmando con quien corresponde.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Garantías posibles:** Contaduría, ANDA, seguro de fianza, garantía de propietario o depósito.',
              '**Si dejás depósito:** que el contrato diga cuánto es, en qué concepto y bajo qué condiciones se devuelve.',
            ],
          },
          { type: 'text', text: 'Sobre la otra parte, chequeá:' },
          {
            type: 'list',
            items: [
              '**Habilitación:** que el propietario o su representante estén habilitados para alquilar el inmueble.',
              '**Terceros:** que no haya otro con derechos sobre la propiedad.',
              '**Con quién firmás:** si es una inmobiliaria, quién administra y a quién le pagás.',
            ],
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento',
        body: 'Esta guía es un checklist orientativo y no sustituye el consejo de un profesional. Cada contrato es distinto y conviene revisarlo con cabeza fría.',
        blocks: [
          {
            type: 'text',
            text: 'Consultá con un escribano o abogado antes de firmar en cualquiera de estos casos. Es una inversión chica frente a un problema grande.',
          },
          {
            type: 'list',
            items: [
              'El alquiler es de monto importante.',
              'El contrato tiene cláusulas que no entendés.',
              'Te ofrecen el régimen sin garantía de la LUC.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá todo desde el primer día',
            text: 'Conservá copia firmada del contrato, del inventario de entrada y de todos los recibos.',
          },
        ],
      },
    ],
    related: [
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Garantías de alquiler', to: '/guias/garantias-de-alquiler-uruguay' },
      { label: 'Derechos del inquilino', to: '/guias/derechos-del-inquilino-uruguay' },
    ],
    steps: [
      {
        name: 'Verificá con quién firmás',
        text: 'Confirmá que el propietario o la inmobiliaria estén habilitados para alquilar el inmueble y a quién le vas a pagar cada mes.',
      },
      {
        name: 'Inspeccioná y documentá',
        text: 'Recorré la vivienda, probá servicios y artefactos, y registrá el estado en un inventario con fotos fechadas antes de firmar.',
      },
      {
        name: 'Revisá las cláusulas clave',
        text: 'Chequeá plazo, preaviso, penalidad de rescisión, índice y fecha de reajuste, y si el contrato invoca el régimen sin garantía de la LUC.',
      },
      {
        name: 'Aclará gastos y garantía',
        text: 'Que quede por escrito quién paga común, servicios e impuestos, qué garantía se usa y las condiciones del depósito.',
      },
      {
        name: 'Consultá si hay dudas',
        text: 'Ante cláusulas confusas o montos altos, pedí revisión a un escribano o abogado antes de firmar, no después.',
      },
    ],
  },
  {
    slug: 'alquiler-temporario-uruguay',
    title: 'Airbnb y temporario: el dueño paga IRPF',
    description:
      'Alquiler temporario y Airbnb en Uruguay: diferencias con el alquiler permanente, obligaciones tributarias ante DGI y riesgos para anfitrión e inquilino.',
    tag: 'TEMPORARIO',
    updatedAt: '2026-12-23',
    sections: [
      {
        heading: 'En qué se diferencia del alquiler de vivienda',
        body: 'El alquiler temporario es una estadía corta, por días o semanas, con fines de turismo o transitorios. No es tu hogar estable y se rige por lo que pacten las partes, no por el régimen que protege al inquilino de vivienda.',
        blocks: [
          {
            type: 'text',
            text: 'Es típico de la temporada o de plataformas como Airbnb, y jurídicamente distinto del alquiler de vivienda permanente.',
          },
          {
            type: 'list',
            items: [
              '**No se le aplican** los plazos largos, los topes de reajuste ni los procesos de desalojo especiales del alquiler de vivienda.',
              '**Si sos huésped**, no tenés la misma protección que un inquilino de vivienda.',
              '**Si sos anfitrión**, no podés usar el temporario para esquivar los derechos de quien en realidad vive ahí de forma permanente.',
            ],
          },
        ],
      },
      {
        heading: 'Obligaciones tributarias del anfitrión',
        body: 'Si alquilás, incluso por temporada, generás renta y eso tributa. En general el propietario paga IRPF sobre el arrendamiento, como rendimiento de capital inmobiliario.',
        blocks: [
          {
            type: 'stats',
            stats: [
              {
                label: 'Tasa de IRPF',
                value: '12%',
                note: 'Suele estar en ese entorno, sobre el ingreso computable',
              },
              {
                label: 'Anticipos mensuales',
                value: '10,5%',
                note: 'Del orden de esa cifra, cuando no hay agente de retención',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**IVA:** en general, el arrendamiento de inmuebles no lleva. En lugar de factura con IVA se emiten recibos de arrendamiento.',
              '**Servicios de tipo hotelero o corta estadía:** el alquiler temporario que los incluye puede tener un tratamiento tributario distinto y más complejo.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Verificá tu caso en la DGI',
            text: 'Conviene chequear ahí los valores vigentes: dependen de tu caso y el tratamiento cambia según el destino, la duración y los servicios que prestes.',
          },
        ],
      },
      {
        heading: 'Registro y reglas locales',
        body: 'Si cobrás por estadías de hasta 120 días y das al menos un servicio adicional (ropa de cama, limpieza durante la estadía, recepción, comidas o traslados), tenés que inscribirte en el Ministerio de Turismo. No cuentan limpiar antes y después ni entregar la llave.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Norma nacional:** Decreto 338/026, que reglamenta la Ley 20.352. Rige desde el 23 de diciembre de 2026.',
              '**Número de inscripción:** va en todos los avisos.',
              '**Tu edificio:** muchos reglamentos de copropiedad restringen el uso tipo Airbnb. El Ministerio puede pedirte el reglamento o una autorización de la asamblea.',
              '**Tu intendencia:** consultá si hay alguna exigencia local.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Plazos para inscribirte',
            text: 'Si ya alquilabas el 23 de diciembre de 2026, tenés hasta el 21 de junio de 2027. Si empezás después, inscribite antes de recibir al primer huésped.',
          },
        ],
        links: [
          {
            to: '/registro-alquiler-turistico-uruguay',
            label: 'Mirá si te toca registrarte y cómo es el trámite',
          },
        ],
      },
      {
        heading: 'Riesgos para el anfitrión',
        body: 'Además de los impuestos, te exponés a daños, accidentes de huéspedes, conflictos con vecinos y gente que se queda de más. Conviene tener contrato escrito de cada estadía, reglas claras y un seguro adecuado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Propiedad:** desgaste y posibles daños.',
              '**Accidentes:** tu responsabilidad si un huésped se accidenta.',
              '**Vecinos:** conflictos por ruido o movimiento.',
              '**Permanencia:** alguien puede quedarse más de lo pactado.',
              '**Normas:** conviene también cumplir en regla con la DGI y con las normas locales.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Temporario sólo en apariencia',
            text: 'Si prestás la vivienda a largo plazo como si fuera temporario para evitar las protecciones del inquilino, podés terminar en un problema legal si se prueba que en los hechos era vivienda permanente.',
          },
        ],
      },
      {
        heading: 'Riesgos para el huésped o inquilino',
        body: 'Tenés menos protección que en un alquiler de vivienda: no hay estabilidad ni garantías del régimen de inquilinos. La relación se rige por lo pactado para esa estadía corta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Reservá por canales serios.**',
              '**Tené por escrito** el precio, las fechas, qué incluye y la política de cancelación.',
              '**Desconfiá** si te piden el pago total por fuera de la plataforma o sin comprobante.',
              '**Frená y confirmá** si algo suena demasiado barato o te apuran.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Verificá antes de transferir',
            text: 'Confirmá que la publicación sea real antes de transferir dinero. Las estafas con alquileres temporarios inexistentes son frecuentes, sobre todo en temporada.',
          },
        ],
      },
      {
        heading: 'Información general, no asesoramiento',
        body: 'Esta guía es información general y no reemplaza el consejo profesional. El tratamiento tributario y legal depende de los detalles concretos de tu alquiler.',
        blocks: [
          {
            type: 'text',
            text: 'Esos detalles son el destino, la duración, los servicios prestados, el departamento y el reglamento del edificio.',
          },
          {
            type: 'list',
            items: [
              '**Contador:** consultalo antes de operar como anfitrión, por tu situación ante la DGI.',
              '**Intendencia y edificio:** revisá sus reglas, también antes de operar como anfitrión.',
              '**Abogado o escribano:** puede orientarte sobre contratos y responsabilidades.',
              '**DGI:** es la fuente oficial en materia impositiva. Conviene chequear ahí las tasas y condiciones vigentes antes de decidir.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Registro de alquiler turístico', to: '/registro-alquiler-turistico-uruguay' },
      { label: 'Guía para alquilar', to: '/alquilar-en-uruguay' },
      { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
      {
        label: 'IRPF de alquileres: el 10,5 % o la exoneración',
        to: '/guias/irpf-de-alquileres-uruguay',
      },
      { label: 'Derechos del inquilino', to: '/guias/derechos-del-inquilino-uruguay' },
    ],
  },
  {
    slug: 'comprar-primera-vivienda-uruguay',
    title: 'Primera vivienda: sumá 5% a 8% al precio',
    description:
      'Guía paso a paso para comprar tu primera casa en Uruguay: ahorro previo, reserva, promesa, escribano y escritura, y dónde se va la plata.',
    tag: 'COMPRA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'El precio no es el gasto total',
        body: 'En Uruguay, además del precio, conviene reservar aproximadamente entre un 5% y un 8% adicional para cubrir todos los gastos de la compra.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Honorarios del escribano:** suelen rondar el 3% del valor, como cifra de referencia, más aporte a la Caja Notarial e IVA. Los aranceles no son obligatorios y varían: confirmá el número con él.',
              '**ITP a cargo del comprador:** tasa del 2% que fija la DGI, sobre el valor real de Catastro, no sobre el precio pactado. Verificá la tasa vigente.',
              '**Otros gastos:** aportes, montepío notarial y certificados.',
              '**Si comprás con crédito:** sumá los costos del banco: tasación, gastos de otorgamiento y a veces seguros.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No presupuestes solo el precio',
            text: 'Es el error más común. Presupuestar de menos es la causa número uno de operaciones que se caen sobre la firma.',
          },
        ],
      },
      {
        heading: 'El ahorro previo y la capacidad de pago',
        body: 'Necesitás un ahorro inicial: los bancos y el BHU rara vez prestan el 100%. Antes de mirar propiedades, definí cuánto podés poner y cuánto necesitás financiar.',
        blocks: [
          {
            type: 'stats',
            stats: [
              {
                label: 'del valor: lo que suelen financiar',
                value: 'hasta 80% o 90%',
                note: 'Según el caso. En algunos programas puede ser mayor',
              },
              {
                label: 'del ingreso familiar neto: tope de la cuota',
                value: '25% al 30%',
                note: 'Aproximado. Es el orden que suelen exigir',
              },
            ],
          },
          {
            type: 'text',
            text: 'El tope de la cuota varía según el banco y el programa. El BHU maneja topes de ese estilo y hasta algo más en ciertos casos. Confirmá las condiciones vigentes.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La cuota en pesos sube',
            text: 'La mayoría de los créditos de vivienda se otorgan en Unidades Indexadas (UI), atadas a la inflación. La cuota en pesos sube todos los años, aunque en UI sea estable.',
          },
        ],
      },
      {
        heading: 'Elegir y verificar antes de comprometerte',
        body: 'No te apures con la emoción: pedí el número de padrón y verificá con un escribano el título, las deudas y quién es el titular. Ese estudio de título lo coordina el escribano y es lo que te protege.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Título:** que esté limpio.',
              '**Deudas:** que no haya atrasos de contribución inmobiliaria, tributos domiciliarios ni gastos comunes.',
              '**Vendedor:** que sea realmente el titular.',
              '**Estado edilicio:** revisá humedades, instalación eléctrica y sanitaria.',
              '**Regularización ante la intendencia:** planos aprobados y sin construcciones no declaradas.',
              '**En propiedad horizontal:** pedí el reglamento de copropiedad y el estado de deudas del edificio.',
            ],
          },
        ],
      },
      {
        heading: 'Reserva, seña y promesa de compraventa',
        body: 'El circuito habitual es reserva, promesa de compraventa con seña y escritura. No entregues una seña importante sin una promesa firmada ante escribano.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Reserva',
                text: 'Una suma pequeña para sacar la propiedad del mercado mientras se estudia el título.',
              },
              {
                title: 'Promesa o boleto con seña',
                text: 'Es el contrato serio que fija precio, plazos y condiciones. Conviene inscribirla en el Registro para quedar protegido frente a terceros. La seña compromete a ambas partes.',
              },
              { title: 'Escritura', text: 'Es el paso final.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Un simple recibo no alcanza',
            text: 'Pagar contra un recibo, sin contrato ni estudio de título, es donde más gente se quema.',
          },
        ],
      },
      {
        heading: 'Escritura, mudanza y después',
        body: 'Pasás a ser propietario con la firma de la escritura. Después, el escribano la inscribe en el Registro de la Propiedad, y eso consolida tu titularidad y te protege frente a terceros.',
        blocks: [
          {
            type: 'text',
            text: 'El día de la escritura, el escribano lee y firma la compraventa, y se pagan el saldo del precio y los impuestos. Guardá copia de todo. Recién con la inscripción registral completa podés quedarte tranquilo.',
          },
          {
            type: 'list',
            items: [
              '**Servicios:** después de la mudanza, poné UTE, OSE y gas a tu nombre.',
              '**Intendencia:** avisá el cambio de titularidad para la contribución.',
              '**Si vivís en propiedad horizontal:** registrate ante la administración del edificio.',
            ],
          },
        ],
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía explica cómo funciona el proceso y no sustituye asesoramiento profesional. Los valores de referencia cambian todos los años: antes de firmar, verificá siempre las cifras vigentes con la fuente oficial.',
        blocks: [
          {
            type: 'text',
            text: 'La compraventa de inmuebles en Uruguay pasa obligatoriamente por escribano público. Él estudia el título, calcula impuestos y te protege legalmente.',
          },
          {
            type: 'list',
            items: [
              '**Números exactos de tu caso** (ITP, honorarios, aportes): consultá directamente al escribano y a la DGI.',
              '**Condiciones de crédito:** consultá al BHU o al banco.',
            ],
          },
        ],
      },
    ],
    related: [
      {
        label: 'Certificado Único Departamental (CUD)',
        to: '/guias/certificado-unico-departamental-uruguay',
      },
      { label: 'Crédito hipotecario', to: '/guias/credito-hipotecario-uruguay' },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Cómo funciona el BHU', to: '/guias/bhu-como-funciona' },
    ],
  },
  {
    slug: 'credito-hipotecario-uruguay',
    title: 'El crédito hipotecario del BHU, sólo en UI',
    description:
      'La moneda decide antes que la tasa: el BHU presta sólo en Unidades Indexadas y los cinco privados en UI o dólares. El BROU no da hipotecario de compra.',
    tag: 'HIPOTECA',
    updatedAt: '2026-09-16',
    sections: [
      {
        heading: 'Qué es y quién presta',
        body: 'Es un préstamo para comprar una vivienda que queda como garantía: si dejás de pagar, el acreedor puede ejecutar la hipoteca. En Uruguay prestan para comprar el BHU y cinco bancos privados.',
        blocks: [
          {
            type: 'list',
            items: [
              '**BHU:** es el banco público especializado.',
              '**Privados:** Itaú, Santander, BBVA, Scotiabank y BTG Pactual.',
              '**BTG Pactual:** se quedó con la operación uruguaya de HSBC y hoy publica esas condiciones bajo su propia cartilla.',
            ],
          },
          {
            type: 'text',
            text: 'La Agencia Nacional de Vivienda no presta plata. Administra el Fondo de Garantía de Créditos Hipotecarios, una garantía del Estado que se monta sobre el préstamo de un banco adherido.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El caso del BROU',
            text: 'El BROU no da crédito hipotecario de compra. Su propia página dice que el BHU es el único banco público habilitado a otorgar préstamos hipotecarios. A sus clientes les ofrece una bonificación en el costo de solicitar ese crédito en el BHU.',
          },
        ],
      },
      {
        heading: 'La moneda es la decisión, antes que la tasa',
        body: 'Mirá primero en qué unidad queda la deuda. El BHU presta sólo en Unidades Indexadas (UI); los cinco privados ofrecen UI o dólares.',
        blocks: [
          {
            type: 'list',
            items: [
              '**UI:** se reajusta por el Índice de Precios al Consumo. Tu cuota en pesos sube con la inflación aunque tu sueldo quede quieto.',
              '**Dólares:** no hay ajuste por inflación. En las cartillas relevadas, la tasa está dos o tres puntos por encima de la misma línea en UI.',
              '**Unidad Reajustable (UR):** sigue el Índice Medio de Salarios. Por eso los créditos viejos en UR no se comparan con los que se firman hoy.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si cobrás en pesos',
            text: 'Con un crédito en dólares asumís la devaluación entera.',
          },
          {
            type: 'text',
            text: 'No ponemos acá el valor de la unidad porque cambia todos los meses. Mirá cuánto vale hoy en el conversor de Unidad Indexada y pasá tu cuota a pesos con la cifra del día.',
          },
        ],
        links: [
          { label: 'Conversor de Unidad Indexada', to: '/herramientas/conversor-unidad-indexada' },
          { label: 'Valor de la UI hoy', to: '/indicadores/unidad-indexada' },
          { label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' },
        ],
      },
      {
        heading: 'Lo que publica cada prestamista',
        body: 'La tabla junta lo que cada uno publica hoy en su sitio o en su cartilla oficial. Ninguna fila es una oferta: son condiciones publicadas, que se confirman recién con una solicitud.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cartilla oficial:** es el documento que rige el contrato y no siempre coincide con el titular de la landing.',
              '**Tasas:** son efectivas anuales sobre la unidad del crédito. Casi todas son "desde" y dependen del plazo, del monto y de que tengas el paquete o el sueldo en el banco.',
              '**Porcentaje que financian:** se mide contra el valor de compraventa o el de tasación, según la institución, no contra lo que vos pagaste.',
              '**Cuota máxima sobre el ingreso:** es el filtro que más gente deja afuera. Es el techo que el banco acepta, no una recomendación de cuánto conviene comprometer.',
            ],
          },
        ],
        table: {
          headers: [
            'Prestamista',
            'Moneda',
            'Tasa (TEA)',
            'Plazo máximo',
            'Financia hasta',
            'Cuota máxima sobre el ingreso',
          ],
          rows: [
            [
              'BHU',
              'UI exclusivamente',
              'UI: desde 4,50 % en la línea "Préstamo Soñado", variable según plazo, monto y perfil',
              '25 años (reforma, 20)',
              '90 % del valor; la línea Soñado cita hasta el 100 %',
              '25 % del ingreso disponible',
            ],
            [
              'ANV / Fondo de Garantía (FGCH)',
              'UI o pesos, según el banco adherido',
              'no publica tasa: la fija el banco adherido',
              '25 años',
              '95 %, con ahorro previo mínimo del 5 %',
              'menos del 35 %, con ingreso del núcleo que no supere 100 UR',
            ],
            [
              'BROU: no da hipotecario de compra',
              'no aplica',
              'no publica tasa hipotecaria',
              'no aplica',
              'no aplica: deriva al BHU y bonifica el costo de solicitar el crédito',
              'no publica relación cuota-ingreso',
            ],
            [
              'Itaú',
              'UI',
              'UI: desde 3,75 % con paquete Personal Bank o Full',
              '30 años',
              '80 % del valor de mercado, según zona',
              '35 %, con ingreso familiar mínimo de UI 10.000',
            ],
            [
              'Santander',
              'UI o USD',
              'UI hasta 10 años, 4,00 %; de 11 a 30 años, 4,75 %',
              '30 años en UI',
              'hasta 85 % del valor de compraventa (80 % público general)',
              '35 % en UI y hasta 20 % en USD, ingreso mínimo UI 10.000',
            ],
            [
              'BBVA',
              'UI o USD',
              'desde USD 100.000: UI hasta 25 años, 3,75 %; USD hasta 25 años, 6,50 %',
              '25 años (300 cuotas)',
              '80 %, y 90 % en propiedades de más de USD 150.000',
              '30 % en UI, con ingreso mínimo de $ 30.000 del titular',
            ],
            [
              'Scotiabank',
              'UI o USD',
              'UI: 4,50 % y 4,65 % según segmento (cartilla oficial)',
              '25 años',
              '90 % primera vivienda, 75 % segunda',
              'no publica; ingresos líquidos mínimos desde $ 50.000 (UI)',
            ],
            [
              'BTG Pactual (ex HSBC)',
              'UI o USD',
              'en UI: 3,75 % para préstamos de USD 99.999 a 500.000 y 4,75 % de USD 30.000 a 99.999; en USD: 5,75 % fijo a 20 años',
              '25 años en UI, 20 en USD',
              '90 % primera vivienda (80 % por encima de USD 150.000)',
              '35 %, con ingreso mínimo del núcleo $ 60.000 nominales',
            ],
          ],
        },
      },
      {
        heading: 'El BHU y el Fondo de Garantía',
        body: 'El BHU publica financiación de hasta el 100 % del valor de la vivienda en su línea "Préstamo Soñado". El Fondo de Garantía es la vía para llegar al 95 % con un ahorro previo del 5 %, si el ingreso líquido del núcleo no supera las 100 UR y la cuota queda por debajo del 35 %.',
        blocks: [
          { type: 'text', text: 'Qué ofrece y pide el BHU:' },
          {
            type: 'list',
            items: [
              '**Tasa:** "Préstamo Soñado" arranca en 4,50 % efectiva anual.',
              '**Plazo:** presta en UI hasta 25 años para comprar o construir y 20 para reformar.',
              '**Cuota:** hasta el 25 % del ingreso disponible para empleados y jubilados, 30 % si aceptás el débito de haberes y 20 % si vivís de otros ingresos.',
              '**Edad:** 18 años cumplidos y no superar los 70 al terminar el préstamo.',
              '**Antigüedad laboral:** 6 meses en el Estado o 2 años en el sector privado.',
            ],
          },
          {
            type: 'text',
            text: 'El Fondo de Garantía de Créditos Hipotecarios lo administra la ANV. La lista de bancos adheridos que publica nombra a BBVA, BHU, HSBC, Santander y Scotiabank. No incluye ni al BROU ni a Itaú, sin explicación pública.',
          },
        ],
      },
      {
        heading: 'Itaú, Santander y BBVA',
        body: 'En UI, Itaú presta a 30 años, Santander a 20 o 30 según el cliente y BBVA hasta 25. Itaú publica tasas desde 3,75 % con ciertos paquetes, Santander 4,00 % o 4,75 % según el plazo y BBVA 3,75 % desde USD 100.000.',
        blocks: [
          {
            type: 'table',
            caption: 'Condiciones de cada banco',
            headers: [
              { title: 'Dato' },
              { title: 'Itaú' },
              { title: 'Santander' },
              { title: 'BBVA' },
            ],
            rows: [
              [
                'Financia',
                'Hasta 80 % del valor de mercado, según la zona',
                'Hasta 85 % del valor de compraventa; 80 % al público general',
                '80 %; 90 % en propiedades de más de USD 150.000',
              ],
              ['Tope de cuota', '35 %', '35 % en UI; 20 % en dólares', '30 % en UI'],
              [
                'Ingreso mínimo',
                'UI 10.000, familiar',
                'Sin dato en esta guía',
                '$ 30.000, del titular',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Tasa de Itaú:** el 3,75 % es con el paquete Personal Bank o Full.',
              '**Tasa de Santander:** su cartilla marca 4,00 % hasta 10 años y 4,75 % de 11 a 30.',
              '**Santander a 30 años:** sólo para nómina, Select, profesionales universitarios y empleados públicos. Al público general le publica 20.',
              '**BBVA:** hasta 300 cuotas. En dólares publica 6,50 % desde USD 100.000.',
            ],
          },
        ],
      },
      {
        heading: 'Scotiabank y BTG Pactual, el que era HSBC',
        body: 'Los dos prestan a 25 años en UI y financian hasta el 90 % de la primera vivienda. La cartilla de Scotiabank publica 4,50 % y 4,65 % según el segmento; BTG Pactual, 3,75 % o 4,75 % según el monto.',
        blocks: [
          { type: 'text', text: 'En Scotiabank:' },
          {
            type: 'list',
            items: [
              '**Tasa:** es efectiva anual, según la cartilla vigente.',
              '**Segunda vivienda:** financia hasta el 75 %.',
              '**Ingresos:** líquidos mínimos desde $ 50.000 en la línea en UI.',
            ],
          },
          { type: 'text', text: 'En BTG Pactual:' },
          {
            type: 'list',
            items: [
              '**Tasa en UI:** 3,75 % de USD 99.999 a 500.000 y 4,75 % entre USD 30.000 y 99.999.',
              '**Dólares:** hasta 20 años, a 5,75 % fijo.',
              '**Financiación:** baja al 80 % por encima de USD 150.000.',
              '**Ingreso:** $ 60.000 nominales del núcleo.',
              '**Fondo de Garantía:** continúa el producto de HSBC y su cartilla se declara operativa del Fondo, pero la ANV todavía lista a HSBC y no a BTG Pactual.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Scotiabank publica dos tasas',
            text: 'Su página comercial anuncia "desde 3,80 %" con sueldo domiciliado. Acá va la de la cartilla, porque es el documento que rige el contrato. Pedila fechada antes de comparar.',
          },
        ],
      },
      {
        heading: 'Lo que no entra en la cuota',
        body: 'Además de la cuota pagás el Impuesto a las Transmisiones Patrimoniales (2 % a cargo del comprador), la escrituración y los costos del crédito.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Impuesto:** el vendedor paga otro 2 %. La DGI lo calcula sobre el valor real que fija Catastro, actualizado por el IPC, no sobre el precio que pactaste.',
              '**Escrituración completa:** se cita en torno al 3 % a 5 % del precio, con honorario del escribano, aporte a la Caja Notarial, certificados y timbres.',
              '**Pedile al escribano** una liquidación por escrito: ese rango es referencia de mercado, no arancel oficial.',
            ],
          },
          { type: 'text', text: 'Los costos del crédito:' },
          {
            type: 'list',
            items: [
              '**Tasación:** el banco la cobra antes de aprobar.',
              '**Seguros obligatorios** en todos los bancos relevados: de vida sobre el saldo deudor y de incendio.',
              '**Otros gastos:** otorgamiento y estudio.',
              '**Cargo mensual sobre el saldo:** lo fija el BCU y no aparece en ningún aviso.',
              '**En propiedad horizontal**, sumá los gastos comunes.',
            ],
          },
        ],
        links: [{ label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' }],
      },
      {
        heading: 'Cuánto tenés que ganar',
        body: 'No hay una regla única, ni siquiera dentro del mismo banco. Cuentan dos cosas: qué parte del ingreso puede llevarse la cuota y el ingreso mínimo que pide cada banco.',
        blocks: [
          {
            type: 'table',
            caption: 'Cuota máxima e ingreso mínimo publicados',
            headers: [{ title: 'Banco' }, { title: 'Cuota máxima' }, { title: 'Ingreso mínimo' }],
            rows: [
              [
                'BHU',
                '25 % empleados y jubilados; 30 % con débito de haberes; 20 % otros ingresos',
                'No se indica',
              ],
              ['Itaú', '35 %', 'UI 10.000 familiar'],
              ['Santander', '35 % en UI; 20 % en dólares', 'UI 10.000 familiar'],
              ['BBVA', '30 % en UI; 15 % en dólares', '$ 30.000 del titular'],
              ['Scotiabank', 'No se indica', 'Desde $ 50.000 líquidos'],
              ['BTG Pactual', '35 %', '$ 60.000 nominales del núcleo'],
            ],
          },
          {
            type: 'text',
            text: 'Para llegar al piso podés sumar el ingreso del cónyuge o de un codeudor.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El Fondo de Garantía pone techo',
            text: 'Si el ingreso líquido del núcleo pasa las 100 UR, quedás afuera del Fondo.',
          },
        ],
      },
      {
        heading: 'Qué preguntar antes de firmar',
        body: 'Pedí la cartilla vigente con fecha, la tasa efectiva anual con todos los cargos adentro y la tabla de amortización completa. La cifra que manda es la que el banco te dé por escrito.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cartilla, no landing:** en Scotiabank y en Santander el titular comercial y el documento oficial no dicen lo mismo.',
              '**Todos los cargos:** dos créditos con la misma tasa terminan costando distinto según los seguros y las comisiones.',
              '**Topes del Fondo de Garantía:** confirmá los de precio, que la ANV republica todos los meses.',
            ],
          },
          { type: 'text', text: 'Preguntá también tres cosas que casi nunca están en el aviso:' },
          {
            type: 'list',
            items: [
              '**Cancelación anticipada:** cuánto cuesta cancelar antes de tiempo.',
              '**Comisión de apertura:** si se suma al capital financiado y por lo tanto paga intereses.',
              '**IVA sobre los intereses:** si está exonerado en tu moneda y destino.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Datos orientativos',
            text: 'Son condiciones publicadas al 16 de setiembre de 2026 y cambian sin aviso.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuánto tengo que ganar para que me den un crédito hipotecario?',
        a: 'Depende del banco, y son dos reglas a la vez. Hay un piso de ingreso: UI 10.000 de ingreso familiar en Itaú y en Santander, $ 30.000 del titular en BBVA, desde $ 50.000 líquidos en Scotiabank y $ 60.000 nominales del núcleo en BTG Pactual. Y hay un techo de cuota, entre el 20 % y el 35 % de tu ingreso según la institución y la moneda.',
      },
      {
        q: '¿Conviene el crédito en UI o en dólares?',
        a: 'Depende de en qué cobrás. La cuota en UI se reajusta por inflación, así que medida en pesos sube aunque tu sueldo quede quieto; la cuota en dólares no tiene ese ajuste, pero te deja expuesto a la devaluación si tu ingreso es en pesos. En las cartillas relevadas la tasa en dólares está dos o tres puntos por encima de la misma línea en UI.',
      },
      {
        q: '¿Cuánto financian los bancos?',
        a: 'Por su cuenta, entre el 80 % y el 90 %: Itaú publica 80 % del valor de mercado, Santander 85 % del valor de compraventa y 80 % al público general, BBVA 80 % y 90 % arriba de USD 150.000, Scotiabank 90 % en primera vivienda y BTG Pactual 90 %. Para pasar de ahí está el Fondo de Garantía, que llega al 95 %, y la línea Soñado del BHU, que cita hasta el 100 %.',
      },
      {
        q: '¿Qué gastos hay además de la cuota?',
        a: 'El ITP, que es 2 % del comprador sobre el valor de Catastro y no sobre el precio; la escrituración, que se cita en torno al 3 % a 5 % del precio; la tasación que cobra el banco antes de aprobar; los seguros de vida e incendio, obligatorios en todos los bancos relevados; los gastos de otorgamiento, y un cargo mensual sobre el saldo fijado por el BCU.',
      },
      {
        q: '¿El BROU da préstamos hipotecarios?',
        a: 'No para comprar vivienda. Su propia página dice que el BHU es el único banco público habilitado a otorgar préstamos hipotecarios, y lo que el BROU ofrece a sus clientes es una bonificación en el costo de solicitar ese crédito en el BHU. Su producto "Renová tu Casa" es un préstamo de consumo en pesos para reformas, sin garantía hipotecaria.',
      },
      {
        q: '¿Qué es el Fondo de Garantía y para quién es?',
        a: 'Es una garantía del Estado, administrada por la Agencia Nacional de Vivienda, que se monta sobre el préstamo de un banco adherido y permite financiar hasta el 95 % con un ahorro previo del 5 %, a 25 años. No tiene tasa propia: la pone el banco. Exige que el ingreso líquido del núcleo familiar no supere las 100 UR y que la cuota quede por debajo del 35 %.',
      },
      {
        q: '¿Puedo pedir un hipotecario estando en el clearing?',
        a: 'Es muy difícil. Todos los bancos relevados piden antecedentes crediticios limpios y varios lo escriben como requisito explícito, junto con la consulta a la Central de Riesgos del BCU; BTG Pactual exige 12 meses de antecedentes favorables. Lo práctico es regularizar la deuda y esperar a que la información salga del registro antes de presentar la solicitud.',
      },
    ],
    sources: [
      {
        label: 'Preguntas frecuentes de préstamos: moneda, plazos, cuota e ingresos',
        url: 'https://www.bhu.com.uy/preguntas-frecuentes/prestamos',
        publisher: 'BHU',
      },
      {
        label: 'Préstamo Soñado: tasa desde 4,50 % y financiación publicada',
        url: 'https://www.bhu.com.uy/credito/prestamo-sonado',
        publisher: 'BHU',
      },
      {
        label: 'Fondo de Garantía de Créditos Hipotecarios: 95 %, 100 UR y bancos adheridos',
        url: 'https://www.anv.gub.uy/preguntas-frecuentes-fondo-de-garantia-de-creditos-hipotecarios',
        publisher: 'Agencia Nacional de Vivienda',
      },
      {
        label: 'El BHU es el único banco público habilitado a otorgar préstamos hipotecarios',
        url: 'https://mi.brou.com.uy/mis_metas/mudarme',
        publisher: 'BROU',
      },
      {
        label: 'Préstamos hipotecarios de Itaú: plazo, financiación, ingreso y gastos',
        url: 'https://www.itau.com.uy/inst/prestamos-hipotecarios.html',
        publisher: 'Itaú Uruguay',
      },
      {
        label:
          'Crédito hipotecario de Santander: simulador oficial y acceso a la cartilla vigente ' +
          '(las tasas de esta guía salen de esa cartilla, no del simulador)',
        url: 'https://www.creditohipotecariosantander.com.uy/simular',
        publisher: 'Santander Uruguay',
      },
      {
        label: 'Préstamo hipotecario de BBVA: tabla de tasas, 300 cuotas y financiación',
        url: 'https://www.bbva.com.uy/personas/productos/prestamos/hipotecario/hipotecario.html',
        publisher: 'BBVA Uruguay',
      },
      {
        label: 'Préstamo inmobiliario de Scotiabank: financiación, ingreso mínimo y cartilla',
        url: 'https://www.scotiabank.com.uy/Personas/Prestamos/Productos/prestamoinmobiliario/prestamoinmobiliario',
        publisher: 'Scotiabank Uruguay',
      },
      {
        label: 'Cartilla del préstamo hipotecario de BTG Pactual: tasas, plazos y cargos',
        url: 'https://static.btgpactual.com/media/prestamos-hipotecarios.pdf',
        publisher: 'BTG Pactual Uruguay',
      },
      {
        label: 'Impuesto a las Transmisiones Patrimoniales: 2 % sobre el valor real de Catastro',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/impuesto-transmisiones-patrimoniales-0',
        publisher: 'DGI',
      },
      {
        label: 'Unidad Indexada: qué es y valores diarios publicados',
        url: 'https://www.gub.uy/direccion-general-impositiva/datos-y-estadisticas/datos/unidad-indexada',
        publisher: 'DGI',
      },
    ],
    related: [
      { label: 'Conversor de Unidad Indexada', to: '/herramientas/conversor-unidad-indexada' },
      { label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' },
      { label: '¿Comprar o alquilar?', to: '/comprar-o-alquilar-uruguay' },
      { label: 'Viviendas en venta', to: '/venta-viviendas-uruguay' },
      { label: 'Oportunidades inmobiliarias', to: '/oportunidades-inmobiliarias-uruguay' },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Cómo funciona el BHU', to: '/guias/bhu-como-funciona' },
      { label: 'Comprar tu primera vivienda', to: '/guias/comprar-primera-vivienda-uruguay' },
      { label: 'Salir del clearing', to: '/salir-del-clearing' },
    ],
  },
  {
    slug: 'costos-de-escrituracion-uruguay',
    title: 'Escriturar una casa: entre 5 % y 8 %',
    description:
      'Orientativo: el comprador destina del 5 % al 8 % del precio. Honorarios cercanos al 3 % más IVA, ITP del 2 % sobre el valor de Catastro y los certificados.',
    tag: 'COSTOS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Por qué el precio no alcanza',
        body: 'Al precio de compra se le suman gastos que tenés que tener juntados el día de la firma. Como referencia orientativa, el comprador suele destinar del orden de un 5% a un 8% del precio.',
        blocks: [
          {
            type: 'text',
            text: 'Los gastos principales de escriturar una vivienda en Uruguay son:',
          },
          {
            type: 'list',
            items: [
              'Honorarios del escribano.',
              'Impuesto a las Transmisiones Patrimoniales (ITP).',
              'Aportes y montepío notarial.',
              'Certificados y trámites registrales.',
            ],
          },
          {
            type: 'text',
            text: 'El porcentaje varía bastante según el valor real de la propiedad, el escribano y si comprás financiado.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pedí la liquidación por escrito',
            text: 'Verificá el desglose vigente con el escribano. Estimarlo mal hace que muchas operaciones se traben sobre la fecha.',
          },
        ],
      },
      {
        heading: 'Honorarios del escribano',
        body: 'Los honorarios son habitualmente cercanos al 3% del mayor valor entre el precio y el valor real actualizado del bien, más IVA y el aporte a la Caja Notarial. Normalmente el comprador designa y paga a su escribano.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Se puede negociar:** el arancel es referencial.',
              '**Qué hace el escribano público:** en Uruguay estudia el título, redacta la escritura de compraventa, retiene y paga los impuestos e inscribe la operación en el Registro.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si comprás con crédito',
            text: 'Muchas veces el banco o el BHU exige su propio escribano para la hipoteca. Eso puede sumar un honorario adicional por esa escritura.',
          },
          {
            type: 'text',
            text: 'Antes de avanzar, pedí presupuesto por escrito, con honorario, IVA e impuestos discriminados.',
          },
        ],
      },
      {
        heading: 'El ITP: comprador y vendedor',
        body: 'Cada parte paga su 2%, según la DGI: un 2% el comprador y un 2% el vendedor. Se calcula sobre el valor real que fija Catastro, no sobre el precio de venta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué grava:** el Impuesto a las Transmisiones Patrimoniales se aplica a la transferencia del inmueble.',
              '**Valor real:** lo fija la Dirección Nacional de Catastro para esa propiedad y se actualiza por el Índice de Precios al Consumo (IPC).',
              '**Cómo se paga:** el escribano es agente de retención. Cobra el ITP en la escritura y lo vuelca a la DGI.',
            ],
          },
          {
            type: 'text',
            text: 'El valor catastral suele ser menor al de mercado. Conviene pedir la cédula catastral para estimar el monto con anticipación.',
          },
        ],
      },
      {
        heading: 'Aportes, montepío y certificados',
        body: 'Además del honorario y el ITP, pagás el montepío y varios certificados y trámites. Son costos menores, pero suman.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Montepío:** es el aporte a la Caja Notarial. Se liquida en función del honorario notarial, así que escala con la operación.',
              '**Información registral:** confirma titularidad y ausencia de embargos o hipotecas.',
              '**Tributos:** certificados de estar al día.',
              '**Aportes de BPS:** cuando corresponde.',
              '**Gastos comunes:** constancia de deudas, en propiedad horizontal.',
            ],
          },
          {
            type: 'text',
            text: 'Cada certificado tiene un pequeño costo. El escribano los solicita como parte del estudio de título y el detalle final aparece en su liquidación de gastos.',
          },
        ],
      },
      {
        heading: 'Cómo estimar tu total',
        body: 'Antes de firmar, pedile al escribano una liquidación estimada con cada gasto discriminado. Si comprás financiado, sumá aparte los gastos del crédito y de la escritura de hipoteca.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Honorarios:** más IVA y aporte a la Caja Notarial.',
              '**ITP del comprador:** sobre el valor real de Catastro, no sobre el precio de venta, porque suelen diferir.',
              '**Montepío y certificados.**',
            ],
          },
          { type: 'text', text: 'Un buen escribano te da este desglose sin problema.' },
          {
            type: 'note',
            tone: 'warning',
            title: 'Tené la plata aparte',
            text: 'El día de la escritura, la plata de los gastos tiene que estar disponible y líquida, separada del dinero del precio.',
          },
        ],
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía describe qué gastos existen y cómo se calculan. Los números exactos de tu caso los da el escribano público, que liquida y paga estos tributos.',
        blocks: [
          {
            type: 'text',
            text: 'Cambian los porcentajes de honorarios, los valores catastrales y los costos de certificados, y cada operación es distinta.',
          },
          {
            type: 'list',
            items: [
              '**ITP y su base imponible:** la fuente oficial es la DGI.',
              '**Aportes:** el BPS y la Caja Notarial.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de comprometerte',
            text: 'Verificá siempre las cifras vigentes y no firmes sin una liquidación de gastos detallada por escrito.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Certificado Único Departamental (CUD)',
        to: '/guias/certificado-unico-departamental-uruguay',
      },
      { label: 'Comprar tu primera vivienda', to: '/guias/comprar-primera-vivienda-uruguay' },
      { label: 'Promesa de compraventa', to: '/guias/promesa-de-compraventa-uruguay' },
      { label: 'Cómo funciona el BHU', to: '/guias/bhu-como-funciona' },
    ],
  },
  {
    slug: 'bhu-como-funciona',
    title: 'El BHU da el crédito, no la ANV',
    description:
      'Presta en Unidades Indexadas o en pesos, así que la cuota en pesos sube con la inflación; los créditos viejos van en UR, que ajusta por salarios.',
    tag: 'VIVIENDA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es el BHU',
        body: 'El BHU, Banco Hipotecario del Uruguay, es un banco estatal especializado en financiar la vivienda: ayuda a comprar, construir o refaccionar tu casa, sobre todo con créditos hipotecarios y planes de ahorro previo.',
        blocks: [
          {
            type: 'text',
            text: 'Un banco comercial ofrece muchos productos; el BHU está enfocado en la vivienda. Históricamente cumplió un rol central en el acceso a la vivienda en Uruguay. Sus condiciones están pensadas para hogares de ingresos medios y para quienes compran su primera vivienda.',
          },
          {
            type: 'list',
            items: [
              '**Créditos de hoy:** suelen otorgarse en Unidades Indexadas (UI), atadas a la inflación, o en pesos.',
              '**Muchos créditos más antiguos:** están en Unidades Reajustables (UR), que en vez de ajustar por inflación se ajustan por el índice medio de salarios.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Mirá la unidad del préstamo',
            text: 'Fijate bien en qué unidad queda tu préstamo, porque UI y UR no ajustan igual.',
          },
        ],
      },
      {
        heading: 'El ahorro previo: Yo Ahorro',
        body: 'Con planes como Yo Ahorro, ahorrás de forma sistemática durante un período para formar el pozo inicial. Ese comportamiento te habilita a pedir el crédito y te da mejores condiciones.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para qué sirve:** juntás de manera ordenada la parte que el crédito no financia, porque el banco rara vez presta el 100% del valor.',
              '**Cuándo empezar:** si pensás comprar en algunos años, empezar temprano te posiciona mejor para calificar cuando llegue el momento.',
            ],
          },
          { type: 'text', text: 'El ahorro previo es una de las herramientas típicas del BHU.' },
        ],
      },
      {
        heading: 'Las líneas de crédito para vivienda',
        body: 'El BHU da créditos para comprar vivienda nueva o usada, y también para construir o refaccionar. Financia un porcentaje del valor, no la totalidad, así que necesitás ahorro previo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Capacidad de pago:** la evalúan con la relación cuota-ingreso, como en cualquier hipotecario.',
              '**Cuota:** según los criterios del BHU, suele ubicarse en el entorno del 25% al 30% del ingreso líquido disponible. Verificá el porcentaje vigente en el banco.',
              '**También pesan:** tu antigüedad laboral y tus antecedentes crediticios.',
              '**Montos, tasas y topes:** varían, confirmalos con el banco.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La cuota en pesos sube',
            text: 'Al estar el crédito en UI, la cuota en pesos sube con la inflación, aunque en UI sea fija.',
          },
        ],
      },
      {
        heading: 'BHU y ANV: no son lo mismo',
        body: 'No son lo mismo: el BHU es el banco que otorga los créditos y capta el ahorro. La Agencia Nacional de Vivienda (ANV) es un organismo distinto, que administra carteras de créditos y ejecuta programas de vivienda.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué tramitás en cada uno',
            headers: [{ title: 'Organismo' }, { title: 'Qué te toca hacer ahí' }],
            rows: [
              ['BHU', 'Crédito hipotecario y planes de ahorro'],
              ['ANV', 'Pueden pasar por ahí ciertos programas o gestiones específicas'],
            ],
          },
          {
            type: 'text',
            text: 'Los programas que ejecuta la ANV son del Ministerio de Vivienda (MVOT), el organismo rector de la política habitacional. La ANV también brinda servicios vinculados.',
          },
          {
            type: 'text',
            text: 'En la práctica, BHU y ANV trabajan de forma complementaria dentro del sistema público de vivienda. Es común confundirlos: ante la duda, consultá cuál corresponde a tu trámite.',
          },
        ],
      },
      {
        heading: 'Para quién conviene',
        body: 'El BHU suele ser buena opción si comprás tu primera vivienda, tenés ingresos medios y buscás condiciones estables pensadas para vivienda. No lo tomes como única alternativa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Su fuerte:** el crédito en UI de largo plazo y el ahorro previo.',
              '**Conviene menos:** si necesitás un producto financiero flexible o comprar en dólares.',
              '**Con quién comparar:** el BROU y los bancos privados. Según tu perfil e ingreso, otra institución puede resultarte mejor.',
              '**Qué comparar:** tasa, moneda, plazo y porcentaje financiado.',
              '**Qué pedir en cada una:** una simulación con la cuota y el costo total.',
            ],
          },
        ],
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía explica el rol del BHU de forma general y no sustituye la información oficial. Las líneas de crédito, planes de ahorro, tasas, montos y requisitos cambian con el tiempo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Condiciones vigentes:** consultalas directamente en el BHU.',
              '**Programas de vivienda:** para esos trámites, consultá en la ANV o el Ministerio de Vivienda (MVOT).',
              '**Antes de decidirte:** compará opciones entre instituciones.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: '¿Podés sostener la cuota?',
            text: 'Evaluá con un asesor si la cuota es sostenible en el largo plazo: en UI, la cuota en pesos crece con la inflación año a año.',
          },
        ],
      },
    ],
    related: [
      { label: 'Crédito hipotecario', to: '/guias/credito-hipotecario-uruguay' },
      { label: 'Comprar tu primera vivienda', to: '/guias/comprar-primera-vivienda-uruguay' },
      { label: 'Mejores bancos de Uruguay', to: '/mejores-bancos-uruguay' },
    ],
  },
  {
    slug: 'comprar-un-terreno-uruguay',
    title: 'Comprar un terreno en Uruguay: qué mirar',
    description:
      'Suelo urbano o rural, metros que exige la ley, inundación, servicios, título, impuestos y permiso: qué verificar antes de comprar y dónde se pregunta.',
    tag: 'TERRENO',
    updatedAt: '2026-12-26',
    sections: [
      {
        heading: 'La respuesta corta',
        body: 'Con el número de padrón averiguás casi todo, y se averigua antes de pagar una seña. El caso simple es un lote urbano con agua, luz y título.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Suelo', text: 'Qué categoría tiene.' },
              { title: 'Construcción', text: 'Si la intendencia deja construir lo que querés.' },
              { title: 'Agua', text: 'Si se inunda.' },
              { title: 'Servicios', text: 'Cuáles pasan por el frente.' },
              { title: 'Dueño', text: 'Quién es según el Registro.' },
              { title: 'Deudas', text: 'Qué debe el padrón.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El caso a evitar',
            text: 'Un pedazo de campo dividido «en lotes» sin autorización: la ley declara nulos ese fraccionamiento y sus ventas.',
          },
        ],
        links: [{ label: 'Terrenos en venta en Uruguay', to: '/terrenos-en-venta-uruguay' }],
      },
      {
        heading: 'Urbano, suburbano o rural: lo primero que hay que saber',
        body: 'Fijate en qué categoría de suelo está el padrón según la Ley 18.308. La define el plan de cada intendencia, no el aviso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**«Rural»:** queda excluido por definición de todo fraccionamiento con propósito residencial. Casi siempre quiere decir que no hay un solar chico para una casa.',
              '**Rural productivo:** el productor y su personal pueden tener su vivienda, pero se prohíben las construcciones que generen necesidad de servicios urbanos.',
              '**Campo «con potencial urbano»:** sigue bajo las reglas de la categoría que tiene hoy hasta que se apruebe su programa de actuación.',
            ],
          },
        ],
        table: {
          headers: ['Categoría', 'Qué es', 'Qué cambia para vos'],
          rows: [
            [
              'Urbano consolidado',
              'Tiene al menos agua potable, drenaje pluvial, calle pavimentada, saneamiento, luz y alumbrado',
              'El dueño puede edificar según el plan y paga las obras de conexión',
            ],
            [
              'Urbano no consolidado',
              'Las redes no alcanzan para todo el uso previsto',
              'Preguntá qué falta y quién lo paga',
            ],
            [
              'Suburbano',
              'Zonas con usos de tipo urbano: vivienda, turismo, industria, logística',
              'El uso permitido depende del plan de esa zona',
            ],
            [
              'Rural',
              'Productivo o natural',
              'No se fracciona para vivienda; edificar tiene límites propios',
            ],
          ],
        },
      },
      {
        heading: 'Cuántos metros tiene que tener el lote',
        body: 'Para crear un lote nuevo, la ley nacional fija pisos de superficie, y cada departamento puede pedir más. Catastro no inscribe un plano que no los cumpla.',
        blocks: [
          {
            type: 'list',
            items: [
              '**1.000 m² «a separar»:** si te los ofrecen de un padrón rural, ese lote no se puede crear mientras el suelo sea rural.',
              '**Frente, retiros y ocupación:** los dice cada intendencia. Esa ley no fija un frente para todo el país.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Lotes sin autorización departamental',
            text: 'Venderlos trae la nulidad absoluta del fraccionamiento y de las ventas posteriores, y una multa de 50 a 50.000 UR.',
          },
        ],
        table: {
          headers: ['Dónde', 'Superficie que exige la Ley 10.723'],
          rows: [
            ['Suelo urbano o suburbano', '300 m², con excepciones'],
            ['Rural en Montevideo, Canelones, San José, Maldonado y Colonia', '3 hectáreas'],
            ['Rural en el resto del país', '5 hectáreas'],
            [
              'Rural, en sectores delimitados por la intendencia',
              'Hasta 1 hectárea; nunca en suelo rural natural',
            ],
          ],
        },
      },
      {
        heading: 'A quién preguntarle por el padrón',
        body: 'Qué se puede construir lo contesta la intendencia. Para preguntar, pedile al vendedor el número de padrón, el departamento y la localidad catastral.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cédula catastral:** dice superficie y valor catastral, pero no qué se puede construir.',
              '**Respuesta de la intendencia:** según cuál sea, se llama información de padrón, certificado de afectaciones o viabilidad de uso.',
              '**Cómo pedirla:** por escrito y para tu proyecto, con categoría de suelo, uso, ocupación, retiros, altura, inundación y obras previstas.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no te da el padrón',
            text: 'No hay nada que verificar y tampoco nada que señar.',
          },
        ],
        table: {
          headers: ['Qué contesta', 'Dónde se pide', 'Costo publicado'],
          rows: [
            ['Superficie y valor catastral', 'Cédula catastral', 'Gratis, en línea'],
            [
              'Dueño, hipotecas, embargos y promesas inscriptas',
              'Certificado de información de inmuebles',
              '1,5 UR ($ 1.265)',
            ],
            ['Afectaciones en Maldonado', 'Certificado de afectaciones', 'Gratis, en línea'],
            [
              'Uso, ocupación, retiros, altura e inundación en Paysandú',
              'Afectaciones y edificabilidad',
              '35 UI',
            ],
            [
              'Si tu proyecto es viable en Canelones',
              'Viabilidad de uso',
              'Se pide con arquitecto, ingeniero o agrimensor',
            ],
          ],
          links: {
            'Cédula catastral': 'https://www.gub.uy/tramites/cedula-catastral',
            'Certificado de información de inmuebles':
              'https://www.gub.uy/tramites/certificados-informacion-inmuebles',
            'Certificado de afectaciones':
              'https://www.gub.uy/tramites/certificado-afectaciones-maldonado',
            'Afectaciones y edificabilidad':
              'https://www.gub.uy/tramites/certificado-afectaciones-edificabilidad-intendencia-paysandu',
            'Viabilidad de uso':
              'https://www.gub.uy/tramites/viabilidad-uso-emplazamiento-canelones',
          },
        },
        links: [{ label: 'Valor catastral y cédula', to: '/valor-catastral-uruguay' }],
      },
      {
        heading: 'Si se inunda',
        body: 'Preguntá en la intendencia por ese padrón y a los vecinos hasta dónde llegó el agua. La Ley 10.723 prohíbe crear lotes en terrenos inundables, pero uno anterior a las reglas puede seguir en venta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Altura mínima:** tampoco se pueden crear lotes a menos de 50 centímetros por encima de la creciente más alta conocida.',
              '**Mapa de riesgo:** deben traerlo los planes para suelo urbano y suburbano.',
              '**Donde no hay mapa:** la Dirección Nacional de Aguas define la zona inundable. Si se inunda con un período de retorno menor a cien años, no se admite el uso residencial permanente.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Sin mapa no es sin riesgo',
            text: 'Que una ciudad no tenga mapa no quiere decir que no se inunde.',
          },
        ],
      },
      {
        heading: 'Cerca del mar o del río: dos franjas distintas',
        body: 'Un lote a una cuadra de la playa puede tener dueño y título, y aun así no tener permiso posible hoy. Hay dos franjas, de 250 y de 150 metros, con reglas distintas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Faja de defensa de costas:** es la del Código de Aguas. Llega hasta 250 metros tierra adentro en el océano, el Río de la Plata, el río Uruguay y la laguna Merín.',
              '**Cuándo se acorta:** si antes hay una ruta nacional o una rambla pavimentada.',
              '**Qué exige:** el terreno puede ser privado, pero modificar su configuración natural necesita autorización previa del ministerio.',
              '**Franja de 150 metros:** en un fraccionamiento nuevo sobre la costa pasa al dominio público.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Fraccionamientos costeros viejos',
            text: 'En los aprobados antes de la ley de 2008 que siguen sin infraestructura y casi sin casas, sólo se edifica con un plan especial.',
          },
        ],
      },
      {
        heading: 'Qué quiere decir «con servicios»',
        body: '«Con servicios» puede ser que la red pasa por el frente, o sólo que hay red en la zona.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pasa por el frente:** pagás la conexión.',
              '**No llega:** hace falta extender la red, y OSE la amplía sólo en suelo urbano o suburbano.',
              '**Saneamiento frente al predio:** conectarse es obligatorio.',
              '**Conexión nueva de UTE:** puede sumar tasa de conexión, garantía y un cargo por expansión de red. Pedí el presupuesto con el padrón antes de firmar.',
              '**Acceso:** mirá que se entre por una calle pública y no por el campo de un vecino.',
            ],
          },
        ],
        table: {
          headers: ['Conexión', 'Costo publicado'],
          rows: [
            ['Agua de OSE, casa de una familia o terreno baldío (12,5/13 mm)', '5 UR'],
            ['Agua de OSE, los demás casos y la zona balnearia de Maldonado', '20 UR'],
            ['Saneamiento de OSE en el interior, con cámara', '17 UR'],
            ['Saneamiento de OSE en el interior, sin cámara', '7,41 UR'],
            ['Luz de UTE', 'Se presupuesta para cada pedido'],
          ],
          links: {
            'Agua de OSE, casa de una familia o terreno baldío (12,5/13 mm)':
              'https://www.gub.uy/tramites/solicitud-servicio-nuevo-agua-independizacion-ose',
            'Saneamiento de OSE en el interior, con cámara':
              'https://www.gub.uy/tramites/solicitud-servicio-nuevo-saneamiento-ose',
            'Luz de UTE': 'https://www.gub.uy/tramites/solicitud-alta-servicio-electrico-ute',
          },
        },
      },
      {
        heading: 'Título o posesión: no compres una cosa por la otra',
        body: 'En una cesión de derechos posesorios comprás el lugar de quien ocupa, no la propiedad: el dueño del Registro puede ser otro. Con título, un escribano estudia la cadena de dueños.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Registro:** con título, muestra hipotecas, embargos y promesas.',
              '**Plano de mensura:** es la otra mitad. Un agrimensor marca los límites, la superficie real y si el vecino está adentro.',
              '**Servidumbres:** preguntales al escribano y al agrimensor, por ejemplo por el paso de un vecino o una línea de luz.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Avisos de posesión',
            text: '«Vendo derechos», «sin escritura» o «se firma cesión» avisan lo mismo: es una cesión de derechos posesorios. Por eso su precio no se compara con el de un lote con título.',
          },
        ],
        links: [{ label: 'Comprar una posesión', to: '/guias/derechos-posesorios-uruguay' }],
      },
      {
        heading: 'La promesa, sobre todo si pagás en cuotas',
        body: 'Si pagás en cuotas, inscribí la promesa en el Registro: desde ese momento te protege frente a una venta o un gravamen posterior, y al terminar de pagar podés exigir la escritura. Hasta la escritura, que se firma al final, el dueño sigue siendo otro.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Boleto privado sin inscribir',
            text: 'No te protege frente a una venta o un gravamen posterior ni te permite exigir la escritura al terminar de pagar.',
          },
          {
            type: 'list',
            items: [
              '**Atrasos:** preguntá qué pasa si te atrasás.',
              '**Cuotas:** preguntá en qué moneda y con qué ajuste van.',
              '**Contribución:** preguntá quién la paga mientras tanto.',
            ],
          },
        ],
        links: [{ label: 'Promesa de compraventa', to: '/guias/promesa-de-compraventa-uruguay' }],
      },
      {
        heading: 'Padrón compartido, propiedad horizontal y barrio privado',
        body: 'Preguntá si comprás un padrón entero, una unidad o una parte: son cosas distintas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Urbanización en propiedad horizontal:** cada lote es una unidad de un padrón matriz. Las calles y los espacios comunes son de todos, y hay gastos comunes.',
              '**Sus límites:** el lote no se vuelve a dividir, y sólo se permite en suelo urbano o suburbano.',
              '**Qué pedir:** el reglamento, las últimas actas y la deuda de gastos comunes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Comprar «el 10 %» de un padrón',
            text: 'Quedás como dueño en común de todo el predio con los demás, no de un lote propio, aunque te muestren un croquis con tu pedazo marcado.',
          },
        ],
      },
      {
        heading: 'Los impuestos: al comprar y todos los años',
        body: 'Al comprar pagás el Impuesto a las Trasmisiones Patrimoniales (ITP). Después el terreno paga todos los años, aunque esté vacío.',
        blocks: [
          {
            type: 'list',
            items: [
              '**También pagan ITP:** una promesa y una cesión de posesión.',
              '**Impuesto a los baldíos:** es departamental y cada intendencia decide a quién alcanza.',
              '**Paysandú:** lo cobra a los terrenos urbanos sin construir.',
              '**Colonia:** pide el 10 % del valor cada año (hasta 30 % en algunas avenidas y ramblas).',
              '**Maldonado:** exonera, a pedido, terrenos parquizados de zonas balnearias.',
              '**Otros gastos:** sumá escribano y, si hay, inmobiliaria.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Deudas antes de la seña',
            text: 'El estudio de deudas va antes de la seña. Antes de firmar, que el vendedor muestre los certificados al día.',
          },
        ],
        table: {
          headers: ['Impuesto', 'Cuánto', 'Cuándo'],
          rows: [
            [
              'ITP',
              '2 % el comprador y 2 % el vendedor, sobre el valor real de Catastro actualizado o el precio, el que sea menor',
              'Al comprar',
            ],
            [
              'Contribución inmobiliaria',
              'La fija cada intendencia; la rural, el Parlamento',
              'Todos los años',
            ],
            [
              'Impuesto de Primaria',
              'No paga el padrón con valor imponible menor a $ 282.612 (2026)',
              'Todos los años',
            ],
            ['Impuesto a los baldíos', 'Lo define cada intendencia', 'Todos los años'],
          ],
        },
        links: [
          { label: 'Calcular el ITP', to: '/impuesto-a-las-trasmisiones-patrimoniales-uruguay' },
          { label: 'Contribución inmobiliaria', to: '/contribucion-inmobiliaria-uruguay' },
          {
            label: 'Contribución y baldíos en Colonia',
            to: '/contribucion-inmobiliaria-uruguay/colonia',
          },
          {
            label: 'Contribución y baldíos en Maldonado',
            to: '/contribucion-inmobiliaria-uruguay/maldonado',
          },
          { label: 'Impuesto de Primaria', to: '/impuesto-de-primaria-uruguay' },
          { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
        ],
      },
      {
        heading: 'El permiso para construir y las casas prefabricadas',
        body: 'Para construir en cualquier parte del país necesitás autorización previa, salvo la vivienda del productor rural y las construcciones del campo. La ley no distingue materiales.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Prefabricada, contenedor o kit de madera:** preguntá el permiso igual que para una casa de ladrillo.',
              '**Maldonado, por ejemplo:** el trámite lleva la firma de un técnico.',
              '**Canelones:** tiene un permiso de vivienda económica con planos de la propia intendencia desde 8 UR.',
              '**Aportes al BPS por la obra:** van a cargo del dueño del terreno. La contribución unificada es 71,8 % de la mano de obra.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si el fabricante dice «no lleva permiso»',
            text: 'Eso no te cubre: la intendencia puede parar la obra y demolerla a tu costo.',
          },
        ],
      },
      {
        heading: 'Si la idea es construir para alquilar',
        body: 'Antes de contar una sola noche, verificá que el uso esté permitido en ese padrón. Después hacé la cuenta completa, no sólo la de la obra.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué sumar:** terreno, compra, servicios, proyecto, permiso, obra, aportes y lo que falta para que alguien viva ahí.',
              '**Costo por m²:** no hay uno oficial de construcción. Pedí presupuestos.',
              '**Alquiler anual y temporada:** separalos. Son dos ingresos alternativos y no se suman.',
              '**Alquiler turístico:** tiene registro propio.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Autoconstrucción del BPS',
            text: 'Es para quien va a vivir en la casa y su familia. Si la obra es para alquilar, no la des por hecha.',
          },
        ],
        links: [
          { label: 'Alquiler de temporada', to: '/alquiler-de-temporada-uruguay' },
          { label: 'Registro de alquiler turístico', to: '/registro-alquiler-turistico-uruguay' },
        ],
      },
      {
        heading: 'Qué dice y qué no dice el precio por m²',
        body: 'Sirve para comparar lotes parecidos: misma zona, mismo tamaño, misma categoría de suelo. No dice cuánto se pagó: los avisos muestran lo que se pide.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tamaños distintos:** no compares un solar de 300 m² con uno de 2.000, porque los grandes suelen pedir menos por metro.',
              '**Título y posesión:** tampoco compares un lote con título con una posesión.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Precio muy por debajo de la zona',
            text: 'Es una pregunta, no una respuesta. Descartá primero una superficie mal escrita, un lote que se inunda, uno que está en otro balneario o derechos en lugar de propiedad.',
          },
        ],
      },
      {
        heading: 'Cómo usar nuestro directorio de terrenos',
        body: 'Usá los terrenos en venta para filtrar y ver en el mapa, y las oportunidades para encontrar los que se destacan. Ninguna de las dos páginas reemplaza la respuesta de la intendencia ni el estudio del escribano.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Filtros:** zona, precio, superficie, precio por m², categoría de suelo, servicios que declara el aviso y distancia al mar.',
              '**Oportunidades por precio:** los que piden bastante menos que lotes parecidos de otros anunciantes.',
              '**Otras oportunidades:** los que dan para mirar una cuenta de alquiler y los de zonas que crecieron.',
              '**En cada oportunidad:** ves el motivo y lo que falta verificar.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Cuándo dice «sin dato»',
            text: 'La categoría de suelo y la inundación salen de mapas oficiales cuando el aviso publica un punto. Si no, dice «sin dato».',
          },
        ],
        links: [
          { label: 'Terrenos en venta', to: '/terrenos-en-venta-uruguay' },
          { label: 'Oportunidades en terrenos', to: '/oportunidades-terrenos-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Pedí el padrón',
        text: 'Número, departamento y localidad catastral. Sacá la cédula catastral gratis y compará la superficie con la del aviso.',
      },
      {
        name: 'Preguntá en la intendencia',
        text: 'Categoría de suelo, uso, ocupación, retiros, altura, inundación y obras previstas, por escrito y para lo que querés construir.',
      },
      {
        name: 'Presupuestá los servicios',
        text: 'OSE, UTE y saneamiento con el padrón en la mano: si la red pasa por el frente o hay que extenderla, y cuánto sale.',
      },
      {
        name: 'Andá al lugar',
        text: 'Mejor después de una lluvia. Mirá por dónde se entra, los mojones, si alguien lo ocupa y qué cuentan los vecinos del agua.',
      },
      {
        name: 'Encargá el título y el plano',
        text: 'Un escribano estudia dueños, hipotecas, embargos y deudas; un agrimensor confirma los límites y la superficie.',
      },
      {
        name: 'Recién ahí, la promesa',
        text: 'Con todo verificado, firmala ante escribano e inscribila en el Registro. Una seña antes de esos pasos es la plata más expuesta.',
      },
    ],
    faqs: [
      {
        q: '¿Se puede construir una casa en un terreno rural?',
        a: 'Depende del padrón y del plan de la intendencia. La ley permite la vivienda del productor rural y del personal del establecimiento en suelo rural productivo, y prohíbe las edificaciones que generen necesidad de servicios urbanos. Lo que no se puede es dividirlo en solares para vivienda. Preguntalo en la intendencia con el número de padrón antes de señar.',
      },
      {
        q: '¿Cuál es el terreno más chico que se puede vender en Uruguay?',
        a: 'Para crear un lote nuevo, la Ley 10.723 pide 300 m² en suelo urbano o suburbano, con excepciones. En suelo rural pide 5 hectáreas, o 3 en Montevideo, Canelones, San José, Maldonado y Colonia. Un padrón urbano más chico puede existir de antes; mirá que figure en Catastro con esa superficie.',
      },
      {
        q: '¿Qué impuestos paga el que compra un terreno?',
        a: 'El ITP: 2 % sobre el valor real de Catastro actualizado por inflación, o sobre el precio si es menor. Después, todos los años, la contribución inmobiliaria, Primaria si el valor imponible supera el mínimo y, donde la intendencia lo cobra, el impuesto a los baldíos.',
      },
      {
        q: '¿Una casa prefabricada necesita permiso?',
        a: 'Contá con que sí. La ley condiciona construir a la autorización de la intendencia y no distingue por materiales; la excepción escrita es la del suelo rural productivo. Pedí la respuesta de tu intendencia por escrito antes de pagar la casa.',
      },
      {
        q: '¿Conviene comprar un terreno en cuotas con el dueño?',
        a: 'Puede servir, pero lo que te protege es la promesa inscripta en el Registro, no el recibo de cada cuota. Hacé estudiar el título antes de la primera entrega y sumá todas las cuotas: compará ese total con lo que piden al contado por lotes parecidos.',
      },
      {
        q: '¿Un terreno barato es una oportunidad?',
        a: 'No por el precio solo. Primero descartá que se venda la posesión, que se inunde, que no tenga servicios, que la superficie esté mal o que el suelo sea rural. Si después de eso sigue pidiendo menos que otros parecidos, recién ahí hay algo para mirar.',
      },
    ],
    related: [
      { label: 'Oportunidades en terrenos', to: '/oportunidades-terrenos-uruguay' },
      { label: 'Comprar tu primera vivienda', to: '/guias/comprar-primera-vivienda-uruguay' },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Promesa de compraventa', to: '/guias/promesa-de-compraventa-uruguay' },
      { label: 'Comisión inmobiliaria', to: '/guias/comision-inmobiliaria-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 18.308, artículo 31: «los suelos de categoría rural quedan, por definición, excluidos de todo proceso de urbanización, de fraccionamiento con propósito residencial»',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/31',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 32: qué servicios tiene el suelo urbano consolidado',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/32',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 34: suelo con el atributo de potencialmente transformable',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/34',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 35: fraccionar o construir necesita autorización',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/35',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 39: qué se puede edificar en suelo rural',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/39',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 40: edificar en suelo urbano y pagar la conexión',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/40',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 49 (redacción de la Ley 20.212): zonas inundables',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/49',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 50: edificar en la costa',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/50',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.308, artículo 68: obras en infracción y demolición',
        url: 'https://www.impo.com.uy/bases/leyes/18308-2008/68',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 10.723, artículo 11: «nulidad absoluta del fraccionamiento» y multa',
        url: 'https://www.impo.com.uy/bases/leyes/10723-1946/11',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 10.723, artículo 13: lotes inundables y franja de 150 metros en la costa',
        url: 'https://www.impo.com.uy/bases/leyes/10723-1946/13',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 10.723, artículo 16: superficie de los lotes urbanos y rurales',
        url: 'https://www.impo.com.uy/bases/leyes/10723-1946/16',
        publisher: 'IMPO',
      },
      {
        label: 'Código de Aguas, artículo 153: faja de defensa de costas de 250 metros',
        url: 'https://www.impo.com.uy/bases/codigo-aguas/14859-1978/153',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 17.292, artículo 48: urbanizaciones en propiedad horizontal',
        url: 'https://www.impo.com.uy/bases/leyes/17292-2001/48',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 8.733, artículo 15: qué da la promesa inscripta',
        url: 'https://www.impo.com.uy/bases/leyes/8733-1931/15',
        publisher: 'IMPO',
      },
      {
        label: 'Texto Ordenado, Título 19, artículo 1: qué operaciones pagan ITP',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/1_T19',
        publisher: 'IMPO',
      },
      {
        label: 'Texto Ordenado, Título 19, artículo 5: sobre qué monto se calcula el ITP',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/5_T19',
        publisher: 'IMPO',
      },
      {
        label: 'Texto Ordenado, Título 19, artículo 7: tasas del ITP',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/7_T19',
        publisher: 'IMPO',
      },
      {
        label: 'Constitución, artículo 297: contribución e impuesto a los baldíos',
        url: 'https://www.impo.com.uy/bases/constitucion/1967-1967/297',
        publisher: 'IMPO',
      },
      {
        label: 'Monto exonerado del Impuesto de Primaria, año 2026',
        url: 'https://www.gub.uy/direccion-general-impositiva/impuesto-primaria/sobre-impuesto/monto-base-exonerado-impuesto-ensenanza-primaria',
        publisher: 'DGI',
      },
      {
        label: 'Área parquizada: exoneración del impuesto a los terrenos baldíos',
        url: 'https://www.gub.uy/tramites/area-parquizada-exoneracion-tributaria-decretos-no-34131980-no-40362021-no-40802023-maldonado',
        publisher: 'Intendencia de Maldonado',
      },
      {
        label: 'Presupuesto 2026-2030, artículos 58 y 59: impuesto a los terrenos baldíos',
        url: 'https://www.impo.com.uy/bases/resoluciones-junta-depart-paysandu/1173-2026',
        publisher: 'Intendencia de Paysandú, en IMPO',
      },
      {
        label: 'Ampliación de la red de agua o saneamiento',
        url: 'https://www.gub.uy/tramites/solicitud-ampliacion-red-agua-yo-saneamiento-ose',
        publisher: 'OSE',
      },
      {
        label: 'Permiso de construcción de vivienda económica, obra nueva',
        url: 'https://www.gub.uy/tramites/permiso-construccion-vivienda-economica-obra-nueva-canelones',
        publisher: 'Intendencia de Canelones',
      },
      {
        label: 'Decreto-Ley 14.411, artículo 5: los aportes son del dueño del inmueble',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14411-1975/5',
        publisher: 'IMPO',
      },
      {
        label: 'Aportación de la construcción: contribución unificada',
        url: 'https://www.bps.gub.uy/837/aportacion-construccion.html',
        publisher: 'BPS',
      },
      {
        label: 'Autoconstrucción: quién puede pedirla',
        url: 'https://www.bps.gub.uy/24619/',
        publisher: 'BPS',
      },
      {
        label: 'Mapas y tipos de inundación',
        url: 'https://www.gub.uy/ministerio-ambiente/politicas-y-gestion/inundaciones',
        publisher: 'Ministerio de Ambiente',
      },
    ],
  },
  {
    slug: 'promesa-de-compraventa-uruguay',
    title: 'Inscribí la promesa de compraventa: protege',
    description:
      'Qué son la promesa de compraventa, la reserva y la seña en Uruguay, qué te protegen, por qué inscribirla y los riesgos de pagar seña sin promesa.',
    tag: 'PROMESA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es la promesa o compromiso',
        body: 'Es el contrato por el que uno se compromete a vender y el otro a comprar, en las condiciones pactadas. Todavía no te hace dueño: la propiedad se transfiere con la escritura posterior.',
        blocks: [
          {
            type: 'text',
            text: 'También se llama compromiso de compraventa. Es la etapa donde de verdad se cierra el negocio; la escritura lo formaliza. Por eso conviene que la promesa la redacte y controle un escribano.',
          },
          { type: 'text', text: 'La promesa es el acuerdo serio que fija:' },
          {
            type: 'list',
            items: [
              '**Precio:** cuánto es, y la forma y los plazos de pago.',
              '**Escritura:** en qué fecha se hace.',
              '**Gastos:** quién paga cuáles.',
              '**Si alguien se echa atrás:** qué pasa en ese caso, sea cual sea la parte.',
            ],
          },
        ],
      },
      {
        heading: 'La seña: qué es y qué compromete',
        body: 'La seña o arras es una suma que el comprador entrega a cuenta del precio, como señal de que va en serio. Compromete a las dos partes.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué suele pasar con la seña, según lo pactado',
            headers: [{ title: 'Quién se echa atrás' }, { title: 'Qué suele pasar' }],
            rows: [
              ['El comprador, sin causa', 'Pierde la seña'],
              ['El vendedor', 'Tiene que devolverla, muchas veces duplicada'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Definilo por escrito',
            text: 'Poné en el contrato cuánto es la seña, a cuenta de qué va y qué pasa exactamente si cae la operación. Bien pactada te protege; mal redactada te deja expuesto.',
          },
        ],
      },
      {
        heading: 'Reserva, seña y promesa: no confundir',
        body: 'Son tres cosas distintas del mismo circuito: la reserva saca la propiedad del mercado, la seña ya compromete fuerte a las partes y la promesa es el contrato completo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Reserva:** suma menor, mientras se estudia el título. Suele ser previa y de menor compromiso. En la práctica uruguaya suele instrumentarse en un boleto de reserva.',
              '**Seña:** se entrega dentro de la operación.',
            ],
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Reservás', text: 'Es el comienzo del orden habitual y prudente.' },
              { title: 'Estudio del título', text: 'Lo hace el escribano.' },
              { title: 'Firmás la promesa', text: 'Recién con el título limpio.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No apures una seña grande',
            text: 'Si la entregás antes del estudio de título, ponés la plata en riesgo sin haber verificado nada.',
          },
        ],
      },
      {
        heading: 'El riesgo de pagar seña sin promesa',
        body: 'El error más peligroso es entregar una seña importante contra un simple recibo, sin promesa firmada ante escribano y sin título estudiado. Si aparece un problema, recuperar tu plata puede volverse un juicio largo.',
        blocks: [
          { type: 'text', text: 'Problemas que pueden aparecer:' },
          {
            type: 'list',
            items: [
              '**Otros titulares:** el vendedor no es el único.',
              '**Embargo o hipoteca** sobre la propiedad.',
              '**Deudas** de la propiedad.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de entregar plata seria',
            text: 'Entregala dentro de una promesa bien redactada y con el título ya estudiado, no antes ni por fuera. Sin un contrato claro que diga qué pasa si la operación no se concreta, quedás en una posición débil.',
          },
        ],
      },
      {
        heading: 'Inscribir la promesa te protege',
        body: 'En Uruguay podés inscribir la promesa en el Registro de la Propiedad. Queda anotada sobre ese inmueble, y tu derecho como promitente comprador queda resguardado y priorizado frente a terceros.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Venta a otro:** te protege si el vendedor intentara vender el inmueble a otra persona.',
              '**Embargos posteriores:** también te cubre si aparecieran.',
            ],
          },
          {
            type: 'text',
            text: 'Muchos compradores desconocen esta protección. Coordiná la inscripción con tu escribano cuando la promesa lo justifique, sobre todo si pasará tiempo hasta la escritura o si pagás en cuotas antes de escriturar.',
          },
        ],
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía explica cómo funcionan la promesa y la seña, pero no es asesoramiento legal para tu caso concreto.',
        blocks: [
          {
            type: 'text',
            text: 'Estas tareas deben hacerse con un escribano público, que es el profesional que te protege en la operación:',
          },
          {
            type: 'list',
            items: [
              'La redacción de la promesa.',
              'Las condiciones de la seña.',
              'El estudio de título.',
              'La inscripción registral.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de firmar o pagar',
            text: 'No firmes ni entregues plata sin que un escribano revise el contrato y el título. Por las particularidades legales, consultá a un escribano o abogado: cada operación tiene detalles que conviene atender antes de comprometerte.',
          },
        ],
      },
    ],
    related: [
      { label: 'Comprar tu primera vivienda', to: '/guias/comprar-primera-vivienda-uruguay' },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Comprar un terreno', to: '/guias/comprar-un-terreno-uruguay' },
    ],
  },
  {
    slug: 'como-funciona-una-sucesion-uruguay',
    title: 'Sin sucesión no se vende lo heredado',
    description:
      'Qué es una sucesión en Uruguay, cómo es el proceso paso a paso, quién interviene (abogado y escribano), costos aproximados y cuánto demora.',
    tag: 'SUCESIÓN',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es una sucesión y por qué hace falta',
        body: 'La sucesión es el trámite que ordena y transfiere legalmente a los herederos los bienes, derechos y deudas de quien fallece. Hace falta porque ese patrimonio no pasa solo.',
        blocks: [
          {
            type: 'text',
            text: 'Sin sucesión, los herederos pueden usar de hecho algunas cosas, pero no pueden vender, escriturar ni disponer con seguridad jurídica. Es indispensable sobre todo cuando hay:',
          },
          {
            type: 'list',
            items: [
              'Inmuebles',
              'Vehículos empadronados',
              'Cuentas bancarias',
              'Participaciones en empresas',
              'Saldos que un banco no libera sin resolución judicial',
            ],
          },
          {
            type: 'text',
            text: 'En Uruguay tramita ante el Poder Judicial, con intervención de abogado. El escribano interviene después, para la parte notarial de la transferencia de bienes.',
          },
        ],
      },
      {
        heading: 'Con testamento o sin testamento',
        body: 'Con testamento válido se respeta lo que dispuso la persona, dentro de los límites de la legítima. Sin testamento, la ley define quién hereda y en qué orden.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Sucesión testamentaria:** es la que se abre con testamento. La legítima es lo que la ley reserva a los herederos forzosos.',
              '**Sucesión intestada o ab intestato:** es la que se abre sin testamento. La mayoría de las sucesiones en Uruguay son de este tipo.',
              '**Proceso judicial:** es parecido en ambos casos. Cambia quién resulta declarado heredero.',
            ],
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Descendientes',
                text: 'Sin testamento, heredan primero los hijos y, por representación, los nietos. El cónyuge concurre con ellos a través de la porción conyugal.',
              },
              {
                title: 'Ascendientes',
                text: 'A falta de descendientes, heredan padres y abuelos. El cónyuge también concurre con ellos a través de la porción conyugal.',
              },
              {
                title: 'Colaterales',
                text: 'Hermanos, sobrinos y otros, hasta el cuarto grado. Heredan recién cuando no hay descendientes ni ascendientes, y tampoco cónyuge, que hereda antes que ellos.',
              },
            ],
          },
          {
            type: 'text',
            text: 'El cónyuge tiene un lugar propio: no forma un orden aparte al final. Además de la porción conyugal, tiene su mitad de gananciales cuando hubo sociedad conyugal.',
          },
        ],
      },
      {
        heading: 'Los pasos del proceso',
        body: 'Son cuatro pasos: apertura judicial, declaratoria de herederos, inventario y avalúo, y adjudicación o partición. El central es la declaratoria.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Apertura judicial',
                text: 'Se presenta la partida de defunción y se acredita el vínculo de los herederos con partidas de nacimiento o matrimonio.',
              },
              {
                title: 'Declaratoria de herederos',
                text: 'Es la resolución en la que el juez reconoce quiénes son los herederos.',
              },
              {
                title: 'Inventario y avalúo',
                text: 'Se hace sobre los bienes que deja el fallecido (el acervo), en paralelo con la declaratoria o después.',
              },
              {
                title: 'Adjudicación o partición',
                text: 'Define cómo se reparten concretamente los bienes entre los herederos.',
              },
            ],
          },
          {
            type: 'text',
            text: 'Recién con esos pasos cumplidos el escribano puede inscribir los inmuebles a nombre de los herederos, y estos pueden vender o disponer con título saneado.',
          },
        ],
      },
      {
        heading: 'Quién interviene: abogado y escribano',
        body: 'Intervienen dos profesionales con roles distintos: el abogado lleva el juicio sucesorio y el escribano se ocupa de la parte notarial y registral.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Abogado:** redacta y firma los escritos, patrocina a los herederos ante el juzgado y consigue la declaratoria.',
              '**Escribano:** se ocupa de los certificados, de inscribir la transferencia de inmuebles en el Registro y de la escritura cuando después se vende.',
              '**Paquete completo:** lo ofrecen muchos estudios.',
              '**Menores o incapaces:** si hay entre los herederos, además puede intervenir la Defensoría y el proceso tiene controles adicionales.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Conviene acordar quién los representa',
            text: 'Conviene que todos los herederos estén de acuerdo con quién los representa: si hay conflicto entre ellos, el trámite se complica, se encarece y se alarga.',
          },
        ],
      },
      {
        heading: 'Costos y tiempos aproximados',
        body: 'No hay un precio único: depende del caso. Una sucesión sencilla y sin conflicto puede resolverse en varios meses; con muchos herederos, bienes complejos o disputas, puede llevar más de un año.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué cambia el costo:** el valor y la cantidad de bienes, si hay o no inmuebles, el número de herederos y si existe conflicto.',
              '**Honorarios de abogado y escribano:** suelen calcularse como un porcentaje del valor del acervo, con topes de referencia de los colegios profesionales.',
              '**Otros gastos:** tasas y timbres judiciales, y costos de partidas y certificados.',
              '**Si hay inmuebles:** se paga el ITP por la transmisión. Los responsables son los herederos y legatarios.',
            ],
          },
          {
            type: 'text',
            text: 'En Uruguay no existe un impuesto a la herencia ni un impuesto sucesorio general. Lo que se paga por los inmuebles heredados es el ITP (ver la guía sobre impuestos a la herencia).',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pedí presupuesto',
            text: 'Conviene pedirlo por escrito antes de empezar.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía explica a grandes rasgos cómo funciona una sucesión. No es asesoramiento profesional: consultá con un abogado y un escribano de tu confianza antes de iniciar el trámite o decidir sobre bienes heredados.',
        blocks: [
          { type: 'text', text: 'Cada caso tiene detalles que cambian el resultado:' },
          {
            type: 'list',
            items: [
              'Régimen de bienes del matrimonio',
              'Existencia de deudas',
              'Herederos en el exterior',
              'Empresas o bienes en el extranjero',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Verificá antes de empezar',
            text: 'Confirmá tasas e impuestos vigentes ante el Poder Judicial y la DGI. Una consulta inicial suele evitar errores caros más adelante.',
          },
        ],
      },
    ],
    related: [
      { label: '¿Las deudas se heredan?', to: '/guias/las-deudas-se-heredan-uruguay' },
      { label: 'Hacer un testamento', to: '/guias/hacer-un-testamento-uruguay' },
      { label: '¿Hay impuesto a la herencia?', to: '/guias/hay-impuesto-a-la-herencia-uruguay' },
    ],
    steps: [
      {
        name: 'Reunir la documentación',
        text: 'Conseguí la partida de defunción y las partidas que acreditan el vínculo (nacimiento, matrimonio) de cada heredero, además de la documentación de los bienes: padrones de inmuebles, libreta de vehículos, datos de cuentas bancarias.',
      },
      {
        name: 'Contratar abogado y abrir la sucesión',
        text: 'El abogado presenta el escrito de apertura ante el juzgado competente e inicia el juicio sucesorio en nombre de los herederos.',
      },
      {
        name: 'Obtener la declaratoria de herederos',
        text: 'El juez dicta la resolución que reconoce oficialmente quiénes son los herederos. Es la pieza central del trámite.',
      },
      {
        name: 'Inventario y avalúo',
        text: 'Se listan y valúan los bienes que integran el acervo sucesorio para saber qué se reparte.',
      },
      {
        name: 'Adjudicación e inscripción',
        text: 'Se define cómo se reparten los bienes y el escribano inscribe la transmisión de los inmuebles en el Registro, pagando el ITP correspondiente.',
      },
    ],
  },
  {
    slug: 'las-deudas-se-heredan-uruguay',
    title: 'Las deudas se heredan: hay cómo limitarlas',
    description:
      'Se hereda el activo y el pasivo: con beneficio de inventario respondés sólo hasta donde alcancen los bienes, y si repudiás tu parte pasa a tus hijos.',
    tag: 'HERENCIA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'La respuesta corta: se hereda el patrimonio, no solo lo bueno',
        body: 'Sí: al aceptar una herencia en Uruguay recibís el patrimonio del fallecido como un todo, con bienes y deudas. Pero nadie está obligado a aceptarla y la ley da mecanismos para protegerse.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Activo:** inmuebles, dinero, vehículos, ahorros.',
              '**Pasivo:** deudas, garantías, obligaciones pendientes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Averiguá también qué debía',
            text: 'Si las deudas son mayores que los bienes, aceptar sin precauciones puede significar hacerte cargo de un saldo negativo. Para evitarlo, podés aceptar con beneficio de inventario o repudiar la herencia.',
          },
        ],
      },
      {
        heading: 'Aceptación pura y simple vs. con beneficio de inventario',
        body: 'Con beneficio de inventario respondés por las deudas del fallecido solo hasta donde alcanzan los bienes heredados. Con la aceptación pura y simple, en principio podés terminar respondiendo con tu propio patrimonio.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué cambia según cómo aceptes',
            headers: [
              { title: 'Caso' },
              { title: 'Pura y simple' },
              { title: 'Con beneficio de inventario' },
            ],
            rows: [
              [
                'Cómo es',
                'Recibís la herencia sin limitar tu responsabilidad',
                'Primero se hace un inventario de bienes y deudas',
              ],
              [
                'Si las deudas superan a los bienes',
                'En principio, podés tener que cubrir lo que faltó',
                'En el peor caso no recibís nada, pero no ponés plata de tu bolsillo',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Si hay dudas sobre la solvencia** del fallecido, el beneficio de inventario es casi siempre la opción prudente.',
              '**Si hay un heredero menor de edad**, es obligatorio, para que el menor nunca responda con sus bienes por deudas hereditarias.',
            ],
          },
        ],
      },
      {
        heading: 'Repudiar la herencia: decir que no',
        body: 'Podés repudiar, o sea renunciar a la herencia: no recibís bienes, pero tampoco respondés por las deudas del fallecido. Ojo: tu parte no desaparece y, según el caso, puede pasar a los otros herederos o a tus descendientes, con bienes y deudas.',
        blocks: [
          {
            type: 'text',
            text: 'Sirve si está claro que las deudas superan largamente a los bienes, o si simplemente no querés involucrarte. Se te considera como si nunca hubieras sido heredero. En Uruguay, esto puede pasar con tu parte:',
          },
          {
            type: 'list',
            items: [
              '**Otros herederos:** puede acrecer a la de ellos.',
              '**Si tenés descendientes:** pueden quedar en tu lugar por derecho de representación y ser llamados directamente a la herencia del fallecido, con su activo y su pasivo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Puede alcanzar a tus hijos',
            text: 'Repudiar no siempre los deja afuera. Por eso conviene coordinar en familia y con asesoramiento, para no trasladar el problema sin querer a la generación siguiente.',
          },
        ],
      },
      {
        heading: 'Cómo protegerse en la práctica',
        body: 'Antes de aceptar, averiguá la situación real del fallecido. Si el panorama no está claro, no te apures: pedí que la aceptación sea con beneficio de inventario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Deudas y garantías:** revisá si tenía créditos bancarios, deudas con proveedores, garantías firmadas o inmuebles hipotecados.',
              '**Sistema financiero:** la Central de Riesgos del BCU y el Clearing de Informes, que es privado, pueden dar señales del endeudamiento. No son lo mismo: consultalos por separado.',
              '**Intendencia:** verificá deudas de contribución inmobiliaria y patente.',
              '**Si tenía empresa:** verificá deudas con organismos como DGI y BPS.',
            ],
          },
          {
            type: 'text',
            text: 'El beneficio de inventario, por sí solo, limita tu riesgo a los bienes que efectivamente haya.',
          },
        ],
      },
      {
        heading: 'Un caso frecuente: la casa hipotecada o con seguro',
        body: 'Depende de si el crédito tenía seguro de saldo deudor, que cancela la deuda si el titular fallece. Pedí ese dato al banco o al BHU antes de tomar cualquier decisión.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si existe el seguro:** la deuda puede extinguirse y la casa pasar libre a los herederos.',
              '**Si no existe:** la deuda continúa y hay que atenderla para conservar el inmueble.',
            ],
          },
          {
            type: 'text',
            text: 'Muchas familias descubren que la casa, el bien más grande, tiene una hipoteca o un préstamo asociado. Algunos créditos de vivienda incluyen este seguro, por ejemplo ciertos préstamos de BHU o bancarios.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No lo des por hecho',
            text: 'No asumas que hay seguro ni que no lo hay. Preguntá el estado del crédito y si había cobertura por fallecimiento.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía es información general, no asesoramiento profesional. Cada herencia es distinta: consultá con un abogado o escribano que revise el caso concreto y las deudas del fallecido.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Consultá antes de firmar',
            text: 'Hacelo también antes de dejar pasar plazos. Aceptar, aceptar con beneficio de inventario o repudiar tiene consecuencias legales serias y a veces irreversibles.',
          },
          {
            type: 'list',
            items: [
              '**Situación financiera:** podés verificarla en la Central de Riesgos del BCU y en el Clearing de Informes.',
              '**Deudas tributarias:** en la DGI, el BPS y tu intendencia.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
      { label: 'Saldar deudas', to: '/saldar-deudas-uruguay' },
      {
        label: 'Legítima y herederos forzosos',
        to: '/guias/legitima-y-herederos-forzosos-uruguay',
      },
    ],
  },
  {
    slug: 'hacer-un-testamento-uruguay',
    title: 'Testamento: con hijos no podés dejar todo',
    description:
      'Con hijos, la legítima ya reserva la mayor parte y sólo disponés del resto; el honorario notarial no tiene arancel único, así que se pide presupuesto.',
    tag: 'TESTAMENTO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Para qué sirve un testamento',
        body: 'El testamento es el documento por el que decidís, en vida, qué pasa con tus bienes después de tu muerte. En Uruguay no tenés libertad total: la ley reserva la legítima a los herederos forzosos y el cónyuge sobreviviente tiene la porción conyugal.',
        blocks: [
          { type: 'text', text: 'De estas dos partes no podés disponer libremente:' },
          {
            type: 'list',
            items: [
              '**Legítima:** los herederos forzosos son los hijos y demás descendientes y, a falta de estos, los ascendientes.',
              '**Porción conyugal:** es un derecho propio del cónyuge, distinto de la legítima.',
            ],
          },
          { type: 'text', text: 'Lo que sí podés hacer:' },
          {
            type: 'list',
            items: [
              'Decidir sobre la porción disponible.',
              'Favorecer a uno de tus herederos dejándole esa porción, además de su legítima.',
              'Ordenar el reparto para evitar conflictos entre herederos.',
              'Dejar un legado a alguien puntual.',
              'Reconocer hijos.',
              'Designar quién administre.',
            ],
          },
          {
            type: 'text',
            text: 'Un buen testamento no evita la sucesión, pero la ordena y reduce peleas.',
          },
        ],
      },
      {
        heading: 'Tipos: abierto y cerrado',
        body: 'El testamento solemne puede ser abierto o cerrado. Para la mayoría de las personas, la opción práctica es el abierto ante escribano: claro, registrado y difícil de impugnar por vicios de forma.',
        blocks: [
          {
            type: 'table',
            caption: 'Testamento abierto y cerrado',
            headers: [{ title: 'Caso' }, { title: 'Abierto' }, { title: 'Cerrado' }],
            rows: [
              [
                'Cómo se hace',
                'Expresás tu voluntad y el escribano la redacta en escritura pública',
                'Entregás ante escribano un sobre con el contenido adentro',
              ],
              ['Secreto', 'El escribano conoce el contenido', 'No se conoce lo escrito adentro'],
              [
                'Uso',
                'Es el testamento solemne más común',
                'Menos habitual y con más formalidades',
              ],
              [
                'Ventaja',
                'El registro da mucha seguridad de que aparecerá cuando se necesite',
                'Sirve si querés máxima confidencialidad',
              ],
            ],
          },
        ],
      },
      {
        heading: 'Qué podés y qué no podés disponer',
        body: 'Si tenés hijos, la mayor parte de tu patrimonio ya está reservada como legítima para ellos. Solo tenés libertad plena sobre la porción disponible.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Con la porción disponible:** podés dejarla a quien quieras, incluso a alguien ajeno a la familia.',
              '**Favorecer a un heredero forzoso:** podés dejarle esa porción además de su legítima, por encima de los demás, dentro de lo que la ley permite.',
              '**Con la legítima de tus hijos:** no podés dársela a un tercero ni excluirlos por capricho.',
              '**Cantidad de hijos:** cuantos más tengas, mayor es la porción reservada y menor la disponible.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Desheredar no depende de tu voluntad',
            text: 'Desheredar a un heredero forzoso solo procede por causas graves y taxativas previstas en la ley.',
          },
        ],
      },
      {
        heading: 'Rol del escribano y costos',
        body: 'El escribano te asesora, redacta el testamento y lo hace registrar. Cobra un honorario que depende de la complejidad y del estudio. No hay un arancel único obligatorio: conviene pedir presupuesto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Asesoramiento:** te dice qué es legalmente posible.',
              '**Forma correcta:** evita que el documento sea nulo por errores de forma, algo bastante común en testamentos caseros.',
              '**Registro:** permite que el testamento se encuentre cuando fallezcas.',
            ],
          },
          {
            type: 'text',
            text: 'El costo suele ser una suma acotada comparada con lo que cuesta después una sucesión conflictiva. Frente al riesgo de una disputa familiar larga y cara, suele ser una inversión razonable.',
          },
        ],
      },
      {
        heading: 'Cuándo conviene y cómo se modifica o revoca',
        body: 'Conviene sobre todo si tu situación familiar o patrimonial es particular, o si querés evitar peleas entre herederos. Podés cambiarlo o dejarlo sin efecto cuando quieras, mientras estés con capacidad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Conviene testar si tenés:** familia ensamblada, hijos de distintas parejas, un socio, una pareja no casada o un bien que querés que quede a alguien puntual.',
              '**Con un testamento nuevo:** normalmente revoca al anterior en lo que sea incompatible.',
              '**Revocación expresa:** también podés hacerla ante escribano.',
              '**Cuándo revisarlo:** tras cambios importantes de vida, como casamiento, divorcio, nacimiento de hijos, o compra o venta de bienes grandes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidado con un testamento viejo',
            text: 'Si no refleja tu situación actual, puede generar más problemas que soluciones.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía es información general y no reemplaza el asesoramiento de un profesional. Para hacer un testamento válido y que realmente logre lo que querés, consultá con un escribano, que además lo registrará.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dependen de tu caso:** las reglas sobre legítima, mejora del heredero, porción conyugal y desheredación tienen matices según tu situación familiar y patrimonial concreta.',
              '**Sumá también un abogado:** si hay empresas, bienes en el exterior o conflictos familiares previsibles.',
            ],
          },
        ],
      },
    ],
    related: [
      {
        label: 'Legítima y herederos forzosos',
        to: '/guias/legitima-y-herederos-forzosos-uruguay',
      },
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
      { label: '¿Hay impuesto a la herencia?', to: '/guias/hay-impuesto-a-la-herencia-uruguay' },
    ],
    steps: [
      {
        name: 'Ordenar tu patrimonio y tu voluntad',
        text: 'Listá tus bienes y pensá qué querés que pase con cada uno y con quién, teniendo presente que la legítima de tus herederos forzosos no es de libre disposición.',
      },
      {
        name: 'Consultar a un escribano',
        text: 'El escribano te dice qué es legalmente posible en tu caso y qué parte podés disponer libremente.',
      },
      {
        name: 'Otorgar el testamento',
        text: 'Se redacta y firma el testamento (habitualmente abierto, ante escribano) con las formalidades legales.',
      },
      {
        name: 'Registro y guarda',
        text: 'El escribano hace registrar el testamento para que aparezca cuando se necesite y quede resguardado.',
      },
      {
        name: 'Revisar tras cambios de vida',
        text: 'Actualizá o revocá el testamento si te casás, te divorciás, nacen hijos o cambia tu patrimonio de forma importante.',
      },
    ],
    sources: [
      {
        label:
          'Código Civil art. 887 — con un hijo "la porción legitimaria será la mitad de los bienes; si hay dos hijos, las dos terceras partes; si hay tres o más hijos, las tres cuartas partes", y sin descendientes "la mitad de la herencia será la legítima de los ascendientes"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/887',
        publisher: 'IMPO — Código Civil',
      },
    ],
  },
  {
    slug: 'legitima-y-herederos-forzosos-uruguay',
    title: 'Herederos forzosos: legítima 1/2, 2/3 o 3/4',
    description:
      'La legítima es la mitad del patrimonio con un hijo, dos tercios con dos y tres cuartos con tres o más. Sin descendientes, los ascendientes llevan la mitad.',
    tag: 'LEGÍTIMA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es la legítima',
        body: 'Es la parte del patrimonio que la ley uruguaya reserva obligatoriamente a ciertos herederos, llamados forzosos. El fallecido no puede disponer libremente de ella, ni en vida ni por testamento.',
        blocks: [
          {
            type: 'text',
            text: 'Es un límite a tu voluntad: aunque quieras dejarle todo a un solo hijo, a tu pareja o a un tercero, la ley protege una porción para quienes tienen derecho a ella. La idea de fondo es proteger a la familia más cercana.',
          },
          {
            type: 'list',
            items: [
              '**Conviene entenderla antes de** hacer un testamento.',
              '**También antes de** repartir bienes en vida.',
              '**Y para calcular** qué te corresponde en una herencia.',
            ],
          },
        ],
      },
      {
        heading: 'Quiénes son los herederos forzosos',
        body: 'En Uruguay son los descendientes y, a falta de ellos, los ascendientes. También está el cónyuge, protegido a través de la porción conyugal.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Descendientes, en primer lugar:** los hijos y, por representación, los nietos si el hijo falleció antes.',
              '**Ascendientes, en segundo lugar:** los padres y, si no viven, los abuelos. Los descendientes los desplazan.',
              '**Cónyuge:** su situación cambia según con quién concurra.',
            ],
          },
          {
            type: 'text',
            text: 'No todos concurren a la vez ni con el mismo peso. Quién es forzoso y cuánto le toca depende de cómo esté compuesta la familia al momento del fallecimiento.',
          },
        ],
      },
      {
        heading: 'Cuánto se reserva: la legítima según cuántos hijos hay',
        body: 'Como referencia general, con un solo hijo o descendiente la legítima es la mitad del patrimonio, y crece si hay más. Cuanto mayor es la legítima, menos podés repartir con total libertad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dos hijos o descendientes:** la legítima es dos tercios.',
              '**Tres o más:** tres cuartos.',
              '**Reparto entre descendientes:** cuando hay hijos o descendientes, ese bloque se reparte por igual entre los legitimarios que concurren.',
              '**Sin descendientes, pero con ascendientes:** la legítima de estos es la mitad de la herencia.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Confirmalo para tu caso',
            text: 'Estas proporciones son estructurales del sistema, pero la presencia del cónyuge y otras situaciones las ajustan. Conviene confirmarlas con un escribano.',
          },
        ],
      },
      {
        heading: 'La porción disponible y cómo favorecer a un heredero',
        body: 'La porción disponible es lo que queda después de reservar la legítima. Podés dejarla a quien quieras, incluso a alguien ajeno a la familia, y también usarla para favorecer a un heredero forzoso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cómo se deja:** mediante testamento o donaciones.',
              '**Cómo favorecer a uno o algunos forzosos:** les asignás parte de la disponible, por encima del reparto igualitario y sin tocar la legítima de los demás.',
              '**Para qué sirve, por ejemplo:** reconocer a un hijo que cuidó a los padres o que trabajó en el negocio familiar.',
            ],
          },
          {
            type: 'text',
            text: 'A diferencia de otros países como Chile, en Uruguay no existe una porción de mejora separada de la disponible (la llamada cuarta de mejoras). Usar bien la disponible es lo que hace valioso a un testamento pensado.',
          },
        ],
      },
      {
        heading: 'Por qué no podés desheredar libremente',
        body: 'Porque la desheredación de un heredero forzoso solo procede por causas graves y taxativamente previstas en la ley. Estar enojado o distanciado de un hijo no alcanza.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cómo se hace:** por testamento e invocando la causa. No basta con el deseo de excluir.',
              '**Repartir todo en vida tampoco sirve** para dejar sin nada a un legitimario: la colación y la reducción de donaciones, entre otros mecanismos, permiten recomponer la legítima afectada.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Consultá antes de intentarlo',
            text: 'Cualquier plan que dependa de excluir a un forzoso debería revisarse antes con un profesional.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía no es asesoramiento profesional. Consultá con un escribano o un abogado especializado en sucesiones, que revise tu caso puntual.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cuándo consultar:** antes de testar, de repartir bienes en vida o de reclamar lo que te corresponde en una herencia.',
              '**Qué cambia según el caso:** el cálculo de la legítima, la porción disponible y la porción conyugal, y si procede una mejora o desheredación.',
              '**De qué depende:** de la familia concreta y de la normativa vigente, con matices que no caben en una guía.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Hacer un testamento', to: '/guias/hacer-un-testamento-uruguay' },
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
      { label: '¿Las deudas se heredan?', to: '/guias/las-deudas-se-heredan-uruguay' },
    ],
    sources: [
      {
        label:
          'Código Civil art. 887 — con un hijo "la porción legitimaria será la mitad de los bienes; si hay dos hijos, las dos terceras partes; si hay tres o más hijos, las tres cuartas partes", y sin descendientes "la mitad de la herencia será la legítima de los ascendientes"',
        url: 'https://www.impo.com.uy/bases/codigo-civil/16603-1994/887',
        publisher: 'IMPO — Código Civil',
      },
    ],
  },
  {
    slug: 'hay-impuesto-a-la-herencia-uruguay',
    title: 'No hay impuesto a la herencia: sí el ITP',
    description:
      'No existe: Uruguay no grava el hecho de heredar. Lo que se paga son los costos de la sucesión y, si hay inmuebles, el ITP sobre el valor que fija Catastro.',
    tag: 'IMPUESTOS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'El mito: no existe impuesto a la herencia en Uruguay',
        body: 'No. En Uruguay no hay un impuesto sucesorio o a la herencia: recibir bienes no genera, por sí mismo, un impuesto calculado sobre el valor heredado. Pero heredar no es gratis.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Costos de la sucesión:** son reales y hay que pagarlos.',
              '**Si hay inmuebles:** aparece un impuesto puntual sobre la transmisión.',
            ],
          },
          {
            type: 'text',
            text: 'La confusión suele venir de comparar con otros países, donde heredar un patrimonio grande implica un tributo específico y alto.',
          },
        ],
      },
      {
        heading: 'Lo que sí se paga: los costos de la sucesión',
        body: 'Pagás el trámite sucesorio, necesario para transferir legalmente los bienes a los herederos. No es un impuesto al Estado por heredar, sino el costo de ordenar y formalizar la transmisión.',
        blocks: [
          { type: 'text', text: 'Los principales rubros son:' },
          {
            type: 'list',
            items: [
              '**Abogado:** honorarios por llevar el juicio sucesorio.',
              '**Escribano:** honorarios por la parte notarial y registral.',
              '**Tasas y timbres** judiciales.',
              '**Papeles:** partidas, certificados e inscripciones.',
            ],
          },
          {
            type: 'text',
            text: 'Los honorarios suelen calcularse como un porcentaje del valor de los bienes, con montos de referencia de los colegios profesionales. Por eso conviene pedir presupuesto antes de empezar y comparar.',
          },
        ],
      },
      {
        heading: 'El ITP: el impuesto que sí aparece con inmuebles',
        body: 'Si en la herencia hay inmuebles, se paga el ITP (Impuesto a las Transmisiones Patrimoniales), que cobra la DGI. Grava la transferencia de inmuebles, también por causa de muerte, no el heredar en general.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Sobre qué se calcula:** el valor real del inmueble que fija la Dirección Nacional de Catastro, no el precio que vos le pongas.',
              '**Qué tasa se aplica:** como referencia general, es menor para herederos en línea recta ascendente o descendente que para otros herederos.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Confirmá los datos vigentes',
            text: 'Verificá siempre la tasa y el valor vigentes ante la DGI.',
          },
        ],
      },
      {
        heading: 'Plazos y cómo evitar recargos',
        body: 'El ITP por causa de muerte tiene un plazo para pagarse, que corre desde el fallecimiento: en general, alrededor de un año. Confirmá el plazo vigente ante la DGI.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Pasado el plazo, pagás más',
            text: 'Se aplican multas y recargos por mora sobre el ITP.',
          },
          {
            type: 'text',
            text: 'Es un error frecuente demorar años la sucesión pensando que no urge. Iniciarla en tiempo suele salir más barato que regularizar tarde. Mientras no se resuelve:',
          },
          {
            type: 'list',
            items: [
              '**Ventas:** se traba cualquier venta.',
              '**Inmuebles:** siguen generando obligaciones como la contribución inmobiliaria de la intendencia.',
              '**Cálculo del ITP:** el retraso puede complicarlo.',
            ],
          },
        ],
      },
      {
        heading: 'Cuando después se vende el bien heredado',
        body: 'Heredar un inmueble y venderlo después son dos operaciones distintas, y cada una tiene su propio costo. Es común confundirlas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Al heredar:** pagás el ITP de la transmisión por causa de muerte.',
              '**Si más adelante vendés:** esa venta paga su propio ITP de compraventa.',
              '**Eventualmente, también al vender:** según el caso, impuesto a la renta sobre la ganancia de la enajenación. Es IRPF por incremento patrimonial si sos residente, o IRNR si no lo sos.',
            ],
          },
          {
            type: 'text',
            text: 'Por eso conviene planificar. A veces conviene regularizar bien la sucesión antes de vender, para tener título saneado y evitar recargos acumulados.',
          },
          {
            type: 'text',
            text: 'Un escribano puede estimarte de antemano el total de costos de heredar y, si corresponde, de vender, para que no haya sorpresas en la escritura.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía aclara el concepto general de que en Uruguay no hay impuesto a la herencia. No reemplaza el asesoramiento profesional ni los valores oficiales.',
        blocks: [
          {
            type: 'text',
            text: 'Las tasas del ITP, los valores de Catastro, los plazos y los honorarios profesionales cambian y dependen de cada caso. Verificá siempre las cifras actuales en las fuentes oficiales antes de tomar decisiones.',
          },
          {
            type: 'list',
            items: [
              '**ITP y plazos vigentes:** consultá la DGI.',
              '**Costos totales de tu sucesión:** consultá con un escribano y un abogado.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
      { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
      { label: 'Hacer un testamento', to: '/guias/hacer-un-testamento-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 12.804 art. 147 — nota de IMPO: "Impuesto a las Herencias, Legados y Donaciones derogado/s por: Decreto Ley Nº 14.252 de 22/08/1974 artículo 318"',
        url: 'https://www.impo.com.uy/bases/leyes/12804-1960/147',
        publisher: 'IMPO',
      },
      {
        label:
          'DGI, Impuesto a las Transmisiones Patrimoniales — grava "las trasmisiones de bienes inmuebles operadas por causa de muerte", los contribuyentes son los herederos y legatarios y la base es el "valor real fijado por la Dirección Nacional de Catastro"; 3 % en línea recta ascendente o descendente y 4 % en los demás casos',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/impuesto-transmisiones-patrimoniales-0',
        publisher: 'DGI',
      },
    ],
  },
  {
    slug: 'comprar-auto-0km-o-usado-uruguay',
    title: '0km o usado: la depreciación no se factura',
    description:
      '0km o usado en Uruguay: cómo pesan depreciación, financiación, garantía y los costos ocultos del usado para decidir bien.',
    tag: 'COMPRA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'La depreciación es el costo que nadie factura',
        body: 'Un 0km pierde una parte importante de su valor en los primeros años. Si tu prioridad es cuidar el dinero, un usado bien elegido casi siempre rinde más por peso gastado, sobre todo si pensás cambiarlo en pocos años.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cuándo cae más:** suele ser al principio. Apenas lo patentás, ya vale menos que lo que pagaste.',
              '**Por qué no se nota:** no aparece en ninguna boleta, pero es plata que perdés aunque el auto ande perfecto.',
              '**Con un usado de pocos años:** esa pérdida inicial ya la pagó otro.',
            ],
          },
        ],
      },
      {
        heading: 'Qué te da de verdad el 0km',
        body: 'El 0km te da garantía de fábrica, service oficial e historial cero. La contra es el precio y la depreciación. No es tirar la plata: pagás por certeza y por años de uso sin sorpresas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Historial:** sabés exactamente qué manejaste desde el kilómetro uno.',
              '**Financiación:** de la propia marca o del banco, muchas veces con tasas promocionales.',
              '**Seguridad:** suele traer tecnología más nueva.',
            ],
          },
          { type: 'text', text: 'Tiene sentido en cualquiera de estos casos:' },
          {
            type: 'list',
            items: [
              'Vas a tener el auto muchos años.',
              'Valorás la tranquilidad de la garantía.',
              'Necesitás algo específico que en el mercado de usados no aparece en buen estado.',
            ],
          },
        ],
      },
      {
        heading: 'Los costos ocultos del usado',
        body: 'Un usado barato puede salir caro por deudas, una prenda o fallas mecánicas. Verificá todo eso antes de pagar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Deudas:** que no tenga patente atrasada ni multas.',
              '**Titularidad:** revisá quién es el titular real.',
              '**Motor y chasis:** los números tienen que coincidir con la documentación.',
              '**Revisación mecánica:** pagá una independiente antes de cerrar, con un mecánico de confianza que no sea del vendedor.',
              '**Qué puede detectar:** un choque mal reparado, tren delantero gastado o motor cansado, que te costarían más que el descuento.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Sobre todo, mirá la prenda',
            text: 'Verificá que no haya una prenda vigente inscripta. Si el auto está prendado, el acreedor puede reclamarlo aunque lo hayas comprado de buena fe.',
          },
        ],
      },
      {
        heading: 'Financiación: comparar el costo total, no la cuota',
        body: 'No mires solo la cuota: sumá todo el costo del crédito y recién ahí compará. Vale tanto para un 0km como para un usado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tasa Efectiva Anual:** fijate siempre en este dato.',
              '**Gastos de otorgamiento:** sumalos al costo.',
              '**Seguro:** suele ser obligatorio mientras dure el préstamo.',
            ],
          },
          {
            type: 'text',
            text: 'En Uruguay podés financiar por banco, por la financiera de la marca, o por cooperativas y entidades como ANDA. Cada una tiene condiciones distintas.',
          },
          {
            type: 'text',
            text: 'Un 0km con tasa subsidiada por la marca puede terminar más barato en el total que un usado financiado a tasa alta.',
          },
        ],
      },
      {
        heading: 'Cuándo conviene cada uno',
        body: 'Conviene el usado si lo vas a cambiar en pocos años o querés perder menos por depreciación. Conviene el 0km si lo vas a conservar mucho tiempo o valorás la garantía y el service oficial.',
        blocks: [
          {
            type: 'list',
            items: [
              '**También el usado:** si tu presupuesto es ajustado y podés pagar una buena revisación mecánica.',
              '**También el 0km:** si conseguís financiación de la marca con tasa realmente baja.',
              '**También el 0km:** si necesitás seguridad y confiabilidad máximas.',
            ],
          },
          {
            type: 'text',
            text: 'Hay una opción intermedia, muy uruguaya: un usado joven, de pocos años y con historial claro. Combina buena parte de la tranquilidad del 0km sin el golpe fuerte de depreciación.',
          },
        ],
      },
      {
        heading: 'Antes de firmar, consultá',
        body: 'Consultá a un escribano o gestor por los papeles y a un mecánico de confianza por el estado del auto. Esta guía es general y no reemplaza el consejo de un profesional.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Escribano o gestor:** para verificar deudas, prenda y titularidad.',
              '**Mecánico:** que sea independiente del vendedor, para revisar el estado real del vehículo.',
              '**Crédito y seguros:** las condiciones las regula el Banco Central del Uruguay (BCU).',
              '**Morosidad:** podés cruzar la información entre la Central de Riesgos del BCU y el Clearing de Informes, que es privado.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si dudás, no pagues todavía',
            text: 'Ante cualquier duda sobre la documentación del auto, pará la operación y pedí asesoramiento antes de pagar.',
          },
        ],
      },
    ],
    related: [
      { label: 'Autos 0 km: precio por modelo contra el usado', to: '/autos-0km-uruguay' },
      { label: 'Crédito prendario', to: '/guias/credito-prendario-auto-uruguay' },
      { label: 'Cuánto cuesta tener un auto', to: '/guias/costos-de-tener-auto-uruguay' },
      { label: 'Cómo transferir un auto', to: '/guias/transferir-un-auto-uruguay' },
    ],
  },
  {
    slug: 'credito-prendario-auto-uruguay',
    title: 'Prendario del auto: si no pagás, lo rematan',
    description:
      'Crédito prendario para el auto en Uruguay: qué es la prenda, el costo real con seguro y gastos, y qué pasa si dejás de pagar.',
    tag: 'PRENDARIO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es un crédito prendario',
        body: 'Es un préstamo en el que el propio auto queda como garantía durante toda la vida del crédito. Lo seguís usando y manejando, pero no podés venderlo libremente hasta cancelar la deuda.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Prenda inscripta:** se constituye una prenda y se inscribe en el registro correspondiente. Así el vehículo responde por la deuda.',
              '**Tasa más baja:** con esa garantía, el banco o la financiera suele ofrecer tasas menores que las de un préstamo al consumo sin respaldo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si dejás de pagar',
            text: 'El acreedor tiene derecho a ejecutar el auto.',
          },
        ],
      },
      {
        heading: 'El costo real: mirá más que la cuota',
        body: 'Mirá el costo total, no la cuota mensual. Pedí que te muestren el total a pagar al final del crédito, en pesos o en unidades indexadas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tasa Efectiva Anual:** ya incluye intereses y suele reflejar mejor lo que pagás que la tasa nominal.',
              '**Gastos a sumar:** otorgamiento, inscripción de la prenda y honorarios de escribano si corresponden.',
              '**Seguro del vehículo:** casi siempre te lo exigen mientras dure el préstamo. Lo pagás vos y a veces se financia dentro de la misma cuota.',
            ],
          },
        ],
      },
      {
        heading: 'Tasa fija, UI y el peso del seguro',
        body: 'Fijate en qué moneda o unidad está el préstamo: en UI, la cuota en pesos sube con el tiempo aunque la tasa parezca baja. El seguro que te exigen también puede sumar bastante al costo mensual.',
        blocks: [
          {
            type: 'text',
            text: 'En Uruguay muchos créditos se pactan en pesos a tasa fija. Otros van en Unidades Indexadas (UI), que se ajustan con la inflación.',
          },
          {
            type: 'table',
            caption: 'El seguro del préstamo no es el SOA',
            headers: [{ title: 'Seguro' }, { title: 'Quién lo exige' }, { title: 'Qué cubre' }],
            rows: [
              ['SOA', 'La ley: es el único obligatorio', 'Daños a terceros, no al auto'],
              [
                'El del préstamo',
                'El prestamista, como condición',
                'El vehículo: casi siempre todo riesgo y con los derechos a favor del banco',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de firmar',
            text: 'Pedí el detalle de qué parte de la cuota es capital, qué parte interés y qué parte seguro. Así sabés cuánto te cuesta realmente el dinero prestado.',
          },
        ],
      },
      {
        heading: 'Qué pasa si dejás de pagar',
        body: 'Primero te aplican intereses de mora y recargos, y quedás registrado como deudor. Si la mora se sostiene, el acreedor puede ejecutar la prenda y hacer rematar el auto para cobrarse; si el remate no alcanza a cubrir la deuda, podés seguir debiendo el saldo.',
        blocks: [
          {
            type: 'text',
            text: 'Tu deuda puede aparecer en dos bases distintas, que afectan tu acceso futuro al crédito:',
          },
          {
            type: 'list',
            items: [
              '**Central de Riesgos:** la del Banco Central.',
              '**Clearing de Informes:** es privado.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Ojo con el remate',
            text: 'Perder el auto no siempre borra la deuda completa.',
          },
        ],
      },
      {
        heading: 'Comparar con ahorrar y esperar',
        body: 'Si podés esperar unos meses y ahorrar, muchas veces terminás pagando bastante menos por el mismo auto. Hacé esa cuenta antes de tomar el crédito.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tiempo de ahorro:** cuánto tardarías en juntar la plata guardando esa misma cuota.',
              '**Interés que evitás:** cuánto interés total te ahorrarías comprando de contado o con un adelanto más grande, que baja el monto financiado.',
            ],
          },
          {
            type: 'text',
            text: 'La calculadora de préstamos de Cambio Uruguay estima cuotas e intereses en pesos con el monto, el plazo y la tasa que ingreses.',
          },
          {
            type: 'list',
            items: [
              '**Qué indicar:** si la tasa es efectiva anual (TEA) o nominal anual. Activá la opción de sumar IVA a los intereses si corresponde a tu oferta.',
              '**Cargos que no incluye:** seguro, comisiones ni otros gastos. Sumá los de tu oferta por separado.',
              '**Lo que no proyecta:** el valor futuro de la UI ni cuánto acumularías ahorrando. Hacé aparte la cuenta del ahorro.',
            ],
          },
        ],
        links: [
          {
            label: 'Estimar cuotas e intereses del préstamo',
            to: '/herramientas/calculadora-prestamo',
          },
        ],
      },
      {
        heading: 'Información general, no asesoría',
        body: 'Esto es información general, no asesoramiento financiero ni legal. Compará ofertas de más de un banco o financiera: para el mismo auto, las condiciones cambian mucho entre entidades.',
        blocks: [
          {
            type: 'text',
            text: 'Las tasas, la usura y la publicidad del crédito están reguladas en el marco de la Ley de Usura. El Banco Central del Uruguay (BCU) publica las tasas medias de referencia que determinan los topes máximos permitidos.',
          },
          {
            type: 'list',
            items: [
              '**Si algo te parece caro:** verificá el valor vigente en el sitio del BCU.',
              '**Antes de firmar una prenda:** conviene leer bien el contrato.',
              '**Si tenés dudas** sobre la garantía o los gastos de inscripción: conviene consultar con un escribano o un asesor de confianza.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de préstamo', to: '/herramientas/calculadora-prestamo' },
      { label: 'Préstamos en Uruguay', to: '/prestamos-uruguay' },
      { label: 'Comprar auto 0km o usado', to: '/guias/comprar-auto-0km-o-usado-uruguay' },
    ],
    steps: [
      {
        name: 'Definí monto y adelanto',
        text: 'Calculá cuánto necesitás financiar realmente. Cuanto mayor sea el adelanto, menos capital financiás y menos interés total pagás.',
      },
      {
        name: 'Pedí varias ofertas',
        text: 'Solicitá cotizaciones a bancos, financieras y cooperativas como ANDA. Pedí siempre la Tasa Efectiva Anual y el costo total, no solo la cuota.',
      },
      {
        name: 'Sumá seguro y gastos',
        text: 'Agregá al cálculo el seguro del vehículo que exige el prestamista (por lo general todo riesgo), los gastos de otorgamiento y la inscripción de la prenda para conocer el costo real.',
      },
      {
        name: 'Compará con ahorrar',
        text: 'Estimá cuotas e intereses en pesos con la calculadora, eligiendo TEA o nominal anual e IVA sobre los intereses si corresponde. Sumá seguro, comisiones y gastos por separado; la herramienta no proyecta el ahorro ni el valor futuro de la UI.',
      },
      {
        name: 'Leé el contrato antes de firmar',
        text: 'Verificá moneda o unidad, tasa, comisiones y las condiciones de mora. Si algo no está claro, consultá con un escribano o asesor antes de firmar.',
      },
    ],
  },
  {
    slug: 'costos-de-tener-auto-uruguay',
    title: 'Cuánto cuesta tener un auto: depreciación',
    description:
      'Cuánto cuesta tener un auto en Uruguay: patente, SOA, seguro, combustible, service, cubiertas y la depreciación real.',
    tag: 'COSTOS',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'El costo total va mucho más allá del precio',
        body: 'El precio de compra es solo el comienzo: tener un auto en Uruguay implica gastos fijos, que pagás lo uses o no, y gastos variables, que dependen de cuánto manejes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Gastos fijos:** patente, seguro obligatorio, seguro voluntario y depreciación.',
              '**Gastos variables:** combustible, mantenimiento, cubiertas y estacionamiento.',
            ],
          },
          {
            type: 'text',
            text: 'La suma de un año suele sorprender: muchas veces es bastante mayor que la cuota de un crédito. Pensar el costo total de propiedad, y no solo la compra, evita ajustarte de más y llevarte sorpresas cada mes.',
          },
        ],
      },
      {
        heading: 'Patente y SOA: lo que sí o sí pagás',
        body: 'Pagás sí o sí la patente, un tributo anual según el valor de aforo del vehículo (su modelo y año), y el SOA, el Seguro Obligatorio de Automóviles.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Tené los dos al día',
            text: 'Sin patente al día y sin SOA vigente no podés circular en regla ni transferir el vehículo. El SOA cubre lesiones a personas en un accidente, pero no los daños materiales.',
          },
          {
            type: 'table',
            caption: 'Bonificaciones de la patente (no son acumulables)',
            headers: [{ title: 'Cómo pagás' }, { title: 'Bonificación' }],
            rows: [
              [
                'De una vez el monto anualizado, dentro del plazo de la primera cuota que te vence',
                '20%',
              ],
              ['Cada cuota en fecha', '10%'],
            ],
          },
          { type: 'text', text: 'Las bonificaciones son iguales en todo el país:' },
          {
            type: 'list',
            items: [
              '**Qué dice la norma:** "serán únicas" (art. 31 del Texto Ordenado del SUCIVE 2026).',
              '**Quién la aprobó:** el Congreso de Intendentes, en su 6.ª Sesión Plenaria del 14 de noviembre de 2025.',
              '**Desde cuándo:** la regla no es nueva. El propio artículo la remite a la sesión del Congreso del 30 de noviembre de 2012.',
            ],
          },
          {
            type: 'text',
            text: 'La patente es departamental, pero desde la Ley 18.860 su monto no se decide departamento por departamento:',
          },
          {
            type: 'list',
            items: [
              '**Mismo monto:** un mismo vehículo paga igual en cualquier departamento. La deuda te sigue aunque cambies de intendencia.',
              '**Quién propone:** una comisión con delegados de los intendentes, la OPP y el Ministerio de Economía eleva aforos y alícuotas antes del 31 de octubre de cada año (art. 4).',
              '**Quién resuelve:** el Congreso de Intendentes, antes del 15 de noviembre (art. 4).',
            ],
          },
          { type: 'text', text: 'Cada gobierno departamental tiene límites para dar beneficios:' },
          {
            type: 'list',
            items: [
              '**Facilidades de pago y amnistías:** el contrato de fideicomiso les prohíbe darlas por su cuenta, salvo que lo acuerde el Congreso de Intendentes.',
              '**Misma prohibición y salvedad:** cualquier cosa que atente contra "la homogeneidad del monto del tributo de patente de rodados a nivel nacional".',
              '**Exoneración nueva:** se puede si es por el 100% del tributo, se orienta a un público cautivo del departamento y se presenta igual al SUCIVE (art. 16).',
            ],
          },
        ],
        links: [
          {
            label: 'Autos que no pagan patente: hasta qué año del modelo',
            to: '/guias/autos-que-no-pagan-patente-uruguay',
          },
        ],
      },
      {
        heading: 'Seguro voluntario: no es obligatorio pero conviene',
        body: 'No es obligatorio, pero conviene: el SOA cubre daños a personas, no tu auto ni los daños materiales a terceros. Por eso casi todos suman un seguro voluntario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Coberturas:** van desde una básica de responsabilidad civil hasta el todo riesgo.',
              '**De qué depende el costo:** el valor del auto, tu edad, el uso y la cobertura elegida.',
              '**Antes de decidir:** compará coberturas y franquicias entre varias aseguradoras. Para el mismo vehículo, los precios varían bastante.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Un choque puede salir carísimo',
            text: 'El seguro no es un gasto menor, pero un solo choque contra un auto caro puede costarte mucho más que años de póliza.',
          },
        ],
      },
      {
        heading: 'Combustible, service y cubiertas',
        body: 'El combustible suele ser el mayor gasto variable y depende de los kilómetros y del rendimiento del auto. A eso sumale mantenimiento, cubiertas y arreglos.',
        blocks: [
          {
            type: 'text',
            text: 'En Uruguay, los precios del combustible los fija el Poder Ejecutivo mes a mes, con referencia en el Precio de Paridad de Importación que calcula la URSEA. Cambian con frecuencia: verificá el valor vigente antes de hacer cuentas.',
          },
          {
            type: 'list',
            items: [
              '**Mantenimiento:** cambios de aceite y filtros, service programado, frenos y correa según el modelo.',
              '**Cubiertas:** se gastan, hay que reemplazarlas cada cierta cantidad de kilómetros y no son baratas.',
              '**Otros gastos:** batería, alineación y arreglos imprevistos.',
              '**Fondo mensual:** guardá plata para mantenimiento, porque estos gastos no avisan y llegan siempre juntos.',
            ],
          },
        ],
        links: [
          {
            label: 'Cuánto sale cargar un auto eléctrico',
            to: '/guias/cuanto-sale-cargar-un-auto-electrico-uruguay',
          },
        ],
      },
      {
        heading: 'Estacionamiento y la depreciación silenciosa',
        body: 'Además del estacionamiento, contá la depreciación: cada año tu auto vale menos, y esa pérdida es plata real aunque nunca la pagues en una boleta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Estacionamiento tarifado:** si vivís o trabajás en una zona que lo tiene, sumá ese costo diario.',
              '**Cochera o garaje:** sumalos si los necesitás.',
              '**Depreciación:** si vendés el auto años después por menos de lo que pagaste, te costó esa diferencia, además de todo lo anterior.',
            ],
          },
          {
            type: 'text',
            text: 'Incluí la depreciación estimada en tu cálculo. Es la única forma de ver el costo verdadero y de comparar honestamente con alternativas como el transporte o alquilar cuando lo necesitás.',
          },
        ],
      },
      {
        heading: 'Hacé tu propia cuenta',
        body: 'Sumá todos los rubros anuales en una planilla y dividilos por doce: ese es el costo mensual real de tu auto.',
        blocks: [
          {
            type: 'text',
            text: 'Con ese número podés decidir con datos si el auto que tenés o querés comprar entra cómodo en tu presupuesto.',
          },
          {
            type: 'table',
            caption: 'Dónde verificar los valores vigentes',
            headers: [{ title: 'Gasto' }, { title: 'Fuente' }],
            rows: [
              ['Patente', 'SUCIVE'],
              ['SOA y seguro voluntario', 'Tu aseguradora'],
              ['Precio actual del combustible', 'URSEA o ANCAP'],
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Los montos exactos cambian',
            text: 'Esta guía es general e informativa. Los montos varían según tu vehículo, tu departamento y el año. Si tenés dudas puntuales, consultá con un profesional o con el organismo correspondiente.',
          },
        ],
      },
    ],
    related: [
      { label: 'Comprar auto 0km o usado', to: '/guias/comprar-auto-0km-o-usado-uruguay' },
      { label: 'Qué seguros conviene tener', to: '/guias/que-seguros-conviene-tener-uruguay' },
      { label: 'Armar un presupuesto', to: '/guias/armar-un-presupuesto-personal-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 18.860 art. 4 — la Comisión eleva aforos y alícuotas antes del 31 de octubre y el Congreso de Intendentes resuelve antes del 15 de noviembre',
        url: 'https://www.impo.com.uy/bases/leyes/18860-2011/4',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.860 art. 1 — creación del SUCIVE para el cobro del impuesto a los vehículos de transporte',
        url: 'https://www.impo.com.uy/bases/leyes/18860-2011',
        publisher: 'IMPO',
      },
      {
        label:
          'Texto Ordenado del SUCIVE 2026, aprobado en la 6.ª Sesión Plenaria del Congreso de Intendentes del 14 de noviembre de 2025 — art. 31 (bonificaciones únicas de 20% y 10%, no acumulables; "FUENTE: CI Sesión 41 (30/11/12)"), art. 16 (exoneraciones nuevas) y la cláusula de homogeneidad del contrato de fideicomiso',
        url: 'https://www.gub.uy/congreso-intendentes/comunicacion/publicaciones/texto-ordenado-del-sucive-2026',
        publisher: 'Congreso de Intendentes',
      },
    ],
  },
  {
    slug: 'transferir-un-auto-uruguay',
    // 2026-11-20: el título decía «la deuda sigue al auto» (#123) y ninguna fuente primaria lo
    // sostiene; el Texto Ordenado del SUCIVE dice otra cosa: con deuda el auto no se transfiere
    // (art. 45, citado en `sources`).
    title: 'Transferir un auto: con deuda no se puede',
    description:
      'Cómo transferir un auto en Uruguay: verificar titularidad y deudas, certificados, intendencia, firmas y cómo evitar estafas.',
    tag: 'TRÁMITE',
    // 2026-11-20: la sección de certificados decía «conviene consultar de antemano en la
    // intendencia correspondiente». Pasa a traer lo que dicen las nueve fuentes oficiales leídas,
    // contadas en `utils/carTransferFees.ts`, y el importe de la libreta del Texto Ordenado del
    // SUCIVE 2026, que es el mismo en todos los departamentos.
    updatedAt: '2026-11-20',
    sections: [
      {
        heading: 'Antes de comprar: verificá titularidad y deudas',
        body: 'Antes de pagar, confirmá que quien vende es el titular real, que los datos de la documentación coinciden con el auto y que no hay deudas, multas ni una prenda vigente inscripta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Datos a comparar:** número de motor, número de chasis y matrícula.',
              '**Deudas que impiden transferir:** patente, multas o cuotas de convenio adeudadas, aunque todavía no hayan vencido. Lo dice el artículo 45 del Texto Ordenado del SUCIVE, que rige en todos los departamentos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Mirá sobre todo la prenda',
            text: 'Si el auto está prendado, el acreedor puede reclamarlo aunque vos ya lo hayas pagado.',
          },
        ],
      },
      {
        heading: 'Los certificados que necesitás',
        body: 'De las nueve fuentes oficiales que comparamos, lo único que piden las nueve es documento de identidad de quien firma y Seguro Obligatorio de Automotores vigente. Según la intendencia, también piden libreta de propiedad, patente al día, inspección, certificado de libre de prenda y embargo o constancia de domicilio.',
        blocks: [
          {
            type: 'text',
            text: 'El cambio de titular se hace ante la intendencia del departamento donde está empadronado el auto, que lleva el registro departamental de vehículos. La documentación tiene que acreditar que el auto está en regla.',
          },
          {
            type: 'text',
            text: 'Leímos las ocho fichas del catálogo nacional de trámites y el instructivo de Montevideo (noviembre de 2026): las listas de requisitos que publican las intendencias no coinciden. De esas nueve fuentes oficiales:',
          },
          {
            type: 'list',
            items: [
              'La libreta de propiedad y la patente al día figuran en seis.',
              'Figura la inspección del vehículo en cuatro (más dos que la piden en algún caso).',
              'Figura el certificado de libre de prenda y embargo en tres; en Paysandú y Treinta y Tres con vigencia de 24 horas.',
              'Figura la constancia de domicilio en dos.',
            ],
          },
          {
            type: 'text',
            text: 'La libreta nueva sale $ 1.779,52 en 2026 en cualquier departamento, porque el importe lo fija el Texto Ordenado del SUCIVE. Ese pago cubre sólo el documento del vehículo: el escribano y los certificados van aparte.',
          },
        ],
        links: [
          {
            label: 'Cuánto sale transferir un auto: la libreta y lo que pide cada ficha',
            to: '/cuanto-sale-transferir-un-auto-uruguay',
          },
        ],
      },
      {
        heading: 'La firma y el rol del escribano',
        body: 'La compraventa se documenta por escrito. Lo habitual, para dar seguridad, es que un escribano certifique las firmas de comprador y vendedor.',
        blocks: [
          {
            type: 'text',
            text: 'El escribano también puede controlar la documentación y verificar que no haya prenda ni deudas antes de que pagues. No es un gasto de más: te protege de comprar un problema.',
          },
          {
            type: 'list',
            items: [
              '**Pago y firma juntos:** coordiná que ocurran en el mismo momento, con la papelería controlada. Es la mejor forma de que nadie quede expuesto.',
              '**Después de firmar:** con ese documento se presenta el cambio de titular ante la intendencia.',
            ],
          },
        ],
      },
      {
        heading: 'El cambio de titular en la intendencia',
        body: 'Con la compraventa firmada y los certificados en regla, la intendencia registra el auto a nombre del comprador. Recién ahí la transferencia está completa a efectos de patente, multas y responsabilidad.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Si vendés, completá la transferencia',
            text: 'No alcanza con entregar el auto y cobrar. Mientras figure a tu nombre, podés seguir recibiendo multas o reclamos por ese vehículo.',
          },
          {
            type: 'text',
            text: 'Tanto si vendés como si comprás, guardá copia de toda la documentación del trámite.',
          },
        ],
      },
      {
        heading: 'Cómo evitar estafas',
        body: 'Nunca pagues antes de controlar la documentación y de que un escribano confirme que el auto está libre de deudas y prendas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Estafas más comunes:** prenda oculta, deudas de patente disimuladas, documentación adulterada o un vendedor que no es el verdadero titular.',
              '**Desconfiá:** de precios demasiado buenos y de la presión para cerrar rápido sin dejarte verificar nada.',
              '**Pagos en efectivo:** evitalos si son sin recibo y sin testigos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuándo frenar la operación',
            text: 'Si algo no cierra, faltan papeles o el vendedor esquiva la revisación o la certificación de firmas, frená. Es preferible perder la compra que perder la plata.',
          },
        ],
      },
      {
        heading: 'Información general, no asesoría',
        body: 'Esta guía es orientativa y no reemplaza el asesoramiento profesional. Los requisitos concretos varían según la intendencia del departamento donde esté empadronado el auto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Requisitos:** consultá siempre la información oficial de esa intendencia.',
              '**Deudas de patente:** consultá siempre la información oficial del SUCIVE.',
              '**Prenda, titularidad y firmas:** apoyate en un escribano, que te da seguridad jurídica en la operación.',
            ],
          },
          {
            type: 'text',
            text: 'Transferir un auto no paga el impuesto a las transmisiones patrimoniales: la DGI lo aplica a los inmuebles, no a los vehículos. Igual conviene hacer bien el trámite para que ni comprador ni vendedor queden con problemas después.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cuánto sale transferir un auto',
        to: '/cuanto-sale-transferir-un-auto-uruguay',
      },
      { label: 'Comprar auto 0km o usado', to: '/guias/comprar-auto-0km-o-usado-uruguay' },
      { label: 'Cuánto cuesta tener un auto', to: '/guias/costos-de-tener-auto-uruguay' },
      { label: 'Estafas en Uruguay', to: '/estafas-uruguay' },
    ],
    steps: [
      {
        name: 'Verificá el auto y al vendedor',
        text: 'Confirmá que el vendedor es el titular real y que motor, chasis y matrícula coinciden con la documentación del vehículo.',
      },
      {
        name: 'Controlá deudas y prenda',
        text: 'Revisá que no haya patente atrasada, multas ni una prenda vigente inscripta. Con patente o multas adeudadas el auto no se puede transferir (Texto Ordenado del SUCIVE, art. 45).',
      },
      {
        name: 'Reuní los certificados',
        text: 'Juntá la libreta de propiedad y los comprobantes de patente al día y libre de multas que exija la intendencia correspondiente.',
      },
      {
        name: 'Firmá con escribano',
        text: 'Documentá la compraventa y certificá las firmas ante un escribano, que controla la papelería y verifica que el auto esté libre de deudas.',
      },
      {
        name: 'Hacé el cambio de titular',
        text: 'Presentá la documentación en el registro de la intendencia para que el auto quede efectivamente a nombre del comprador.',
      },
      {
        name: 'Guardá todo',
        text: 'Conservá copia de la compraventa y del trámite. El vendedor debe asegurarse de que la transferencia quede completa para no recibir multas.',
      },
    ],
    sources: [
      {
        label:
          'Texto Ordenado del SUCIVE 2026 (Circular DAV 180/2025 del Congreso de Intendentes), art. 45 — «No podrá transferirse un vehículo que deba patente, multas, cuotas de convenios interdepartamentales o montos por chapas matrículas o DIV, aunque no haya vencido el plazo para su pago.»; y el importe de la libreta: «LIBRETA DE PROPIEDAD Y CIRCULACION 700 x 2,542173922= 1.779,52»',
        url: 'https://www.gub.uy/congreso-intendentes/sites/congreso-intendentes/files/2026-02/CIRCULAR%20DAV%20180-25%20texto%20ordenado%202026,%20info%20sistema%20(23.12.25).pdf',
        publisher: 'Congreso de Intendentes',
      },
    ],
  },
  {
    slug: 'prestamo-a-sola-firma-uruguay',
    title: 'Sola firma: compará el costo total',
    description:
      'Sin garantía ni garante: alcanza tu firma; el riesgo lo cubren con la tasa. Lo que compara no es la cuota ni la TNA: es la tasa implícita que mide el BCU.',
    tag: 'PRÉSTAMOS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es un préstamo a sola firma',
        body: 'Es un crédito de consumo que te dan sin garantía real ni garante: alcanza con tu firma y tu identificación. Es rápido, pero suele ser bastante más caro que un préstamo hipotecario o prendario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quiénes lo ofrecen:** bancos como el BROU, financieras y administradoras de crédito como ANDA, cooperativas y algunas fintech.',
              '**Por qué cuesta más:** si no pagás, la institución no tiene un bien que ejecutar. Todo el riesgo lo cubre con la tasa.',
              '**Qué tiene de cómodo:** muchas veces se resuelve el mismo día y el dinero se acredita enseguida.',
            ],
          },
          {
            type: 'text',
            text: 'Esa facilidad es justamente lo que conviene mirar con cuidado antes de firmar.',
          },
        ],
      },
      {
        heading: 'Por qué son tan caros',
        body: 'Porque no hay garantía: la institución cobra una tasa más alta para compensar los casos en que la gente no paga, y además suma otros cargos. Mirá el costo total, no la cuota suelta.',
        blocks: [
          {
            type: 'text',
            text: 'Lo que pagás de más sobre el dinero que te prestan es la suma de:',
          },
          {
            type: 'list',
            items: [
              '**Tasa de interés**',
              '**Gastos administrativos**',
              '**Seguros de vida** sobre saldo deudor',
              '**Comisiones por otorgamiento**, a veces',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Ojo con la cuota cómoda',
            text: 'Puede esconder un costo total muy alto. Si el plazo es largo, pagás muchos meses de interés y el préstamo puede terminar costándote bastante más que lo que pediste.',
          },
        ],
      },
      {
        heading: 'Leer la tasa efectiva y el costo total antes de firmar',
        body: 'Compará préstamos por su costo total, nunca por la cuota. Antes de firmar, pedí siempre por escrito la tasa de interés implícita y el total a pagar en pesos al final.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué te dice cada tasa',
            headers: [{ title: 'Tasa' }, { title: 'Qué muestra' }],
            rows: [
              [
                'TNA (tasa nominal anual)',
                'Es engañosa: no refleja cómo se acumulan los intereses',
              ],
              [
                'TEA (tasa efectiva anual)',
                'Muestra mejor el costo anual del dinero. Por la normativa de usura, en Uruguay debe expresarse incluyendo intereses y cargos',
              ],
              [
                'Tasa de interés implícita (o tasa interna de retorno)',
                'Mide el costo total del crédito, el número que de verdad importa: tasa más comisiones, seguros y gastos',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Dos préstamos con la misma TNA pueden tener un costo total muy distinto según los cargos.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Exigí estos dos datos',
            text: 'La normativa del BCU obliga a informar la tasa de interés implícita y el total a pagar en pesos antes de firmar.',
          },
        ],
      },
      {
        heading: 'La trampa de refinanciar',
        body: 'Refinanciar no borra la deuda: la estira y muchas veces la encarece. Solo tiene sentido si conseguís una tasa claramente más baja y un plazo que no se dispare.',
        blocks: [
          {
            type: 'text',
            text: 'Cuando la cuota se vuelve difícil, muchas instituciones te ofrecen un préstamo nuevo, más grande, para cancelar el viejo y bajar la cuota. El alivio es inmediato, pero:',
          },
          {
            type: 'list',
            items: [
              'Casi siempre alargás el plazo y sumás intereses nuevos sobre intereses viejos.',
              'Podés terminar debiendo más y por más tiempo, atado a la misma institución.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de aceptar, compará',
            text: 'Pedí el costo total del crédito nuevo (la tasa implícita y el total a pagar) y compará ese total con el que ya tenías.',
          },
        ],
      },
      {
        heading: 'Cuándo tiene sentido pedirlo',
        body: 'Puede ser razonable para un gasto puntual e impostergable que no podés cubrir de otra forma, cuando la cuota entra cómoda en tu presupuesto y el plazo es corto.',
        blocks: [
          {
            type: 'text',
            text: 'También sirve para consolidar deudas más caras, como el rotativo de una tarjeta, si la tasa nueva es más baja. Casi nunca conviene usarlo para:',
          },
          {
            type: 'list',
            items: [
              'Gastos de consumo que se repiten.',
              'Pagar otras cuotas.',
              'Tapar un agujero que se va a volver a abrir el mes que viene.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no llegás a fin de mes',
            text: 'Si pedís prestado para eso de forma habitual, el problema es el presupuesto, no el crédito, y más deuda lo agranda.',
          },
        ],
      },
      {
        heading: 'Herramientas y aviso final',
        body: 'Antes de firmar, usá una calculadora de préstamo para ver cuánto pagás en total y compará el costo total entre instituciones.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Si tenés atrasos o clearing',
            text: 'Si ya estás con atrasos o figurás en el clearing, informate primero sobre cómo regularizar antes de tomar deuda nueva. Un préstamo caro para pagar otro suele empeorar las cosas.',
          },
          {
            type: 'text',
            text: 'Esta guía es información general para orientarte, no asesoramiento financiero personalizado. Ante dudas concretas sobre tu caso:',
          },
          {
            type: 'list',
            items: [
              'Consultá directamente con la institución y con un asesor de confianza.',
              'Revisá las tasas y los topes de usura que publica el BCU.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de préstamo', to: '/herramientas/calculadora-prestamo' },
      { label: 'Préstamos en Uruguay', to: '/prestamos-uruguay' },
      { label: 'Entender TEA, TNA y CFT', to: '/guias/entender-tea-tna-y-cft' },
    ],
  },
  {
    slug: 'entender-tea-tna-y-cft',
    title: 'TEA, TNA y CFT: el costo total, no la cuota',
    description:
      'La TEA no incluye comisiones ni seguros. El costo real es la tasa implícita, la misma que el BCU usa para medir usura, más el total a pagar en pesos.',
    tag: 'TASAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'TNA: la tasa nominal que no cuenta todo',
        body: 'La TNA (tasa nominal anual) es la tasa que las instituciones ponen más grande en la publicidad, pero la que menos te dice. No sirve para saber cuánto pagás de verdad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Por qué es nominal:** no considera cada cuánto se cobran o capitalizan los intereses.',
              '**Ejemplo:** un préstamo con TNA del 40 por ciento, con intereses que se acumulan mes a mes, termina costando más que ese 40 por ciento anual.',
              '**Para qué sirve:** para el cálculo interno.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si sólo te dicen TNA y cuota',
            text: 'Todavía no tenés la información que importa. Pedí siempre la TEA y, sobre todo, el costo total del crédito.',
          },
        ],
      },
      {
        heading: 'TEA: el costo real anual del dinero',
        body: 'La TEA (tasa efectiva anual) refleja el costo real anual de la plata que te prestan y te deja ver si una tasa es realmente más barata que otra. No alcanza para decidir: no incluye comisiones ni seguros.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué toma en cuenta:** cómo se capitalizan los intereses a lo largo del año.',
              '**Frente a la TNA:** siempre es igual o mayor.',
              '**En Uruguay:** las tasas fijas se informan en términos efectivos anuales, así que es un número que vas a ver.',
              '**Para comparar préstamos:** es mucho más honesta que la TNA, porque pone a ambos en la misma base anual efectiva.',
              '**Lo que deja afuera:** las comisiones y los seguros pueden pesar bastante.',
            ],
          },
        ],
      },
      {
        heading: 'El costo total: el número que de verdad importa',
        body: 'El costo financiero total junta la tasa de interés y todos los cargos que pagás. Es lo más cercano a lo que realmente te sale el crédito, expresado como porcentaje anual.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cargos que suma:** comisiones de otorgamiento, gastos administrativos y seguros de vida sobre saldo deudor, entre otros.',
              '**Cómo lo llama la normativa uruguaya:** tasa de interés implícita o tasa interna de retorno (TIR). Es la que el BCU usa para medir si hay usura.',
              '**Misma TEA, distinto costo:** pasa si uno de los dos préstamos carga más comisiones.',
              '**Para comparar en serio:** mirá el costo total y pedí también el monto total a pagar en pesos al final del plazo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Tienen que informarte de antemano',
            text: 'Las instituciones están obligadas a informarte la tasa, los cargos, los gastos, las comisiones y los seguros del crédito. Si te esquivan esos datos, es una señal de alarma.',
          },
        ],
      },
      {
        heading: 'Por qué la cuota chica engaña',
        body: 'Una cuota baja casi siempre significa un plazo largo, con muchos más meses pagando intereses. El truco comercial más común es venderte la cuota, no el préstamo.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué mide cada número',
            headers: [{ title: 'Número' }, { title: 'Qué te dice' }],
            rows: [
              ['Cuota', 'Si podés pagar mes a mes'],
              ['Costo total y monto final a pagar', 'Cuánto te cuesta el préstamo entero'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Podés pagar el doble',
            text: 'Cada mes que estirás el crédito suma costo, y podés terminar pagando el doble de lo que pediste sin darte cuenta. Antes de firmar, preguntá siempre cuánto vas a haber pagado en total al terminar y comparalo con lo que recibís hoy.',
          },
        ],
      },
      {
        heading: 'Usura y topes que publica el BCU',
        body: 'En Uruguay la normativa vigente prohíbe cobrar por encima de ciertos topes. Si el costo de un crédito los supera, puede haber usura, algo que la ley sanciona.',
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde salen los topes:** el BCU publica periódicamente las tasas medias del mercado, y a partir de ellas se fijan los máximos legales.',
              '**De qué dependen:** del tipo y el monto del crédito.',
              '**Qué se mira:** la tasa implícita, que incluye intereses más comisiones, gastos y seguros.',
            ],
          },
          {
            type: 'text',
            text: 'No hace falta que te sepas los porcentajes de memoria: alcanza con saber que existe un tope y que el BCU es la fuente oficial. Si una tasa te parece abusiva, consultá los datos que publica.',
          },
        ],
      },
      {
        heading: 'Cómo comparar bien y aviso final',
        body: 'Compará los créditos por el costo total y por el monto final a pagar, nunca por la cuota. Pedí a cada institución la misma información por escrito, para el mismo monto y plazo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tasa:** la TEA.',
              '**Costo:** el costo financiero total (la tasa implícita).',
              '**Monto:** el total a pagar en pesos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuándo desconfiar',
            text: 'Desconfiá de quien solo te muestra la cuota o te apura a firmar.',
          },
          {
            type: 'text',
            text: 'Esta guía es información general para que entiendas los conceptos, no asesoramiento financiero sobre tu caso puntual.',
          },
          {
            type: 'text',
            text: 'Para dudas específicas, consultá con la institución financiera y revisá las tasas medias y los topes de usura que publica oficialmente el BCU, el organismo que regula el sistema financiero uruguayo.',
          },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de préstamo', to: '/herramientas/calculadora-prestamo' },
      { label: 'Préstamos a sola firma', to: '/guias/prestamo-a-sola-firma-uruguay' },
      { label: 'Refinanciar deudas', to: '/guias/refinanciar-deudas-uruguay' },
    ],
  },
  {
    slug: 'refinanciar-deudas-uruguay',
    title: 'Refinanciar: mirá el total, no la cuota',
    description:
      'Si la TEA no baja, refinanciar sólo estira el plazo y el total sube. Compará la TEA y el total a pagar de la deuda vieja contra la nueva, no las cuotas.',
    tag: 'DEUDA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es refinanciar y unificar',
        body: 'Refinanciar es tomar un crédito nuevo para cancelar el que ya tenés. Unificar es juntar varias deudas en una sola. Que convenga o no depende de cuánto terminás pagando en total, no de si baja la cuota.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Refinanciar:** cambia las condiciones de la deuda, normalmente con otra cuota y otro plazo.',
              '**Unificar o consolidar:** pagás una única cuota en lugar de varias.',
            ],
          },
          {
            type: 'text',
            text: 'Las dos prometen aliviar la cuota mensual y ordenar el bolsillo, y pueden ser útiles. También pueden ser una trampa, si el alivio de hoy se paga con mucho más costo mañana.',
          },
        ],
      },
      {
        heading: 'Cuándo sí baja el costo',
        body: 'Refinanciar tiene sentido cuando conseguís una tasa realmente más baja que la que pagás y el total a pagar baja de forma clara.',
        blocks: [
          {
            type: 'list',
            items: [
              '**El caso más claro:** cambiar deuda cara, como el rotativo de una tarjeta o un crédito de financiera, por un préstamo con una tasa efectiva anual (TEA) más baja.',
              '**Dónde, por ejemplo:** en un banco como el BROU o en una cooperativa.',
              '**Si además mantenés un plazo parecido:** pagás menos intereses y salís antes.',
              '**También te ordena:** una sola cuota, una sola fecha y menos riesgo de olvidarte un pago.',
            ],
          },
          {
            type: 'text',
            text: 'Compará la TEA y el total a pagar de la deuda vieja contra la nueva. La TEA que te informan ya debe incluir intereses, gastos, comisiones y seguros, así que sirve para comparar de verdad.',
          },
        ],
      },
      {
        heading: 'Cuándo solo esconde el problema',
        body: 'Cuando baja la cuota estirando el plazo sin bajar la tasa. Pagás menos por mes, pero durante muchos más meses, y el total termina siendo mayor.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Refinanciar una y otra vez** con la misma institución es especialmente peligroso: cada vez debés un poco más y nunca bajás el capital.',
              '**Comisiones y seguros sumados** a la nueva operación son mala señal: engordan la TEA.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Mirá el número final',
            text: 'En esos casos no resolvés la deuda: la postergás y la encarecés. El alivio inmediato de una cuota más chica puede costarte caro.',
          },
        ],
      },
      {
        heading: 'Señales de alarma',
        body: 'Desconfiá si sólo te hablan de la cuota nueva y nunca de la TEA ni del total a pagar, o si vas a refinanciar para pagar otras cuotas y no un gasto puntual.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Plazo:** se alarga mucho para lograr esa cuota.',
              '**Tasa nueva:** es igual o más alta que la vieja.',
              '**Oferta automática:** te proponen refinanciar como solución apenas te atrasás un mes.',
              '**Costos agregados:** incluye comisiones altas o seguros que no te explican.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si refinanciás para llegar',
            text: 'Si refinanciás de forma repetida sólo para llegar a fin de mes, el problema es de flujo, y más deuda no lo arregla.',
          },
        ],
      },
      {
        heading: 'Alternativas antes de refinanciar',
        body: 'Antes de tomar deuda nueva, negociá con el acreedor: un plan de pagos o una quita suele ser más barato que refinanciar. Elegí la opción que te deje pagando menos en total, no sólo menos por mes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Negociar:** se hace directamente con el acreedor.',
              '**Ordenar el presupuesto:** recortar gastos libera plata para atacar la deuda más cara primero.',
              '**Si tenés varias deudas chicas:** pagar primero la de mayor tasa reduce el costo total más rápido.',
              '**Si la situación te supera:** buscar orientación antes de firmar algo nuevo evita empeorarla.',
            ],
          },
          {
            type: 'text',
            text: 'Refinanciar es una herramienta más, no la única ni siempre la mejor. Conviene compararla con estas opciones.',
          },
        ],
      },
      {
        heading: 'Cómo decidir y aviso final',
        body: 'Compará la TEA y el total a pagar de lo que tenés hoy con lo que te ofrecen. Te conviene si el total nuevo es claramente menor y el plazo no se dispara.',
        blocks: [
          {
            type: 'text',
            text: 'Si la cuota baja pero el total sube, te están vendiendo alivio, no ahorro.',
          },
          {
            type: 'list',
            items: [
              '**Para casos complejos:** consultá con la institución financiera y con un asesor de confianza.',
              '**Tasas informadas y topes de usura:** revisalos en el portal del usuario financiero del BCU, que los publica.',
              '**Para negociar o salir de deudas paso a paso:** revisá esa guía específica del sitio.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Información general',
            text: 'Esto no es asesoramiento sobre tu situación particular.',
          },
        ],
      },
    ],
    related: [
      { label: 'Saldar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Salir del Clearing', to: '/salir-del-clearing' },
      { label: 'Entender TEA, TNA y CFT', to: '/guias/entender-tea-tna-y-cft' },
    ],
  },
  {
    slug: 'mejorar-historial-crediticio-uruguay',
    title: 'Historial crediticio: dos registros, no uno',
    description:
      'El Clearing lo opera una empresa privada; la Central de Riesgos es del BCU y sólo lista instituciones reguladas. Podés estar limpio en uno y no en el otro.',
    tag: 'HISTORIAL',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Clearing de Informes no es lo mismo que Central de Riesgos',
        body: 'En Uruguay se confunden dos registros distintos: el Clearing de Informes es privado y la Central de Riesgos es del BCU. Para mejorar tu historial, primero entendé cuál te está afectando.',
        blocks: [
          {
            type: 'table',
            caption: 'En qué se diferencian',
            headers: [
              { title: 'Qué cambia' },
              { title: 'Clearing de Informes' },
              { title: 'Central de Riesgos' },
            ],
            rows: [
              ['Quién lo maneja', 'Una empresa comercial', 'El BCU'],
              [
                'Quiénes están incluidos',
                'Bancos, financieras, comercios, servicios y otros',
                'Solo instituciones que el BCU regula, como bancos, financieras, cooperativas de ahorro y crédito y administradoras de crédito',
              ],
              [
                'Qué reúne',
                'Información crediticia',
                'Tu situación y una calificación según cómo venís pagando',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Cuando la gente dice que está en el clearing, se refiere a la base privada.',
          },
        ],
      },
      {
        heading: 'Qué mira cada uno y por qué importa',
        body: 'La Central de Riesgos pesa al pedir un crédito; el Clearing, también al comprar en cuotas o contratar un plan. Podés estar limpio en uno y con problemas en el otro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Central de Riesgos del BCU:** clasifica a los deudores del sistema financiero regulado según su comportamiento de pago. Los bancos ven esa calificación y un mal registro te cierra puertas ahí.',
              '**Clearing privado:** es más amplio. Suma incumplimientos con comercios y servicios que no están en el BCU, y también lo consultan empresas.',
            ],
          },
          {
            type: 'text',
            text: 'Conviene saber en cuál figurás y por qué: cada uno se corrige por su lado.',
          },
        ],
      },
      {
        heading: 'Cuánto tiempo queda registrada una deuda',
        body: 'No queda para siempre: hay un plazo máximo, que en general ronda los cinco años. Si pagás, el registro debe actualizarse, aunque el dato no siempre se borra de inmediato.',
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde sale el límite:** de la normativa uruguaya de protección de datos personales, para los datos sobre incumplimientos.',
              '**Después de pagar:** el dato suele quedar un tiempo marcado como cancelado o saldado antes de borrarse.',
              '**Si sigue fuera de plazo o como impaga:** cuando la deuda es vieja o ya está cancelada, tenés derecho a reclamar su corrección o eliminación ante quien administra el registro.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El plazo exacto puede variar',
            text: 'Puede cambiar según la deuda esté impaga o ya cancelada. Conviene verificar el plazo vigente ante la unidad de control de datos personales o ante quien administra cada registro.',
          },
        ],
      },
      {
        heading: 'Cómo salir del clearing',
        body: 'La forma genuina de salir es regularizar lo que debés: no hay un truco para borrar una deuda real. Pero muchas veces ya pagaste y nadie actualizó el dato, o la deuda está prescripta o fuera de plazo. En esos casos podés reclamar formalmente la corrección.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Ubicá la deuda',
                text: 'Averiguá exactamente qué deuda te tiene registrado, con qué acreedor y por cuánto.',
              },
              { title: 'Acordá', text: 'Si la debés, arreglá el pago o un plan.' },
              { title: 'Cumplí', text: 'Pagá según lo acordado.' },
              { title: 'Verificá', text: 'Fijate que el registro se haya actualizado.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Desconfiá del borrado rápido',
            text: 'Si te prometen borrarte del clearing por un pago rápido, eso no existe como servicio legítimo.',
          },
        ],
      },
      {
        heading: 'Hábitos que reconstruyen tu perfil',
        body: 'Pagá siempre en fecha, aunque sea el mínimo indispensable: el atraso es lo que más te ensucia. Se construye con constancia, no de un día para el otro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cupo de tus tarjetas:** evitá usarlo todo. Un uso moderado juega a favor.',
              '**Varios créditos a la vez:** no los pidas, porque las consultas seguidas dan mala señal.',
              '**Si estás reconstruyendo:** un crédito chico bien pagado o una tarjeta usada con prudencia ayudan a mostrar comportamiento sano.',
              '**Deuda nueva:** sobre todo, no la tomes para tapar deuda vieja.',
            ],
          },
          {
            type: 'text',
            text: 'Con el tiempo, un patrón de pagos puntuales pesa más que un mal antecedente que va quedando atrás.',
          },
        ],
      },
      {
        heading: 'Tus derechos y aviso final',
        body: 'Tenés derecho a saber qué datos tuyos figuran en estos registros y a pedir que los corrijan si son erróneos, están desactualizados o vencidos. El reclamo se hace ante quien administra cada base.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Central de Riesgos:** la administra el BCU. Dirigite ahí para consultar tu situación en el sistema financiero regulado.',
              '**Clearing:** lo opera una empresa privada. Consultale a ella por el registro privado.',
              '**Si hay un conflicto:** podés recurrir al órgano de control de datos personales.',
            ],
          },
          {
            type: 'text',
            text: 'Tanto el BCU como la empresa deben permitirte consultar tu información.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Información general',
            text: 'Esta guía no reemplaza asesoramiento profesional sobre tu caso puntual.',
          },
        ],
      },
    ],
    related: [
      { label: 'Salir del Clearing', to: '/salir-del-clearing' },
      { label: 'Saldar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Ser garante o codeudor', to: '/guias/ser-garante-o-codeudor-riesgos-uruguay' },
    ],
    steps: [
      {
        name: 'Averiguá dónde y por qué figurás',
        text: 'Consultá tu situación en la Central de Riesgos del BCU y en el Clearing de Informes privado. Identificá qué deuda te tiene registrado, con qué acreedor, por cuánto y desde cuándo.',
      },
      {
        name: 'Verificá que la deuda sea válida y vigente',
        text: 'Chequeá que no esté prescripta, ya pagada o fuera del plazo máximo de permanencia. Si ya la pagaste o está vencida, tenés motivo para reclamar la corrección en lugar de pagar de nuevo.',
      },
      {
        name: 'Contactá al acreedor y acordá un pago',
        text: 'Negociá directamente con quien te registró: pago total, quita o plan de cuotas que puedas cumplir. Pedí todo por escrito y guardá comprobantes de cada pago.',
      },
      {
        name: 'Cumplí el acuerdo y pedí constancia',
        text: 'Pagá según lo pactado y solicitá al acreedor una constancia de cancelación o de estar al día. Ese documento es tu respaldo si el registro no se actualiza.',
      },
      {
        name: 'Verificá la actualización del registro',
        text: 'Semanas después, volvé a consultar tu situación y confirmá que el dato figure como cancelado o al día. Si sigue apareciendo como impago fuera de plazo, reclamá formalmente su corrección.',
      },
    ],
  },
  {
    slug: 'ser-garante-o-codeudor-riesgos-uruguay',
    title: 'Garante solidario: te pueden cobrar a vos',
    description:
      'El codeudor es deudor desde el primer día y el fiador solidario resigna que le cobren primero al titular. Podés ir al Clearing por una deuda ajena.',
    tag: 'GARANTÍA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Garante, fiador y codeudor: no son lo mismo',
        body: 'El garante o fiador responde si el deudor principal no paga; el codeudor es deudor desde el primer día, en el mismo nivel que el titular. Si firmás como fiador solidario, algo muy común en Uruguay, el acreedor puede reclamarte directamente a vos.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Si firmás como fiador solidario',
            text: 'Renunciás a exigir que primero le cobren al deudor principal. En la práctica, quedás tan expuesto como el propio titular.',
          },
          {
            type: 'text',
            text: 'Antes de firmar por la deuda de otro, conviene saber en qué rol lo hacés. Si es como codeudor, la deuda es tan tuya como del titular.',
          },
        ],
      },
      {
        heading: 'Qué asumís realmente al firmar',
        body: 'Asumís una obligación real de pago: si el titular deja de pagar, el acreedor puede reclamarte el total de la deuda, con sus intereses y gastos. En los hechos, tu firma vale como si el préstamo fuera tuyo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pagar sin disfrutarlo:** podés terminar pagando algo que no usaste, por un monto que puede crecer con recargos.',
              '**Tus propios créditos:** mientras la garantía esté vigente, esa deuda potencial puede pesar cuando pidas uno, porque figura como un compromiso tuyo.',
            ],
          },
          {
            type: 'text',
            text: 'Nunca conviene firmar por compromiso, apuro o vergüenza a decir que no.',
          },
        ],
      },
      {
        heading: 'Cómo te afecta si el titular no paga',
        body: 'Si el deudor principal se atrasa o no paga, el acreedor puede exigirte el pago a vos. Tenelo claro antes de firmar, no después.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Fiador solidario o codeudor:** te pueden reclamar sin necesidad de perseguir antes al titular.',
              '**Registro de deudas:** podés ir a parar al Clearing de Informes y a la Central de Riesgos del BCU por una deuda ajena.',
              '**Trabas para vos:** ese registro te complica para tus propios créditos, alquileres o compras en cuotas.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'En casos extremos, hay juicio',
            text: 'La deuda puede terminar en un juicio y en la ejecución de tus bienes o el embargo de parte de tu sueldo, dentro de los límites que fija la ley.',
          },
        ],
      },
      {
        heading: 'Cómo protegerte antes de firmar',
        body: 'Leé el contrato completo, fijate en qué rol quedás y evaluá honestamente si podrías pagar esa deuda vos: esa es la posibilidad real que estás aceptando.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tu rol:** puede ser fiador simple, fiador solidario o codeudor.',
              '**Monto y plazo:** preguntá por el monto total garantizado y el plazo.',
              '**Tope:** preguntá si tu responsabilidad tiene un límite o cubre todo lo que el deudor llegue a deber, incluidos recargos.',
              '**Por quién firmás:** solo por personas y montos que conozcas y en los que confíes de verdad.',
              '**Copia:** pedila de todo lo que firmás.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si algo no te cierra',
            text: 'Si algo no te cierra o no lo entendés, no firmes: una vez que firmaste, salir es mucho más difícil.',
          },
        ],
      },
      {
        heading: 'Cómo salir de una garantía',
        body: 'Salís cuando la deuda se cancela por completo o, mientras siga viva, con el acuerdo del acreedor y, muchas veces, del propio deudor. No es automático ni depende solo de tu voluntad: arrepentirte no alcanza.',
        blocks: [
          { type: 'text', text: 'Las vías reales son tres:' },
          {
            type: 'list',
            items: [
              '**Cancelación:** la deuda se cancela por completo. Mientras esté viva, seguís obligado.',
              '**Liberación:** el acreedor acepta liberarte.',
              '**Sustitución:** tu garantía se cambia por otra que el acreedor apruebe.',
            ],
          },
          {
            type: 'text',
            text: 'Revisá si el contrato prevé alguna forma de liberación o vencimiento. Si no encontrás salida, buscá asesoramiento legal para analizar tu situación concreta antes de asumir un pago que no te corresponde.',
          },
        ],
      },
      {
        heading: 'Aviso final',
        body: 'No firmes por lo que no podrías pagar vos. Ser garante o codeudor es una decisión con peso legal y económico real, no un simple favor.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Alcance de esta guía:** es información general para que entiendas los riesgos, no asesoramiento jurídico sobre tu caso.',
              '**Historial crediticio:** la guía del sitio sobre ese tema explica cómo una deuda impaga puede afectar tu registro.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Hacé revisar el documento',
            text: 'Los contratos de garantía tienen matices importantes según su redacción y las consecuencias pueden ser serias. Antes de firmar, o si ya firmaste y estás en problemas, consultá con un abogado o escribano de confianza.',
          },
        ],
      },
    ],
    related: [
      { label: 'Préstamos a sola firma', to: '/guias/prestamo-a-sola-firma-uruguay' },
      {
        label: 'Mejorar tu historial crediticio',
        to: '/guias/mejorar-historial-crediticio-uruguay',
      },
      { label: 'Garantías de alquiler', to: '/guias/garantias-de-alquiler-uruguay' },
    ],
  },
  {
    slug: 'salir-de-deudas-de-tarjeta-uruguay',
    title: 'Deuda de tarjeta: con el mínimo salís lento',
    description:
      'El mínimo cubre los intereses y sólo una parte de la deuda. Bola de nieve ordena por monto y avalancha por tasa, que es la que paga menos en total.',
    tag: 'TARJETA',
    // El 27/12/2026 se corrigió contra el art. 19 de la Ley 19.731: decía que pagando el mínimo se
    // acumulaban intereses sobre intereses, y el mínimo legal cubre TODOS los intereses devengados,
    // los cargos y un porcentaje del capital. La capitalización es de quien paga menos que eso.
    updatedAt: '2026-12-27',
    sections: [
      {
        heading: 'Por qué el pago mínimo es una trampa',
        body: 'Porque baja la deuda muy de a poco, y todo lo que no pagás queda financiado a la tasa del rotativo, de las más caras del mercado. Para salir, pagá más que el mínimo.',
        blocks: [
          {
            type: 'text',
            text: 'La ley fija qué tiene que cubrir, por lo menos, el pago mínimo (Ley 19.731, art. 19):',
          },
          {
            type: 'list',
            items: [
              '**Todos los intereses** generados hasta la fecha de pago.',
              '**Los cargos** por uso y mantenimiento de la tarjeta de ese mes.',
              '**Un porcentaje de lo que debés**, contando las compras del mes. Es el que acordaste en el contrato.',
            ],
          },
          {
            type: 'text',
            text: 'Un ejemplo nuestro, con una deuda de $ 10.000 y un porcentaje del 10 %: el primer mes la deuda baja $ 1.000 y el segundo, $ 900. Cada pago baja menos que el anterior.',
          },
          {
            type: 'list',
            items: [
              '**Si seguís comprando**, casi no baja: en ese mismo ejemplo, con $ 1.000 de compras por mes, después de doce pagos todavía debés unos $ 9.300.',
              '**Mientras tanto**, todos los meses pagás intereses por lo que queda.',
            ],
          },
        ],
      },
      {
        heading: 'Entender el interés rotativo',
        body: 'Es el crédito que se activa cuando no pagás el total de tu resumen. Lo que dejás sin pagar se convierte en un préstamo caro, con una tasa muy alta.',
        blocks: [
          {
            type: 'text',
            text: 'Los intereses del mes siguiente se calculan sobre esa parte impaga. Si pagás por lo menos el mínimo, quedan cubiertos con ese pago.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pagar menos que el mínimo sí la agranda',
            text: 'Quedás en atraso: a la deuda se le suman los intereses que no cubriste y los de mora. Ahí puede crecer aunque no compres nada nuevo.',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Frená el consumo',
                text: 'Dejá de usar la tarjeta para consumo mientras tengas saldo. Así frenás el crecimiento de la deuda.',
              },
              {
                title: 'Pagá más que el mínimo',
                text: 'Atacá el saldo con pagos por encima del mínimo. Cada peso extra reduce la base sobre la que te cobran.',
              },
            ],
          },
        ],
      },
      {
        heading: 'Método bola de nieve',
        body: 'Pagás el mínimo en todas tus deudas para no atrasarte y volcás todo el dinero extra que puedas a la de menor monto. Cuando la liquidás, pasás a la siguiente, de menor a mayor.',
        blocks: [
          {
            type: 'text',
            text: 'Al pasar de deuda, sumás lo que pagabas en la eliminada al pago de la siguiente. Así el pago se va agrandando como una bola de nieve.',
          },
          {
            type: 'list',
            items: [
              '**Ventaja psicológica:** liquidar deudas enteras rápido te motiva y te muestra que avanzás.',
              '**Contra:** no es el método matemáticamente más barato.',
              '**Constancia:** para mucha gente es el que mejor se sostiene en el tiempo, y sostenerlo es justamente lo que hace la diferencia.',
            ],
          },
        ],
      },
      {
        heading: 'Método avalancha',
        body: 'Pagás el mínimo en todas las deudas y volcás el dinero extra a la que tiene la tasa de interés (TEA) más alta. Es el método que menos intereses te hace pagar en total, porque ataca primero lo que más te cuesta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Por cuál empezar:** la deuda con la TEA más alta suele ser el rotativo de la tarjeta.',
              '**Cómo seguir:** cuando la terminás, pasás a la siguiente más cara, y así hasta la más barata.',
              '**La contra:** la deuda más cara no siempre es la más chica, así que podés tardar más en ver la primera victoria.',
              '**Para quién conviene:** si te motiva el ahorro y podés sostener el plan sin desanimarte, es la opción más eficiente en plata.',
            ],
          },
        ],
      },
      {
        heading: 'Negociar con el emisor',
        body: 'Si el saldo te supera, hablá con el emisor de la tarjeta antes de caer en atraso. Llegar a un acuerdo antes de atrasarte también protege tu historial.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Préstamo en cuotas:** muchas veces aceptan pasar ahí la deuda del rotativo, con una tasa bastante más baja.',
              '**Plan de pagos:** es el otro acuerdo que muchas veces aceptan.',
              '**Condiciones por escrito:** pedilas siempre, con el total a pagar.',
              '**Primera oferta:** no la aceptes sin comparar.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Compará la TEA',
            text: 'El acuerdo puede bajarte el costo de forma real, siempre que compares la TEA nueva con la que venís pagando. Si la tasa no baja de verdad, no te ayuda: evitá refinanciar en condiciones caras que solo estiran la deuda.',
          },
        ],
      },
      {
        heading: 'Sostener el cambio y aviso final',
        body: 'Salir de la tarjeta no es solo pagar: es cambiar el hábito que te trajo hasta acá.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Mientras estés saldando**, usá débito o efectivo.',
              '**Presupuesto:** armá uno que deje margen para el pago extra.',
              '**Deuda nueva:** evitá tomarla para cubrir la vieja.',
              '**Una vez libre**, la tarjeta puede seguir siendo útil si la pagás siempre en su totalidad y nunca entrás al rotativo.',
              '**Si la deuda te desborda**, buscá orientación y revisá las tasas y topes que publica el BCU.',
              '**Para negociar o unificar deudas**, mirá también las guías del sitio sobre saldar y refinanciar deudas.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Información general',
            text: 'Esta guía no es asesoramiento sobre tu situación particular.',
          },
        ],
      },
    ],
    related: [
      { label: 'Tarjetas de crédito', to: '/tarjetas-de-credito-uruguay' },
      { label: 'Saldar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Entender TEA, TNA y CFT', to: '/guias/entender-tea-tna-y-cft' },
    ],
    sources: [
      {
        label: 'Ley 19.731, art. 19: qué tiene que cubrir el pago mínimo de la tarjeta de crédito',
        url: 'https://www.impo.com.uy/bases/leyes/19731-2018/19',
        publisher: 'IMPO',
      },
    ],
    steps: [
      {
        name: 'Frená la deuda y hacé la lista',
        text: 'Dejá de usar la tarjeta para consumo nuevo y anotá todas tus deudas con su saldo y su tasa efectiva anual (TEA). Sin ese mapa claro no podés elegir estrategia.',
      },
      {
        name: 'Elegí bola de nieve o avalancha',
        text: 'Si necesitás motivación rápida, ordená de menor a mayor saldo (bola de nieve). Si querés pagar menos intereses, ordená de mayor a menor tasa (avalancha).',
      },
      {
        name: 'Pagá el mínimo en todas y volcá el extra a una',
        text: 'Cubrí el mínimo de cada deuda para no atrasarte y destiná todo el dinero disponible a la deuda objetivo hasta liquidarla por completo.',
      },
      {
        name: 'Reasigná al terminar cada deuda',
        text: 'Cuando saldás una, sumá lo que pagabas en ella al pago de la siguiente. El monto que atacás crece a cada paso y acelera el proceso.',
      },
      {
        name: 'Negociá si el rotativo te supera',
        text: 'Si el saldo de tarjeta es demasiado caro, pedí al emisor pasarlo a un préstamo en cuotas de menor TEA. Compará el total a pagar antes de aceptar.',
      },
    ],
  },
  {
    slug: 'entender-tu-recibo-de-sueldo-uruguay',
    title: 'Del nominal te descuentan 15 % jubilatorio',
    description:
      'Sobre el nominal, no sobre el líquido: 15 % jubilatorio, FONASA de aprox. 3 % a 8 % según cargas y FRL del orden del 0,1 %. El IRPF, sólo si pasás el piso.',
    tag: 'SUELDO',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Nominal, líquido y por qué no coinciden',
        body: 'El nominal es el sueldo bruto acordado. El líquido es lo que te cae en la cuenta después de los descuentos obligatorios: aportes a la seguridad social y, si corresponde, IRPF.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dónde ves el nominal:** suele figurar en el contrato o en el aviso de trabajo.',
              '**Quién descuenta:** la empresa está obligada a hacerlo y a volcar la plata al BPS y a la DGI en tu nombre. No es un invento del empleador.',
            ],
          },
          {
            type: 'text',
            text: 'Esa parte del sueldo nunca la ves como efectivo, pero igual es tuya en el sentido de que financia tu jubilación y tu cobertura de salud. Entender esta distinción es el primer paso para leer cualquier recibo.',
          },
        ],
      },
      {
        heading: 'Los aportes personales (y por qué el jubilatorio no queda todo en el BPS)',
        body: 'Te descuentan jubilatorio, FONASA y FRL. Si empezaste a trabajar antes del 1.º de diciembre de 2023, seguís en el BPS, ganás por debajo del tope A y no hiciste la opción del artículo 8, no está entrando nada a tu cuenta AFAP por el aporte obligatorio.',
        blocks: [
          {
            type: 'table',
            caption:
              'Los tres aportes que el empleador retiene y vuelca al BPS. Se calculan sobre el nominal, no sobre el líquido, y aparecen desglosados en tu recibo',
            headers: [{ title: 'Aporte' }, { title: 'Tasa' }, { title: 'Qué financia' }],
            rows: [
              [
                'Jubilatorio (el más grande)',
                '15%, tasa fija',
                'Reparto (solidaridad intergeneracional) y tu cuenta individual en una AFAP',
              ],
              [
                'FONASA',
                'Aproximadamente entre un 3% y un 8%, según cuánto ganás y si tenés cónyuge o hijos a cargo',
                'Tu mutualista o ASSE',
              ],
              [
                'Fondo de Reconversión Laboral (FRL)',
                'Del orden del 0,1%',
                'Programas de capacitación y reconversión laboral que administra el INEFOP',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Ningún recibo te explica que el sistema es mixto: la tasa jubilatoria es una sola, pero se parte por tramos de sueldo entre reparto y AFAP. Casi todas las explicaciones que circulan mezclan los dos regímenes. El corte, según el propio BPS, es el 1.º de diciembre de 2023.',
          },
          {
            type: 'list',
            items: [
              '**Primer trabajo antes de esa fecha:** es la enorme mayoría. Seguís bajo la Ley 16.713 y el artículo 22 de la Ley 20.130 no te aplica mientras sigas en el BPS.',
              '**Primer trabajo desde esa fecha:** estás en el Sistema Previsional Común, por el artículo 22 de la Ley 20.130.',
              '**A quién se limita el artículo 22:** "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º".',
              '**Excepción si ya estabas afiliado antes:** te rige el artículo 22 en la nueva actividad cuando después "ingrese por primera vez en actividades comprendidas en el ámbito de afiliación de otra" entidad.',
              '**Cuáles son esas otras entidades:** Caja Bancaria, Notarial, de Profesionales Universitarios, retiro policial o militar.',
            ],
          },
          {
            type: 'table',
            caption: 'A dónde va el aporte jubilatorio en cada régimen',
            headers: [{ title: 'Régimen' }, { title: 'Tramo de sueldo' }, { title: 'Destino' }],
            rows: [
              [
                'Ley 16.713, sin opción del artículo 8',
                'Hasta el tope A',
                'Todo al BPS. Si tu sueldo no pasa del tope A, no entra nada a tu AFAP por el aporte obligatorio',
              ],
              ['Ley 16.713, sin opción del artículo 8', 'Lo que pase del tope A', 'Todo a la AFAP'],
              ['Ley 16.713, con opción del artículo 8', 'Hasta el tope A', 'Mitad y mitad'],
              ['Ley 16.713, con opción del artículo 8', 'Entre tope A y tope B', 'Todo al BPS'],
              ['Ley 16.713, con opción del artículo 8', 'A partir del tope B', 'Todo a la AFAP'],
              [
                'Ley 16.713, con opción del artículo 8',
                'Lo que excede el tope C',
                'Aporte voluntario',
              ],
              [
                'Artículo 22, Ley 20.130',
                'Hasta el primer nivel de materia gravada',
                '10 puntos a solidaridad intergeneracional y 5 puntos a tu ahorro individual',
              ],
              [
                'Artículo 22, Ley 20.130',
                'Del primer al segundo nivel',
                'Los 15 puntos a tu ahorro individual',
              ],
              [
                'Artículo 22, Ley 20.130',
                'Por encima del segundo nivel',
                'Aporte voluntario del trabajador dependiente',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Confirmá los topes antes de calcular',
            text: 'Los cortes cambian. Consultados en el BPS el 10 de agosto de 2026, los topes A, B y C de la Ley 16.713 estaban en $ 96.279, $ 144.418 y $ 288.836, y los dos niveles del artículo 22 en $ 144.418 y $ 288.836.',
          },
        ],
      },
      {
        heading: 'El IRPF retenido',
        body: 'El IRPF es el impuesto a la renta de las personas físicas. Grava el trabajo por encima de un mínimo no imponible: si tu sueldo supera ese piso, el empleador te retiene una parte cada mes y la adelanta a la DGI.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Va por franjas:** es progresivo. Solo la porción de ingreso que cae en cada tramo paga la tasa de ese tramo, así que nunca todo tu sueldo tributa a la tasa más alta.',
              '**Es un anticipo estimado:** al año siguiente se ajusta con la liquidación anual y puede haber devolución o complemento.',
              '**Si no ves la línea de IRPF:** solo aparece si estás por encima del piso.',
            ],
          },
        ],
      },
      {
        heading: 'Las partidas: aguinaldo, salario vacacional, horas extra',
        body: 'Además del sueldo del mes, el recibo puede incluir partidas como aguinaldo, salario vacacional u horas extra. Algunas aportan a BPS y pagan IRPF igual que el sueldo; otras pueden tener tratamiento distinto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aguinaldo (sueldo anual complementario):** se cobra en dos medios, alrededor de junio y de diciembre.',
              '**Salario vacacional:** suma extra para disfrutar la licencia. Se paga antes de que la tomes.',
              '**Otras que pueden figurar:** nocturnidad, presentismo, comisiones o viáticos.',
              '**Con posible tratamiento distinto:** ciertos viáticos, por ejemplo.',
            ],
          },
          {
            type: 'text',
            text: 'Conviene mirar cada línea: que un ingreso esté gravado o no explica variaciones de un mes a otro.',
          },
        ],
        links: [
          {
            label: 'Teletrabajo: lo que pone la empresa no es salario',
            to: '/teletrabajo-uruguay',
          },
        ],
      },
      {
        heading: 'Por qué te descuentan tanto y cómo verificarlo',
        body: 'El descuento suele parecer enorme porque se suma todo junto: aportes personales y, si aplica, IRPF. Cada peso tiene un destino identificable, y podés verificarlo en el BPS y en la DGI.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aportes:** cruzá el recibo con tu historia laboral y tus aportes en tu cuenta personal del BPS.',
              '**IRPF:** mirá tu situación en la web de la DGI.',
              '**Qué detalla un recibo prolijo:** nominal, cada aporte, la retención y el líquido final.',
            ],
          },
          {
            type: 'text',
            text: 'La diferencia entre nominal y líquido puede ser considerable. Si algún descuento no cierra o aparece un aporte que no reconocés, es motivo para preguntarle a la empresa o consultarlo.',
          },
        ],
      },
      {
        heading: 'Dónde seguir y una aclaración',
        body: 'Esta es una guía general para leer tu recibo, no asesoramiento contable ni legal para tu caso concreto. Para cifras exactas conviene mirar las fuentes oficiales: BPS y DGI.',
        blocks: [
          {
            type: 'list',
            items: [
              '**BPS:** aportes y seguridad social. Las tasas de aporte se fijan por ley.',
              '**DGI:** IRPF. El mínimo no imponible y las franjas se expresan en BPC y se actualizan cada año cuando cambia su valor.',
              '**Dudas o posibles errores en tu liquidación:** un contador o el propio BPS pueden revisar tu historia laboral.',
              '**Estimar tu líquido desde el nominal:** podés usar la calculadora de sueldo del sitio como orientación.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de sueldo líquido', to: '/herramientas/calculadora-sueldo-liquido' },
      { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
      { label: 'Cómo se calcula el aguinaldo', to: '/guias/como-se-calcula-el-aguinaldo-uruguay' },
    ],
    steps: [
      {
        name: 'Identificá el nominal',
        text: 'Ubicá en el recibo el sueldo nominal del mes y sumale las partidas gravadas (horas extra, comisiones). Esa es la base sobre la que se calculan los aportes.',
      },
      {
        name: 'Revisá los aportes personales',
        text: 'Chequeá las líneas de aporte jubilatorio (tasa 15%, cuyo destino se reparte entre el BPS y tu cuenta AFAP según el régimen que te toque y el tramo de sueldo), FONASA (variable según ingreso y familia) y FRL (aprox. 0,1%). Deben calcularse sobre el nominal.',
      },
      {
        name: 'Mirá la retención de IRPF',
        text: 'Si tu sueldo supera el mínimo no imponible, verás una línea de IRPF. Recordá que es un anticipo que se ajusta en la liquidación anual.',
      },
      {
        name: 'Confirmá el líquido',
        text: 'El líquido es el nominal más partidas, menos aportes y menos IRPF. Verificá que ese número coincida con lo que te depositaron.',
      },
      {
        name: 'Cruzá con las fuentes oficiales',
        text: 'Entrá a tu cuenta del BPS para ver tus aportes e historia laboral, y a la DGI para tu situación de IRPF. Ante dudas, consultá a la empresa o a un contador.',
      },
    ],
    sources: [
      {
        label:
          'Ley 20.130 art. 22 — el reparto sólo alcanza a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º": 10% a solidaridad intergeneracional y 5% a ahorro individual en el primer nivel, 15% a ahorro individual en el segundo, voluntario por encima',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.130 art. 6 num. 4 — el Sistema Previsional Común entra en vigor el primer día del mes siguiente a los 180 días de la publicación de la ley',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/6',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 16.713 art. 7 — los tres niveles de asignaciones computables',
        url: 'https://www.impo.com.uy/bases/leyes/16713-1995/7',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.713 art. 8 — la opción que manda el 50% del primer tramo al ahorro individual',
        url: 'https://www.impo.com.uy/bases/leyes/16713-1995/8',
        publisher: 'IMPO',
      },
      {
        label:
          'BPS — cómo se distribuyen los aportes del Régimen Mixto (Ley 16.713) con y sin artículo 8: sin la opción, todo al BPS hasta el tope A y el resto todo a la AFAP; con la opción, 50/50 hasta el tope A, todo al BPS entre A y B, todo a la AFAP desde B, y voluntario por encima del tope C',
        url: 'https://www.bps.gub.uy/22615/como-se-distribuyen-mis-aportes-con-y-sin-articulo-8.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS — topes de asignaciones computables (consultados el 10 de agosto de 2026: Ley 16.713 A $96.279, B $144.418, C $288.836; Ley 20.130 niveles $144.418 y $288.836, "vigencia desde 1/12/2023")',
        url: 'https://www.bps.gub.uy/5478/',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'como-se-calcula-el-aguinaldo-uruguay',
    title: 'Aguinaldo: la doceava parte de lo ganado',
    description:
      'Se paga en los diez días anteriores al 24 de diciembre (Ley 12.840), y un decreto adelanta a junio lo generado hasta mayo: cómo se calcula cada cuota.',
    tag: 'AGUINALDO',
    updatedAt: '2026-11-20',
    sections: [
      {
        heading: 'Qué es el aguinaldo',
        body: 'El aguinaldo (nombre técnico: sueldo anual complementario) es un derecho de todo trabajador de la actividad privada. Equivale, a grandes rasgos, a un sueldo extra repartido en el año.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Es obligatorio:** lo establece la normativa laboral. No es un premio, un bono discrecional ni algo que la empresa decide dar por buena voluntad.',
              '**Se acumula:** por cada peso que ganás en el período, se junta una fracción que se te paga aparte.',
              '**Depende de lo efectivamente ganado:** cuanto más trabajaste y cobraste en el período, mayor es.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo se calcula',
        body: 'En términos generales, sumás todo lo nominal que ganaste en el semestre y lo dividís entre doce.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué entra en la suma:** sueldo, horas extra, comisiones y otras partidas salariales del período. Por eso no todos cobran lo mismo.',
              '**Si no trabajaste el semestre completo:** cobrás la parte proporcional al tiempo efectivamente trabajado.',
              '**Si ingresaste a mitad de año:** igual recibís aguinaldo, aunque más chico.',
            ],
          },
        ],
      },
      {
        heading: 'Cuándo se cobra: los dos medios aguinaldos',
        body: 'Se cobra en dos cuotas: la primera en junio, con tope el 30, y la segunda antes del 24 de diciembre, o en la fecha anterior que fije el decreto de ese año. Las fechas las fija la norma, no la empresa.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué semestre ya trabajado cubre cada cuota',
            headers: [{ title: 'Cuota' }, { title: 'Cubre' }],
            rows: [
              ['Junio', 'Diciembre a mayo'],
              ['Diciembre', 'Junio a noviembre'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Ley 12.840, artículo 1:** obliga a todo patrono a pagarlo «dentro de los diez días anteriores al 24 de diciembre de cada año».',
              '**Decreto-Ley 14.525:** faculta al Poder Ejecutivo a que se abone «en dos etapas: lo generado hasta el 31 de mayo dentro del mes de junio y el complemento antes del 24 de diciembre de cada año».',
              '**Decreto de cada año:** ejerce esa facultad. Si no acorta el tope de la segunda cuota, rige el de la ley.',
              '**Si empezaste en agosto:** tu primer aguinaldo llega en diciembre y es proporcional a los meses trabajados desde tu ingreso.',
            ],
          },
        ],
        links: [
          { label: 'La fecha exacta de este año', to: '/cuando-se-cobra-el-aguinaldo-uruguay' },
        ],
      },
      {
        heading: 'Aportes e impuestos sobre el aguinaldo',
        body: 'El aguinaldo tiene descuentos: paga aportes personales al BPS, igual que el sueldo, y computa para el IRPF. Por eso el líquido es menor al medio sueldo teórico.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A favor:** como aporta al BPS, también suma a tu historia laboral y a tu futura jubilación.',
              '**Retención de IRPF:** puede subir en el mes en que cobrás aguinaldo y sueldo. Después se acomoda en el ajuste anual del impuesto.',
            ],
          },
        ],
      },
      {
        heading: 'Aguinaldo al terminar el vínculo',
        body: 'No perdés el aguinaldo acumulado si dejás la empresa antes de la fecha de pago, tanto si renunciás como si te despiden. Te lo deben pagar en la liquidación final.',
        blocks: [
          {
            type: 'text',
            text: 'Te corresponde la parte proporcional al tiempo trabajado desde el último medio aguinaldo cobrado hasta el día que te vas.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá antes de firmar conforme',
            text: 'Si el monto no refleja los meses que trabajaste en el semestre en curso, conviene reclamarlo o consultarlo antes de firmar. Es de las partidas que más se olvida revisar, junto con la licencia no gozada y el salario vacacional.',
          },
        ],
        links: [
          {
            label: 'Aguinaldo con 3 meses, en negro o enfermo',
            to: '/guias/aguinaldo-casos-especiales-uruguay',
          },
        ],
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'Los criterios y plazos vigentes los publican el BPS y el Ministerio de Trabajo. Son la referencia ante cualquier diferencia con tu empleador.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si sospechás un error o un impago:** si el cálculo parece mal o no te pagaron un medio aguinaldo que corresponde, podés plantearlo en el Ministerio de Trabajo o con un asesor laboral.',
              '**Para estimar tu aguinaldo:** podés usar la calculadora de aguinaldo del sitio, según lo que ganaste en el semestre.',
            ],
          },
          {
            type: 'text',
            text: 'Esta guía explica el mecanismo general. No reemplaza el asesoramiento de un contador ni la consulta a fuentes oficiales para tu caso.',
          },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de aguinaldo', to: '/herramientas/calculadora-aguinaldo' },
      {
        label: 'Licencia y salario vacacional',
        to: '/guias/licencia-y-salario-vacacional-uruguay',
      },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 12.840, artículo 1 — todo patrono paga el sueldo anual complementario «dentro de los diez días anteriores al 24 de diciembre de cada año»; el artículo 2 lo define como «la doceava parte del total de sueldos o salarios abonados»',
        url: 'https://www.impo.com.uy/bases/leyes/12840-1960',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.525, artículo 1 — faculta al Poder Ejecutivo a que el aguinaldo se abone «en dos etapas: lo generado hasta el 31 de mayo dentro del mes de junio y el complemento antes del 24 de diciembre de cada año»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14525-1976',
        publisher: 'IMPO',
      },
      {
        label:
          'MTSS — «Sueldo Anual Complementario o Aguinaldo»: el criterio del Ministerio y el decreto de cada año',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/derecho-reglamentacion-laboral/derecho-laboral-uruguayo/sueldo-anual-complementario-aguinaldo',
        publisher: 'MTSS',
      },
    ],
  },
  {
    slug: 'licencia-y-salario-vacacional-uruguay',
    title: 'Licencia y salario vacacional: 20 días base',
    description:
      'Veinte días de licencia (Ley 12.590) y uno más cada cuatro años desde el quinto. El salario vacacional iguala el jornal líquido y se paga antes de empezar.',
    tag: 'LICENCIA',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Cuántos días de licencia te corresponden (la escala completa)',
        body: 'En la actividad privada te corresponden veinte días como mínimo de licencia paga por año, si computaste doce meses, veinticuatro quincenas o cincuenta y dos semanas de trabajo (Ley 12.590 arts. 1 y 4). Con más de cinco años en la misma empresa sumás días, sin tope.',
        blocks: [
          {
            type: 'table',
            caption: 'Días extra por antigüedad, según lo explica el MTSS',
            headers: [{ title: 'Años en la empresa' }, { title: 'Qué te corresponde' }],
            rows: [
              ['Quinto año', 'Generás el primer día extra'],
              ['Ocho años', 'Segundo día extra: 22 días en total'],
              ['Después', 'Uno más cada cuatro años trabajados'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Antigüedad:** con más de cinco años de servicios en la misma empresa, aunque haya cambiado de dueño, la ley da "un día complementario de licencia por cada cuatro años de antigüedad" (art. 2).',
              '**Cuándo se goza:** el día que generás un año se goza al siguiente.',
              '**Feriados:** dentro de la licencia no se computan los feriados (art. 1), salvo que un convenio colectivo aprobado habilite computarlos.',
              '**Sábados:** se cuentan, porque no son feriados. Lo aclara el MTSS, citando el Decreto 497/978.',
              '**Domingos:** el régimen general no dice nada. El MTSS los excluye expresamente sólo para el trabajador rural: no des por hecho que se descuentan.',
              '**Día de inicio:** la licencia no puede empezar en tu día de descanso semanal.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No se canjea por dinero',
            text: 'La licencia es un derecho irrenunciable: no se puede cambiar por plata para seguir trabajando, salvo situaciones especiales previstas por la normativa.',
          },
        ],
      },
      {
        heading: 'Cómo se genera la licencia',
        body: 'Se va generando a lo largo del año, en proporción al tiempo trabajado. Si entraste hace pocos meses, ya venís acumulando licencia aunque no llegues al total.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Un año completo:** genera todos los días.',
              '**Medio año:** genera aproximadamente la mitad.',
              '**Licencias especiales y otros períodos:** algunos pueden computar o no, según la normativa vigente.',
            ],
          },
          {
            type: 'text',
            text: 'Con esta misma proporción se calcula la licencia no gozada cuando alguien deja la empresa antes de tomarse todos sus días.',
          },
        ],
        links: [
          {
            label: 'Calculadora de licencia: tus días según la fecha de ingreso',
            to: '/herramientas/calculadora-licencia-y-salario-vacacional',
          },
        ],
      },
      {
        heading: 'Quién elige la fecha, hasta cuándo podés dejarla y si podés partirla en dos',
        body: 'La fecha la fija el empleador, no vos. Según el MTSS, la licencia debe gozarse dentro del año inmediato siguiente al que generó el derecho. Sólo se parte en dos si lo autoriza un convenio colectivo debidamente aprobado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cómo se fija la fecha:** el empleador se ajusta a las normas que dicte el Poder Ejecutivo según las características de cada rama de actividad.',
              '**Día de inicio:** según el MTSS, no puede ser un día de descanso semanal del trabajador.',
              '**Regla general:** la licencia se toma en un solo período continuado (art. 1).',
              '**Si se parte:** son dos períodos continuos, y el menor nunca puede bajar de diez días. No alcanza con arreglarlo con tu jefe.',
              '**Si tu empresa la fracciona:** preguntá qué convenio lo respalda.',
            ],
          },
          {
            type: 'text',
            text: 'Sobre el aviso, el artículo 5 dice: "todo patrono está obligado a comunicar al Instituto Nacional del Trabajo y Servicios Anexados, las fechas en que sus trabajadores gozarán de la licencia anual".',
          },
          {
            type: 'list',
            items: [
              '**También deben notificarte a vos:** la ley no escribe cómo, lo deja a la reglamentación, es decir, al decreto reglamentario.',
              '**Qué delega el artículo 5:** "todo lo relativo a la notificación a los trabajadores y la documentación que acredite el cumplimiento de la ley".',
              '**Decreto 648/990:** según el MTSS, la licencia anual ya no se comunica a la Inspección General del Trabajo y de la Seguridad Social.',
              '**Decreto 658/991:** según el MTSS, los listados anuales, con inicio y fin de cada trabajador y firmados por ellos, se incorporan al Libro Único de Trabajo.',
              '**Ese listado firmado:** en los hechos, es donde quedan documentadas tus fechas y se materializa la notificación.',
            ],
          },
        ],
      },
      {
        heading: 'Qué es el salario vacacional',
        body: 'Es una suma extra que se paga para el mejor goce de la licencia. Equivale, en términos generales, al cien por ciento del jornal líquido de los días de licencia.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Es aparte del sueldo:** durante la licencia cobrás tu jornal de licencia y, además, este complemento.',
              '**Se calcula sobre el líquido:** es el jornal ya descontados los aportes a la seguridad social, no el nominal. En eso se diferencia de otras partidas del recibo.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo se calcula y cuándo se paga',
        body: 'Se multiplica tu jornal líquido por los días de licencia que vas a tomar. Te lo tienen que pagar antes de que empieces la licencia, no después.',
        blocks: [
          {
            type: 'table',
            caption: 'Cálculo según cómo cobrás',
            headers: [{ title: 'Trabajador' }, { title: 'Cuenta' }],
            rows: [
              [
                'Mensual (forma sencilla de aproximarlo)',
                'Sueldo líquido ÷ treinta × días de licencia',
              ],
              ['Jornalero', 'Jornal líquido × días de licencia que correspondan'],
            ],
          },
          {
            type: 'text',
            text: 'Se paga en proporción a los días que efectivamente tomás. Si fraccionás la licencia, el complemento también se fracciona según los días de cada tramo.',
          },
        ],
        links: [
          {
            label: 'Calculadora de salario vacacional con tu sueldo',
            to: '/herramientas/calculadora-licencia-y-salario-vacacional',
          },
        ],
      },
      {
        heading: 'Licencia y salario vacacional al irte de la empresa',
        body: 'No perdés los días sin tomar: la empresa debe pagarte en la liquidación final la licencia no gozada y el salario vacacional proporcional. Vale tanto en renuncia como en despido.',
        blocks: [
          {
            type: 'text',
            text: 'Es una de las partidas donde más conviene revisar los números. Depende de cuánto trabajaste en el año en curso y de los días que quedaron pendientes.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá antes de cerrar',
            text: 'Si el cálculo no contempla la licencia que generaste desde el último período, o su salario vacacional, es razonable pedir el detalle antes de dar por cerrada la liquidación.',
          },
        ],
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'En el Ministerio de Trabajo y Seguridad Social, que publica los criterios oficiales y es la referencia ante diferencias con tu empleador. Esta guía es información general y no sustituye una consulta profesional para tu caso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dudas sobre la liquidación:** por la licencia o el salario vacacional, consultá en el Ministerio o con un asesor laboral.',
              '**Para chequear días y montos:** te ayudan un contador o el propio recibo detallado.',
              '**Convenios colectivos:** puede haber matices en el cómputo de ciertos períodos y en las particularidades de cada sector.',
              '**Piso legal:** los días de la Ley 12.590 son un mínimo. Un convenio puede mejorarlo, nunca empeorarlo.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Cómo se calcula el aguinaldo', to: '/guias/como-se-calcula-el-aguinaldo-uruguay' },
      { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 12.590 art. 1 — licencia anual remunerada de veinte días como mínimo, en un solo período, y el fraccionamiento por convenio colectivo en dos períodos continuos (el menor, no menos de diez días)',
        url: 'https://www.impo.com.uy/bases/leyes/12590-1958/1',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 12.590 art. 2 — "un día complementario de licencia por cada cuatro años de antigüedad" para quienes tengan más de cinco años en la misma empresa',
        url: 'https://www.impo.com.uy/bases/leyes/12590-1958/2',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 12.590 art. 4 — para tener derecho hay que haber computado 12 meses, 24 quincenas o 52 semanas de trabajo',
        url: 'https://www.impo.com.uy/bases/leyes/12590-1958/4',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 12.590 art. 5 — "Todo patrono está obligado a comunicar al Instituto Nacional del Trabajo y Servicios Anexados, las fechas en que sus trabajadores gozarán de la licencia anual"; el mismo artículo remite a la reglamentación "todo lo relativo a la notificación a los trabajadores y la documentación que acredite el cumplimiento de la ley"',
        url: 'https://www.impo.com.uy/bases/leyes/12590-1958/5',
        publisher: 'IMPO',
      },
      {
        label:
          'MTSS, Régimen de licencia — la escala por antigüedad con el ejemplo (5 años, primer día; 8 años, segundo; 22 días en total), "debe gozarse dentro del año inmediato siguiente", que no puede empezar en un día de descanso semanal, que "los días sábados deben ser computados por no ser feriados (Dec. 497/78)", que los domingos se excluyen sólo en el régimen del trabajador rural, y que por los Decretos 648/990 y 658/991 la licencia ya no se comunica a la Inspección General del Trabajo sino que se vuelca en listados dentro del Libro Único',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/regimen-licencia',
        publisher: 'MTSS',
      },
    ],
  },
  {
    slug: 'despido-y-liquidacion-uruguay',
    title: 'Despido y liquidación: un mes por año',
    description:
      'Un mes de sueldo por año o fracción, con tope de seis mensualidades, y el jornalero por su propio régimen en jornales. Qué entra en esa base de cálculo.',
    tag: 'DESPIDO',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'La indemnización por despido',
        body: 'Si te despiden sin una causa grave, tenés derecho a una indemnización. Si sos mensual, la regla general es un mes de sueldo por cada año trabajado o fracción, con un tope de seis mensualidades por más años que lleves en la empresa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Fracción de año:** por chica que sea, suele generar derecho a una mensualidad completa, aunque no llegues a completar otro año entero.',
              '**Si sos jornalero:** no rige ese tope: va el régimen en jornales, según los días trabajados, con un máximo propio. Los números están en la sección siguiente y no son los del mensual.',
              '**Mínimo del jornalero:** hay una cantidad de jornadas por debajo de la cual no nace el derecho.',
              '**Qué compensa:** la pérdida del empleo. Las partidas que se te adeudan por el trabajo ya realizado son aparte y se pagan igual.',
            ],
          },
        ],
      },
      {
        heading: 'Qué entra en el "mes de sueldo" que se usa de base',
        body: 'El "mes de sueldo" no es tu salario base a secas: es la remuneración total de un mes de trabajo. Entra todo lo que tenga naturaleza salarial y sea normal, habitual y permanente, cualquiera sea su forma de pago.',
        blocks: [
          {
            type: 'text',
            text: 'La ley habla de remuneración total, y tanto el Ministerio de Trabajo como la jurisprudencia lo entienden en ese sentido amplio.',
          },
          {
            type: 'list',
            items: [
              '**Partidas variables habituales:** comisiones, horas extra, nocturnidad y quebranto de caja. Van por promedio, en general de los últimos doce meses, no por el mes pico.',
              '**Aguinaldo, licencia y salario vacacional:** suman su incidencia. No son un mes aparte: elevan el valor mensual de cálculo en el orden de un quinto.',
              '**Retribuciones en especie:** si son normales y permanentes y las costea la empresa, como un seguro de salud o mutualista, hay argumento fuerte para incluirlas por su naturaleza salarial.',
              '**Punto discutido de las partidas en especie:** depende de cada caso. La empresa puede oponer que es un beneficio asistencial exento de aportes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de firmar',
            text: 'Pedí la liquidación desglosada y, si dudás, hacela revisar.',
          },
        ],
      },
      {
        heading: 'Mensuales, jornaleros y el tope',
        body: 'Si cobrás por mes, la indemnización se mide en mensualidades. Si cobrás por día trabajado, se mide en jornales, con otros números, otro tope y un mínimo de jornales para tener derecho.',
        blocks: [
          {
            type: 'table',
            caption: 'Cómo cambia el cálculo',
            headers: [
              { title: 'Punto' },
              { title: 'Mensual' },
              { title: 'Jornalero (según el MTSS)' },
            ],
            rows: [
              ['Tope', 'Seis mensualidades', '«150 jornales como máximo»'],
              [
                'Con 240 jornadas en el año',
                'No aplica',
                '«25 jornales por año de trabajo, si en el año han completado 240 jornadas»',
              ],
              ['Sin completar las 240', 'No aplica', '«se calculan 2 jornales cada 25 trabajados»'],
              [
                'Piso para reclamar',
                'No aplica',
                '«si no ha llegado a trabajar 100 jornales, no nace el derecho a la indemnización»',
              ],
            ],
          },
          {
            type: 'text',
            text: 'En ambos casos la lógica es proteger al trabajador frente a la pérdida del empleo, con un límite para no volver el despido impagable.',
          },
          {
            type: 'text',
            text: 'Si tu forma de contratación no es clara, o combinás modalidades, revisá tus recibos: de ahí depende qué régimen te corresponde.',
          },
        ],
      },
      {
        heading: 'El preaviso',
        body: 'En el régimen común uruguayo, el empleador no está obligado por ley general a avisarte antes de despedirte, a diferencia de otros países. Puede comunicar la decisión, y la indemnización por despido cubre la situación.',
        blocks: [
          {
            type: 'text',
            text: 'Sí puede haber obligación de preaviso cuando lo establece alguno de estos:',
          },
          {
            type: 'list',
            items: [
              'Tu contrato individual.',
              'El laudo del Consejo de Salarios de tu sector.',
              'Un convenio colectivo. Mirá el de tu rama: algunos sectores fijan avisos o condiciones adicionales.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no respetaron el preaviso',
            text: 'Si tu caso está amparado por un convenio con preaviso y no se cumplió, eso puede dar lugar a un reclamo aparte de la indemnización común.',
          },
        ],
      },
      {
        heading: 'Qué incluye la liquidación final',
        body: 'Además de la indemnización, te deben todo lo ya generado y no cobrado. Esas partidas te corresponden siempre, incluso si renunciás, porque son fruto de trabajo ya hecho.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Días trabajados** del mes en curso.',
              '**Licencia no gozada.**',
              '**Salario vacacional** proporcional.',
              '**Aguinaldo** proporcional al tiempo trabajado desde el último medio aguinaldo.',
            ],
          },
          {
            type: 'text',
            text: 'La indemnización por despido, en su monto legal, está exenta de impuestos y aportes. Otras partidas de la liquidación pueden estar gravadas.',
          },
          {
            type: 'text',
            text: 'Pedí el detalle desglosado para verificar que estén todas y bien calculadas.',
          },
        ],
      },
      {
        heading: 'Despido con causa y casos especiales',
        body: 'Si hubo notoria mala conducta, el empleador puede sostener que no corresponde indemnización, pero debe poder probar esa causa grave: no alcanza con afirmarla. En casos de protección especial puede corresponder más que la común.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Trabajadora embarazada:** su despido puede dar lugar a una indemnización mayor.',
              '**Despido abusivo:** lo mismo puede pasar en los casos que la jurisprudencia considera abusivos.',
              '**Dónde se resuelve:** requiere un análisis jurídico fino y muchas veces se dirime ante la Justicia laboral.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Asesorate antes de firmar',
            text: 'Hacelo antes de dar conformidad con la liquidación si alegan una causa que considerás injusta o si sospechás un despido especial.',
          },
        ],
      },
      {
        heading: 'Despido indirecto: te vas vos y la empresa paga igual',
        body: 'Te vas vos porque la empresa te hace insoportable quedarte. Si lográs probar el incumplimiento grave del empleador, cobrás lo mismo que si te hubiera echado sin causa. Pero no está garantizado: no hay una ley general que lo regule y se decide sentencia a sentencia.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién corta:** el vínculo lo cortás vos, pero la ruptura se le imputa al empleador.',
              '**De dónde sale:** es construcción de doctrina y jurisprudencia, igual que el ius variandi.',
              '**Qué publica el MTSS:** no lo lista entre los temas de su Derecho Laboral Uruguayo.',
              '**Su ficha de despido de régimen común** tampoco lo menciona, aunque sí trae la indemnización, el tope y la notoria mala conducta.',
              '**«¿me corresponde?»** La respuesta honesta empieza por «depende de lo que puedas probar».',
              '**Dos normas sí lo escriben** para casos puntuales. Las vemos más abajo.',
            ],
          },
          { type: 'text', text: 'Los Tribunales de Apelaciones del Trabajo lo definen así:' },
          {
            type: 'text',
            text: '«En el despido indirecto el empleado se ve constreñido a rescindir el contrato de trabajo en virtud del comportamiento del empleador que ha hecho imposible la continuación de la relación de empleo, aclarando que la resolución ocurre por culpa del empleador, tal como si fuera él quien disolviese el contrato»',
          },
          {
            type: 'list',
            items: [
              '**Qué podés reclamar,** en el mismo párrafo: «el derecho del trabajo atribuye al empleado el derecho a reclamar la misma indemnización a la que tendría derecho si fuera despedido injustamente».',
              '**Dónde comprobarlo:** son fórmulas que se repiten en los fallos. Buscá «despido indirecto» en la Base de Jurisprudencia Nacional Pública (BJN) del Poder Judicial.',
              '**De qué tribunal son:** de los Tribunales de Apelaciones del Trabajo, no de la Suprema Corte, que en materia laboral sólo interviene por casación.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Por qué no damos número',
            text: 'La BJN no da un enlace permanente por sentencia: su dirección es la del buscador y hay que ingresar el término. Por eso no publicamos número de sentencia: preferimos que llegues al texto por ahí antes que darte uno que no podrías verificar acá.',
          },
        ],
      },
      {
        heading: 'Qué incumplimientos lo configuran (y cuáles no alcanzan)',
        body: 'Tiene que haber un incumplimiento grave del empleador que haga intolerable seguir. No hay que probar que la empresa quiso echarte. Este filtro voltea la mayoría de los reclamos.',
        blocks: [
          {
            type: 'text',
            text: 'Doctrina y jurisprudencia coinciden: «para que se pueda dar por configurada una situación de despido indirecto no es necesario demostrar una intencionalidad del empleador de forzar al trabajador a dejar su trabajo».',
          },
          {
            type: 'list',
            items: [
              '**Uno o varios hechos:** «puede derivar de un solo acto o consistir en varios actos u omisiones».',
              '**Gravedad:** tiene que ser «grave» o «de entidad» e «imposibilite» o «haga intolerable» la continuación de la relación laboral.',
              '**Daño e insoportabilidad:** «han de ser objetivamente valuables» y «no deben confundirse con estados síquicos».',
              '**Mal ambiente:** que te esté haciendo mal, por real que sea, no lo configura por sí solo. Se mide el incumplimiento del empleador.',
            ],
          },
          {
            type: 'text',
            text: '«no todo incumplimiento causa mecánicamente el aludido despido sino que debe tener cierta entidad y generar un perjuicio relevante, debe reservarse para las situaciones más graves en que un acto patronal torna imposible la continuación de la relación laboral».',
          },
          {
            type: 'text',
            text: 'En los fallos de los Tribunales de Apelaciones del Trabajo que se leen buscando «despido indirecto» en la BJN, aparece una y otra vez plata adeudada, sostenida y documentable:',
          },
          {
            type: 'list',
            items: [
              'No pago del salario de acuerdo al laudo vigente.',
              'Incumplimiento de una sentencia anterior que ya había condenado a pagar rubros como antigüedad y presentismo.',
              'Salarios adeudados al cese.',
              'Recibos que no estaban firmados por el trabajador.',
              'Falta de constancia de pago de la licencia y el salario vacacional del año anterior.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No es una lista cerrada',
            text: 'Es el tipo de incumplimiento que prospera. No damos número de sentencia porque la BJN no publica enlace permanente por fallo. Si tu caso se parece, buscalo ahí y lleváselo a un abogado laboralista.',
          },
        ],
      },
      {
        heading: '¿Hay que intimar antes? Y quién tiene que probar',
        body: 'Ninguna norma te exige mandar un telegrama antes de considerarte despedido, pero los tribunales piden que hayas intentado resolverlo antes si el incumplimiento no es grave y la situación no es insostenible. En el despido indirecto, quien tiene que probar sos vos.',
        blocks: [
          {
            type: 'text',
            text: 'La jurisprudencia laboral pide «una razonable proporcionalidad entre el incumplimiento y la reacción del trabajador». Si el incumplimiento no es de gravedad y la situación, apreciada objetivamente, no es insostenible:',
          },
          {
            type: 'text',
            text: '«el trabajador debe recurrir agotar los medios a su alcance para solucionar el diferendo con el empleador recurriendo a las vías del caso para aclarar la situación, antes de que pueda considerarse despedido»',
          },
          {
            type: 'list',
            items: [
              '**De dónde sale:** Tribunales de Apelaciones del Trabajo. Se lee buscando «despido indirecto» en la BJN, que no publica enlace permanente por sentencia.',
              '**En la práctica:** cuanto menos flagrante es el incumplimiento, más necesario es haber reclamado por escrito antes y haber guardado la respuesta.',
            ],
          },
          {
            type: 'table',
            caption: 'Quién tiene que probar',
            headers: [
              { title: 'Despido' },
              { title: 'Quién prueba' },
              { title: 'Qué dice la fuente' },
            ],
            rows: [
              [
                'Común, por notoria mala conducta (no se cobra indemnización)',
                'La empresa',
                'Ley 12.597, art. 10: «el empleador deberá probar los hechos constitutivos de la notoria mala conducta»',
              ],
              [
                'Indirecto',
                'El trabajador',
                'Tribunales: «es el trabajador quien debe probar los graves incumplimientos patronales que den lugar al instituto invocado»',
              ],
              [
                'Indirecto: regla general en que se apoyan',
                'Quien pretende algo',
                'Código General del Proceso, art. 139.1: «corresponde probar, a quien pretende algo, los hechos constitutivos de su pretensión»',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no lográs probarlo',
            text: 'Si te vas y después no lo probás, no cobrás indemnización: a los ojos del expediente, renunciaste.',
          },
          {
            type: 'list',
            items: [
              '**Antes de irte:** juntá recibos, telegramas, mensajes y testigos, y pedí la audiencia de conciliación en el MTSS.',
              '**Es obligatoria antes del juicio** (Ley 18.572, art. 3): «Antes de iniciarse juicio en materia laboral, deberá tentarse la conciliación previa».',
            ],
          },
          {
            type: 'text',
            text: 'Pedirla además frena el reloj (Ley 18.091, art. 3): «la sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación […] interrumpe la prescripción».',
          },
        ],
      },
      {
        heading: 'Qué se cobra, y los dos casos donde la ley sí lo escribió',
        body: 'Si el despido indirecto queda configurado, y el incumplimiento lo tenés que probar vos, cobrás la misma indemnización común que si te hubieran despedido, más la liquidación final ya generada. No hay un plus automático por ser indirecto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Mensual:** un mes de sueldo por año o fracción, con tope de seis mensualidades.',
              '**Jornalero:** el régimen en jornales.',
              '**Base de cálculo:** la misma base amplia que explicamos más arriba.',
            ],
          },
          {
            type: 'text',
            text: 'La ley uruguaya sí escribió la figura en dos casos. El primero es el acoso sexual (Ley 18.561). El art. 11 le da a la víctima el derecho a reclamar «una indemnización por daño moral mínima equivalente a seis mensualidades» y, como alternativa, la opción de:',
          },
          {
            type: 'text',
            text: '«considerarse indirectamente despedido/a, en cuyo caso el despido revestirá el carácter de abusivo y dará derecho a una indemnización especial tarifada de seis mensualidades, de acuerdo con la última remuneración del trabajador/a, la que será acumulable a la indemnización común»',
          },
          {
            type: 'list',
            items: [
              '**Protección (art. 12):** el trabajador afectado y quienes declararon como testigos no pueden ser despedidos ni sancionados.',
              '**Si igual los despiden:** el despido por represalia es abusivo y paga la misma indemnización especial, «con la salvaguarda de la notoria mala conducta».',
            ],
          },
          {
            type: 'text',
            text: 'Según el art. 12, «se presume —salvo prueba en contrario— que el despido o las sanciones obedecen a motivos de represalia cuando tengan lugar dentro del plazo de ciento ochenta días de interpuesta la denuncia de acoso en sede administrativa o judicial».',
          },
          {
            type: 'text',
            text: 'El segundo caso es el seguro de paro: Decreto-Ley 15.180, art. 9, en la redacción vigente que le dio la Ley 18.399.',
          },
          {
            type: 'list',
            items: [
              '**Suspensión total:** se considera producido el despido si al terminar el período máximo de la prestación no te reintegran.',
              '**Trabajo reducido:** si cobrás subsidio «por más de tres meses en situación de trabajo reducido para un empleador», podés «considerarse despedido y reclamar la indemnización a que tuviere derecho».',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Arreglos que no cortan el vínculo',
            text: 'No esperes que tengan el tratamiento fiscal del despido. La DGI recordó en la Consulta 6.481 que «por despido cabe entender la ruptura del vínculo laboral». Una partida pagada por una rebaja salarial, sin que el vínculo se rompa, queda gravada por IRPF.',
          },
        ],
      },
      {
        heading: 'Si el trabajo es en casa de familia: el trabajo doméstico va por su propia ley',
        body: 'El trabajo doméstico no se rige por las reglas de industria y comercio. Tiene su propia ley, la 18.065, reglamentada por el Decreto 224/007, con jornada, descansos y controles que tenés que conocer si contratás en tu casa.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Jornada:** limitada «en un máximo legal de ocho horas diarias, y de cuarenta y cuatro horas semanales» (ley, art. 2). Lo que pase de ahí son horas extra.',
              '**Extra en días hábiles:** «el 100% de recargo del valor hora común» (decreto, art. 7), igual que en el régimen general.',
              '**Extra en feriados o descanso semanal:** «del 150% de recargo del valor hora común» (decreto, art. 7), también igual que en el régimen general.',
              '**Edad mínima:** dieciocho años. El INAU puede autorizar desde los quince «cuando medien razones fundadas» (ley, art. 11).',
            ],
          },
          {
            type: 'table',
            caption: 'Descansos propios del sector',
            headers: [{ title: 'Descanso' }, { title: '«con retiro»' }, { title: '«sin retiro»' }],
            rows: [
              [
                'Intermedio (ley, art. 3)',
                'Media hora, paga como trabajo efectivo',
                'Mínimo de dos horas',
              ],
              [
                'Nocturno (ley, art. 5)',
                'No se prevé en ese artículo',
                '«descanso mínimo nocturno de nueve horas continuas», que el empleador no puede interrumpir',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Descanso semanal (ley, art. 4): «treinta y seis horas ininterrumpidas, que comprenderá todo el día domingo, pudiendo acordar las partes el día de la semana en que se gozará el descanso restante».',
          },
          {
            type: 'text',
            text: 'Cómo se arma (decreto, art. 9): «a partir del mediodía del día sábado y durante todo el día domingo, o en su defecto, a partir del día domingo y hasta el mediodía del lunes siguiente».',
          },
          {
            type: 'list',
            items: [
              '**Licencia anual:** 20 días continuos por año completo, o 1,67 días por mes cada 25 días trabajados, según publica el MTSS, igual que los puntos que siguen.',
              '**Aguinaldo:** en dos fracciones, junio y diciembre.',
              '**Sueldo mensual:** se paga «dentro de los primeros 5 días hábiles».',
              '**Sueldo quincenal:** «dentro de los 5 días hábiles al vencimiento de la quincena».',
              '**Sueldo semanal:** «al finalizar la respectiva semana».',
              '**Vestimenta y herramientas:** tenés que dar vestimenta adecuada y herramientas de trabajo sin costo.',
            ],
          },
          {
            type: 'text',
            text: 'Inspecciones en tu casa (ley, art. 13): el MTSS puede hacerlas sólo «cuando exista presunción de incumplimiento» y con orden de un Juzgado Letrado de Primera Instancia del Trabajo o del Interior. Debe presentarle testimonio de lo actuado dentro de las cuarenta y ocho horas.',
          },
        ],
      },
      {
        heading: 'Despido, registro y aportes de la trabajadora doméstica',
        body: 'La trabajadora doméstica tiene derecho a indemnización por despido recién desde los noventa días corridos de empezar. Si cobra por jornal, además tiene que haber llegado a trabajar 100 jornales, según el MTSS. Hay que registrarla a tiempo en el BPS, aportar y darle recibo.',
        blocks: [
          {
            type: 'text',
            text: 'Ley 18.065, art. 7: «las/os trabajadoras/es domésticas/os, tanto mensuales como jornaleros, tendrán derecho a indemnización por despido desde los noventa días corridos de iniciada la relación laboral, rigiéndose en lo demás por las normas generales sobre despido».',
          },
          {
            type: 'text',
            text: 'Ese plazo es la única diferencia grande con el régimen común. Después se calcula como explica esta guía más arriba, según cómo cobre:',
          },
          {
            type: 'table',
            caption: 'Qué régimen de despido le toca',
            headers: [
              { title: 'Punto' },
              { title: 'Cobra por mes' },
              { title: 'Cobra por jornal (según el MTSS)' },
            ],
            rows: [
              [
                'Cálculo',
                'Un mes de sueldo por año o fracción',
                '«25 jornales por año de trabajo, si en el año han completado 240 jornadas»; si no, «2 jornales cada 25 trabajados»',
              ],
              ['Tope', 'Seis mensualidades', '«150 jornales como máximo»'],
              [
                'Piso',
                'Sólo los noventa días corridos',
                'Los noventa días corridos y, además, según el MTSS: «si no ha llegado a trabajar 100 jornales, no nace el derecho a la indemnización»',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No mezcles los dos regímenes',
            text: 'En casa de familia es de lo más común trabajar dos o tres días por semana por jornal. Aplicarle a una jornalera el tope del mensual es liquidar mal, y el error puede caer para cualquiera de los dos lados.',
          },
          {
            type: 'text',
            text: 'Embarazo y reintegro: si la despiden en estado de gravidez, o después y hasta que hayan transcurrido por lo menos ciento ochenta días desde su reintegro efectivo de la licencia, tiene derecho a la indemnización especial del art. 17 de la Ley 11.577 (Ley 18.065, art. 8).',
          },
          { type: 'text', text: 'Registro en el BPS, en fecha para evitar multas:' },
          {
            type: 'list',
            items: [
              '**Inscripción del empleador:** «debe tener un registro en BPS como titular de Servicio Doméstico». Si no lo tiene, «ambas inscripciones se realizan en forma simultánea».',
              '**Plazo:** «desde 10 días antes y hasta la fecha de ingreso del trabajador». El MTSS lo resume como «antes de su ingreso o el mismo día».',
              '**Multas:** el BPS avisa que «por la realización fuera de plazo de cada uno de los trámites, se generan multas de 1 UR».',
              '**Qué trámites multa:** la inscripción tardía del empleador y el alta tardía del trabajador.',
              '**Seguro:** desde el alta corre la cobertura de Accidentes del Trabajo y Enfermedades Profesionales del Banco de Seguros del Estado.',
            ],
          },
          { type: 'text', text: 'Aportes y recibo de sueldo:' },
          {
            type: 'list',
            items: [
              '**Aportes:** se calculan «sobre la remuneración nominal real del trabajador, no pudiendo ser inferior a los mínimos establecidos por el laudo del grupo 21 Trabajo Doméstico».',
              '**Qué incluye esa remuneración:** «el sueldo, jornal, horas extras, antigüedad, presentismo, nocturnidad, etc.».',
              '**Recibo de sueldo:** es obligatorio (ley, art. 12). El Decreto 224/007 lo remite a los artículos 38 y siguientes del Decreto 108/007.',
            ],
          },
        ],
      },
      {
        heading: 'Cuánto es el mínimo de la doméstica: dónde mirarlo, y por qué no lo publicamos',
        body: 'El valor vigente se mira en el BPS o en el MTSS el día que liquidás. No lo publicamos porque el laudo se renegocia por rondas y se ajusta más de una vez al año: cualquier número caduca.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No es el Salario Mínimo Nacional:** la Ley 18.065, art. 6, incorporó al sector «en el sistema de fijación de salarios y categorías dispuesto por la Ley Nº 10.449».',
              '**Quién lo fija:** ese sistema es el de los Consejos de Salarios. Según el BPS, los beneficios salariales «son establecidos mediante negociación colectiva del Grupo 21 del Consejo de Salarios».',
            ],
          },
          {
            type: 'text',
            text: 'El mínimo dejó de ser uno solo. El BPS publicó que «a partir del 1.° de julio de 2026 entrarán en vigencia tres categorías laborales para el sector doméstico: cuidados, general y cocina». Cada una tiene su propio mínimo.',
          },
          {
            type: 'text',
            text: 'Las categorías «se determinan según las tareas principales que desarrollan los trabajadores domésticos».',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá la categoría asignada',
            text: 'El BPS asignó por defecto «la categoría general a todos los trabajadores activos». Si corresponde otra, sos vos como empleador quien «deberá modificarla» desde el servicio de trabajo doméstico para inscribir trabajadores y modificar datos.',
          },
        ],
      },
      {
        heading: 'Dónde reclamar y una aclaración',
        body: 'Para consultas y conciliación, la vía es el Ministerio de Trabajo y Seguridad Social. Un abogado laboralista puede evaluar si la liquidación que te ofrecen es correcta o si tenés derecho a reclamar más.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'No firmes conforme apurado',
            text: 'Una vez cobrada y firmada la liquidación, reabrir el reclamo es más difícil. Ante la duda, pedí el detalle por escrito y hacelo revisar antes.',
          },
          {
            type: 'text',
            text: 'Esta guía es información general y no constituye asesoramiento legal para tu caso. Los montos, topes y plazos de pago están fijados por la normativa laboral vigente y pueden variar según tu sector y convenio.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'El aguinaldo en la liquidación: casos especiales',
        to: '/guias/aguinaldo-casos-especiales-uruguay',
      },
      {
        label: 'Licencia y salario vacacional',
        to: '/guias/licencia-y-salario-vacacional-uruguay',
      },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Cómo se calcula el aguinaldo', to: '/guias/como-se-calcula-el-aguinaldo-uruguay' },
      { label: 'Horas extra en Uruguay', to: '/guias/horas-extra-en-uruguay' },
      {
        label: 'Llegar tarde, tolerancia y sanciones',
        to: '/guias/llegar-tarde-tolerancia-y-sanciones-uruguay',
      },
    ],
    faqs: [
      {
        q: '¿La indemnización por despido se calcula solo sobre el salario base?',
        a: 'No. La base no es el salario base o nominal a secas, sino la "remuneración total correspondiente a un mes de trabajo". Integra todas las partidas de naturaleza salarial que sean normales, habituales y permanentes, cualquiera sea la forma en que se liquiden o se paguen. Es un criterio firme del Ministerio de Trabajo y de la jurisprudencia laboral.',
      },
      {
        q: '¿Las comisiones y horas extra entran en la base del despido?',
        a: 'Sí, si son habituales, pero se computan por promedio —el criterio general es el promedio de los últimos 12 meses—, no por el mes más alto ni por un mes aislado. Lo que se excluye es lo ocasional o extraordinario. Lo mismo aplica a nocturnidad, quebranto de caja y otras partidas variables habituales.',
      },
      {
        q: '¿El seguro de salud o mutualista que paga la empresa integra la base indemnizatoria?',
        a:
          'Es un punto contestado y casuístico: hay un argumento fuerte a favor, pero no es automático.\n' +
          '- A favor: una retribución en especie normal y permanente costeada por la empresa tiene naturaleza salarial, y eso apoya que integre la base.\n' +
          '- Por qué no es automático: no hay jurisprudencia firme que lo resuelva puntualmente.\n' +
          '- Qué puede oponer la empresa: que es una prestación asistencial expresamente exenta de aportes.\n' +
          '- De qué depende: de la prueba de la habitualidad, del recibo y del contrato, y del criterio del juez.\n' +
          'Si te lo dejaron afuera, es razonable plantearlo, pero conviene asesorarte antes.',
      },
      {
        q: 'En el recibo, el seguro figura como ingreso y después se descuenta. ¿Qué significa eso?',
        a:
          'Es la mecánica típica del salario en especie: se imputa como remuneración en el nominal y luego se neutraliza porque no te lo pagan en efectivo, sino que la empresa se lo abona directo al prestador.\n' +
          'Ese patrón es un indicio de que lo tratan como retribución, lo que refuerza el argumento de incluirlo en la base.\n' +
          'Pero por sí solo no lo prueba de forma definitiva: es compatible tanto con un salario en especie gravado como con la documentación de una prestación exenta.',
      },
      {
        q: '¿Si una partida no aporta a BPS, entonces no integra la indemnización?',
        a: 'No necesariamente. "Materia gravada" (aporte a BPS) y "salario a efectos indemnizatorios" son conceptos distintos. El que decide para la base es la naturaleza salarial, no si aporta. De hecho hay partidas exentas de aportes —como los tickets de alimentación— que igual computan para la indemnización. Que una partida no aporte a BPS es solo un indicio, no la regla.',
      },
      {
        q: '¿El aguinaldo y el salario vacacional integran la base del despido?',
        a:
          'No se suman como un mes extra aparte, pero sí integran la base a través de su incidencia o alícuota, que eleva el valor mensual de cómputo.\n' +
          'El aguinaldo incide alrededor de 1/12 (~8,33%). Con las incidencias de licencia y salario vacacional, suman en conjunto cerca del 19-20%.\n' +
          'No todo se discute igual:\n' +
          '- Aguinaldo: es indiscutido.\n' +
          '- Salario vacacional: es un punto contestado. Una tesis minoritaria le niega naturaleza salarial y lo excluiría, aunque la posición mayoritaria lo incluye.',
      },
      {
        q: 'Me voy yo, harto de la situación. ¿Puedo cobrar la indemnización igual?',
        a:
          'Puede corresponderte, y la figura se llama despido indirecto: el vínculo lo cortás vos, pero la ruptura se le imputa al empleador y se cobra la misma indemnización que un despido injustificado.\n' +
          'No está en ninguna ley general: el MTSS no lo lista entre sus temas de derecho laboral ni lo menciona en su ficha de despido de régimen común. Así que lo construyen los tribunales del trabajo caso por caso.\n' +
          'Lo que exigen los tribunales:\n' +
          '- Un incumplimiento del empleador «grave» o «de entidad».\n' +
          '- Que «imposibilite» o «haga intolerable» la continuación de la relación.\n' +
          '- Que lo pruebes vos.',
      },
      {
        q: '¿Tengo que intimar a la empresa antes de considerarme despedido?',
        a:
          'Ninguna norma lo exige. Pero cuanto menos flagrante es el incumplimiento, más te conviene haber reclamado por escrito primero y guardar la respuesta.\n' +
          'La jurisprudencia laboral pide «una razonable proporcionalidad entre el incumplimiento y la reacción del trabajador».\n' +
          'Cuando el incumplimiento no es grave y la situación no es objetivamente insostenible, sostiene que el trabajador debe «agotar los medios a su alcance para solucionar el diferendo con el empleador» antes de darse por despedido.',
      },
      {
        q: 'En el despido indirecto, ¿quién tiene que probar?',
        a:
          'Vos, y es al revés que en el despido común. Si te vas y no lográs probarlo, no cobrás: para el expediente renunciaste.\n' +
          '- Si te despiden alegando notoria mala conducta: la Ley 12.597 art. 10 pone la prueba del lado de la empresa: «el empleador deberá probar los hechos constitutivos de la notoria mala conducta».\n' +
          '- En el indirecto: el que afirma sos vos, y los tribunales lo dicen así: «es el trabajador quien debe probar los graves incumplimientos patronales que den lugar al instituto invocado».\n' +
          'Esto último es por la regla general del art. 139.1 del Código General del Proceso.',
      },
      {
        q: '¿El despido indirecto se cobra más caro que el común?',
        a:
          'Por regla, no: es la misma indemnización que un despido injustificado, calculada con el régimen que te corresponda.\n' +
          '- Si sos mensual: tope de seis mensualidades.\n' +
          '- Si cobrás por jornal: el régimen en jornales, con 25 jornales por año si completaste 240 jornadas, 150 de tope y nada por debajo de 100 jornales.\n' +
          'Hay dos casos donde la ley agrega algo:\n' +
          '- Acoso sexual: la Ley 18.561 art. 11 da una «indemnización especial tarifada de seis mensualidades» que «será acumulable a la indemnización común».\n' +
          '- Subsidio en régimen de trabajo reducido: el Decreto-Ley 15.180 art. 9 habilita a considerarse despedido a quien lleva más de tres meses así.\n' +
          'En el caso de acoso sexual, el art. 12 de la misma Ley 18.561 presume represalia, salvo prueba en contrario, si el despido o la sanción caen dentro de los 180 días de la denuncia.\n' +
          'En todos los casos, el incumplimiento lo tenés que probar vos.',
      },
      {
        q: 'Tengo una empleada doméstica: ¿desde cuándo le corresponde despido?',
        a:
          'Desde los noventa días corridos de iniciada la relación laboral. Lo dice la Ley 18.065 art. 7 para mensuales y jornaleros, «rigiéndose en lo demás por las normas generales sobre despido».\n' +
          'Pero esas normas generales son dos regímenes distintos, así que el número depende de cómo cobra:\n' +
          '- Si es mensual: un mes de sueldo por año o fracción, con tope de seis mensualidades.\n' +
          '- Si cobra por jornal: el régimen en jornales que publica el MTSS, o sea 25 jornales por año si en el año completó 240 jornadas (2 jornales cada 25 trabajados si no las completó).\n' +
          '- Tope y mínimo por jornal: 150 jornales de tope y ninguna indemnización si no llegó a trabajar 100 jornales.\n' +
          'Aparte, si el despido ocurre estando embarazada, o hasta 180 días después de su reintegro de la licencia, corresponde la indemnización especial del art. 17 de la Ley 11.577.',
      },
      {
        q: '¿Cuál es el sueldo mínimo de una empleada doméstica?',
        a:
          'No lo publicamos porque caduca: lo fija el laudo del Grupo 21 del Consejo de Salarios, que se renegocia por rondas. Mirá el valor vigente en el BPS o el MTSS antes de liquidar.\n' +
          '- Ley 18.065 art. 6: incorporó al sector al sistema de la Ley 10.449 (Consejos de Salarios).\n' +
          '- Aportes: el BPS aclara que se hacen sobre la remuneración real, «no pudiendo ser inferior a los mínimos establecidos por el laudo del grupo 21 Trabajo Doméstico».\n' +
          '- Categorías: desde el 1.º de julio de 2026 hay tres (cuidados, general y cocina), cada una con su mínimo.',
      },
      {
        q: '¿Cuándo tengo que inscribir en el BPS a quien trabaja en mi casa?',
        a:
          'Antes de que empiece. El BPS admite el trámite «desde 10 días antes y hasta la fecha de ingreso del trabajador» y el MTSS lo resume como «antes de su ingreso o el mismo día».\n' +
          '- Si no estás registrado como titular de Servicio Doméstico: las dos inscripciones se hacen juntas.\n' +
          '- Si lo hacés tarde: «se generan multas de 1 UR» por la inscripción tardía del empleador y otra por el alta tardía del trabajador.\n' +
          '- Desde el alta: corre la cobertura del Banco de Seguros del Estado por accidentes de trabajo.',
      },
    ],
    sources: [
      {
        label:
          'MTSS, Despido (régimen común) — SON DOS REGÍMENES: la indemnización del mensual es «la remuneración total correspondiente a un mes de sueldo por cada año o fracción de actividad, con un límite de seis mensualidades como máximo»; la del jornalero son «25 jornales por año de trabajo, si en el año han completado 240 jornadas», o «2 jornales cada 25 trabajados» si no las completó, con «150 jornales como máximo» y con un piso: «si no ha llegado a trabajar 100 jornales, no nace el derecho a la indemnización». Ninguno de los dos cobra si el despido fue por notoria mala conducta. La ficha NO menciona el despido indirecto',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/despido-regimen-comun',
        publisher: 'MTSS',
      },
      {
        label:
          'MTSS, Derecho Laboral Uruguayo — el índice de temas del ministerio (despidos, licencia, horas extra, seguro de paro, trabajo doméstico…): el despido indirecto no figura entre ellos',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/derecho-laboral-uruguayo',
        publisher: 'MTSS',
      },
      {
        label:
          'Base de Jurisprudencia Nacional Pública — ES EL BUSCADOR, no una sentencia: hay que entrar y escribir «despido indirecto» en «Texto a buscar» para que aparezcan los fallos de los Tribunales de Apelaciones del Trabajo de donde sale lo que publicamos acá (definición, misma indemnización que el despido injusto, no se exige intencionalidad, el incumplimiento debe ser «grave» o «de entidad», daño e insoportabilidad «objetivamente valuables», agotar los medios antes de darse por despedido, carga de la prueba por el art. 139 del CGP). La BJN no da URL permanente por sentencia, y por eso esta guía no publica número de sentencia',
        url: 'https://bjn.poderjudicial.gub.uy/BJNPUBLICA/busquedaSimple.seam',
        publisher: 'Poder Judicial',
      },
      {
        label:
          'Ley 18.572 art. 3 (texto vigente, con la modificación de la Ley 18.847) — «Antes de iniciarse juicio en materia laboral, deberá tentarse la conciliación previa»: es el paso previo obligatorio',
        url: 'https://www.impo.com.uy/bases/leyes/18572-2009/3',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.091 art. 3 — «La sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación […] interrumpe la prescripción». El artículo remite al art. 10 del Decreto-Ley 14.188, que es el que la Ley 18.572 sustituyó: cambió el régimen de la conciliación previa, no el efecto interruptivo',
        url: 'https://www.impo.com.uy/bases/leyes/18091-2007/3',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 12.597 art. 10 — «Todo trabajador que fuera despedido por notoria mala conducta, no tendrá derecho a indemnización por despido. El empleador deberá probar los hechos constitutivos de la notoria mala conducta»',
        url: 'https://www.impo.com.uy/bases/leyes/12597-1958/10',
        publisher: 'IMPO',
      },
      {
        label:
          'Código General del Proceso art. 139.1 — «Corresponde probar, a quien pretende algo, los hechos constitutivos de su pretensión»',
        url: 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988/139',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.561 art. 11 — la víctima de acoso sexual puede «considerarse indirectamente despedido/a, en cuyo caso el despido revestirá el carácter de abusivo y dará derecho a una indemnización especial tarifada de seis mensualidades […] acumulable a la indemnización común»',
        url: 'https://www.impo.com.uy/bases/leyes/18561-2009/11',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.561 art. 12 — se presume, salvo prueba en contrario, que el despido o las sanciones son represalia «cuando tengan lugar dentro del plazo de ciento ochenta días de interpuesta la denuncia de acoso en sede administrativa o judicial»',
        url: 'https://www.impo.com.uy/bases/leyes/18561-2009/12',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 15.180 art. 9 (texto vigente, redacción dada por la Ley 18.399) — quien percibe el subsidio «por más de tres meses en situación de trabajo reducido para un empleador, podrá optar por considerarse despedido y reclamar la indemnización a que tuviere derecho»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/15180-1981/9',
        publisher: 'IMPO',
      },
      {
        label:
          'DGI, Consulta 6.481 — «por despido cabe entender la ruptura del vínculo laboral»: una partida por rebaja salarial sin ruptura del vínculo no es indemnización por despido y queda gravada por IRPF',
        url: 'https://www.impo.com.uy/bases/consultas-tributarias/6481-2022',
        publisher: 'DGI',
      },
      {
        label:
          'Ley 18.065 art. 7 — «Las/os trabajadoras/es domésticas/os, tanto mensuales como jornaleros, tendrán derecho a indemnización por despido desde los noventa días corridos de iniciada la relación laboral, rigiéndose en lo demás por las normas generales sobre despido»',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/7',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 2 — jornada del trabajo doméstico: «un máximo legal de ocho horas diarias, y de cuarenta y cuatro horas semanales»',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/2',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 3 — descanso intermedio: media hora paga como trabajo efectivo «con retiro», mínimo de dos horas «sin retiro»',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/3',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 4 — descanso semanal de «treinta y seis horas ininterrumpidas, que comprenderá todo el día domingo»',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/4',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 5 — quien trabaja «sin retiro» tiene «un descanso mínimo nocturno de nueve horas continuas»',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/5',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 6 — incorpora al servicio doméstico «en el sistema de fijación de salarios y categorías dispuesto por la Ley Nº 10.449» (Consejos de Salarios)',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/6',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 8 — indemnización especial del art. 17 de la Ley 11.577 para la trabajadora despedida en estado de gravidez y hasta 180 días desde su reintegro',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/8',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 11 — edad mínima de dieciocho años, con autorización del INAU desde los quince «cuando medien razones fundadas»',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/11',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.065 art. 12 — obligación de extender recibo de sueldo al personal doméstico',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/12',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.065 art. 13 — las inspecciones domiciliarias requieren «orden judicial expedida con conocimiento de causa por Juzgado Letrado de Primera Instancia del Trabajo o Juzgado Letrado de Primera Instancia del Interior», con testimonio al juzgado dentro de las cuarenta y ocho horas',
        url: 'https://www.impo.com.uy/bases/leyes/18065-2006/13',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 224/007 — reglamenta la Ley 18.065: horas extra con 100% de recargo en días hábiles y 150% en feriados o descanso semanal (art. 7), cómo se arma el descanso semanal (art. 9) y el recibo de haberes por los arts. 38 y siguientes del Decreto 108/007 (art. 12)',
        url: 'https://www.impo.com.uy/bases/decretos/224-2007',
        publisher: 'IMPO',
      },
      {
        label:
          'MTSS, Trabajo doméstico — licencia anual de 20 días continuos por año completo (o 1,67 días por mes cada 25 días trabajados), aguinaldo en dos fracciones (junio y diciembre), pago del mensual «dentro de los primeros 5 días hábiles» —el quincenal, «dentro de los 5 días hábiles al vencimiento de la quincena»; el semanal, «al finalizar la respectiva semana»—, vestimenta y herramientas de trabajo sin costo, e inscripción en BPS «antes de su ingreso o el mismo día»',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/trabajo-domestico',
        publisher: 'MTSS',
      },
      {
        label:
          'BPS, Ingreso de trabajador doméstico — la inscripción del empleador y el alta «se deben realizar desde 10 días antes y hasta la fecha de ingreso del trabajador»; fuera de plazo «se generan multas de 1 UR» por cada trámite; desde el alta corre la cobertura del Banco de Seguros del Estado',
        url: 'https://www.bps.gub.uy/10805/ingreso-de-trabajador-domestico.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS, Guía de aportación — «Los aportes se realizan sobre la remuneración nominal real del trabajador, no pudiendo ser inferior a los mínimos establecidos por el laudo del grupo 21 Trabajo Doméstico»',
        url: 'https://www.bps.gub.uy/10809/guia-de-aportacion.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS, Remuneraciones — los beneficios salariales del sector «son establecidos mediante negociación colectiva del Grupo 21 del Consejo de Salarios»',
        url: 'https://www.bps.gub.uy/4789/remuneraciones.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS, Nuevas categorías laborales para trabajo doméstico — «a partir del 1.° de julio de 2026 entrarán en vigencia tres categorías laborales para el sector doméstico: cuidados, general y cocina»; BPS asigna por defecto la general y el empleador «deberá modificarla» si corresponde otra',
        url: 'https://www.bps.gub.uy/24308/nuevas-categorias-laborales-para-trabajo-domestico.html',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'como-funciona-el-irpf-uruguay',
    title: 'El IRPF no grava todo a la tasa máxima',
    description:
      'Cómo funciona el IRPF en Uruguay: impuesto progresivo por franjas, mínimo no imponible, deducciones por hijos y alquiler, y el ajuste anual con devolución.',
    tag: 'IRPF',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Un impuesto progresivo por franjas',
        body: 'En el trabajo, el IRPF se paga por franjas: cada tramo de tu ingreso tiene su propia tasa, que va subiendo. Nunca pagás la tasa más alta sobre todo el sueldo, sólo sobre la parte que supera el límite del tramo anterior.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A quién grava:** los ingresos de las personas físicas.',
              '**Primera franja:** no paga.',
              '**Si subís de franja:** se encarece sólo la porción nueva del ingreso.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si estás justo en el borde',
            text: 'Simulá tu caso. Las deducciones tienen su propia escala y un factor que baja al cruzar cierto nivel de ingreso. En algunos umbrales puntuales, ganar un poco más puede mover el resultado más de lo esperado.',
          },
        ],
      },
      {
        heading: 'El mínimo no imponible',
        body: 'Por debajo de cierto ingreso mensual no pagás IRPF. En términos redondos, la retención empieza a aparecer recién por encima del entorno de siete BPC por mes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué es la BPC:** la Base de Prestaciones y Contribuciones, la unidad en que se expresa el mínimo no imponible.',
              '**Monto en pesos:** cambia todos los años, porque la BPC se actualiza cada año. Mirá el valor vigente en la DGI.',
              '**Si estás debajo del piso:** no se te retiene IRPF en el recibo, pero no quedás eximido de otras obligaciones.',
            ],
          },
        ],
      },
      {
        heading: 'Las deducciones',
        body: 'Las deducciones bajan el IRPF, pero no se restan peso a peso: se suman ciertos conceptos, a ese total se le aplica una escala propia y el resultado se descuenta del impuesto calculado sobre tus ingresos.',
        blocks: [
          { type: 'text', text: 'Entre los conceptos deducibles están:' },
          {
            type: 'list',
            items: [
              '**Aportes personales:** al BPS y al FONASA.',
              '**Hijos o menores a cargo:** un monto fijo por cada uno, mayor en caso de discapacidad.',
              '**AFAP y cajas profesionales:** también pueden computar ciertos aportes.',
            ],
          },
          {
            type: 'text',
            text: 'Aparte de eso, si sos inquilino podés computar un crédito por parte del alquiler de tu vivienda permanente, siempre que identifiques al arrendador ante la DGI.',
          },
          {
            type: 'text',
            text: 'Declarar bien las deducciones a las que tenés derecho puede bajar sensiblemente lo que pagás o generar una devolución.',
          },
        ],
      },
      {
        heading: 'Retención mensual y ajuste anual',
        body: 'Lo que te retienen cada mes es un anticipo estimado según el sueldo de ese mes. El IRPF es en el fondo anual: al terminar el año se compara lo retenido con lo que correspondía por tu ingreso y deducciones de todo el año.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué puede salir del ajuste anual',
            headers: [{ title: 'Si te retuvieron' }, { title: 'Resultado' }],
            rows: [
              ['De más', 'Devolución'],
              ['De menos', 'Complemento a pagar'],
            ],
          },
          {
            type: 'text',
            text: 'Suelen generar diferencias situaciones como cambiar de trabajo, tener más de un empleo o variar mucho tus ingresos.',
          },
        ],
      },
      {
        heading: 'La declaración jurada y la devolución',
        body: 'Con un solo empleo, presentar la declaración jurada suele convenir para recuperar plata por deducciones sin cargar. Con dos trabajos, o trabajo dependiente más honorarios, deja de ser opcional en la práctica.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cuándo:** la liquidación anual del IRPF se hace cada año, en las fechas que fija la DGI.',
              '**Con un solo empleo:** muchos quedan bien liquidados por el sistema, pero aun así suele convenir presentarla si hay deducciones que no se cargaron mes a mes, como hijos o alquiler.',
              '**Con más de un ingreso de esos:** cada empleador retuvo sin ver el ingreso total.',
              '**Devolución:** cuando corresponde, la deposita la DGI.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisala con tiempo',
            text: 'Así evitás perder devoluciones o encontrarte por sorpresa con un complemento.',
          },
        ],
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'La referencia siempre es la DGI, que publica las escalas vigentes y los instructivos de la declaración. Esta guía explica el mecanismo del IRPF; no es asesoramiento tributario para tu situación concreta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué cambia cada año:** las franjas, las tasas, el mínimo no imponible y los topes de deducción, que se expresan en BPC.',
              '**Cuándo ver a un contador:** si tenés varias fuentes de ingreso, deducciones complejas o dudas sobre la devolución. Puede optimizar tu liquidación y evitar errores.',
              '**Para estimar tu IRPF:** usá la calculadora de IRPF del sitio, según tu sueldo y tus deducciones, como orientación antes de la declaración.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de IRPF', to: '/herramientas/calculadora-irpf' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Trabajar para el exterior', to: '/guias/trabajar-para-el-exterior-desde-uruguay' },
    ],
  },
  {
    slug: 'trabajar-para-el-exterior-desde-uruguay',
    title: 'Trabajar para el exterior: facturás sin IVA',
    description:
      'Facturar al exterior sale sin IVA porque la operación no está gravada: no es una «tasa cero», que en Uruguay no existe. Unipersonal, Literal E, IRAE y BPS.',
    tag: 'EXTERIOR',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Formalizarte: por qué necesitás una empresa',
        body: 'Para facturarles a clientes de afuera tenés que estar formalizado ante la DGI y el BPS. La vía más común para un freelance es abrir una empresa unipersonal, donde vos sos el titular.',
        blocks: [
          {
            type: 'text',
            text: 'Es un trámite relativamente accesible y te habilita a emitir facturas, incluidas las de exportación de servicios, que son las que vas a usar con el exterior.',
          },
          {
            type: 'text',
            text: 'Cobrar a una cuenta personal sin factura funciona hasta que pasa algo de esto:',
          },
          {
            type: 'list',
            items: [
              'El cliente pide comprobante.',
              'El banco pregunta por el origen de los fondos.',
              'Querés acceder a crédito o a cobertura de salud propia.',
            ],
          },
          {
            type: 'text',
            text: 'Formalizarte también te da historia laboral y aportes jubilatorios.',
          },
        ],
      },
      {
        heading:
          'Por qué el banco te complica recibir la plata (y no, no hace falta abrir cuenta afuera)',
        body: 'Ninguna ley uruguaya te prohíbe cobrar del exterior ni te obliga a abrir cuenta afuera. El banco te complica porque tiene que justificar de dónde viene la plata. Abajo, las dos salidas reales.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué los obliga:** la Circular N.º 2.311 del BCU (23/11/2018, Recopilación de Normas de Prevención de Lavado de Activos, consultable en bcu.gub.uy).',
              '**Qué deben documentar:** la procedencia de los fondos y la situación patrimonial y económica de cada cliente.',
              '**Qué activa los controles:** transferencias recurrentes desde afuera a una cuenta personal, sin factura ni contrato. Pasa en cualquier banco del mundo.',
              '**BROU:** como banco estatal grande, suele ser el más estricto en este punto. Además, bloquea las transferencias de Revolut.',
            ],
          },
          {
            type: 'text',
            text: 'El reclamo se repite en Reddit: preguntás cómo cobrar ingresos del exterior (gaming, streaming, clientes freelance) y te responden con evasivas, o un gerente te sugiere abrir la cuenta en otro país.',
          },
        ],
        table: {
          headers: ['', 'Formalizarte (facturar)', 'Fintech mientras tanto (ej. Takenos)'],
          rows: [
            [
              'Qué es',
              'Monotributo o unipersonal emitiendo factura de exportación de servicios',
              'Billetera en USD/EUR para freelancers, sin factura',
            ],
            ['Para arrancar', 'Días a semanas (alta en DGI y BPS)', 'Minutos (alta online)'],
            [
              'Costo',
              'Aportes BPS fijos: ~$ 3.900/mes sin FONASA, ~$ 6.500 con FONASA (monotributo 2026)',
              '3% al pasar el dinero a pesos en Uruguay',
            ],
            [
              'Resuelve el problema de fondo',
              'Sí: la transferencia queda justificada ante cualquier banco y sumás jubilación',
              'No: cobrás rápido, pero el banco uruguayo sigue sin ver una factura',
            ],
          ],
        },
      },
      {
        heading: 'Unipersonal, Literal E y monotributo',
        body: 'Para exportar servicios, la unipersonal te permite emitir facturas de exportación; el monotributo, en general, no es el camino. La elección correcta depende de cuánto facturás y de tu situación.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Monotributo:** pensado para actividades de muy pequeña escala y venta a consumidores finales.',
              '**Unipersonal, régimen general:** recuperás el IVA de tus compras. Si ese recupero te importa, conviene analizar esta opción.',
              '**Unipersonal, Literal E:** puede corresponderte como pequeña empresa si facturás montos bajos. Pagás un IVA mínimo fijo, estás exonerado de IRAE y no recuperás el IVA de tus compras.',
              '**SRL:** algunos la evalúan si facturan montos altos y de forma sostenida, o para separar el patrimonio personal del de la actividad. Es más cara de constituir y mantener.',
            ],
          },
          {
            type: 'text',
            text: 'Las facturas de exportación salen sin IVA cuando el servicio encuadra en la lista del Poder Ejecutivo. No es una "tasa cero": la operación no está gravada (ver la sección siguiente).',
          },
        ],
      },
      {
        heading: 'El IVA: "no gravado" no es lo mismo que "tasa cero"',
        body: 'Facturar al exterior puede salir sin IVA, pero sólo si tu servicio está en la lista cerrada del Decreto 220/998 art. 34. No es una "tasa cero": la operación no está gravada, por territorialidad.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'No alcanza con cliente afuera',
            text: 'Si tu servicio no encuadra en ningún numeral de la lista, pagás IVA aunque factures a Estados Unidos. El software está en el numeral 11.',
          },
          {
            type: 'list',
            items: [
              '**Alícuotas que existen:** el Título 10 publica dos, la básica de 22% y la mínima de 10%. No hay ninguna otra.',
              '**Quién define la lista:** el Título 10 art. 5 delega: "Tampoco estarán gravadas aquellas exportaciones de servicios que determine el Poder Ejecutivo".',
              '**Cómo abre el art. 34:** "Las operaciones comprendidas en el concepto de exportación de servicios son:", y sigue numeral por numeral.',
              '**Impuesto a la renta:** que el IVA quede en cero no lo mueve, porque el trabajo lo hacés desde acá.',
            ],
          },
          {
            type: 'text',
            text: 'No gravado te deja el crédito. Según el Título 10 art. 14, si las compras que integran el costo de lo exportado dan un crédito a tu favor, "será devuelto o imputado al pago de otros impuestos o aportes previsionales". En una exención hay que prorratearlo.',
          },
          {
            type: 'list',
            items: [
              '**Régimen general:** podés recuperar. Pedí factura a nombre de tu empresa cada vez que comprás algo para trabajar.',
              '**Pequeña empresa (Literal E):** pagás un IVA mínimo fijo y no recuperás nada.',
            ],
          },
        ],
      },
      {
        heading: 'El impuesto a la renta: IRAE',
        body: 'Como empresa, pagás IRAE, el impuesto a la renta empresarial, y no IRPF de trabajo dependiente. Grava la ganancia neta: ingresos menos gastos admitidos. Si sos pequeña empresa comprendida como Literal E, estás exonerado de IRAE y pagás solo el IVA mínimo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Régimen real:** se calcula con contabilidad completa. A veces conviene si tenés muchos gastos deducibles.',
              '**Régimen ficto:** posible para empresas chicas. Estima la renta como un porcentaje de la facturación y simplifica las cuentas. A veces conviene con pocos gastos deducibles.',
            ],
          },
          {
            type: 'text',
            text: 'Cuál te conviene depende de tu nivel de gastos reales. Un contador es clave para elegir bien desde el arranque.',
          },
        ],
      },
      {
        heading: 'Los aportes al BPS',
        body: 'Al formalizarte aportás al BPS como titular de empresa. Generás historia laboral y jubilación, y podés acceder a cobertura de salud, pero sumás un costo fijo mensual.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Se paga aunque factures poco',
            text: 'Los aportes patronales y personales de un titular de unipersonal muchas veces se calculan sobre bases fictas. Proyectá ese costo antes de dejar un empleo en relación de dependencia.',
          },
          {
            type: 'list',
            items: [
              '**Si venís de un trabajo dependiente** y sumás la actividad por tu cuenta, hay que ver cómo se combinan los aportes.',
              '**Bases y montos vigentes:** la fuente es el BPS.',
            ],
          },
        ],
      },
      {
        heading: '¿Tu cliente del exterior puede aportar por vos al BPS?',
        body: 'Sí. Una empresa extranjera sin establecimiento en Uruguay puede inscribirte como dependiente ante el BPS. No es cierto que sólo una entidad uruguaya pueda ser empleador.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Trámite:** «Inscribir dependientes de empresas extranjeras sin establecimiento en el país».',
              '**Para qué existe:** «para inscribir ante BPS a quienes trabajen en Uruguay como dependientes para empresas extranjeras sin establecimiento permanente en nuestro país».',
              '**Dónde se hace:** en línea, por el servicio «Solicitar trámite registral», tema «Registro de Contribuyentes Exclusivo».',
              '**Formulario:** «Solicitud de inscripción y modificación de contribuyentes REC. 211», con los datos de la empresa.',
              '**Timbre profesional:** «será incluido en la cuenta de la empresa», según el BPS. O sea, la firma del exterior termina con cuenta propia ante el organismo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El plazo es corto',
            text: '«la inscripción se debe realizar dentro del mes en curso de inicio de actividades del trabajador». Para fechas retroactivas hay que presentar una petición en Mesa de Entrada con «elementos probatorios que sustenten el reconocimiento de la actividad desarrollada».',
          },
          {
            type: 'text',
            text: 'Si cobrás por Deel, Payoneer u otra app, la pregunta útil no es «¿Deel o Payoneer?», es «¿alguien me está inscribiendo como dependiente ante el BPS, sí o no?».',
          },
          {
            type: 'text',
            text: 'No comparamos plataformas: qué producto contrata tu cliente, en qué país y bajo qué figura cambia de una a otra y de un mes a otro. Una tabla nuestra envejecería mal.',
          },
        ],
      },
      {
        heading: 'Cómo verificás que efectivamente te están aportando',
        body: 'Mirá tu historia laboral nominada en el BPS: lleva dos minutos. No te guíes por lo que te digan ni por el panel de la plataforma. Si tu actividad no aparece ahí, no hay dependiente.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dónde entrar:** con tu Usuario personal BPS al servicio «Consultar mis aportes», o desde la app BPS Personas.',
              '**Qué vas a ver:** «un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996».',
              '**Constancia:** la podés bajar y presentar en un banco o en un trámite, sin pasar por ventanilla.',
              '**Validez:** «esta constancia está autenticada con código QR por lo que no es necesario que concurra a BPS para sellarla».',
            ],
          },
          {
            type: 'text',
            text: 'Si no aparecés, no importa cómo se llame el contrato ni qué prometa el sitio de la plataforma. Tu vía formal es la otra: empresa propia, RUT y factura.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Meses cobrados sin inscripción',
            text: 'No generan historia laboral por sí solos. Reconocerlos más adelante exige la petición con elementos probatorios.',
          },
        ],
      },
      {
        heading: 'Del lado de la DGI: documentar con CFE no es opcional',
        body: 'Si sos contribuyente de IVA (incluso de IVA Mínimo), tenés que documentar en forma electrónica y ser emisor electrónico desde que te inscribís, reiniciás actividades o te constituís. Si abrís hoy, no tenés plazo de adaptación. Hay siete excepciones, entre ellas el Monotributo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si te toca facturar:** conviene tener clara esta obligación desde el primer cobro, no cuando llega la consulta.',
              '**Regla general de la DGI:** «todas las operaciones vinculadas con los impuestos administrados por la DGI deberán estar debidamente documentadas».',
              '**Dos formas:** la electrónica (Decreto 36/012 y Resolución DGI 798/2012) y la tradicional en papel, que se está cerrando.',
              '**Quiénes:** «a partir del 1/1/2025 todos los contribuyentes de IVA (incluso los de IVA Mínimo) deberán documentar en forma electrónica».',
              '**Los que faltaban:** la Resolución 2548/2023 les fijó como límite el 31 de diciembre de 2024.',
              '**Para el exterior:** corresponde la e-factura de exportación, que está en los pasos de más abajo.',
            ],
          },
          {
            type: 'text',
            text: 'Para los nuevos, esa resolución estableció que desde el 01/01/2025 «los contribuyentes del IVA deberán adquirir la calidad de emisor electrónico desde que se inscriban, reinicien actividades, o se constituyan».',
          },
          {
            type: 'text',
            text: 'La DGI publica las excepciones. Si tu caso es alguno, chequealo en su página antes de contratar un proveedor de facturación electrónica. Cuatro dependen del régimen o impuesto. Son los contribuyentes de:',
          },
          {
            type: 'list',
            items: [
              'Monotributo.',
              'Monotributo Social Mides.',
              'Aporte Social Único.',
              'Impuesto a las Rentas de los No Residentes.',
            ],
          },
          { type: 'text', text: 'Las otras tres dependen de la actividad o de una exoneración:' },
          {
            type: 'list',
            items: [
              '**Agropecuarias:** quienes desarrollan exclusivamente esas actividades, con ingresos inferiores a 4 millones de UI en el ejercicio.',
              '**Construcción:** quienes realizan exclusivamente actos de agregación de valor en la construcción sobre inmuebles.',
              '**Exonerados:** los que lo están de los impuestos administrados por la DGI por todas sus operaciones, salvo los usuarios de zona franca, que no entran en esta excepción.',
            ],
          },
        ],
      },
      {
        heading: 'Dónde asesorarte y una aclaración',
        body: 'Consultá a un contador: en este tema es prácticamente indispensable. Esta guía es general, con fines informativos, y no reemplaza ese asesoramiento.',
        blocks: [
          {
            type: 'text',
            text: 'Exportar servicios tiene particularidades que un freelance promedio no maneja y donde un error puede costar caro:',
          },
          {
            type: 'list',
            items: [
              'Facturas de exportación.',
              'Recuperación del IVA de compras.',
              'Tipos de cambio para las declaraciones.',
              'Elección del régimen de IRAE.',
            ],
          },
          { type: 'text', text: 'Dónde verificar y qué mirar antes:' },
          {
            type: 'list',
            items: [
              '**DGI:** regula la facturación y los impuestos.',
              '**BPS:** regula los aportes.',
              '**Valores y requisitos vigentes:** verificalos en ambas, que son las fuentes oficiales.',
              '**Antes de ver al contador:** podés revisar la guía de qué empresa abrir del sitio, para orientarte sobre la figura que te conviene según cuánto facturás.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Qué empresa abrir', to: '/que-empresa-abrir-uruguay' },
      { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
      { label: 'Mejores bancos de Uruguay', to: '/mejores-bancos-uruguay' },
      { label: 'Tarjetas de débito y comisiones USD', to: '/tarjetas-de-debito-uruguay' },
      { label: 'Apps para cobrar del exterior', to: '/apps-economia-uruguay' },
      {
        label: 'Glosario: origen de fondos',
        to: '/glosario/declaracion-jurada-origen-de-fondos',
      },
    ],
    steps: [
      {
        name: 'Definí el régimen que te conviene',
        text: 'Estimá cuánto vas a facturar por mes y con un contador elegí entre pequeña empresa (Literal E), unipersonal por el régimen común o, si el volumen lo justifica, una SRL.',
      },
      {
        name: 'Abrí la empresa ante DGI y BPS',
        text: 'Inscribí la empresa unipersonal, obtené tu RUT y quedá registrado como aportante en el BPS. Esto te habilita a facturar legalmente.',
      },
      {
        name: 'Habilitá la facturación de exportación',
        text: 'Sumate al régimen de facturación electrónica y adoptá los comprobantes de e-factura de exportación. Antes, chequeá con tu contador que tu servicio encuadre en algún numeral del Decreto 220/998 art. 34: si encuadra, la operación no está gravada y la factura sale sin IVA para el cliente del exterior.',
      },
      {
        name: 'Guardá las facturas de tus compras',
        text: 'Pedí factura a nombre de tu empresa por todo gasto de la actividad: en el régimen general, aunque la exportación no esté gravada conservás el crédito del IVA de esas compras (Título 10 art. 14) y deducís el gasto en el IRAE (en Literal E, en cambio, pagás IVA mínimo y no corresponde ese recupero).',
      },
      {
        name: 'Cumplí las obligaciones periódicas',
        text: 'Pagá los aportes mensuales al BPS y presentá las declaraciones de impuestos en fecha. Apoyate en un contador para las liquidaciones y los tipos de cambio.',
      },
    ],
    faqs: [
      {
        q: '¿Es legal recibir pagos del exterior (gaming, streaming, clientes freelance) en un banco uruguayo?',
        a: 'Sí, no hay ninguna restricción legal para recibir ingresos del exterior en una cuenta uruguaya. Lo que exige el banco es poder justificar el origen de esos fondos, según la Circular N.º 2.311 del BCU, y por eso pide factura, contrato u otro respaldo cuando la transferencia se vuelve recurrente. Facturando esos ingresos como monotributista o unipersonal, el trámite se destraba.',
      },
      {
        q: '¿Por qué el gerente me sugirió abrir la cuenta en Paraguay o Estados Unidos en vez de ayudarme?',
        a: 'Porque para un banco, sobre todo uno estatal grande como BROU, es más simple decir que no a una cuenta personal con ingresos recurrentes sin factura que asumir el análisis que exige la normativa antilavado. No es una política exclusiva contra vos: un banco privado suele puntuar mejor en operativa con el exterior, o podés formalizarte primero y volver a golpear la puerta con la documentación en regla.',
      },
      {
        q: '¿Una empresa del exterior puede inscribirse como empleador en el BPS o necesita una entidad local?',
        a:
          'Puede inscribirse sin entidad local. El BPS tiene un trámite propio para eso, «Inscribir dependientes de empresas extranjeras sin establecimiento en el país».\n' +
          'Está pensado «para inscribir ante BPS a quienes trabajen en Uruguay como dependientes para empresas extranjeras sin establecimiento permanente en nuestro país».\n' +
          '- Cómo se gestiona: en línea, con el formulario REC. 211.\n' +
          '- Plazo: dentro del mes en curso de inicio de actividades del trabajador.\n' +
          '- Cuenta en el BPS: la empresa queda con cuenta propia (el timbre del trámite «será incluido en la cuenta de la empresa»).\n' +
          'No comparamos plataformas: lo que hay que confirmar es si alguien efectivamente hizo ese trámite por vos.',
      },
      {
        q: '¿Cómo compruebo que me están aportando de verdad?',
        a:
          'Mirando tu historia laboral nominada en el BPS. Si tu actividad no figura ahí, no estás registrado como dependiente, diga lo que diga el contrato o el panel de la plataforma.\n' +
          'Esa historia es «un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996».\n' +
          'Entrás con tu Usuario personal BPS al servicio «Consultar mis aportes» (o por la app BPS Personas) y bajás la constancia, que viene autenticada con código QR y no necesita sello.',
      },
      {
        q: 'Si cobro del exterior y facturo, ¿tengo que emitir factura electrónica?',
        a:
          'Sí, si sos contribuyente de IVA. Desde el 1/1/2025 el que se inscribe adquiere la calidad de emisor electrónico desde el arranque, sin plazo de adaptación (Resolución DGI 2548/2023).\n' +
          'La DGI exige que las operaciones estén debidamente documentadas y, «a partir del 1/1/2025 todos los contribuyentes de IVA (incluso los de IVA Mínimo) deberán documentar en forma electrónica».\n' +
          'La DGI publica siete exceptuados:\n' +
          '- Monotributo, Monotributo Social Mides y Aporte Social Único.\n' +
          '- IRNR.\n' +
          '- Agropecuarias con ingresos inferiores a 4 millones de UI.\n' +
          '- Construcción: quienes sólo realizan actos de agregación de valor en la construcción sobre inmuebles.\n' +
          '- Exonerados: los de todos los impuestos de DGI por todas sus operaciones (salvo los usuarios de zona franca).',
      },
    ],
    sources: [
      {
        label:
          'Título 10 art. 5 (IVA, territorialidad) — "Tampoco estarán gravadas aquellas exportaciones de servicios que determine el Poder Ejecutivo"',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/5_T10',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 220/998 art. 34 — "Las operaciones comprendidas en el concepto de exportación de servicios son:" y la lista cerrada de numerales (software en el 11)',
        url: 'https://www.impo.com.uy/bases/decretos/220-1998/34',
        publisher: 'IMPO',
      },
      {
        label:
          'Título 10 art. 14 — el crédito del IVA de compras del exportador "será devuelto o imputado al pago de otros impuestos o aportes previsionales"',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/14_T10',
        publisher: 'IMPO',
      },
      {
        label: 'Título 10 art. 34 — las dos alícuotas de IVA que existen: básica 22% y mínima 10%',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/34_T10',
        publisher: 'IMPO',
      },
      {
        label:
          'BPS, Inscribir dependientes de empresas extranjeras sin establecimiento en el país — el trámite existe «para inscribir ante BPS a quienes trabajen en Uruguay como dependientes para empresas extranjeras sin establecimiento permanente en nuestro país», con el formulario REC. 211, dentro del mes en curso de inicio de actividades del trabajador, y el timbre «será incluido en la cuenta de la empresa»',
        url: 'https://www.bps.gub.uy/20844/inscribir-dependientes-de-empresas-extranjeras-sin-establecimiento-en-el-pais.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS, Constancia de historia laboral nominada — «es un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996»; se obtiene por «Consultar mis aportes» con Usuario personal BPS y «está autenticada con código QR por lo que no es necesario que concurra a BPS para sellarla»',
        url: 'https://www.bps.gub.uy/11438/constancia-de-historia-laboral-nominada.html',
        publisher: 'BPS',
      },
      {
        label:
          'DGI, Documentación de las operaciones por parte de los contribuyentes — «todas las operaciones vinculadas con los impuestos administrados por la DGI deberán estar debidamente documentadas»; documentación electrónica por Decreto 36/012 y Resolución DGI 798/2012, y «a partir del 1/1/2025 todos los contribuyentes de IVA (incluso los de IVA Mínimo) deberán documentar en forma electrónica»',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/documentacion-operaciones-parte-contribuyentes',
        publisher: 'DGI',
      },
      {
        label:
          'DGI, Universalización de facturación electrónica — la Resolución 2548/2023 puso el 31/12/2024 como plazo para los contribuyentes de IVA restantes y, desde el 01/01/2025, «los contribuyentes del IVA deberán adquirir la calidad de emisor electrónico desde que se inscriban, reinicien actividades, o se constituyan»; la página enumera SIETE exceptuados y la guía los publica todos: monotributo, Monotributo Social Mides, Aporte Social Único, IRNR, agropecuarias con ingresos inferiores a 4 millones de UI, «quienes realicen exclusivamente actos de agregación de valor en la construcción sobre inmuebles» y los exonerados de los impuestos administrados por DGI por todas sus operaciones, «excepto los usuarios de zona franca»',
        url: 'https://www.efactura.dgi.gub.uy/principal/ampliacion_de_contenido/universalizacion-de-facturacion-electronica-plazo-para-restantes-contribuyentes-de-iva',
        publisher: 'DGI',
      },
    ],
  },
  {
    slug: 'como-empezar-a-invertir-uruguay',
    title: 'Antes de invertir, saldá la deuda cara',
    description:
      'Ningún instrumento seguro rinde más que lo que te cuesta un saldo de tarjeta. Primero la deuda cara y el colchón líquido; después el horizonte y el riesgo.',
    tag: 'INVERSIÓN',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Antes de invertir: ordená lo urgente',
        body: 'Primero cancelá las deudas caras y armá un colchón líquido. Recién ahí tiene sentido poner plata a trabajar: invertir es uno de los últimos pasos, no el primero.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué es deuda cara:** saldo de tarjeta, un préstamo al consumo con TEA alta o estar en el Clearing.',
              '**Por qué va primero:** ningún instrumento seguro te va a rendir más que lo que te cuesta esa deuda.',
              '**La mejor inversión disponible, sin riesgo:** cancelar una tarjeta que cobra tasas muy por encima de la inflación.',
            ],
          },
          {
            type: 'text',
            text: 'Ahorrar e invertir son cosas distintas: primero se ahorra con constancia, después se decide dónde poner ese ahorro.',
          },
        ],
      },
      {
        heading: 'Definí tu horizonte y tu tolerancia al riesgo',
        body: 'Más que cuánto rinde algo, importa cuándo vas a necesitar esa plata y cuánto podés aguantar una caída sin vender.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué priorizar según el plazo',
            headers: [{ title: 'Cuándo la usás' }, { title: 'Qué priorizar' }],
            rows: [
              [
                'En menos de dos o tres años',
                'No perder capital: plazo fijo, fondos conservadores o deuda de corto plazo',
              ],
              [
                'A diez o veinte años',
                'Podés tolerar altibajos a cambio de un rendimiento esperado mayor',
              ],
            ],
          },
          {
            type: 'text',
            text: 'El riesgo es la probabilidad real de ver tu inversión valer menos justo cuando la necesitás.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El error más caro',
            text: 'Es vender por pánico. Sé honesto con vos mismo sobre cuánta caída podés aguantar.',
          },
        ],
      },
      {
        heading: 'Instrumentos accesibles en Uruguay',
        body: 'Hay cuatro grupos: plazo fijo, bonos y letras del Estado, fondos de inversión, y acciones y ETFs del exterior. Para empezar, un plazo fijo en UI o un fondo conservador son opciones razonables.',
        blocks: [
          {
            type: 'table',
            caption: 'De lo más conservador a lo más volátil',
            headers: [{ title: 'Instrumento' }, { title: 'Cómo es' }],
            rows: [
              [
                'Plazo fijo bancario',
                'En pesos, en UI o en dólares, con garantía de la COPAB hasta ciertos topes',
              ],
              ['Bonos y letras del Estado uruguayo', 'Renta fija'],
              [
                'Fondos de inversión',
                'Los ofrecen bancos y administradoras locales; diversifican por vos',
              ],
              ['Acciones y ETFs del exterior', 'Se accede por brokers locales o internacionales'],
            ],
          },
          {
            type: 'text',
            text: 'Cada escalón suma rendimiento esperado y también riesgo. No hace falta empezar por lo más complejo.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Confirmá el tope de garantía',
            text: 'Los topes de la COPAB varían según la moneda. Conviene confirmarlos en la propia COPAB.',
          },
        ],
      },
      {
        heading: 'Diversificar y automatizar',
        body: 'Repartí la plata entre varios instrumentos y monedas, y apartá un monto fijo todos los meses, aunque sea chico, sin tocarlo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pesos, UI y dólares:** Uruguay es una economía bimonetaria. Repartir entre los tres te protege de que una sola variable te arruine el año.',
              '**Para qué sirve diversificar:** no maximiza la ganancia, reduce la probabilidad de un golpe grande.',
              '**Qué rinde más a largo plazo:** la constancia, no acertar el momento perfecto.',
              '**Ahorro automático:** programalo apenas cobrás, antes de gastar. Así invertir es un hábito y no una decisión que se pospone.',
            ],
          },
        ],
      },
      {
        heading: 'Educación antes que especulación',
        body: 'Si no entendés cómo gana plata un instrumento, no lo compres. Empezá simple y crecé en complejidad a medida que aprendés.',
        blocks: [
          {
            type: 'text',
            text: 'La mayoría de las pérdidas grandes de principiantes no vienen de mala suerte, sino de meterse en algo que no comprendían, atraídos por una promesa de rendimiento alto.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Desconfiá de las ganancias garantizadas',
            text: 'Un rendimiento esperado más alto casi siempre viene con más riesgo. No existe la ganancia grande, garantizada y sin riesgo: desconfiá de quien te garantice ganancias fijas y elevadas.',
          },
          {
            type: 'text',
            text: 'Leé y entendé los costos y las comisiones. La paciencia y el conocimiento rinden más que cualquier atajo.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía es educativa y no constituye asesoramiento financiero personalizado. Qué te conviene depende de tu situación concreta: ingresos, deudas, cargas de familia y objetivos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para decisiones importantes:** conviene consultar con un asesor financiero, un contador o directamente con tu banco.',
              '**Si usás un intermediario:** conviene verificar en el Banco Central del Uruguay (BCU) que esté autorizado, sea cual sea.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Confirmá los datos vigentes',
            text: 'La información de rendimientos y garantías cambia. Revisala en las fuentes oficiales antes de comprometer tu dinero.',
          },
        ],
      },
    ],
    related: [
      { label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' },
      { label: 'Fondo de emergencia', to: '/guias/fondo-de-emergencia-como-armarlo-uruguay' },
      { label: 'Interés compuesto', to: '/guias/interes-compuesto-explicado-uruguay' },
    ],
    steps: [
      {
        name: 'Saldá la deuda cara',
        text: 'Antes de invertir un peso, cancelá saldos de tarjeta y préstamos con tasas altas: ningún instrumento seguro le gana a esa deuda.',
      },
      {
        name: 'Armá el fondo de emergencia',
        text: 'Juntá entre tres y seis meses de tus gastos en algo líquido y seguro. Es tu red antes de asumir cualquier riesgo.',
      },
      {
        name: 'Definí horizonte y riesgo',
        text: 'Decidí cuándo vas a necesitar la plata y cuánta caída podés tolerar sin vender por miedo.',
      },
      {
        name: 'Elegí instrumentos simples',
        text: 'Empezá por plazo fijo en UI, fondos conservadores o deuda del Estado. Sumá complejidad recién cuando entiendas.',
      },
      {
        name: 'Automatizá y diversificá',
        text: 'Apartá un monto fijo cada mes apenas cobrás, repartido entre monedas e instrumentos. La constancia le gana al timing.',
      },
    ],
  },
  {
    slug: 'fondo-de-emergencia-como-armarlo-uruguay',
    title: 'Fondo de emergencia: 3 a 6 meses de gastos',
    description:
      'Cómo armar tu fondo de emergencia en Uruguay: cuánto juntar, en qué moneda e instrumento guardarlo, cómo construirlo sin ingresos altos y cuándo usarlo.',
    tag: 'AHORRO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es y por qué es lo primero',
        body: 'Es plata reservada para imprevistos reales. Se arma antes de invertir porque es la base que te permite tomar riesgo con el resto sin miedo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para qué sí:** perder el trabajo, un gasto de salud que la mutualista no cubre, arreglar la heladera o el auto.',
              '**Para qué no:** vacaciones ni una oportunidad de inversión.',
            ],
          },
          {
            type: 'text',
            text: 'Su función es que un golpe inesperado no te obligue a endeudarte con tarjeta ni a vender inversiones en mal momento. Sin el fondo, cualquier plan de inversión es frágil: el primer imprevisto lo desarma.',
          },
        ],
      },
      {
        heading: 'Cuánto juntar',
        body: 'La regla habitual es juntar entre tres y seis meses de tus gastos fijos, no de tus ingresos.',
        blocks: [
          {
            type: 'table',
            caption: 'Meses de gastos según tu trabajo',
            headers: [{ title: 'Tu situación' }, { title: 'Cuánto' }],
            rows: [
              ['Trabajo estable en relación de dependencia', 'Tres meses puede alcanzar'],
              [
                'Monotributista, freelance o ingresos variables',
                'Seis o más: tu piso de ingresos es menos predecible',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Qué contar:** lo que gastás realmente por mes en alquiler o cuota, comida, UTE, OSE, Antel, transporte, mutualista y cuotas escolares.',
              '**No busques el número perfecto:** es mejor tener dos meses guardados hoy que seguir esperando a poder juntar seis de una.',
            ],
          },
        ],
      },
      {
        heading: 'Dónde guardarlo: líquido y seguro',
        body: 'Donde puedas sacarlo en horas o pocos días, sin riesgo de que valga menos justo cuando lo necesitás. Priorizá disponibilidad y seguridad, no rendimiento.',
        blocks: [
          {
            type: 'table',
            caption: 'Opciones que sirven',
            headers: [{ title: 'Opción' }, { title: 'Garantía de COPAB' }],
            rows: [
              ['Caja de ahorro', 'Sí, con límites'],
              ['Plazo fijo corto y renovable', 'Sí, con límites'],
              ['Fondo de inversión muy conservador, de rescate rápido', 'No'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La garantía tiene límites',
            text: 'COPAB cubre los depósitos bancarios dentro de ciertos límites por persona y por institución. Verificá en COPAB los montos cubiertos vigentes.',
          },
          {
            type: 'text',
            text: 'No lo pongas en acciones, cripto ni nada volátil. Una emergencia suele coincidir con momentos malos del mercado, y ahí no querés estar forzado a vender en pérdida.',
          },
        ],
      },
      {
        heading: 'En qué moneda',
        body: 'Depende de en qué moneda gastás. Si tus gastos son en pesos, tener el fondo en pesos evita que el dólar se mueva en contra justo cuando necesitás la plata.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Repartir:** muchos optan por una parte en pesos para lo inmediato y otra en dólares o UI, como reserva de valor de más largo plazo.',
              '**Qué da la UI:** ajusta por inflación, así que protege el poder de compra sin la volatilidad del dólar.',
              '**No especules:** no juegues a adivinar la cotización con el fondo de emergencia.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo construirlo sin ingresos altos',
        body: 'Con constancia, no con un sueldo grande: apartá un monto fijo apenas cobrás, antes de gastar, aunque sea chico. Lo que no ves, no lo gastás.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aguinaldo:** sumalo en vez de gastarlo entero. Es el sueldo anual complementario, que se cobra en dos partes, alrededor de junio y diciembre.',
              '**Otros extras:** hacé lo mismo con los que aparezcan, como una devolución de IRPF.',
              '**Fugas del presupuesto:** revisá si pagás suscripciones que no usás o comisiones bancarias evitables.',
            ],
          },
          {
            type: 'text',
            text: 'El fondo se arma de a poco. Lo que importa es empezar y no frenar, no la velocidad.',
          },
        ],
      },
      {
        heading: 'Cuándo usarlo y cómo reponerlo',
        body: 'Usalo solo para una emergencia genuina e imprevista, no para un gasto que podías planificar. Reponelo apenas puedas, antes de retomar otras inversiones.',
        blocks: [
          {
            type: 'text',
            text: 'Si tenés que usarlo, no te sientas mal: para eso estaba, y evitaste endeudarte. Después volvé a apartar hasta llegar de nuevo al objetivo.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Esto es información general',
            text: 'No es asesoramiento financiero: tu situación personal define el tamaño y la forma ideal de tu fondo. Ante dudas serias sobre tu economía, conviene hablar con un asesor o contador.',
          },
        ],
      },
    ],
    related: [
      { label: 'Armar un presupuesto', to: '/guias/armar-un-presupuesto-personal-uruguay' },
      { label: 'Costo de vida', to: '/herramientas/costo-de-vida' },
      { label: '¿Conviene un plazo fijo?', to: '/guias/plazo-fijo-en-uruguay-conviene' },
    ],
    steps: [
      {
        name: 'Calculá tus gastos mensuales',
        text: 'Sumá tus gastos fijos reales de un mes: vivienda, comida, servicios, transporte, mutualista, cuotas.',
      },
      {
        name: 'Fijá la meta',
        text: 'Multiplicá por tres si tu ingreso es estable, por seis o más si es variable. Ese es tu objetivo.',
      },
      {
        name: 'Elegí dónde guardarlo',
        text: 'Caja de ahorro, plazo fijo corto o fondo conservador. Líquido y seguro, nunca volátil.',
      },
      {
        name: 'Automatizá el aporte',
        text: 'Apartá un monto fijo apenas cobrás, antes de gastar. Sumá aguinaldos y extras.',
      },
      {
        name: 'Reponelo tras usarlo',
        text: 'Si echaste mano, volvé a completarlo antes de retomar otras inversiones.',
      },
    ],
  },
  {
    slug: 'plazo-fijo-en-uruguay-conviene',
    title: 'Plazo fijo: lo cubre la garantía de COPAB',
    description:
      'COPAB cubre hasta UI 250.000 en pesos y US$ 10.000 en dólares, por persona e institución, y los intereses suelen pagar IRPF. La tasa real y la liquidez.',
    tag: 'PLAZO FIJO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Cómo funciona un plazo fijo',
        body: 'Le prestás plata al banco por un plazo pactado, a una tasa de interés conocida de antemano. Al vencimiento recuperás el capital más los intereses.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A favor:** es de los instrumentos más simples y previsibles. Sabés cuánto vas a cobrar y cuándo.',
              '**En contra:** el rendimiento suele ser modesto y la plata queda inmovilizada hasta el vencimiento.',
              '**Para qué sirve:** para conservar capital, no para un crecimiento agresivo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si retirás antes',
            text: 'Puede implicar perder intereses o no estar permitido.',
          },
        ],
      },
      {
        heading: 'Pesos vs UI vs dólares',
        body: 'No hay una opción siempre ganadora: depende de en qué moneda vas a gastar esa plata.',
        blocks: [
          {
            type: 'table',
            caption: 'Plazo fijo según la moneda',
            headers: [{ title: 'Moneda' }, { title: 'Qué ganás' }, { title: 'A tener en cuenta' }],
            rows: [
              [
                'Pesos',
                'La tasa nominal suele ser la más alta',
                'Descontá la inflación para saber la ganancia de verdad',
              ],
              [
                'UI (unidad indexada)',
                'El capital ajusta por inflación y te pagan una tasa por encima',
                'Protege tu poder de compra',
              ],
              [
                'Dólares',
                'Tasas bajas; ganás si el dólar sube frente al peso',
                'Perdés poder de compra si gastás en pesos y el dólar queda quieto',
              ],
            ],
          },
        ],
      },
      {
        heading: 'Tasa real frente a la inflación',
        body: 'Lo que ganás es la tasa real: la nominal menos la inflación del período. Mirar sólo la nominal es el error más común.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En pesos:** si la inflación se come casi entera la tasa nominal, tu ganancia real es mínima o incluso negativa en poder de compra.',
              '**En UI:** se indexa a la inflación y te ayuda a no perder poder adquisitivo. La tasa que paga encima es tu ganancia real. Por eso es interesante para el ahorrista conservador uruguayo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Descontá el IRPF',
            text: 'Los intereses suelen estar gravados por IRPF (rentas del capital), que el banco te retiene. Tu rendimiento neto es algo menor a la tasa publicada. Confirmá la retención vigente con tu banco o en DGI.',
          },
        ],
      },
      {
        heading: 'La garantía de COPAB',
        body: 'Los depósitos en bancos uruguayos cuentan con el respaldo del Fondo de Garantía de Depósitos que administra COPAB. Cubre por persona y por institución, con topes.',
        blocks: [
          {
            type: 'stats',
            stats: [
              {
                label: 'Tope en moneda nacional',
                value: 'UI 250.000',
                note: 'Hasta el equivalente, con capital e intereses, según COPAB',
              },
              {
                label: 'Tope en moneda extranjera',
                value: 'USD 10.000',
                note: 'Con capital e intereses, según COPAB',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**Costo:** no pagás prima por esta garantía.',
              '**Si tu depósito supera esos límites:** conviene repartirlo entre instituciones.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Los topes pueden actualizarse',
            text: 'Verificá los montos vigentes directamente en COPAB.',
          },
        ],
      },
      {
        heading: 'Liquidez: la contracara',
        body: 'Tu plata queda inmovilizada hasta el vencimiento. Es la principal desventaja del plazo fijo frente a una caja de ahorro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Fondo de emergencia:** no es el mejor lugar para todo el fondo si necesitás disponibilidad inmediata. Un plazo fijo corto y renovable puede servir para una parte.',
              '**Qué plazo elegir:** guiate por cuándo creés que vas a necesitar la plata, no por la tasa más alta.',
            ],
          },
          {
            type: 'text',
            text: 'Una estrategia común es escalonar vencimientos: dividís el monto en varios plazos fijos que vencen en fechas distintas. Así tenés liquidez periódica sin romper todo de golpe.',
          },
        ],
      },
      {
        heading: '¿Entonces conviene?',
        body: 'Sí, como pieza conservadora de una cartera. No para hacer crecer el patrimonio a largo plazo, porque su rendimiento real suele ser bajo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Conviene:** para preservar capital, para plata que vas a usar en el corto plazo o si no tolerás volatilidad.',
              '**Para plazos largos:** otros instrumentos suelen rendir más.',
            ],
          },
          { type: 'text', text: 'Antes de decidir:' },
          {
            type: 'list',
            items: [
              'Compará tasas entre bancos.',
              'Mirá la tasa real contra la inflación y tené presente los impuestos.',
              'Confirmá condiciones y garantías vigentes en fuentes oficiales (BCU, COPAB, DGI) o con un profesional.',
              'Podés simular tu caso con un conversor de UI y una calculadora de plazo fijo.',
            ],
          },
          { type: 'note', tone: 'info', text: 'Esto es información general y no asesoramiento.' },
        ],
      },
    ],
    related: [
      { label: 'Calculadora de plazo fijo', to: '/herramientas/calculadora-plazo-fijo' },
      { label: 'Conversor de Unidad Indexada', to: '/herramientas/conversor-unidad-indexada' },
      { label: 'Bonos y renta fija', to: '/guias/bonos-y-renta-fija-uruguay' },
    ],
    sources: [
      {
        label:
          'COPAB, Depósitos cubiertos — qué ampara el Fondo de Garantía de Depósitos Bancarios',
        url: 'https://www.copab.org.uy/innovaportal/v/311/1/web/depositos-cubiertos.html',
        publisher: 'COPAB',
      },
      {
        label:
          'COPAB, Cobertura — los topes vigentes por persona y por institución, que es donde se chequean los montos que publica esta guía',
        url: 'https://www.copab.org.uy/innovaportal/v/308/1/web/cobertura.html',
        publisher: 'COPAB',
      },
    ],
  },
  {
    slug: 'invertir-en-la-bolsa-de-usa-desde-uruguay',
    title: 'Bolsa de USA desde Uruguay: broker e IRPF',
    description:
      'Desde 2026 el IRPF también grava la ganancia al vender, no sólo intereses y dividendos. Corredor local o broker internacional, ETF o acción, y los costos.',
    tag: 'BOLSA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Cómo acceder desde Uruguay',
        body: 'Hay dos caminos: un corredor de bolsa o banco local que opera mercados del exterior por vos, o una cuenta directa en un broker internacional que acepte residentes uruguayos.',
        blocks: [
          {
            type: 'table',
            caption: 'Los dos caminos, comparados',
            headers: [{ title: 'Camino' }, { title: 'A favor' }, { title: 'En contra' }],
            rows: [
              [
                'Corredor o banco local',
                'Soporte en español, respaldo local y regulado por el BCU',
                'Suele tener mínimos más altos y comisiones mayores',
              ],
              [
                'Broker internacional',
                'Mínimos bajos y costos reducidos',
                'Gestión, idioma y papeleo quedan de tu lado',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de transferir plata',
            text: 'En cualquiera de los dos casos, verificá la reputación y la regulación del intermediario.',
          },
        ],
      },
      {
        heading: 'ETFs vs acciones individuales',
        body: 'Para la mayoría de los que empiezan, un ETF diversificado de bajo costo es más sensato que elegir acciones sueltas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Acción individual:** apostás a una sola empresa. Si le va bien ganás, pero concentrás mucho riesgo en un solo nombre.',
              '**ETF:** es un fondo que cotiza en bolsa y agrupa cientos o miles de empresas en una sola compra. Por ejemplo, el que replica un índice amplio te da una parte de todo el mercado.',
            ],
          },
          {
            type: 'text',
            text: 'El ETF diversificado reduce el riesgo específico y no depende de que aciertes qué empresa va a ganar. Te diversifica al instante y por poco costo.',
          },
        ],
      },
      {
        heading: 'Costos y mínimos que hay que mirar',
        body: 'Mirá comisiones, costos de transferencia, spread de cambio y mínimos. Sumadas, las comisiones pueden definir si ganás o empatás, sobre todo con montos chicos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Comisión por operación:** se paga al comprar y al vender.',
              '**Comisión anual:** la del ETF o fondo.',
              '**Transferencias:** lo que cuesta mover dinero desde y hacia Uruguay.',
              '**Spread de cambio:** si convertís pesos a dólares.',
              '**Mínimos:** de apertura o de operación.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Compará y no operes de más',
            text: 'Muchos costos son fáciles de pasar por alto y bajan el rendimiento. Compará su estructura entre intermediarios antes de elegir. Cada compra y cada venta se paga.',
          },
        ],
      },
      {
        heading: 'Impuestos en Uruguay: qué cambió en 2026',
        body: 'Desde el 1 de enero de 2026, los residentes fiscales también pagan IRPF por la ganancia al vender acciones o ETFs en el exterior. La tasa general ronda el 12%.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Lo nuevo:** se gravan los incrementos patrimoniales del exterior, por un cambio en la normativa vigente (la Ley de Presupuesto).',
              '**Lo que ya existía:** los rendimientos de capital del exterior (intereses y dividendos) tributan IRPF desde hace más de una década.',
              '**Si ya te retuvieron afuera:** en general podés acreditar lo pagado por esas rentas contra el IRPF uruguayo, sin superar el impuesto que corresponde acá.',
              '**Con intermediarios uruguayos:** para inversiones custodiadas por ellos, la normativa prevé casos con una tasa reducida y regímenes opcionales.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El régimen sigue reglamentándose',
            text: 'Es un tema en evolución: confirmá la tasa y las condiciones vigentes en la DGI.',
          },
        ],
      },
      {
        heading: 'Declarar bien: no es opcional',
        body: 'Sí, tenés que declarar. Con el régimen actual, si sos residente fiscal uruguayo y obtenés rentas de capital del exterior, debés considerarlas en tu IRPF.',
        blocks: [
          {
            type: 'text',
            text: 'Guardá estos comprobantes. Los vas a necesitar para liquidar y para reclamar el crédito fiscal:',
          },
          {
            type: 'list',
            items: [
              'Compras y ventas.',
              'Dividendos.',
              'Cualquier impuesto retenido en el exterior.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No declarar puede salir más caro',
            text: 'Puede costarte mucho más que el impuesto mismo. Las reglas de fuente, tasas y créditos tienen matices: conviene revisarlas con un contador, sobre todo el primer año bajo el régimen nuevo.',
          },
        ],
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía explica mecanismos y no reemplaza asesoramiento profesional. Antes de invertir montos relevantes, consultá tu caso concreto con un contador.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En la DGI:** confirmá las tasas y condiciones vigentes. La tributación de inversiones del exterior se amplió en 2026, sigue reglamentándose y tiene detalles que dependen de tu situación.',
              '**En el BCU:** verificá la autorización del intermediario.',
              '**Principio básico:** no compres nada que no entiendas, por más que la rentabilidad histórica parezca tentadora.',
            ],
          },
        ],
      },
    ],
    related: [
      { label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' },
      { label: 'Impuestos a las inversiones', to: '/impuestos-inversiones-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
      { label: 'Bonos globales de Uruguay', to: '/guias/bonos-globales-de-uruguay' },
    ],
    steps: [
      {
        name: 'Elegí el intermediario',
        text: 'Corredor o banco local (más soporte y regulación BCU) o broker internacional (menos costos). Verificá su reputación y su autorización.',
      },
      {
        name: 'Abrí y fondeá la cuenta',
        text: 'Completá el alta, convertí pesos a dólares mirando el spread y transferí. Anotá cada costo.',
      },
      {
        name: 'Empezá con un ETF amplio',
        text: 'Un ETF diversificado de bajo costo da menos riesgo que acciones sueltas para quien recién arranca.',
      },
      {
        name: 'Guardá todos los comprobantes',
        text: 'Compras, ventas, dividendos e impuestos retenidos afuera: los necesitás para el IRPF y el crédito fiscal.',
      },
      {
        name: 'Liquidá el IRPF y consultá un contador',
        text: 'Desde 2026 los incrementos patrimoniales del exterior también tributan IRPF (tasa general en torno al 12%; confirmala en la DGI). Revisá tu situación con un profesional el primer año.',
      },
    ],
  },
  {
    slug: 'bonos-y-renta-fija-uruguay',
    title: 'Bonos y renta fija: no son un depósito',
    description:
      'El bono se vende antes del vencimiento a precio de mercado y sin la garantía de COPAB que sí cubre al plazo fijo. Soberanos, LRM y los tres riesgos.',
    tag: 'RENTA FIJA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es la renta fija',
        body: 'Le prestás plata a un emisor (el Estado, una empresa o el Banco Central), que se compromete a devolverte el capital en una fecha y a pagarte intereses en el camino.',
        blocks: [
          {
            type: 'text',
            text: 'Se llama fija porque las condiciones (plazo, tasa o forma de cálculo) se conocen al emitir. Es más previsible que las acciones, y por eso es la parte conservadora de muchas carteras.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Fija no significa sin riesgo',
            text: 'Si el emisor no paga, perdés. Y si vendés el bono antes del vencimiento, su precio puede haber subido o bajado.',
          },
        ],
      },
      {
        heading: 'La deuda soberana uruguaya',
        body: 'Son bonos y notas del Tesoro que emite el Estado uruguayo para financiarse, en pesos, en UI y en dólares. Al comprarlos, le prestás al país y cobrás intereses periódicos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Calificación:** Uruguay tiene grado inversor. Refleja una percepción de riesgo relativamente baja en la región, aunque ningún soberano está exento de riesgo.',
              '**Títulos en UI:** son atractivos para el ahorrista local porque ajustan por inflación y suman una tasa real.',
              '**Plazos:** van de cortos a muy largos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Elegí bien el plazo',
            text: 'Guiate por cuándo necesitás la plata: vender antes te expone a las variaciones de precio del mercado.',
          },
        ],
      },
      {
        heading: 'Las Letras de Regulación Monetaria',
        body: 'Las Letras de Regulación Monetaria (LRM) son deuda de corto plazo que emite el Banco Central del Uruguay (BCU) como herramienta de política monetaria. Para el inversor son un instrumento conservador y líquido.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Moneda:** principalmente en pesos, aunque también las hay en unidades indexadas.',
              '**Vencimientos:** relativamente cortos, desde unos pocos meses hasta un par de años.',
              '**Riesgo de crédito:** bajo, por ser del BCU.',
              '**Uso habitual:** suelen usarse para dejar pesos por períodos cortos obteniendo una tasa.',
            ],
          },
          {
            type: 'text',
            text: 'No siempre es fácil para un pequeño ahorrista comprarlas directamente. Muchas veces se accede a este tipo de deuda a través de fondos de inversión que las incluyen en su cartera.',
          },
        ],
      },
      {
        heading: 'Riesgo y rendimiento',
        body: 'Hay tres riesgos principales: de crédito, de tasa y de moneda. En general, más rendimiento ofrecido implica más riesgo asumido.',
        blocks: [
          {
            type: 'table',
            caption: 'Los tres riesgos de la renta fija',
            headers: [
              { title: 'Riesgo' },
              { title: 'Qué puede pasar' },
              { title: 'Cuándo pesa más o qué tan probable es' },
            ],
            rows: [
              [
                'Crédito',
                'El emisor no paga',
                'Probabilidad bajísima en un soberano con grado inversor, mayor en bonos de empresas',
              ],
              [
                'Tasa',
                'Suben las tasas de mercado y baja el precio de tu bono',
                'Te afecta si vendés antes del vencimiento',
              ],
              [
                'Moneda',
                'Un bono en dólares te expone al tipo de cambio',
                'Te afecta si tus gastos son en pesos',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Desconfiá del rendimiento alto',
            text: 'Un bono que paga mucho más que la deuda soberana está compensando un riesgo mayor. No hay rendimiento alto sin contraparte.',
          },
        ],
      },
      {
        heading: 'En qué se diferencia del plazo fijo',
        body: 'Ambos son conservadores, pero no iguales. Con el plazo fijo, si esperás al vencimiento, cobrás lo pactado sin sorpresas. El bono puede rendir más, pero su precio varía y no tiene la garantía de depósitos.',
        blocks: [
          {
            type: 'table',
            caption: 'Plazo fijo y bono, comparados',
            headers: [{ title: 'Aspecto' }, { title: 'Plazo fijo' }, { title: 'Bono' }],
            rows: [
              [
                'Qué es',
                'Contrato con tu banco o cooperativa de intermediación financiera',
                'Título que cotiza en el mercado',
              ],
              ['Garantía', 'COPAB, dentro de límites', 'No tiene la garantía de depósitos'],
              [
                'Salir antes',
                'Baja liquidez; romperlo cuesta',
                'Podés venderlo antes del vencimiento, pero a precio de mercado, que fluctúa',
              ],
              ['Variedad', 'Menos que en los bonos', 'Más plazos, monedas y emisores'],
            ],
          },
          {
            type: 'text',
            text: 'La mayor variedad y el rendimiento potencialmente mayor del bono son a cambio de esa variación de precio y de no tener esa garantía. Se complementan bien dentro de una cartera.',
          },
        ],
      },
      {
        heading: 'Cómo se accede y advertencia final',
        body: 'Se accede por corredores de bolsa y bancos autorizados, o de forma diversificada con fondos de inversión de renta fija. Verificá siempre que el intermediario esté autorizado por el BCU.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Fondos de renta fija:** compran muchos títulos por vos y bajan el mínimo de entrada.',
              '**Tu decisión:** debe considerar tu situación y horizonte.',
              '**Montos importantes:** consultá con un asesor financiero o un corredor de bolsa autorizado y confirmá los datos vigentes en fuentes oficiales como el BCU.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Esto no es asesoramiento',
            text: 'Esta guía es información general con fines educativos, no asesoramiento de inversión ni legal ni tributario. Los rendimientos, calificaciones, condiciones y tratamientos impositivos cambian.',
          },
        ],
      },
    ],
    related: [
      { label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' },
      { label: '¿Conviene un plazo fijo?', to: '/guias/plazo-fijo-en-uruguay-conviene' },
      {
        label: 'Invertir en la bolsa de USA',
        to: '/guias/invertir-en-la-bolsa-de-usa-desde-uruguay',
      },
    ],
    sources: [
      {
        label:
          'BROU, Instrumentos Financieros — los títulos que el banco ofrece comprar y vender en el mercado, en su sección de inversiones y no en la de depósitos',
        url: 'https://www.brou.com.uy/personas/inversiones/instrumentos-financieros',
        publisher: 'BROU',
      },
      {
        label:
          'COPAB, Depósitos excluidos — qué queda fuera del Fondo de Garantía de Depósitos Bancarios',
        url: 'https://www.copab.org.uy/innovaportal/v/312/1/web/depositos-excluidos.html',
        publisher: 'COPAB',
      },
    ],
  },
  {
    slug: 'conviene-ahorrar-en-dolares-uruguay',
    title: '¿Conviene ahorrar en dólares en Uruguay?',
    description:
      'Conviene si la meta está en dólares: inmueble, auto o viaje. Gastar en pesos suma riesgo de cambio, y el billete quieto pierde por la inflación de EE. UU.',
    tag: 'DÓLARES',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Uruguay es bimonetario',
        body: 'En Uruguay conviven el peso y el dólar. No se trata de elegir una moneda para siempre, sino de saber en cuál tenés tus ingresos, tus gastos y tus metas, y equilibrar según eso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En pesos:** suelen ser los sueldos y los gastos diarios.',
              '**En dólares:** se piensan los inmuebles, los autos y muchos ahorros.',
            ],
          },
          {
            type: 'text',
            text: 'La convivencia es cultural e histórica: episodios de inflación y crisis erosionaron la confianza en la moneda local.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Dolarizar por costumbre',
            text: 'Ahorrar solo en dólares sin pensarlo puede ser tan riesgoso como no dolarizar nada.',
          },
        ],
      },
      {
        heading: 'Cuándo tiene sentido dolarizar',
        body: 'Tiene lógica ahorrar en dólares cuando tu objetivo está en dólares. Si vas a gastar esa plata en pesos y en el corto plazo, dolarizar te agrega un riesgo de cambio que puede jugar en contra.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Metas en dólares:** comprar un inmueble o un auto, viajar al exterior o financiar estudios afuera. Ahorrar en la moneda de la meta elimina el riesgo de que el tipo de cambio te corra el objetivo.',
              '**Reserva de largo plazo:** también sirve como reserva de valor si querés reducir tu exposición a la inflación en pesos.',
            ],
          },
        ],
      },
      {
        heading: 'El riesgo de mirar solo el dólar',
        body: 'Que el dólar suba no significa que ganaste. Lo que importa es tu poder de compra: qué vas a comprar con esa plata.',
        blocks: [
          {
            type: 'text',
            text: 'Mirar solo la cotización es una de las trampas mentales más comunes del ahorrista local. Con todo en dólares, podés perder poder adquisitivo en términos reales en estos casos:',
          },
          {
            type: 'list',
            items: [
              '**Sube poco:** el dólar aumenta menos que la inflación.',
              '**Queda quieto:** el dólar no se mueve mientras los precios en pesos suben.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Billetes bajo el colchón',
            text: 'No rinden nada y pierden valor por la inflación estadounidense.',
          },
        ],
      },
      {
        heading: 'Diversificar entre monedas',
        body: 'La respuesta rara vez es todo en dólares o todo en pesos, sino repartir. Una cartera sensata para muchos uruguayos combina pesos, UI y dólares.',
        blocks: [
          {
            type: 'table',
            caption: 'Para qué sirve cada moneda',
            headers: [{ title: 'Moneda' }, { title: 'Para qué' }],
            rows: [
              ['Pesos', 'Gastos y metas de corto plazo en moneda local'],
              ['UI', 'Preservar el poder de compra en pesos a mediano y largo plazo'],
              ['Dólares', 'Objetivos en esa moneda y reserva'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Atención especial a la UI:** ajusta por inflación y no te expone a la volatilidad del tipo de cambio.',
              '**Qué busca diversificar:** no es adivinar cuál va a rendir más, sino evitar que un solo movimiento (una devaluación o una inflación alta) te golpee de lleno.',
            ],
          },
        ],
      },
      {
        heading: 'Dónde comprar los dólares',
        body: 'Compará entre varias casas de cambio y bancos autorizados, en lugar de ir siempre a la primera. Puede ahorrarte una diferencia real, sobre todo en montos grandes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Spread:** es la brecha entre lo que pagás al comprar y lo que recibirías al vender. Varía bastante entre casas de cambio y bancos.',
              '**Cotización de venta:** es la que tenés que mirar, porque es a la que el cambio te vende dólares.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Desconfiá de lo informal',
            text: 'Desconfiá de diferencias enormes o de operaciones informales: suman riesgo de seguridad y de billetes falsos.',
          },
        ],
      },
      {
        heading: 'Y una vez que tenés los dólares',
        body: 'Si vas a mantener ahorros en dólares por un tiempo, considerá que rindan algo. Quietos en una caja de seguridad o bajo el colchón pierden valor por la inflación de Estados Unidos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Plazo fijo en dólares:** tiene garantía de COPAB hasta el límite vigente para depósitos en moneda extranjera. Conviene verificar ese límite en COPAB.',
              '**Otra opción:** instrumentos conservadores en dólares.',
              '**Para operar:** elegí siempre casas de cambio y bancos autorizados por el BCU. Podés comparar cotizaciones antes de comprar.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Información general, no asesoramiento',
            text: 'Cuánto dolarizar depende de tus ingresos, gastos y metas. Para decisiones grandes conviene un asesor financiero.',
          },
        ],
      },
    ],
    related: [
      { label: 'Casas de cambio', to: '/casas-de-cambio' },
      { label: 'Comparar cotizaciones', to: '/comparar' },
      { label: '¿Conviene un plazo fijo?', to: '/guias/plazo-fijo-en-uruguay-conviene' },
    ],
  },
  {
    slug: 'interes-compuesto-explicado-uruguay',
    title: 'Interés compuesto: el interés gana interés',
    description:
      'El interés compuesto gana también sobre los intereses ya acumulados, así que pesa más el tiempo que el monto. La regla del 72: 72 dividido la tasa anual.',
    tag: 'CONCEPTO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es el interés compuesto',
        body: 'Es ganar intereses sobre el capital inicial y también sobre los intereses ya acumulados: los intereses generan intereses.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Interés simple:** gana siempre sobre el capital inicial.',
              '**Interés compuesto:** al principio la diferencia parece menor, pero con el tiempo se vuelve enorme, porque el crecimiento se acelera solo.',
            ],
          },
          {
            type: 'text',
            text: 'Está detrás de casi todo en finanzas: la riqueza que se construye ahorrando y las deudas que se descontrolan. Entenderlo cambia cómo mirás tu plata.',
          },
        ],
      },
      {
        heading: 'Por qué el tiempo importa más que el monto',
        body: 'Porque lo que más pesa en el interés compuesto no es cuánta plata ponés, sino cuánto tiempo la dejás crecer.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Los años finales** de un período largo generan mucho más que los primeros, porque la base de cálculo ya es grande.',
              '**Empezar joven con montos chicos** suele terminar mejor que empezar tarde con montos mayores.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Postergar sale caro',
            text: 'Cuesta más de lo que parece. El mejor momento para empezar a ahorrar e invertir fue hace años; el segundo mejor es hoy.',
          },
        ],
      },
      {
        heading: 'Un ejemplo para verlo',
        body: 'Si invertís un monto fijo por mes a una tasa real razonable, el saldo crece cada vez más rápido. En plazos largos, buena parte del resultado puede venir del crecimiento compuesto y no de tu bolsillo.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Primeros años',
                text: 'Tu saldo se parece bastante a la suma de lo que aportaste: el interés todavía es chico.',
              },
              {
                title: 'Con el paso de los años',
                text: 'Una porción cada vez mayor del saldo viene de intereses sobre intereses, no de nuevos aportes.',
              },
            ],
          },
          {
            type: 'text',
            text: 'El número exacto depende de la tasa. Lo que importa es entender la forma: la curva se empina con el tiempo.',
          },
        ],
      },
      {
        heading: 'A favor: el ahorro',
        body: 'Cuando ahorrás e invertís, el interés compuesto trabaja para vos: lo que aportás y no tocás rinde año tras año, y esos rendimientos se suman al capital y generan más.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si reinvertís las ganancias,** activás el efecto compuesto.',
              '**Si sacás los intereses cada año,** volvés al interés simple y perdés ese efecto.',
              '**Si aportás de forma sostenida** y dejás pasar el tiempo, suele rendir más que intentar acertar el momento perfecto del mercado.',
            ],
          },
        ],
      },
      {
        heading: 'En contra: la deuda de tarjeta',
        body: 'Si debés, el interés compuesto te juega en contra: en una tarjeta de crédito o un préstamo caro, los intereses no pagados se suman al saldo y generan más intereses.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'La trampa del pago mínimo',
            text: 'El mínimo cubre los intereses y sólo una parte de lo que debés (Ley 19.731, art. 19). El capital baja de a poco y la deuda se alarga. Si pagás menos que el mínimo, los intereses sin cubrir se suman.',
          },
          {
            type: 'text',
            text: 'Cancelar deuda cara rinde mucho: es como obtener, garantizado, el rendimiento de esa tasa. Suele ser más urgente frenar el compuesto en tu contra que activarlo a tu favor.',
          },
        ],
      },
      {
        heading: 'La regla del 72',
        body: 'Es un atajo para estimar en cuánto tiempo se duplica una inversión con interés compuesto: dividí 72 entre la tasa anual. No es exacta, pero es rápida.',
        blocks: [
          {
            type: 'table',
            caption: 'Tiempo aproximado para duplicar tu plata',
            headers: [{ title: 'Tasa anual' }, { title: 'Tiempo' }],
            rows: [
              ['6%', 'unos 12 años (72 dividido 6)'],
              ['9%', 'cerca de 8 años'],
            ],
          },
          {
            type: 'text',
            text: 'Sirve igual para la deuda: a una tasa alta de tarjeta, tu deuda se puede duplicar en pocos años si no la pagás.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Información general y educativa',
            text: 'Para decisiones concretas, considerá tu situación y consultá fuentes o asesores confiables.',
          },
        ],
      },
    ],
    related: [
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
      { label: 'Calculadora de plazo fijo', to: '/herramientas/calculadora-plazo-fijo' },
      { label: 'Planificar tu retiro', to: '/guias/planificar-tu-retiro-uruguay' },
    ],
  },
  {
    slug: 'errores-y-estafas-al-invertir-uruguay',
    title: 'Rendimiento alto y garantizado no existe',
    description:
      'Un rendimiento por sobre la deuda más segura implica riesgo. Un Ponzi paga a los viejos con plata de los nuevos; la Ley 20.345 exige registro en el BCU.',
    tag: 'ESTAFAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'La promesa de rendimiento garantizado',
        body: 'En finanzas, rendimiento alto y garantizado no existe. Si alguien te ofrece ganancias fijas, altas y sin riesgo, te está por estafar o no entiende lo que vende.',
        blocks: [
          {
            type: 'text',
            text: 'Todo rendimiento por encima de lo que paga la deuda más segura implica asumir riesgo, sin excepción.',
          },
          {
            type: 'list',
            items: [
              '**Cómo suena la promesa:** cuanto más redonda, urgente y libre de riesgo, más desconfiá.',
              '**Qué explotan los estafadores:** el deseo de ganar mucho rápido y la presión de no quedarse afuera.',
              '**Tu primera defensa es interna:** si suena demasiado bueno para ser verdad, lo es.',
            ],
          },
        ],
      },
      {
        heading: 'Esquemas Ponzi y pirámides',
        body: 'Un esquema Ponzi paga a los inversores viejos con la plata de los nuevos, no con ganancias reales. En una pirámide, parecida, ganás sobre todo reclutando gente, no vendiendo algo real.',
        blocks: [
          {
            type: 'text',
            text: 'Mientras entra gente, el Ponzi parece funcionar y hasta paga puntualmente. Eso genera confianza y atrae a más. Cuando el flujo de nuevos se frena, todo colapsa y la mayoría pierde.',
          },
          { type: 'text', text: 'Señales de alarma:' },
          {
            type: 'list',
            items: [
              '**Rendimientos sospechosamente estables** mes a mes.',
              '**Presión para que sumes** conocidos.',
              '**Comisiones** por traer nuevos.',
              '**Explicaciones vagas** sobre de dónde sale la ganancia.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Insostenible por diseño',
            text: 'Lo es todo negocio que depende de que entre más gente.',
          },
        ],
      },
      {
        heading: 'El cuento de la cripto fraudulenta',
        body: 'La tecnología cripto puede ser legítima, pero es el terreno preferido de los estafadores: es difícil de revertir y suena sofisticada. Si no entendés exactamente qué comprás y cómo se genera el valor, no inviertas.',
        blocks: [
          {
            type: 'list',
            items: [
              "**Falsos exchanges o apps:** te dejan 'ver' ganancias pero no retirar.",
              "**Falsos 'asesores':** te contactan por redes o apps de citas (el llamado 'pig butchering').",
              '**Tokens inventados:** se desploman apenas comprás.',
              "**Falsa 'minería' o 'staking':** oportunidades con retornos imposibles.",
            ],
          },
          {
            type: 'text',
            text: 'Desde 2024 Uruguay tiene una ley de activos virtuales (la 20.345), que obliga a los proveedores de esos servicios a registrarse ante el BCU.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Fijate si están autorizadas acá',
            text: 'Muchas plataformas internacionales operan sin registro local. Y nadie serio te va a escribir por privado para hacerte rico.',
          },
        ],
      },
      {
        heading: 'Brokers y plataformas no reguladas',
        body: 'Antes de poner un peso, verificá que el intermediario esté autorizado. Muchas estafas usan plataformas que parecen profesionales, con web pulida y app propia, pero no están autorizadas para operar en Uruguay ni en ningún lado serio.',
        blocks: [
          {
            type: 'text',
            text: 'Te dejan depositar fácil y hasta ver ganancias. Cuando querés retirar, aparecen trabas, comisiones sorpresa o el sitio directamente desaparece.',
          },
          { type: 'text', text: 'Desconfiá de las plataformas:' },
          {
            type: 'list',
            items: [
              '**Sin domicilio** claro.',
              '**Sin regulación** identificable.',
              '**Con pagos limitados:** solo aceptan transferencias a cuentas personales o cripto.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Señal casi infalible de fraude',
            text: 'Desconfiá también si te presionan para que deposites más para poder retirar.',
          },
        ],
      },
      {
        heading: 'Cómo verificar y no ser el próximo',
        body: 'Antes de invertir, chequeá que la institución figure como autorizada por el Banco Central del Uruguay (BCU). Si no aparece o no lo podés confirmar, tratala como riesgo.',
        blocks: [
          {
            type: 'text',
            text: 'El BCU regula el sistema financiero y publica registros de entidades autorizadas y, a veces, advertencias sobre firmas no habilitadas.',
          },
          {
            type: 'list',
            items: [
              '**Buscá el nombre** de la plataforma junto con palabras como estafa o fraude.',
              '**Mirá la historia:** fijate si tiene historia real.',
              '**Desconfiá de las reseñas** todas perfectas y recientes.',
              '**No decidas apurado ni presionado:** la urgencia es una herramienta del estafador. Un intermediario legítimo entiende que quieras verificar y tomarte tu tiempo.',
            ],
          },
        ],
      },
      {
        heading: 'Si ya caíste y cierre',
        body: 'Si sospechás que fuiste víctima, actuá rápido: dejá de enviar plata, reuní todas las pruebas y hacé la denuncia policial correspondiente.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pruebas:** mensajes, comprobantes, direcciones de billeteras.',
              '**Aviso al BCU:** podés informar el caso si involucra una entidad financiera.',
              '**Sin vergüenza:** estas estafas están diseñadas por profesionales para engañar a gente inteligente.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No pagues para retirar',
            text: 'Los estafadores suelen pedir un pago extra para liberar el retiro, que nunca llega.',
          },
          {
            type: 'text',
            text: 'Esta guía es información general y educativa, no asesoramiento legal ni financiero. Ante un caso concreto, consultá con un abogado y verificá cualquier inversión en las fuentes oficiales del BCU antes de comprometer tu dinero.',
          },
        ],
      },
    ],
    related: [
      { label: 'Estafas en Uruguay', to: '/estafas-uruguay' },
      { label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
    ],
    steps: [
      {
        name: 'Sospechá de lo garantizado',
        text: 'Rendimiento alto y sin riesgo no existe. Si suena demasiado bueno, es una estafa.',
      },
      {
        name: 'Verificá en el BCU',
        text: 'Confirmá que el intermediario esté autorizado por el Banco Central. Si no aparece, no inviertas. Recordá que el BCU nunca recomienda inversiones concretas.',
      },
      {
        name: 'Buscá la reputación',
        text: 'Googleá el nombre con las palabras estafa y fraude. Desconfiá de reseñas perfectas y de plataformas sin domicilio claro.',
      },
      {
        name: 'No te dejes apurar',
        text: 'La presión y la urgencia son herramientas del estafador. Un intermediario serio te deja verificar con calma.',
      },
      {
        name: 'Si caíste, frená y denunciá',
        text: 'No pagues el retiro que te piden, juntá pruebas, hacé la denuncia policial e informá al BCU.',
      },
    ],
  },
  {
    slug: 'armar-un-presupuesto-personal-uruguay',
    title: 'Presupuesto personal: acá más bien 60/25/15',
    description:
      'Guía práctica para armar un presupuesto personal en Uruguay: método 50/30/20 adaptado, registrar gastos y ajustar a los precios reales.',
    tag: 'PRESUPUESTO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Por qué un presupuesto ordena tu plata',
        body: 'Porque te muestra a dónde va tu dinero antes de que se te escape. No es privarte de todo: anotás cuánto entra y cuánto sale por mes, y comparás.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Lo que entra:** sueldo líquido, changas, alquileres.',
              '**Si el gasto le gana al ingreso:** aparece la deuda cara (tarjeta, adelantos, clearing).',
              '**Si sobra un poco todos los meses:** aparece el ahorro.',
            ],
          },
          {
            type: 'text',
            text: 'En Uruguay los precios de supermercado, combustible y servicios se mueven seguido. Con el número claro reaccionás rápido, en vez de enterarte cuando ya no llegás a fin de mes.',
          },
        ],
      },
      {
        heading: 'El método 50/30/20 adaptado a la realidad de acá',
        body: 'Repartís el ingreso líquido en tres: alrededor de 50% para necesidades, 30% para gustos y 20% para ahorro y bajar deudas. Es una guía, no una ley.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué entra en cada parte',
            headers: [{ title: 'Parte' }, { title: 'Incluye' }],
            rows: [
              ['Necesidades', 'Alquiler, comida, UTE, OSE, transporte, mutualista'],
              ['Gustos', 'Salidas, delivery, streaming'],
              ['Ahorro y deudas', 'Ahorrar y bajar deudas'],
            ],
          },
          {
            type: 'list',
            items: [
              '**En Montevideo:** con esos alquileres y esa canasta, mucha gente arranca más cerca de 60/25/15 y está bien.',
              '**Lo que no puede faltar:** que las tres categorías existan y que el ahorro no sea siempre cero.',
              '**Si estás endeudado:** la franja del 20% va primero a cancelar lo más caro, antes que a invertir.',
            ],
          },
        ],
      },
      {
        heading: 'Registrar los gastos: lo que no medís, no lo controlás',
        body: 'Anotá todos tus gastos durante uno o dos meses, hasta el café y el ómnibus. No hace falta una app cara.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dónde anotar:** una planilla, una libreta o el resumen del débito, que hoy con la ley de inclusión financiera refleja casi todo tu consumo.',
              '**Categorías:** vivienda, alimentación, transporte, salud, deudas, ocio.',
              '**Gastos hormiga:** vas a descubrir esos chicos y repetidos que sumados asustan.',
              '**Suscripciones:** también van a aparecer las que ni usás.',
            ],
          },
          {
            type: 'text',
            text: 'Con dos o tres meses de datos reales, tu presupuesto deja de ser un deseo y se basa en cómo gastás de verdad.',
          },
        ],
      },
      {
        heading: 'Ajustar a los precios uruguayos y a la inflación',
        body: 'Separá de a poco durante el año para los gastos estacionales y proyectá lo que está en dólares, UI o UR. No asumas que esas cuotas o alquileres quedan fijos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aguinaldo:** entra en diciembre y junio. Es aproximadamente medio sueldo cada vez, porque es una porción de lo que ganaste en el semestre.',
              '**Gastos estacionales:** fin de año, vacaciones y, si tenés hijos, los útiles y la matrícula de marzo.',
            ],
          },
          {
            type: 'table',
            caption: 'Unidades que se ajustan solas',
            headers: [{ title: 'Unidad' }, { title: 'Qué sigue' }],
            rows: [
              ['UI (unidad indexada)', 'La inflación medida por el IPC'],
              ['UR (unidad reajustable)', 'El Índice Medio de Salarios'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Tu sueldo va por otro lado',
            text: 'Un alquiler en UR o una cuota en UI se mueve con una base distinta a la de tu sueldo puntual.',
          },
        ],
      },
      {
        heading: 'Herramientas para hacerlo sin complicarte',
        body: 'Para empezar alcanza una planilla con tres columnas: ingreso, gasto fijo y gasto variable. Revisala una vez por mes: con cinco minutos acomodás las categorías.',
        blocks: [
          {
            type: 'text',
            text: 'Cambio Uruguay tiene una calculadora de presupuesto y otra de costo de vida pensadas para acá. Te ayudan a estimar cuánto se te va según tu situación y ciudad, y a compararlo con tu ingreso.',
          },
          {
            type: 'text',
            text: 'No lo armes una vez y lo olvides: esa revisión vale más que la planilla más sofisticada abandonada en marzo.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Es información general',
            text: 'No reemplaza a un contador ni a las fuentes oficiales. Ante dudas concretas sobre aportes, impuestos, alquileres o deudas, consultá con un profesional o en el organismo que corresponda (BPS, DGI o BCU).',
          },
        ],
      },
    ],
    related: [
      { label: 'Costo de vida', to: '/herramientas/costo-de-vida' },
      { label: 'Fondo de emergencia', to: '/guias/fondo-de-emergencia-como-armarlo-uruguay' },
      { label: 'Salud financiera', to: '/salud-financiera' },
    ],
    steps: [
      {
        name: 'Calculá tu ingreso líquido real',
        text: 'Sumá lo que efectivamente entra por mes ya con los descuentos hechos (BPS, FONASA, IRPF). Usá el líquido que cobrás, no el nominal, y prorrateá el aguinaldo aparte.',
      },
      {
        name: 'Registrá un mes completo de gastos',
        text: 'Anotá cada salida, por chica que sea, y agrupala por categoría: vivienda, comida, transporte, salud, deudas y ocio.',
      },
      {
        name: 'Repartí según 50/30/20 y ajustá',
        text: 'Compará tus categorías reales con las metas de necesidades, gustos y ahorro, y corregí lo que esté desbalanceado empezando por las deudas caras.',
      },
      {
        name: 'Separá fondos para gastos estacionales',
        text: 'Guardá de a poco para marzo (útiles, matrículas), vacaciones y cualquier cuota en UI o en UR o en dólares que sabés que se ajusta.',
      },
      {
        name: 'Revisá el presupuesto cada mes',
        text: 'Dedicá cinco minutos mensuales a comparar lo planeado con lo real y a reacomodar. El presupuesto vivo funciona; el que se arma una vez, no.',
      },
    ],
  },
  {
    slug: 'que-seguros-conviene-tener-uruguay',
    title: 'Qué seguros tener: primero lo que te funde',
    description:
      'Qué seguros conviene tener en Uruguay y en qué orden: salud, vehículo, hogar y vida, según tu riesgo real y sin sobreasegurarte.',
    tag: 'SEGUROS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Primero priorizá por riesgo, no por miedo',
        body: 'Ordená los seguros por el tamaño del daño posible, no por la probabilidad. Para la mayoría de las familias uruguayas, el orden razonable es salud, vehículo, hogar y, si hay quien dependa de tu ingreso, vida.',
        blocks: [
          {
            type: 'text',
            text: 'Un seguro traslada a otro un golpe que vos solo no podrías absorber. La pregunta útil no es si algo puede pasar, sino qué pasaría con tus finanzas si pasara.',
          },
          {
            type: 'list',
            items: [
              '**Va primero** lo que te fundiría: una enfermedad grave, un choque con lesionados, perder la vivienda.',
              '**Casi nunca justifica una póliza** lo que podrías pagar de tu bolsillo: un celular, un electrodoméstico.',
            ],
          },
        ],
      },
      {
        heading: 'Salud: la mutualista y el FONASA',
        body: 'La cobertura de salud es la base. Si trabajás formalmente, ya estás cubierto por tu aporte al FONASA. Revisá qué incluye antes de contratar extras.',
        blocks: [
          {
            type: 'text',
            text: 'El FONASA es el fondo al que aportás por planilla y que te habilita a elegir prestador. Por esa vía, la mayoría accede a una mutualista o a ASSE.',
          },
          {
            type: 'list',
            items: [
              '**Tu prestador:** entendé qué incluye.',
              '**Tickets y órdenes:** conviene entenderlos también.',
              '**Coberturas extra:** evaluá si te sirve un seguro parcial privado o de emergencia móvil.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No pagues de más',
            text: 'Mucha gente paga de más por prestaciones que su mutualista ya cubre.',
          },
        ],
      },
      {
        heading: 'Vehículo: el SOA es obligatorio, terceros es lo sensato',
        body: 'Si tenés auto o moto, el SOA (Seguro Obligatorio de Automotores) es exigido por ley. Es un piso, no una protección completa: conviene sumar al menos responsabilidad civil hacia terceros.',
        blocks: [
          {
            type: 'list',
            items: [
              '**SOA:** cubre lesiones a las personas víctimas de un siniestro.',
              '**Responsabilidad civil hacia terceros:** te salva de pagar de tu bolsillo el auto o la casa que dañes.',
              '**Contra todo riesgo:** tiene sentido en vehículos nuevos o de valor alto. En un auto viejo, muchas veces no compensa la prima.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Lo que el SOA no cubre',
            text: 'No paga los daños materiales ni tu propio vehículo.',
          },
        ],
      },
      {
        heading: 'Hogar: barato para el daño que evita',
        body: 'El seguro de hogar suele ser de los más baratos en relación con lo que protege, sobre todo si sos propietario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cubre** incendio, daños por agua y fenómenos climáticos.',
              '**Según la póliza,** también robo de contenido y responsabilidad civil frente a vecinos.',
              '**Si alquilás,** revisá qué exige el contrato y qué cubre el propietario, para no pagar dos veces lo mismo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Fijate bien en dos cosas',
            text: 'La suma asegurada, que alcance para reconstruir o reponer de verdad. Y las exclusiones, la letra chica donde el seguro dice qué no paga.',
          },
        ],
      },
      {
        heading: 'Vida: solo si alguien depende de tu ingreso',
        body: 'El seguro de vida es para quienes quedarían sin tu ingreso si faltaras. Tiene sentido claro si tenés hijos menores o una pareja que depende de lo que aportás y quedaría descubierta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué resuelve:** sostener el nivel de vida de tu familia y otras deudas que no tengan su propia cobertura.',
              '**Si vivís solo,** sin dependientes ni deudas heredables, probablemente no lo necesites todavía.',
              '**Seguro temporal:** paga si fallecés dentro de un plazo. Es más barato y directo.',
              '**Productos con ahorro e inversión:** suelen ser más caros y menos transparentes.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No dupliques el del hipotecario',
            text: 'En Uruguay, el crédito hipotecario (del BHU o de los bancos) ya suele incluir un seguro de vida sobre saldo deudor obligatorio. Si el titular fallece, cancela la deuda con el banco. Normalmente no hace falta duplicarlo.',
          },
        ],
      },
      {
        heading: 'Cómo comparar y no sobreasegurarte',
        body: 'Pedí varias cotizaciones por el mismo riesgo y no mires solo el precio de la prima. El Banco de Seguros del Estado y las aseguradoras privadas compiten.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué comparar:** cobertura, exclusiones, suma asegurada y deducibles (lo que pagás vos antes de que entre el seguro).',
              '**No dupliques** coberturas que ya tenés por FONASA, por la tarjeta o por otra póliza.',
              '**No asegures** cosas que podrías reponer sin drama.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de firmar',
            text: 'Esta es información general. Para una cobertura concreta, consultá con un corredor de seguros matriculado o con la aseguradora. Verificá que esté habilitada ante la Superintendencia de Servicios Financieros del BCU y leé las condiciones.',
          },
        ],
      },
    ],
    related: [
      { label: 'Cuánto cuesta tener un auto', to: '/guias/costos-de-tener-auto-uruguay' },
      { label: 'Salud financiera', to: '/salud-financiera' },
      { label: 'Planificar tu retiro', to: '/guias/planificar-tu-retiro-uruguay' },
    ],
  },
  {
    slug: 'jubilacion-y-afap-como-funciona-uruguay',
    title: 'Jubilación y AFAP: no a todos les entra',
    description:
      'Si empezaste a trabajar antes de diciembre de 2023, ganás por debajo del tope A y nunca hiciste la opción del art. 8, hoy no te entra nada a una AFAP.',
    tag: 'JUBILACIÓN',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Un sistema mixto, pero no le entra a todo el mundo por igual',
        body: 'Uruguay combina BPS (reparto) y AFAP (ahorro individual). Pero si empezaste a trabajar antes de diciembre de 2023, ganás por debajo del tope A y nunca hiciste la opción del artículo 8, como la enorme mayoría, hoy no te entra nada a una AFAP.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pilar BPS:** es solidaridad intergeneracional: los que trabajan hoy financian a los ya jubilados. Esa parte depende de tus años aportados y tu sueldo, no de una cuenta a tu nombre.',
              '**Pilar AFAP:** plata que se acumula en una cuenta tuya y se invierte para pagarte una renta al retirarte.',
            ],
          },
          {
            type: 'table',
            caption: 'A dónde va tu aporte según cuándo entraste al mercado de trabajo',
            headers: [{ title: 'Tu situación' }, { title: 'Al BPS' }, { title: 'A la AFAP' }],
            rows: [
              [
                'Primer ingreso desde el 1.º de diciembre de 2023',
                '10 puntos del aporte',
                '5 puntos, desde el primer peso',
              ],
              [
                'Ya afiliado al BPS antes, sin la opción del artículo 8',
                'Todo hasta el tope A',
                'Sólo lo que supera el tope A',
              ],
              [
                'Ya afiliado al BPS antes, con la opción del artículo 8',
                'Mitad hasta el tope A',
                'Mitad hasta el tope A',
              ],
            ],
          },
          {
            type: 'list',
            items: [
              '**Tope A:** estaba en $ 96.279, consultado en el BPS el 10 de agosto de 2026.',
              '**Primer ingreso, artículo 22 de la Ley 20.130:** "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º".',
              '**Fecha de esa vigencia:** el BPS la ubica el 1.º de diciembre de 2023.',
              '**Ya afiliados:** siguen con los artículos 7 y 8 de la Ley 16.713, "aplicables exclusivamente" a ellos según el inciso final del artículo 22.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La confusión más cara',
            text: 'Que el sistema sea mixto no significa que a todo el mundo le esté entrando plata a una AFAP. Casi nunca se aclara.',
          },
        ],
      },
      {
        heading: 'Qué es una AFAP',
        body: 'Es una empresa que administra tu ahorro jubilatorio individual: recibe parte de tus aportes, los invierte y te cobra una comisión. AFAP significa Administradora de Fondos de Ahorro Previsional.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién la controla:** la regula y supervisa el Banco Central.',
              '**Cuáles hay en Uruguay:** varias, incluida República AFAP, ligada al Estado, y otras privadas.',
              '**Quién elige:** vos, y podés cambiarte según las reglas vigentes.',
            ],
          },
          {
            type: 'text',
            text: 'Al retirarte, el fondo acumulado se transforma, en general a través de una aseguradora, en una renta vitalicia que se suma a lo que te paga el BPS.',
          },
        ],
      },
      {
        heading: 'La reforma de 2023 y la edad de retiro',
        body: 'La Ley 20.130, de 2023, creó un régimen común y subió gradualmente la edad de retiro hacia los 65 años. No aplica igual a todos: depende de tu año de nacimiento.',
        blocks: [
          {
            type: 'table',
            caption: 'Edad de retiro por generación, en términos generales',
            headers: [{ title: 'Naciste' }, { title: 'Qué te toca' }],
            rows: [
              ['Antes de 1973', 'Mantenés las reglas previas'],
              ['Desde 1973 y antes de 1977', 'La edad sube de a poco por cohorte'],
              ['Desde 1977', '65 años'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Excepciones:** hay por carreras largas o tareas de alto esfuerzo físico.',
              '**Tu caso puntual:** conviene consultarlo con el BPS, porque la transición es compleja.',
            ],
          },
        ],
      },
      {
        heading: 'Qué mirar de tu AFAP',
        body: 'Mirá la comisión, la rentabilidad histórica y el subfondo: no todas las AFAP rinden ni cobran igual. Esto te toca sólo si tenés aportes entrando a una cuenta individual.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Te toca por fecha:** tu primer ingreso al mercado de trabajo fue desde diciembre de 2023.',
              '**Te toca por sueldo:** ganás por encima del tope A.',
              '**Te toca por opción:** hiciste la del artículo 8 de la Ley 16.713.',
            ],
          },
          { type: 'text', text: 'Si te toca, mirá esto:' },
          {
            type: 'list',
            items: [
              '**Comisión de administración:** es lo que te descuentan y erosiona tu ahorro año a año.',
              '**Rentabilidad histórica:** rendimientos pasados no garantizan futuros.',
              '**Subfondo:** de joven suele tener inversiones algo más expuestas al riesgo; cerca del retiro, el sistema suele pasarte a uno más conservador para proteger lo acumulado.',
              '**Títulos del Estado:** en Uruguay, ahí está colocada buena parte de lo que administran las AFAP, incluso en el subfondo más agresivo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No te quedes con la asignada',
            text: 'Revisá tus estados de cuenta y no asumas que la AFAP que te asignaron por defecto es la que más te conviene.',
          },
        ],
      },
      {
        heading: 'Información general, dónde confirmar tu caso',
        body: 'Para números reales de tu situación, consultá directamente al BPS y a tu AFAP. Esto es orientación general, no asesoramiento previsional.',
        blocks: [
          {
            type: 'list',
            items: [
              '**BPS:** ofrece cálculos de tu historia laboral.',
              '**Tu AFAP:** te informa el estado de tu cuenta individual.',
              '**Contador o abogado laboralista:** si tu caso es complejo, pueden ayudarte a proyectar cuándo y con cuánto te conviene retirarte.',
            ],
          },
          {
            type: 'text',
            text: 'Tu jubilación depende de tu historia laboral concreta, de la caja que te corresponda (BPS u otras, como la Caja de Profesionales o la Notarial) y de la transición de la reforma.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cobrar la jubilación desde el exterior',
        to: '/guias/cobrar-jubilacion-uruguaya-desde-el-exterior',
      },
      { label: 'Planificar tu retiro', to: '/guias/planificar-tu-retiro-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
      { label: 'Elegir o cambiarte de AFAP', to: '/guias/elegir-o-cambiar-de-afap-uruguay' },
    ],
    faqs: [
      {
        q: '¿Me está entrando plata a una AFAP?',
        a:
          'Depende de cuándo entraste al mercado de trabajo: si tu primer ingreso fue a partir del 1.º de diciembre de 2023, sí. Si ya estabas afiliado al BPS antes, sólo por lo que supere el tope A, salvo que hayas hecho la opción del artículo 8.\n' +
          '- Si entraste a partir de esa fecha: el artículo 22 de la Ley 20.130 manda 5 de los 15 puntos del aporte a tu cuenta individual desde el primer peso.\n' +
          '- Si ya estabas afiliado: te rigen los artículos 7 y 8 de la Ley 16.713. Sin esa opción, el aporte va entero al BPS hasta el tope A ($ 96.279 según el BPS al 10 de agosto de 2026) y por debajo no entra nada a una AFAP.\n' +
          'Para tu caso concreto, mirá tu historia laboral en el BPS.',
      },
    ],
    sources: [
      {
        label:
          'Ley 20.130 art. 22 — el reparto 10 + 5 alcanza a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º", y su inciso final deja los artículos 7 y 8 de la Ley 16.713 "aplicables exclusivamente" a los afiliados al BPS anteriores a esa fecha',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.130 art. 6 num. 4 — el Sistema Previsional Común entra en vigor el primer día del mes siguiente a los 180 días de la publicación de la ley',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/6',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.713 art. 8 — la opción que manda el 50% del primer tramo al ahorro individual',
        url: 'https://www.impo.com.uy/bases/leyes/16713-1995/8',
        publisher: 'IMPO',
      },
      {
        label:
          'BPS — cómo se distribuyen los aportes del Régimen Mixto con y sin artículo 8: sin la opción, todo al BPS hasta el tope A y el resto todo a la AFAP',
        url: 'https://www.bps.gub.uy/22615/como-se-distribuyen-mis-aportes-con-y-sin-articulo-8.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS — topes de asignaciones computables (consultados el 10 de agosto de 2026: tope A $96.279, B $144.418, C $288.836)',
        url: 'https://www.bps.gub.uy/5478/',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'planificar-tu-retiro-uruguay',
    title: 'Planificar el retiro: manda el tiempo',
    description:
      'Cómo planificar tu retiro en Uruguay: por qué la jubilación estatal puede no alcanzar y cómo empezar a ahorrar de forma complementaria.',
    tag: 'RETIRO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Por qué la jubilación puede no alcanzarte',
        body: 'Porque la jubilación suele ser menor que tu último sueldo. Si tu nivel de vida está calibrado a lo que ganás hoy, es probable que al retirarte tengas que recortar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tasa de reemplazo:** así se llama la relación entre la jubilación y tu último sueldo. Casi nunca es del cien por ciento.',
              '**Edad mínima de retiro:** con la reforma de 2023 sube de forma gradual desde los 60 hacia un máximo de 65 años, según el año en que naciste. Conviene chequear con el BPS cuál te aplica.',
            ],
          },
          {
            type: 'text',
            text: 'Planificar el retiro es achicar esa brecha con anticipación. Cuanto antes empieces, menos esfuerzo mensual necesitás. Dejarlo para los cincuenta y pico obliga a ahorrar mucho más en menos tiempo.',
          },
        ],
      },
      {
        heading: 'Ahorro voluntario complementario',
        body: 'Tu aporte jubilatorio obligatorio es un piso, no un techo. Podés sumar ahorro voluntario para tener una segunda fuente de ingresos cuando dejes de trabajar.',
        blocks: [
          {
            type: 'text',
            text: 'El aporte obligatorio va al BPS siempre. A una cuenta individual en una AFAP va sólo si se da uno de estos casos:',
          },
          {
            type: 'list',
            items: [
              '**Primer ingreso** al mercado de trabajo desde diciembre de 2023.',
              '**Sueldo** por encima del tope A.',
              '**Opción del artículo 8** de la Ley 16.713.',
            ],
          },
          {
            type: 'text',
            text: 'El ahorro voluntario para el retiro se puede sumar por varios caminos:',
          },
          {
            type: 'list',
            items: [
              '**Dentro del régimen previsional:** aportes adicionales, cuando corresponda.',
              '**Por fuera, sobre todo:** tu propio ahorro e inversión en renta fija, fondos o inversiones acordes a tu tolerancia al riesgo.',
            ],
          },
          {
            type: 'text',
            text: 'Destiná esa plata sólo al largo plazo, separada del ahorro de emergencia y de los gastos corrientes, para no tentarte a usarla antes.',
          },
        ],
      },
      {
        heading: 'El interés compuesto premia al que empieza temprano',
        body: 'Al planificar el retiro, el tiempo pesa más que ganar mucho. Aunque sea poco, empezá ya.',
        blocks: [
          {
            type: 'text',
            text: 'Con el interés compuesto, los rendimientos generan a su vez más rendimientos. Ese efecto se dispara en horizontes largos.',
          },
          {
            type: 'list',
            items: [
              '**Empezar a los veinticinco:** aportar una cantidad modesta desde esa edad puede superar a aportar el doble desde los cuarenta y cinco, porque el dinero trabajó más años.',
              '**Constancia mensual:** durante décadas, vence casi siempre al aporte grande pero tardío.',
              '**Menos riesgo al final:** te saca la presión de tener que arriesgar de más.',
            ],
          },
        ],
      },
      {
        heading: 'Estimar cuánto vas a necesitar',
        body: 'Calculá tu gasto mensual en el retiro y los años que querés financiar, y restá la jubilación que proyectás recibir. La diferencia es lo que tenés que cubrir con ahorro propio.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Gasto mensual',
                text: 'Arrancá por lo que gastás hoy y pensá cómo cambiaría. Algunos gastos bajan (transporte al trabajo, hijos independizados) y otros suben (salud).',
              },
              { title: 'Años de retiro', text: 'Estimá cuántos querés financiar.' },
              { title: 'Jubilación', text: 'Restá lo que proyectás recibir.' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Sin precisión de decimales:** es un ejercicio para dimensionar y ajustar cada tanto.',
              '**Términos reales:** trabajá descontando la inflación y no confundas rendimiento nominal con poder de compra.',
              '**UI:** en Uruguay conviene mirarla para instrumentos que siguen la inflación.',
            ],
          },
        ],
      },
      {
        heading: 'Información general y próximos pasos',
        body: 'Definí tu meta, automatizá un aporte mensual y revisá el plan una vez por año.',
        blocks: [
          {
            type: 'list',
            items: [
              '**BPS y tu AFAP:** consultales tu jubilación estimada y la edad de retiro que te corresponde.',
              '**Asesor o contador:** considerá hablar con uno por el ahorro e inversión que armes por tu cuenta, sobre todo por el tratamiento impositivo.',
              '**Cambio Uruguay:** tenés contenido sobre cómo funcionan las AFAP y opciones para invertir en Uruguay, útil para dar los primeros pasos.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Guía educativa',
            text: 'Esta información es general, no es asesoramiento financiero personalizado.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Jubilarte y vivir afuera: el giro del BPS',
        to: '/guias/cobrar-jubilacion-uruguaya-desde-el-exterior',
      },
      { label: 'Jubilación y AFAP', to: '/guias/jubilacion-y-afap-como-funciona-uruguay' },
      { label: 'Interés compuesto', to: '/guias/interes-compuesto-explicado-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
    ],
    steps: [
      {
        name: 'Estimá tu gasto en el retiro',
        text: 'Partí de tu gasto mensual actual y ajustalo: restá lo que dejarás de gastar y sumá lo que subirá, sobre todo salud.',
      },
      {
        name: 'Proyectá tu jubilación',
        text: 'Consultá al BPS y a tu AFAP para estimar cuánto cobrarías y a qué edad podés retirarte, y calculá la brecha contra el gasto que querés mantener.',
      },
      {
        name: 'Definí un aporte mensual',
        text: 'Fijá una cantidad realista que puedas separar todos los meses para el largo plazo, aunque sea modesta al principio.',
      },
      {
        name: 'Automatizá y separá el dinero',
        text: 'Poné ese ahorro en una cuenta o instrumento distinto del gasto corriente, para que no se mezcle ni se gaste.',
      },
      {
        name: 'Revisá el plan una vez por año',
        text: 'Ajustá el aporte según tu ingreso, la inflación y los cambios de tu vida, y confirmá que seguís rumbo a tu meta.',
      },
    ],
  },
  {
    slug: 'abrir-una-cuenta-bancaria-uruguay',
    title: 'Abrir cuenta: la básica es gratis por ley',
    description:
      'Cómo abrir una cuenta bancaria en Uruguay: requisitos, cuenta en pesos y dólares, cuenta gratuita por ley y qué comisiones mirar.',
    tag: 'CUENTA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué necesitás para abrir la cuenta',
        body: 'Suelen pedirte documento de identidad, un comprobante de domicilio reciente y datos sobre tu actividad y origen de fondos. Con eso, el trámite es relativamente ágil.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Comprobante de domicilio:** sirve una factura de UTE, OSE o similar.',
              '**Actividad y fondos:** si sos empleado, jubilado, monotributista o profesional. El banco tiene que saberlo por las normas de prevención de lavado de activos.',
              '**Si sos extranjero:** podés necesitar documentación adicional.',
              '**Desde el celular:** varios bancos y fintech permiten iniciar o completar el trámite en forma digital.',
            ],
          },
        ],
        links: [
          {
            label: 'Cómo sacar gratis la constancia de domicilio',
            to: '/guias/constancia-de-domicilio-uruguay',
          },
        ],
      },
      {
        heading: 'Cuenta en pesos y cuenta en dólares',
        body: 'La cuenta en pesos es para el día a día y la cuenta en dólares, para ahorrar o para gastos en esa moneda. Muchos bancos te abren ambas bajo el mismo titular.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En pesos:** sueldo, débito, pagos y servicios.',
              '**En dólares:** es habitual en Uruguay por costumbre y por cobertura frente a la inflación del peso.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cambiar de moneda cuesta',
            text: 'Al convertir pagás la diferencia entre la cotización de compra y la de venta. Además, las comisiones y los mínimos pueden variar según la moneda de la cuenta.',
          },
        ],
      },
      {
        heading: 'La cuenta gratuita de la ley de inclusión financiera',
        body: 'La Ley 19.210, de inclusión financiera, impulsó una cuenta básica gratuita y, para quienes cobran sueldo o jubilación por esa vía, una cuenta con prestaciones sin costo.',
        blocks: [
          {
            type: 'text',
            text: 'La cuenta sin costo que impulsó la ley para quienes cobran sueldo o jubilación por esa vía incluye:',
          },
          {
            type: 'list',
            items: [
              'Apertura y mantenimiento sin cargo.',
              'Ninguna exigencia de saldo mínimo.',
              'Una cantidad de operaciones y retiros mensuales incluidos.',
              'Tarjeta de débito.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si te quieren cobrar por mes',
            text: 'Si te dicen que abrir una cuenta para cobrar el sueldo tiene costo mensual, preguntá específicamente por la cuenta gratuita a la que tenés derecho. No todas las cuentas son gratis, pero esta modalidad existe por ley y muchos usuarios pagan comisiones que podrían evitar.',
          },
        ],
      },
      {
        heading: 'Las comisiones que conviene mirar',
        body: 'El precio real de una cuenta está en las comisiones, no en la publicidad. Pedí la grilla de tarifas antes de firmar y compará entre entidades.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Mantenimiento:** el costo mensual.',
              '**Operaciones extra:** los cargos por las que exceden las incluidas.',
              '**Cajeros:** el retiro en uno de otra red.',
              '**Tarjetas:** la emisión y la renovación.',
              '**Transferencias:** su costo, sobre todo a otros bancos.',
            ],
          },
          {
            type: 'text',
            text: 'Dos cuentas que parecen iguales pueden costarte muy distinto según cuántas operaciones hagas por mes y de qué tipo.',
          },
        ],
      },
      {
        heading: 'Banco tradicional o fintech: en qué se diferencian',
        body: 'El BROU y los bancos privados ofrecen la estructura más completa. Las fintech y billeteras suelen ganar en comodidad digital. Para elegir, cruzá el uso que le vas a dar con la protección y el costo.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué ofrece cada opción',
            headers: [
              { title: 'Aspecto' },
              { title: 'BROU y bancos privados' },
              { title: 'Fintech y billeteras' },
            ],
            rows: [
              [
                'A favor',
                'Sucursales, atención presencial, crédito y cuentas en dólares',
                'Suelen ganar en apertura rápida y, a veces, en menos comisiones',
              ],
              [
                'Protección',
                'Depósitos con garantía de la COPAB hasta ciertos límites',
                'No siempre la misma',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Una billetera puede no estar cubierta',
            text: 'La garantía de la COPAB no necesariamente cubre a una billetera. Las fintech y billeteras no siempre son bancos ni ofrecen todos los servicios.',
          },
          {
            type: 'list',
            items: [
              '**Para comparar:** en Cambio Uruguay tenés una comparativa de los mejores bancos que te ayuda a decidir.',
              '**Antes de decidir:** confirmá las condiciones vigentes con cada banco y con fuentes oficiales como el Banco Central del Uruguay.',
              '**Alcance de esta guía:** es informativa y general, y no sustituye el asesoramiento profesional.',
            ],
          },
        ],
        links: [
          {
            label: '¿Qué sucursales de Itaú tienen caja?',
            to: '/guias/sucursales-itau-con-caja-uruguay',
          },
        ],
      },
    ],
    related: [
      { label: 'Mejores bancos de Uruguay', to: '/mejores-bancos-uruguay' },
      { label: 'Billeteras digitales', to: '/guias/billeteras-digitales-uruguay-como-funcionan' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
    ],
  },
  {
    slug: 'billeteras-digitales-uruguay-como-funcionan',
    title: 'Billeteras digitales: no son un banco',
    description:
      'Cómo funcionan las billeteras digitales en Uruguay (Prex, Mi Dinero y otras), en qué se diferencian de un banco y cuál elegir según tu uso.',
    tag: 'BILLETERAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es una billetera digital',
        body: 'Es una app para guardar dinero, pagar, transferir y operar con una tarjeta prepaga asociada, sin una cuenta bancaria tradicional. En Uruguay las más conocidas son Prex y Mi Dinero, entre otras.',
        blocks: [
          {
            type: 'text',
            text: 'Cargás saldo y con eso pagás en comercios, hacés giros a otras personas o comprás online. Su ventaja es la simplicidad: la abrís rápido desde el celular, sin las exigencias de un banco.',
          },
          {
            type: 'text',
            text: 'Son emisores de dinero electrónico, una figura regulada por el Banco Central. Es distinta de un banco, aunque a veces se parezcan en la práctica.',
          },
        ],
      },
      {
        heading: 'En qué se diferencian de un banco',
        body: 'Una billetera de dinero electrónico no es un banco: por normativa no puede tomar depósitos para prestarlos ni pagar intereses por tu saldo. La plata que cargás queda disponible para gastar, no invertida por la entidad.',
        blocks: [
          {
            type: 'text',
            text: 'Por eso el dinero electrónico tiene reglas específicas del Banco Central que buscan resguardarlo. La empresa debe mantener esos fondos separados y respaldados en las cuentas o instrumentos que prevé la normativa vigente.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de dejar sumas grandes',
            text: 'El saldo en billetera no está cubierto directamente por la garantía de depósitos de la COPAB. Un depósito bancario sí lo está.',
          },
        ],
      },
      {
        heading: 'Recargas, giros y tarjetas prepagas',
        body: 'Cargás saldo y pagás con la app o con la tarjeta prepaga, física o virtual. Los giros entre usuarios suelen ser inmediatos y baratos o gratuitos.',
        blocks: [
          { type: 'text', text: 'Podés cargar saldo de estas formas:' },
          {
            type: 'list',
            items: [
              '**Por transferencia:** desde tu banco.',
              '**En redes de cobranza.**',
              '**Al recibir plata:** un giro, o tu sueldo si tu empleador lo permite.',
            ],
          },
          {
            type: 'text',
            text: 'La tarjeta funciona como una común en comercios y compras online, incluso en el exterior según la billetera. Los giros son cómodos para dividir gastos o mandar plata a familiares.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá límites y costos',
            text: 'Los límites de carga y de saldo, y las operaciones que tienen costo, varían entre proveedores. Revisalos siempre.',
          },
        ],
      },
      {
        heading: 'Seguridad y protección de tu dinero',
        body: 'Elegí billeteras autorizadas por el Banco Central, activá todas las protecciones y nunca compartas tus claves. Son ideales para gastos y giros del día a día; para sumas importantes a largo plazo, pensá en un banco.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Desconfiá de apps** que prometen rendimientos o que no aclaran quién las respalda.',
              '**Activá lo que ofrezca:** clave, biométrico y notificaciones de cada movimiento.',
              '**No compartas** tu clave, el código que llega por SMS ni el token, ni siquiera con alguien que dice ser del soporte.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No es una caja fuerte',
            text: 'El saldo está regulado, pero la garantía de depósitos de la COPAB no lo cubre directamente, como sí a un depósito bancario. No guardes ahí tus ahorros.',
          },
        ],
      },
      {
        heading: 'Para qué conviene cada una',
        body: 'La billetera conviene para lo cotidiano, como pagar o mandar giros. No reemplaza a un banco si necesitás crédito, cuentas en dólares con respaldo o guardar ahorros con la garantía de la COPAB.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Otros usos de la billetera:** dividir cuentas y comprar online sin exponer tu tarjeta bancaria.',
              '**Sin cuenta en un banco:** también sirve si todavía no tenés o no querés una. Es un gran primer paso hacia la vida financiera digital.',
              '**Usar las dos:** es lo que hacen muchos uruguayos, con el banco para el sueldo y el ahorro, y la billetera para el gasto diario y los giros.',
              '**Para comparar:** en Cambio Uruguay tenés una guía de apps de economía que compara las opciones disponibles.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Confirmá antes de decidir',
            text: 'Esta nota es información general y puede cambiar. Confirmá condiciones, límites y costos con cada proveedor y con la normativa vigente del Banco Central.',
          },
        ],
      },
    ],
    related: [
      { label: 'Apps de economía', to: '/apps-economia-uruguay' },
      { label: 'Abrir una cuenta bancaria', to: '/guias/abrir-una-cuenta-bancaria-uruguay' },
      { label: 'Mejores bancos de Uruguay', to: '/mejores-bancos-uruguay' },
    ],
  },
  {
    slug: 'como-evitar-estafas-financieras-uruguay',
    title: 'Evitar estafas: si te cobran por adelantado',
    description:
      'Cómo evitar estafas financieras en Uruguay: phishing, smishing, falsos préstamos, cómo verificar entidades ante el BCU y qué hacer si caíste.',
    tag: 'ESTAFAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Cómo operan las estafas más comunes',
        body: 'Casi todas buscan que vos mismo entregues tus claves o tu plata, con urgencia y miedo para que no pienses. Si un mensaje te apura, esa es la señal de alarma número uno.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Phishing:** llega por mail e imita a tu banco.',
              '**Smishing:** llega por SMS o WhatsApp con un link urgente.',
              '**Cuento del tío digital:** alguien se hace pasar por un funcionario, un familiar en apuros o soporte técnico.',
            ],
          },
          {
            type: 'text',
            text: 'El apuro típico: te presionan a actuar ya, a hacer clic o a pasar un código para evitar un problema.',
          },
        ],
      },
      {
        heading: 'Falsos préstamos y ofertas demasiado buenas',
        body: 'Si te piden un pago por adelantado para darte un préstamo, es estafa: ningún prestador serio lo hace. Y en finanzas, retorno alto sin riesgo no existe.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Préstamo trucho:** ofrecen crédito fácil, sin importar el clearing, y antes de darte nada te cobran "gastos", "seguro" o "gestión".',
              '**Inversiones milagrosas:** prometen rendimientos altos garantizados y sin riesgo.',
              '**Criptomonedas y esquemas** donde ganás por sumar gente.',
            ],
          },
          {
            type: 'text',
            text: 'Si la oferta parece demasiado buena para ser cierta, casi siempre lo es. El apuro por que decidas ya confirma la sospecha.',
          },
        ],
      },
      {
        heading: 'Verificar la entidad ante el BCU',
        body: 'Antes de dar plata o datos, verificá en los registros del Banco Central del Uruguay (BCU) que la entidad exista y esté habilitada. Toma cinco minutos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué registra el BCU:** las entidades autorizadas a operar, como bancos, financieras, emisores de dinero electrónico y casas de cambio.',
              '**Qué advierte:** publica avisos sobre entidades no autorizadas.',
            ],
          },
          { type: 'text', text: 'Desconfiá si quien te ofrece invertir o prestar:' },
          {
            type: 'list',
            items: [
              'No figura entre las entidades supervisadas: es una enorme señal de alerta.',
              'Insiste en que le transfieras a una cuenta personal.',
              'Te apura.',
              'No te da documentación clara.',
            ],
          },
        ],
      },
      {
        heading: 'Tus claves y tokens no se comparten nunca',
        body: 'No le des a nadie tu contraseña, tu PIN, el código que llega por SMS ni el token de tu app. No hay excepciones, aunque digan ser de tu banco, de la policía o del soporte.',
        blocks: [
          {
            type: 'text',
            text: 'Ninguna institución legítima te va a pedir esos datos por teléfono, mail o mensaje, porque no los necesita.',
          },
          {
            type: 'list',
            items: [
              '**Entrá por tu cuenta:** no uses links que te mandan para ir a tu banco. Escribí vos la dirección o usá la app oficial.',
              '**Doble factor de autenticación:** activalo.',
              '**Notificaciones de movimientos:** activalas para enterarte al instante de cualquier operación.',
            ],
          },
        ],
      },
      {
        heading: 'Qué hacer si caíste y dónde denunciar',
        body: 'Si diste tus datos o transferiste, contactá de inmediato a tu banco o billetera y hacé la denuncia policial. Cada minuto cuenta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Al banco o billetera:** pedí que intenten frenar o revertir la operación y que bloqueen tarjetas y accesos.',
              '**Claves:** cambiá todas las comprometidas.',
              '**Pruebas:** guardá todo, capturas, mensajes y comprobantes.',
              '**Reclamos formales:** podés recurrir a la Justicia y a los canales oficiales del BCU.',
              '**Más información:** en Cambio Uruguay tenés una guía específica sobre estafas.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El reintegro no es automático',
            text: 'En Uruguay no está garantizado recuperar el dinero. En muchos fraudes donde el titular entregó sus claves, la responsabilidad es discutida.',
          },
          {
            type: 'text',
            text: 'Esta es información general y no sustituye asesoramiento profesional.',
          },
        ],
      },
    ],
    related: [
      { label: 'Estafas en Uruguay', to: '/estafas-uruguay' },
      {
        label: 'Errores y estafas al invertir',
        to: '/guias/errores-y-estafas-al-invertir-uruguay',
      },
      {
        label: 'Mejorar tu historial crediticio',
        to: '/guias/mejorar-historial-crediticio-uruguay',
      },
    ],
    steps: [
      {
        name: 'Frená la operación y avisá al banco',
        text: 'Contactá ya a tu banco o billetera para intentar revertir el movimiento y bloquear tarjetas, accesos y saldos.',
      },
      {
        name: 'Cambiá todas las claves comprometidas',
        text: 'Actualizá contraseñas de home banking, mail y apps, y activá el doble factor de autenticación donde puedas.',
      },
      {
        name: 'Guardá todas las pruebas',
        text: 'Sacá capturas de los mensajes, mails, links y comprobantes de las transferencias antes de que desaparezcan.',
      },
      {
        name: 'Hacé la denuncia policial',
        text: 'Radicá la denuncia formal aportando toda la evidencia; es necesaria para cualquier reclamo posterior.',
      },
      {
        name: 'Reportá y buscá asesoramiento',
        text: 'Informá a tu entidad por escrito y, si el monto lo amerita, consultá los canales del BCU y asesorate legalmente.',
      },
    ],
  },
  {
    slug: 'educacion-financiera-para-jovenes-uruguay',
    title: 'Jóvenes: ahorrar primero, invertir después',
    description:
      'Educación financiera para jóvenes en Uruguay: presupuesto, ahorro, evitar deuda mala y primeros pasos para invertir, con recursos gratuitos.',
    tag: 'JÓVENES',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Lo que la escuela no te enseñó sobre la plata',
        body: 'La educación financiera sirve para no cometer errores caros al principio, cuando menos margen tenés. No es para volverte rico ni para especular. Las bases son pocas y sencillas.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Lo que nadie te explicó:** cómo armar un presupuesto, qué es el clearing o por qué una cuota en muchos pagos puede terminar costando el doble.',
              '**Por qué aprenderlo temprano:** vale mucho por el tiempo que tenés por delante.',
            ],
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Primero', text: 'Ordenar y ahorrar.' },
              {
                title: 'Mucho después',
                text: 'Invertir. Siempre educación antes que especulación.',
              },
            ],
          },
        ],
      },
      {
        heading: 'Presupuesto y ahorro: los cimientos',
        body: 'Empezá por saber cuánto entra y cuánto sale. La meta es que todos los meses quede algo, aunque sea poco, y que tenga destino: un fondo de emergencia.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Anotá',
                text: 'Registrá ingresos y gastos un par de meses. Vas a ver a dónde se va la plata: casi siempre, en gastos chicos y repetidos.',
              },
              {
                title: 'Pagate a vos primero',
                text: 'Apenas cobrás, separá el ahorro antes de gastar el resto. Automatizarlo funciona mejor que confiar en la fuerza de voluntad a fin de mes.',
              },
              {
                title: 'Armá el fondo',
                text: 'Tiene que equivaler a varios meses de tus gastos básicos, para que un imprevisto no te empuje a endeudarte.',
              },
            ],
          },
        ],
      },
      {
        heading: 'Evitar la deuda mala y cuidar tu historial',
        body: 'No toda deuda es mala, pero la de consumo cara sí: pagás intereses altísimos por cosas que ya consumiste. Y en Uruguay, quedar mal registrado como deudor te cierra puertas para créditos futuros, incluso el hipotecario.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Deuda que construye:** estudiar, una herramienta de trabajo.',
              '**Deuda que solo adelanta un gusto:** financiar salidas, ropa o el celular en muchas cuotas, o entrar en el saldo de la tarjeta.',
            ],
          },
          {
            type: 'table',
            caption: 'Los dos registros que conviven en Uruguay',
            headers: [{ title: 'Registro' }, { title: 'De quién es' }, { title: 'Qué anota' }],
            rows: [
              [
                'Clearing de Informes',
                'Privado, gestionado por una empresa (no por el Estado)',
                'Incumplimientos',
              ],
              [
                'Central de Riesgos Crediticios',
                'Base pública del Banco Central',
                'Deudores del sistema financiero regulado, con su categoría de riesgo',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidá tu historial en ambos',
            text: 'No son lo mismo, pero alcanza con quedar mal registrado en cualquiera de los dos para tener problemas.',
          },
        ],
      },
      {
        heading: 'Primeros pasos para invertir, con los pies en la tierra',
        body: 'Invertir recién tiene sentido cuando tenés los gastos bajo control, ninguna deuda cara y un fondo de emergencia. Nunca inviertas en algo que no entendés.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Riesgo:** entendé qué es y por qué a mayor rendimiento prometido, mayor riesgo.',
              '**Interés compuesto:** premia al que empieza temprano y sostiene en el tiempo.',
              '**Opciones en Uruguay:** hay instrumentos accesibles en pesos, en UI y en dólares. Informate bien antes de poner un peso.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Ojo con las estafas',
            text: 'Desconfiá de lo que promete ganancias rápidas y seguras: eso no existe y suele ser estafa.',
          },
        ],
      },
      {
        heading: 'Recursos gratuitos y sin fines de lucro',
        body: 'No hace falta pagar cursos caros: hay materiales gratuitos y serios del Banco Central del Uruguay, la UdelaR y organizaciones civiles, entre otros.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Banco Central del Uruguay:** programas y materiales de educación financiera.',
              '**BPS:** información sobre aportes y previsión.',
              '**Contenido sin costo:** también lo publican muchas bibliotecas.',
              '**Cambio Uruguay:** calculadoras y guías pensadas para el país, gratis.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Desconfiá de los gurús',
            text: 'Algunos cobran fortunas por fórmulas mágicas para hacerte rico. Los que de verdad saben te enseñan a pensar, no te venden atajos.',
          },
          {
            type: 'text',
            text: 'Esta es información general y educativa. Para decisiones importantes, buscá fuentes oficiales o un profesional matriculado.',
          },
        ],
      },
    ],
    related: [
      { label: 'Armar un presupuesto', to: '/guias/armar-un-presupuesto-personal-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
      { label: 'Salud financiera', to: '/salud-financiera' },
    ],
  },
  {
    slug: 'importar-de-aliexpress-a-uruguay',
    title: 'AliExpress a Uruguay: USD 800 al año o 60 %',
    description:
      'El mínimo de USD 20 es por tracking y AliExpress parte el pedido en varios: un carrito de USD 40 puede pagar USD 60. El «USD 200 libre» es sólo de EE.UU.',
    tag: 'IMPORTACIÓN',
    updatedAt: '2026-08-12',
    sections: [
      {
        heading: 'AliExpress entra por el régimen de envíos postales',
        body: 'Lo que comprás en AliExpress y te mandan "puerta a puerta" entra a Uruguay por el régimen de envíos postales internacionales, como toda compra personal sin fines comerciales. En cada envío elegís: usar tu franquicia anual o pagar el régimen simplificado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No se combinan:** son caminos alternativos, nunca van juntos en un mismo paquete.',
              '**Reglas nuevas:** el régimen se reescribió en 2026 con la Ley 20.446, el Decreto 50/026 y la Resolución General DNA 09/2026.',
              '**Foros desactualizados:** por ese cambio, muchas "reglas" que todavía circulan quedaron viejas.',
            ],
          },
        ],
      },
      {
        heading: 'Tu paquete llega por correo no exprés (y eso ya no cambia el impuesto)',
        body: 'El envío estándar o gratis de AliExpress llega como envío postal no exprés y te lo entrega el Correo Uruguayo, no un courier privado. Desde el 1.º de mayo de 2026 eso no cambia el impuesto: hay un solo régimen para el Correo y los couriers.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No exprés:** el número de seguimiento tiene dos letras + nueve números + dos letras, tipo RJ284204981CN.',
              '**Exprés:** son solo los EMS y empiezan con E, como EC123456789US.',
            ],
          },
          {
            type: 'table',
            caption: 'Tope de la franquicia, antes y ahora',
            headers: [
              { title: 'Envío' },
              { title: 'Hasta el 30 de abril de 2026' },
              { title: 'Desde el 1.º de mayo de 2026' },
            ],
            rows: [
              ['No exprés', 'USD 50 por envío', 'USD 800 por año, sin tope por envío'],
              ['Exprés', 'USD 200 por envío', 'USD 800 por año, sin tope por envío'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Por qué cobraban el 60%:** con los topes viejos, hubo muchos casos de gente con franquicia disponible a la que igual se lo cobraron.',
              '**Norma derogada:** esos topes eran de los artículos 3 y 4 del Decreto 356/014, que derogó el artículo 19 del Decreto 50/026.',
              '**Fuente oficial:** la tabla del MEF ubica esos USD 50 y USD 200 en la columna "hasta 30/04/2026".',
            ],
          },
        ],
        links: [
          { label: 'Franquicia y aduana: los topes de hoy', to: '/franquicia-aduana-uruguay' },
        ],
      },
      {
        heading: 'Ojo con la página del Correo: todavía publica el tope viejo',
        body: 'La página del Correo Uruguayo donde declarás tu compra todavía publica topes viejos de franquicia: USD 50 por correo no exprés y USD 200 por EMS. Si al declarar el sistema no te la ofrece por superar los USD 50, no lo pagues resignado: reclamá.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Página del Correo:** "Cómo declarar su compra u obsequio" pone esos topes en el paso 3.',
              '**Se contradice sola:** dos párrafos después, en el paso 4, dice que podés gestionar vos el pago siempre que la mercadería no supere los USD 800.',
              '**Página de la Aduana:** "Encomiendas Postales", de octubre de 2025, repite los topes y agrega un mínimo de USD 10 que también quedó viejo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cómo reclamar',
            text: 'Citá el Decreto 50/026 y la guía del MEF del 24 de abril de 2026, ante la Aduana (info@aduanas.gub.uy) y ante el Correo (0800 2108 o WhatsApp 098 01 2108).',
          },
        ],
        links: [
          { label: 'Qué hacer si te retienen el paquete', to: '/problemas-con-la-aduana-uruguay' },
        ],
      },
      {
        heading: 'La franquicia anual: USD 800, hasta 3 envíos y 20 kg',
        body: 'La franquicia te permite traer compras exentas de aranceles de importación, con un cupo por año calendario y un tope de peso por envío.',
        blocks: [
          {
            type: 'stats',
            stats: [
              { label: 'Valor máximo acumulado', value: 'USD 800', note: 'Por año calendario' },
              { label: 'Envíos como máximo', value: '3', note: 'Por año calendario' },
              { label: 'Peso máximo', value: '20 kg', note: 'Por envío' },
            ],
          },
          {
            type: 'text',
            text: 'Conviene administrar el cupo: no uses un envío de franquicia en una compra de USD 15 si después vas a querer traer algo más caro.',
          },
          { type: 'text', text: 'Los tres límites salen del Decreto 50/026 (arts. 3 y 4).' },
        ],
      },
      {
        heading: 'Ojo: el "USD 200 sin impuestos" es solo para EE.UU.',
        body: 'No asumas que "hasta 200 dólares no pago nada" en AliExpress. La exoneración de IVA de hasta USD 200 por envío es para compras con origen en EE.UU., no en China.',
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde sale:** es un beneficio del acuerdo comercial con Estados Unidos (TIFA, Ley 18.761). Vale para Amazon con origen EE.UU.',
              '**Tu compra en AliExpress:** se despacha mayormente desde China. Aunque uses la franquicia y quede exenta de aranceles, en principio no goza de esa exoneración de IVA.',
            ],
          },
          { type: 'text', text: 'Es el malentendido más caro con AliExpress.' },
        ],
      },
      {
        heading: 'Si no usás la franquicia: 60% del valor, mínimo USD 20',
        body: 'El envío que no entra por franquicia paga el régimen simplificado: una tasa única del 60% sobre el valor de la compra, con un mínimo de USD 20 por envío.',
        blocks: [
          {
            type: 'list',
            items: [
              '**La cuenta:** valor × 0,60. Si da menos de USD 20, pagás USD 20.',
              '**El mínimo es por envío, no por compra:** no baja porque el producto sea barato. En un paquete de USD 15, el impuesto es más caro que la mercadería.',
              '**Se facturan aparte:** el flete y los cargos del transportista.',
              '**Norma:** Ley 20.446 art. 627.',
            ],
          },
        ],
      },
      {
        heading: 'AliExpress parte tu pedido: un tracking, una declaración, un mínimo',
        body: 'AliExpress no consolida: un carrito con tres productos puede salir en tres paquetes. Aduana y Correo trabajan por envío físico, así que cada tracking se declara y paga por separado. Antes de pagar, fijate en cuántos envíos se divide.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Por qué se parte:** cada tienda y cada depósito despacha por su cuenta, con su propio número de seguimiento.',
              '**Por cada tracking:** una declaración, un mínimo de USD 20 y, si lo amparás en franquicia, un uso de franquicia.',
              '**Paquete mezclado:** puede traer productos de dos órdenes distintas. Declarás el valor de lo que viene en ESE envío, con las facturas que lo respalden.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La trampa que más plata cuesta',
            text: 'Una compra de USD 40 partida en tres paquetes puede pagar USD 60 de impuesto más tres gestiones del Correo, o consumir de una vez los tres envíos de franquicia del año. No aparece en ninguna guía oficial.',
          },
        ],
        links: [
          {
            label: 'Cómo se declara cada paquete',
            to: '/declarar-compra-exterior-uruguay',
          },
        ],
      },
      {
        heading: 'El impuesto no es lo único: la gestión del Correo',
        body: 'Si el paquete lo trae el Correo Uruguayo, además del tributo pagás un cargo administrativo. Es más barato si declarás antes de que el envío llegue al país.',
        blocks: [
          {
            type: 'table',
            caption: 'Cargo del Correo según cuándo declarás',
            headers: [
              { title: 'Cuándo' },
              { title: 'Sin franquicia' },
              { title: 'Con franquicia' },
            ],
            rows: [
              ['Antes de que llegue al país', 'USD 1,50 más el 5% del impuesto', 'USD 1,50'],
              [
                'Ya arribado, dentro de los 10 días de emitida la notificación de retención',
                'USD 5 más el 5% del impuesto',
                'USD 5',
              ],
            ],
          },
          {
            type: 'text',
            text: 'El Correo lo publica como el precio de "transferencia de los montos recaudados e información a DNA".',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No dejes correr el plazo',
            text: 'Qué se cobra entre el día 11 y el día 30 no está publicado. Pasados los 30 días, el envío se declara en "abandono no infraccional". Consultá al 0800 2108.',
          },
        ],
      },
      {
        heading: 'La cuenta real de un paquete de USD 19,15',
        body: 'Por un paquete de USD 19,15, declarado cuando ya estaba retenido, Ahíva mostró "Pendiente USD 26,00", más que el propio producto. No era un error: se sumaron el impuesto mínimo y los cargos del Correo.',
        blocks: [
          {
            type: 'text',
            text: 'Fue en agosto de 2026: dos compras de AliExpress llegaron partidas en tres paquetes, uno con un producto de cada orden. El comprador sumó y declaró el valor de lo que venía en ese.',
          },
          {
            type: 'table',
            caption: 'De dónde salen los USD 26,00',
            headers: [{ title: 'Concepto' }, { title: 'Monto' }],
            rows: [
              ['Prestación única: 19,15 × 60% da 11,49, menos que el mínimo', 'USD 20'],
              ['Correo, por declarar con el paquete ya arribado', 'USD 5'],
              ['Correo, 5% del impuesto', 'USD 1'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Declarando antes de que llegara:** habrían sido USD 22,50.',
              '**Con franquicia, también declarando antes:** IVA de 22% sobre 19,15, unos USD 4,21, más USD 1,50 de gestión. Con el paquete ya retenido, la gestión es de USD 5.',
              '**El costo de usar la franquicia:** gastás uno de los tres envíos del año en un paquete de USD 19.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si te cobran USD 20 con franquicia',
            text: 'Hay compradores que lo reportan. La ley pone ese mínimo en la prestación única (Ley 20.446 art. 627), no en el IVA de la franquicia. Si te pasa, pedí el detalle de la liquidación antes de pagar.',
          },
        ],
        links: [
          {
            label: 'Calculá tu caso con la gestión incluida',
            to: '/herramientas/calculadora-impuestos-importacion',
          },
        ],
      },
      {
        heading: 'Cómo pasarlo a franquicia antes de pagar (y en cuánto queda)',
        body: 'Mientras el pago figure pendiente, podés corregir la declaración: en el listado de Ahíva, tocá "Editar" en la fila del envío y marcá franquicia. El paquete de USD 19,15 ya retenido pasa de USD 26 a USD 9,21.',
        blocks: [
          {
            type: 'list',
            items: [
              '**En Ahíva:** "Editar" y "Borrar" están junto a "Pagar impuestos y gestiones". Al elegir franquicia te pide el medio de pago, obligatorio en las compras.',
              '**Quién puede (artículo 4 del Decreto 50/026):** persona física mayor de edad, para uso personal sin fines comerciales. Comprador, titular del medio de pago y destinatario deben ser la misma persona.',
              '**Cupo:** el envío dentro de los 20 kg, saldo disponible en los USD 800 del año y alguno de los 3 envíos sin usar.',
              '**Si te la niegan por el tope de USD 50 del correo no exprés:** está derogado desde el 1.º de mayo de 2026 y corresponde reclamar.',
            ],
          },
          { type: 'text', text: 'En cuánto queda en este ejemplo:' },
          {
            type: 'list',
            items: [
              '**IVA:** USD 4,21, el 22% sobre 19,15. La franquicia exime de aranceles, pero no del IVA, porque el origen es China.',
              '**Gestión del Correo:** el cargo base sin el 5%. Son USD 5 si el paquete ya está retenido, USD 1,50 si llegaste antes.',
              '**Si te conviene:** acá ahorrás unos USD 17 y gastás uno de los tres envíos del año. En una compra de USD 800, ese mismo uso ahorra cientos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si ya pagaste',
            text: 'Ninguna fuente oficial publica cómo recalcular o devolver. Solo queda reclamar, sin garantía, ante el Correo (0800 2108, declaracionenvios@correo.com.uy) y la Aduana (info@aduanas.gub.uy).',
          },
        ],
        links: [
          {
            label: 'Requisitos y topes de la franquicia',
            to: '/franquicia-aduana-uruguay',
          },
          {
            label: 'Si te lo retienen y no destraba',
            to: '/problemas-con-la-aduana-uruguay',
          },
        ],
      },
      {
        heading: 'Qué valor cuenta para los topes (y qué no)',
        body: 'Para la franquicia y los umbrales cuenta el total de la factura de compra: el producto más lo que el vendedor agregue en esa misma factura, por ejemplo el envío que cobra AliExpress.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Flete y seguro:** según el Correo, cuentan si figuran en el comprobante de compra. El flete que te cobra un courier por separado, no.',
              '**Más de USD 800 o de 20 kg:** el envío no entra en franquicia ni en el régimen simplificado. Pasa al régimen general y ahí sí necesitás despachante.',
            ],
          },
          { type: 'text', text: 'Los topes que vas a ver citados:' },
          {
            type: 'list',
            items: [
              '**Topes viejos:** hay páginas oficiales que todavía hablan de un mínimo de USD 10 o un tope de USD 200 por envío. Eso era el Decreto 356/014, derogado.',
              '**El único USD 200 vigente:** el techo de la exoneración de IVA para compras de origen estadounidense.',
            ],
          },
        ],
      },
      {
        heading: 'Estimá el costo antes de pagar',
        body: 'Antes de confirmar el carrito, sumá todo: producto + envío del vendedor + impuesto (franquicia o 60%) + flete y cargos del courier.',
        blocks: [
          {
            type: 'text',
            text: 'Muchas veces una compra que parecía baratísima deja de convenir con todos los costos cargados, sobre todo frente a algo similar que conseguís en plaza.',
          },
          {
            type: 'list',
            items: [
              '**Para no hacerlo a mano:** usá nuestra calculadora de impuestos de importación y el carrito de importación. Ingresás el valor, elegís si aplicás franquicia y ves el costo total estimado.',
              '**Son valores de referencia:** verificá siempre las condiciones vigentes con Aduanas y con tu courier antes de comprar.',
            ],
          },
        ],
        links: [
          {
            label: 'Calculadora de impuestos de importación',
            to: '/herramientas/calculadora-impuestos-importacion',
          },
          { label: 'Carrito de importación', to: '/herramientas/carrito-importacion' },
        ],
      },
    ],
    related: [
      {
        label: 'Comprar online del exterior: impuestos',
        to: '/guias/comprar-online-exterior-impuestos',
      },
      { label: 'Comprar en Amazon desde Uruguay', to: '/guias/comprar-en-amazon-desde-uruguay' },
      {
        label: 'Calculadora de impuestos de importación',
        to: '/herramientas/calculadora-impuestos-importacion',
      },
      { label: 'Carrito de importación', to: '/herramientas/carrito-importacion' },
      { label: 'Couriers de Uruguay', to: '/couriers-uruguay' },
      { label: 'Franquicia y aduana', to: '/franquicia-aduana-uruguay' },
      { label: 'Problemas con la aduana', to: '/problemas-con-la-aduana-uruguay' },
    ],
    faqs: [
      {
        q: '¿Cuánto puedo importar por año de AliExpress sin pagar aranceles?',
        a:
          'Hasta USD 800 acumulados por año calendario, que es la franquicia anual, en un máximo de 3 envíos y hasta 20 kg cada uno (Decreto 50/026).\n' +
          'Lo que entra en la franquicia queda exento de aranceles de importación. Ahora bien, "exento de aranceles" no siempre es "no pago nada":\n' +
          '- IVA: la exoneración de hasta USD 200 aplica a compras de origen EE.UU., no a China, así que una compra de AliExpress dentro de la franquicia puede igual tributar IVA.\n' +
          '- Flete y courier: a los impuestos sumales siempre el flete y los cargos del courier.',
      },
      {
        q: '¿Por qué a AliExpress no le aplica la exoneración de USD 200?',
        a: 'Porque esa exoneración de IVA sale del acuerdo comercial con Estados Unidos (TIFA, Ley 18.761) y beneficia a las compras de origen EE.UU. de hasta USD 200 de factura. AliExpress despacha mayormente desde China, así que ese beneficio no le corresponde. Es un error común creer que "hasta 200 dólares no se paga nada" en cualquier compra: esa regla es para EE.UU. (típicamente Amazon), no para las plataformas chinas.',
      },
      {
        q: '¿Conviene dividir la compra en varios paquetes chicos?',
        a:
          'Casi nunca. Salvo que te acerques al tope de 20 kg o de USD 800, suele convenir juntar todo en un mismo envío.\n' +
          '- Mínimo por envío: el régimen simplificado tiene un mínimo de USD 20 por envío, así que fraccionar multiplica ese piso.\n' +
          '- Franquicia: gastás más envíos de franquicia (solo tenés 3 al año).\n' +
          '- Si el vendedor te manda una misma compra en varios paquetes: la Aduana exige una declaración por cada uno aunque compartan factura.\n' +
          'Hacé la cuenta con la calculadora antes de decidir.',
      },
      {
        q: 'Declaré USD 19,15 y el Correo me reclama USD 26. ¿Está bien?',
        a:
          'Sí, y la cuenta cierra al centavo: el total es USD 26, entre el tributo y el cargo administrativo del Correo.\n' +
          '- Tributo: sin franquicia el envío paga la prestación única. 60% de 19,15 son 11,49, por debajo del mínimo, así que el tributo es USD 20.\n' +
          '- Cargo fijo del Correo: USD 5 por declarar con el paquete ya arribado (dentro de los 10 días de la notificación de retención).\n' +
          '- Cargo variable del Correo: el 5% del impuesto, que sobre 20 es USD 1.\n' +
          'Si lo hubieras declarado antes del arribo serían USD 22,50.\n' +
          'El mínimo es por envío y no baja porque el producto valga menos: en compras chicas el impuesto puede superar a la mercadería, y esa es la razón por la que a mucha gente "no le cierra" el número.',
      },
      {
        q: 'AliExpress mandó mi pedido en tres paquetes distintos. ¿Cómo lo declaro?',
        a:
          'Uno por uno: se declara por número de seguimiento, y cada tracking es un envío para todos los efectos.\n' +
          'Eso significa, por cada paquete:\n' +
          '- Una declaración.\n' +
          '- Un mínimo de USD 20.\n' +
          '- Un uso de franquicia, si la usás.\n' +
          'AliExpress no consolida paquetes: cada tienda y cada depósito despacha por su cuenta. Puede incluso mezclar en un mismo paquete productos de dos órdenes distintas.\n' +
          'Si te mezclan dos órdenes en un paquete, declarás el valor de lo que efectivamente viene en ese envío, respaldado con las facturas de ambas órdenes. No declares el total de las compras, porque estarías pagando de más.\n' +
          'Guardá capturas del detalle de cada pedido: son lo que te sirve si el Correo o la Aduana te piden respaldo.',
      },
      {
        q: 'Declaré sin franquicia por error. ¿Puedo cambiarlo y cuánto pagaría?',
        a:
          'Si todavía no pagaste, sí: pagarías USD 9,21 con el paquete retenido y USD 5,71 si hubieras declarado antes del arribo, para un paquete de USD 19,15 desde China. Si ya pagaste, queda reclamar, sin garantía.\n' +
          'Mientras el pago figura pendiente, el listado de Ahíva ofrece "Editar" y "Borrar" en la fila del envío. Al marcar franquicia el sistema te pide el medio de pago.\n' +
          'Para usar la franquicia tenés que cumplir los requisitos del artículo 4 del Decreto 50/026 y tener cupo:\n' +
          '- Persona: física y mayor de edad.\n' +
          '- Destino: uso personal.\n' +
          '- Titularidad: comprador, titular del pago y destinatario tienen que ser la misma persona.\n' +
          '- Cupo: saldo en los USD 800 del año y alguno de los 3 envíos libre.\n' +
          'La cuenta de ese paquete sale de dos partes:\n' +
          '- IVA: la franquicia no exime del IVA desde China (esa exoneración es solo para EE.UU. hasta USD 200). Es 22% de 19,15, unos USD 4,21.\n' +
          '- Gestión: se suma sin el 5% adicional.\n' +
          'Si ya pagaste, ninguna fuente oficial publica un mecanismo de recálculo o devolución: queda el reclamo ante el Correo (0800 2108) y la Aduana (info@aduanas.gub.uy).\n' +
          'Y pensalo dos veces: cambiarlo te ahorra unos USD 17 pero gasta uno de los tres envíos del año.',
      },
      {
        q: '¿Cuánto cobra el Correo Uruguayo además del impuesto?',
        a:
          'El Correo publica su cargo administrativo: USD 1,50 o USD 5, según cuándo declares, más el 5% del impuesto abonado. Si elegiste franquicia, no se aplica ese 5%.\n' +
          '- Si declarás antes de que el envío llegue a Uruguay: USD 1,50 más el 5%.\n' +
          '- Si registrás el paquete cuando ya arribó: USD 5 más el 5%, siempre dentro de los 10 días de emitida la notificación de retención.\n' +
          '- Entre el día 11 y el día 30: qué se cobra no está publicado.\n' +
          '- A los 30 días: el envío pasa a "abandono no infraccional".\n' +
          'Si se te venció el plazo de 10 días, llamá al 0800 2108 antes de que corran los 30.\n' +
          'No es un impuesto sino el precio del servicio del operador, así que un courier privado cobra en su lugar su propia gestión, según su tarifario.',
      },
      {
        q: '¿Por qué mi paquete figura "RETENIDO" si ya lo declaré?',
        a:
          'Porque no usaste la franquicia. Que figure "retenido" no significa que hiciste algo mal ni que la Aduana te marcó: es el recorrido normal de todo envío que paga la prestación única.\n' +
          'El instructivo del Correo lo dice en su paso 4. Si no elegís la franquicia, pasa esto:\n' +
          '- Declaración: igual tenés que cargar toda la información de la compra.\n' +
          '- Retención: el envío queda retenido hasta que pagues.\n' +
          '- Aviso: cuando el paquete se asigna al depósito de retención te llega la notificación por correo electrónico para abonar los tributos y liberarlo.\n' +
          'Distinto es que te lo retengan por documentación, valor o contenido, que es otro problema.',
      },
      {
        q: 'Me llegó por el Correo y no me deja usar la franquicia porque supera USD 50. ¿Es correcto?',
        a:
          'No, ya no. Ese tope de USD 50 para el correo no exprés era el artículo 3 del Decreto 356/014, derogado por el artículo 19 del Decreto 50/026 con efecto desde el 1.º de mayo de 2026.\n' +
          'Hoy la modalidad no cambia nada: el decreto regula por igual a los operadores postales "públicos o privados", y la guía del MEF dice textualmente que el tope de USD 800 "no es un tope por compra".\n' +
          'El problema es que la página del Correo donde declarás todavía publica el límite viejo. Si el formulario te niega la franquicia, hacé esto:\n' +
          '- Reclamá ante la Aduana: info@aduanas.gub.uy, 2915 0007.\n' +
          '- Reclamá también ante el Correo: 0800 2108.\n' +
          '- Qué citar en los reclamos: el Decreto 50/026 y la guía del MEF del 24 de abril de 2026.\n' +
          '- Guardá capturas: si el envío queda retenido, el reclamo se hace con la documentación en mano.',
      },
      {
        q: '¿Puedo declarar mi compra de AliExpress como obsequio para no pagar?',
        a:
          'No. La exoneración de obsequio familiar existe (artículo 3 del Decreto 50/026) y exime de todo tributo, pero una compra a una tienda no encuadra.\n' +
          'Para esa exoneración, el decreto exige que el envío cumpla todo esto:\n' +
          '- Que sea no comercial entre las partes.\n' +
          '- Que sea remitido y consignado por personas físicas.\n' +
          '- Que lleve mercadería en cantidades razonables para uso personal.\n' +
          'Declarar mal el valor o el origen tiene sanción propia, en la Ley 20.446 (art. 632):\n' +
          '- Multa: el doble de los tributos que correspondían.\n' +
          '- Reincidencia dentro de los 12 meses: te deja fuera del régimen por un año.\n' +
          'Además, en las compras te piden el medio de pago; en los obsequios no, y esa diferencia es justamente lo que la Aduana mira.',
      },
    ],
    sources: [
      {
        label:
          'Decreto 50/026 — régimen vigente: art. 1 (operadores públicos o privados), art. 3 (franquicia y obsequio familiar), art. 19 (deroga el 356/014)',
        url: 'https://www.impo.com.uy/bases/decretos/50-2026',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 356/014 (texto original) — arts. 3 y 4: los viejos topes de USD 50 (no exprés) y USD 200 (exprés)',
        url: 'https://www.impo.com.uy/bases/decretos-originales/356-2014',
        publisher: 'IMPO',
      },
      {
        label:
          'Cómo declarar su compra u obsequio — formato del tracking, EMS vs no exprés y medio de pago (su paso 3 todavía publica los topes derogados)',
        url: 'https://www.correo.com.uy/como-declarar-su-compra-u-obsequio',
        publisher: 'Correo Uruguayo',
      },
      {
        label:
          'Guía de preguntas frecuentes del régimen de envíos postales: "No es un tope por compra"',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/guia-preguntas-frecuentes-sobre-regimen-envios-postales-franquicias',
        publisher: 'MEF',
      },
      {
        label: 'Ley 20.446 art. 627 — prestación única del 60%, mínimo USD 20, sin despachante',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025/627',
        publisher: 'IMPO',
      },
      {
        label:
          'Gestiones administrativas para envíos del exterior — USD 1,50 + 5% antes del arribo, USD 5 + 5% con el envío retenido, sin el 5% en franquicia, abandono a los 30 días',
        url: 'https://www.correo.com.uy/gestiones-administrativas-envios-exterior',
        publisher: 'Correo Uruguayo',
      },
    ],
  },
  {
    slug: 'comprar-en-amazon-desde-uruguay',
    title: 'Comprar en Amazon: el IVA es todo o nada',
    description:
      'Hasta USD 200 de EE.UU. no pagás IVA, y es todo o nada: con USD 201 pagás sobre el total. Más la franquicia anual de USD 800 en hasta 3 envíos.',
    tag: 'IMPORTACIÓN',
    updatedAt: '2026-11-23',
    sections: [
      {
        heading: 'Amazon, EE.UU. y por qué el origen importa',
        body: 'Como el origen suele ser Estados Unidos, aplica la exoneración de IVA acordada con ese país. Por eso, por la misma plata, una compra de Amazon puede salir bastante más barata "puesta en Uruguay" que la misma de AliExpress.',
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde sale la exoneración:** del acuerdo de Uruguay con EE.UU. (TIFA, Ley 18.761). Es la ventaja de Amazon por courier frente a las plataformas chinas.',
              '**Régimen reescrito en 2026:** Ley 20.446, Decreto 50/026 y Resolución General DNA 09/2026.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Un régimen por paquete',
            text: 'Elegís entre tu franquicia anual o el régimen simplificado, nunca los dos en un mismo paquete.',
          },
        ],
      },
      {
        heading: 'La exoneración de USD 200: todo o nada',
        body: 'Las compras de origen EE.UU. de hasta USD 200 de valor de factura no pagan IVA. Si te pasás, pagás IVA sobre el total.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidado con pasarte por poco',
            text: 'Si tu factura da USD 201, no pagás IVA "solo por el excedente". Si tu compra está en el borde, conviene ajustarla para no cruzar el umbral.',
          },
          {
            type: 'text',
            text: 'Un mito muy repetido: que esa cifra es un "tope por envío". Es sólo el umbral de la exoneración de IVA. No existe un límite de USD 200 por paquete; eso era el viejo Decreto 356/014, derogado.',
          },
        ],
      },
      {
        heading: 'Qué valor cuenta: el total de la factura',
        body: 'Cuenta el total de la factura de compra, tanto para el umbral de USD 200 como para la franquicia. El flete que el courier te factura aparte no entra.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Precio** del producto.',
              '**Sales tax** que te cobre Amazon.',
              '**Envío**, si figura en esa misma factura.',
            ],
          },
          {
            type: 'text',
            text: 'Antes de confirmar, sumá todos los conceptos que Amazon incluye en tu comprobante, para no cruzar los USD 200 sin querer.',
          },
        ],
      },
      {
        heading: 'La franquicia anual y cuándo te conviene',
        body: 'Con la franquicia anual de USD 800, en hasta 3 envíos por año calendario y de hasta 20 kg cada uno, no pagás aranceles. En compras de EE.UU. de hasta USD 200, sumada a la exoneración de IVA, el impuesto es mínimo o nulo; de ahí a USD 800, pagás sólo IVA sobre el total; por encima de USD 800, régimen general.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Compra de EE.UU. de hasta USD 200:** te queda el costo del courier.',
              '**Más de USD 200, sin pasar los USD 800:** podés usar la franquicia igual.',
              '**Más de USD 800:** el envío pasa al régimen general, que es una importación formal.',
            ],
          },
          { type: 'text', text: 'La franquicia es además de la exoneración de EE.UU.' },
        ],
      },
      {
        heading: 'Desde febrero de 2027: el vendedor registrado',
        body: 'Desde el 1.º de febrero de 2027, quien emite la factura deberá estar registrado ante la Aduana para mantener la exoneración de IVA en envíos elegibles de EE.UU. de hasta US$ 200.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién se registra:** el vendedor o la plataforma, no el courier.',
              '**Hasta esa fecha:** el registro no es exigible para esa exoneración. Siguen vigentes las demás condiciones.',
              '**Si falta un vendedor:** tu courier puede pedir el alta.',
              '**Fuente:** página de Envíos Postales Internacionales de la Aduana, consultada el 23 de noviembre de 2026.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá la lista antes de comprar',
            text: 'Cuando se exija, si el vendedor no está registrado, el envío pagará IVA aunque no supere US$ 200. La Aduana publica la lista de registrados.',
          },
        ],
      },
      {
        heading: 'Estimá el costo y desconfiá de las páginas viejas',
        links: [
          {
            label: 'Calculadora de impuestos de importación',
            to: '/herramientas/calculadora-impuestos-importacion',
          },
          { label: 'Carrito de importación', to: '/herramientas/carrito-importacion' },
        ],
        body: 'Antes de comprar, sumá producto + sales tax + envío de Amazon + impuesto que corresponda + flete y cargos del courier. Y desconfiá de dos páginas oficiales con números que ya no rigen.',
        blocks: [
          {
            type: 'text',
            text: 'Nuestra calculadora de impuestos de importación y el carrito de importación te dan el costo total estimado.',
          },
          {
            type: 'list',
            items: [
              '**Aduanas, "Encomiendas Postales":** menciona un mínimo de USD 10 y un tope de USD 200 por envío.',
              '**Correo Uruguayo, para declarar tu compra:** dice que la franquicia se corta en USD 50 si el envío llega por correo no exprés y en USD 200 si es EMS.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Esos números están derogados',
            text: 'Las dos páginas describen el Decreto 356/014, derogado por el artículo 19 del Decreto 50/026 desde el 1.º de mayo de 2026. Verificá siempre con la normativa vigente y con tu courier.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cómo importar de AliExpress a Uruguay',
        to: '/guias/importar-de-aliexpress-a-uruguay',
      },
      {
        label: 'Comprar online del exterior: impuestos',
        to: '/guias/comprar-online-exterior-impuestos',
      },
      { label: 'Franquicia y aduana', to: '/franquicia-aduana-uruguay' },
      { label: 'Problemas con la aduana', to: '/problemas-con-la-aduana-uruguay' },
    ],
    faqs: [
      {
        q: '¿Hasta cuánto puedo comprar en Amazon sin pagar impuestos?',
        a: 'Las compras de origen EE.UU. de hasta USD 200 de valor de factura están exoneradas de IVA (TIFA, Ley 18.761), y con la franquicia anual quedan además exentas de aranceles. Pero es todo o nada: si te pasás de USD 200, pagás IVA sobre el total, no solo sobre el excedente. Recordá que USD 200 es el umbral de la exoneración de IVA, no un tope por envío: no existe un límite de USD 200 por paquete.',
      },
      {
        q: '¿El envío del courier cuenta para llegar a los USD 200?',
        a: 'No. El valor que se mira es el total de la factura de compra: producto, sales tax y el envío que figure en la propia factura de Amazon. El flete que el courier te cobra por separado no forma parte de ese valor. Sumá bien lo que Amazon incluye en tu comprobante para no cruzar los USD 200 sin querer.',
      },
      {
        q: '¿Desde cuándo se exige el vendedor registrado?',
        a: 'Desde el 1.º de febrero de 2027, según el aviso vigente de Aduanas, el emisor de la factura deberá estar registrado para conservar la exoneración de IVA en envíos elegibles de EE.UU. de hasta US$ 200. Hasta entonces no se exige el registro para esa exoneración. Vos no podés registrarlo, pero tu courier puede pedir que lo agreguen; revisá la lista publicada por Aduanas.',
      },
      {
        q: 'Si Amazon me lo manda por correo común en vez de courier, ¿cambia algo?',
        a:
          'Para el impuesto, no: desde mayo de 2026 el Decreto 50/026 regula por igual los envíos de los operadores postales "públicos o privados", así que el Correo Uruguayo y un courier privado comparten régimen, tope anual y contador de franquicia.\n' +
          'Hay una letra chica que conviene tener en el radar igual, sobre los envíos desde Estados Unidos:\n' +
          '- Qué dice el acuerdo (TIFA): el texto habla de "envíos de entrega rápida" en el artículo que fija los USD 200.\n' +
          '- Qué hace la Aduana: viene aplicando la exoneración a todo envío de origen estadounidense sin distinguir modalidad. Nadie lo discutió formalmente.\n' +
          'Si comprás cerca del umbral y te lo mandan por correo común, sabelo. Y cuidado con la página del Correo para declarar: todavía publica los topes por modalidad del decreto derogado.',
      },
    ],
    sources: [
      {
        label:
          'Decreto 50/026 — art. 1: el régimen alcanza a los operadores postales públicos o privados; art. 19: deroga el Decreto 356/014',
        url: 'https://www.impo.com.uy/bases/decretos/50-2026',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.761 — acuerdo TIFA, art. 7 lit. g: envíos de hasta USD 200',
        url: 'https://www.impo.com.uy/bases/leyes-internacional/18761-2011',
        publisher: 'IMPO',
      },
      {
        label:
          'Desde el 1.º de mayo rige el nuevo régimen de franquicias: la exoneración de IVA aplica por envío de hasta USD 200',
        url: 'https://www.aduanas.gub.uy/innovaportal/v/28455/1/innova.front/desde-el-1%C2%BA-de-mayo-comienza-a-regir-el-nuevo-regimen-de-franquicias-de-envios-postales-internacionales.html',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label: 'Aduanas — registro del emisor exigible desde el 1.º de febrero de 2027',
        url: 'https://www.aduanas.gub.uy/innovaportal/v/28219/9/innova.front/compras-web-y-envios.html',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'Resolución General 26/2026 — alta de vendedores de oficio y a pedido del operador postal, lista publicada por la DNA',
        url: 'https://www.aduanas.gub.uy/innovaportal/file/28724/1/rg-26-2026-exoneracion-iva-encomiendas-postales.pdf',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'DNA — régimen de franquicia: el registro del emisor de la factura y la lista de vendedores de EE.UU. registrados',
        url: 'https://www.aduanas.gub.uy/innovaportal/v/28221/1/innova.front/',
        publisher: 'Dirección Nacional de Aduanas',
      },
    ],
  },
  {
    slug: 'elegir-tarjeta-credito-beneficios-uruguay',
    title: 'Qué tarjeta elegir: depende de cómo gastás',
    description:
      'Cinco factores deciden: red de descuentos, acumulación, canje, costo anual y flexibilidad. Para el gasto diario el descuento en la caja gana a los puntos.',
    tag: 'TARJETAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'No hay "la mejor tarjeta", hay la mejor para vos',
        body: 'Depende de cómo gastás: te conviene la tarjeta que devuelve beneficios justo donde se te va la plata cada mes.',
        blocks: [
          {
            type: 'text',
            text: '"¿cuál es la mejor tarjeta de crédito?" es la pregunta de moda en los foros. Antes de mirar rankings, mirá tu propio consumo: súper, combustible, gastronomía, online y viajes.',
          },
          {
            type: 'list',
            items: [
              '**Descuentos en supermercados:** aunque sean excelentes, no le sirven a quien casi no cocina.',
              '**Programa de millas:** vale mucho para quien viaja y nada para quien no.',
            ],
          },
        ],
      },
      {
        heading: 'Los cinco factores que definen el beneficio real',
        body: 'Mirá cinco cosas: red de descuentos, acumulación, canje, costo y flexibilidad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Red de descuentos:** qué comercios y qué días te descuentan. En Uruguay suele ser el beneficio que más plata devuelve en el día a día.',
              '**Acumulación:** cuántos puntos, millas o cashback ganás por peso gastado, traducido a valor real.',
              '**Canje:** qué podés canjear y qué tan fácil y conveniente es. Un punto que no podés usar no vale nada.',
              '**Costo:** el cargo anual y de mantenimiento frente a lo que devuelve.',
              '**Flexibilidad:** si los puntos vencen, si se transfieren y qué opciones de uso tenés.',
            ],
          },
        ],
      },
      {
        heading: 'La red de descuentos pesa más que la letra chica del programa',
        body: 'Para el consumo cotidiano, el descuento directo en la caja rinde más que acumular puntos que después cuesta canjear.',
        blocks: [
          {
            type: 'text',
            text: 'Los bancos y emisores en Uruguay arman calendarios de descuentos por día y por rubro: súper tal día, gastronomía otro, combustible otro. Si sos ordenado y comprás el día que toca, superan fácil a cualquier programa de puntos.',
          },
          {
            type: 'list',
            items: [
              '**Comercios:** fijate que los descuentos sean donde realmente comprás.',
              '**Topes:** que no sean tan bajos que vuelvan simbólico el descuento.',
            ],
          },
        ],
      },
      {
        heading: 'El costo anual: el beneficio tiene que superarlo',
        body: 'La tarjeta te conviene si lo que vas a usar en un año supera con claridad lo que cuesta. Si el neto es negativo o apenas positivo, esa tarjeta "de beneficios" no te conviene.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Sumá',
                text: 'Lo que realmente vas a usar en un año en descuentos y canjes.',
              },
              { title: 'Restá', text: 'El costo anual y de mantenimiento.' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Tarjetas premium:** muchas prometen beneficios espectaculares, pero cobran un cargo anual alto. No pagues por lo que no vas a aprovechar.',
              '**Gratuitas o baratas:** con buenos descuentos de súper y combustible, para muchos perfiles rinden más que una premium cara.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo usar nuestro ranking para decidir',
        body: 'Ordená el ranking de tarjetas de crédito de Cambio Uruguay por la dimensión que más te importa según tu consumo y quedate con dos o tres candidatas.',
        blocks: [
          {
            type: 'text',
            text: 'El ranking puntúa cada programa con una rúbrica transparente: acumulación, red de descuentos, canje, costo, flexibilidad y cobertura. El puntaje es calculado, no puesto a dedo, para que sea auditable.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Confirmá antes de pedirla',
            text: 'Los beneficios cambian seguido. Chequeá las condiciones vigentes y la letra chica actual directamente con el emisor.',
          },
        ],
      },
    ],
    related: [
      { label: 'Ranking de tarjetas de crédito', to: '/tarjetas-de-credito-uruguay' },
      { label: 'Cashback, millas o puntos', to: '/guias/cashback-millas-o-puntos-uruguay' },
      { label: 'Pagar cuentas con tarjeta', to: '/pagar-cuentas-con-tarjeta' },
      { label: '¿Conviene comprar en cuotas?', to: '/conviene-comprar-en-cuotas' },
    ],
    faqs: [
      {
        q: '¿Cuál es la mejor tarjeta de crédito de Uruguay?',
        a:
          'No hay una sola mejor para todos: depende de cómo gastás. Elegí la que devuelve beneficios justo donde vos gastás.\n' +
          'Qué priorizar según tu caso:\n' +
          '- Si tu gasto fuerte es supermercado y combustible: la red de descuentos por día.\n' +
          '- Si viajás: un programa de millas.\n' +
          '- Si querés simplicidad: cashback.\n' +
          'Para elegir, mirá los cinco factores: red de descuentos, acumulación, canje, costo anual y flexibilidad.\n' +
          'Nuestro ranking de tarjetas te ayuda a comparar con una rúbrica transparente.',
      },
      {
        q: '¿Conviene una tarjeta premium con cargo anual alto?',
        a: 'Solo si el beneficio que vas a usar de verdad supera ese costo. Hacé la cuenta: sumá en un año los descuentos y canjes que realmente vas a aprovechar y restale el cargo anual y de mantenimiento. Para muchos perfiles, una tarjeta gratuita o barata con buenos descuentos de súper y combustible rinde más que una premium cara con beneficios que no se usan.',
      },
      {
        q: '¿Los descuentos o los puntos rinden más?',
        a: 'Para el consumo cotidiano, en general el descuento directo en la caja rinde más que acumular puntos que después cuesta canjear, sobre todo si aprovechás los descuentos por día en súper, gastronomía y combustible. Los puntos y las millas brillan en perfiles específicos (viajeros, gasto alto y canjes convenientes). Un punto que no podés canjear con comodidad no vale nada.',
      },
    ],
  },
  {
    slug: 'cashback-millas-o-puntos-uruguay',
    title: 'Cashback o millas: lo decide cuánto viajás',
    description:
      'Un punto vale lo que consigas al canjearlo: dividí el precio en plata entre los puntos gastados. Si arrastrás saldo, el interés se come el beneficio.',
    tag: 'TARJETAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Tres formas distintas de que la tarjeta te devuelva algo',
        body: 'Las tarjetas suelen premiarte con cashback, millas o puntos genéricos. Ninguno es mejor en abstracto: rinden distinto según cómo y cuánto gastes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cashback:** te devuelven un porcentaje de lo gastado, en plata o crédito en el resumen.',
              '**Millas:** puntos que canjeás por pasajes o productos de viaje.',
              '**Puntos genéricos:** se canjean por un catálogo, gift cards o descuentos.',
            ],
          },
          {
            type: 'text',
            text: 'Entender la diferencia te evita elegir un programa vistoso que en tu caso concreto devuelve poco.',
          },
        ],
      },
      {
        heading: 'El cashback: simple y predecible',
        body: 'El cashback es el más transparente: te vuelve un porcentaje de lo que gastás y sabés exactamente cuánto. Si no querés hacer cálculos, casi siempre es una elección segura.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para quién es ideal:** quien quiere algo sencillo y quien no viaja lo suficiente como para aprovechar a fondo un programa de millas.',
              '**Sin valor por punto:** no tenés que "adivinar" cuánto vale un punto.',
              '**Su límite:** rara vez es el que más devuelve al gran gastador. Los porcentajes suelen ser modestos y a veces tienen topes mensuales.',
            ],
          },
        ],
      },
      {
        heading: 'Millas y puntos: valen lo que valga el canje',
        body: 'Un punto o una milla no tienen valor fijo: valen lo que consigas al canjearlos. Si el valor por punto es bueno y vas a viajar, las millas pueden ganarle lejos al cashback.',
        blocks: [
          {
            type: 'text',
            text: 'El mismo punto puede rendir el doble canjeado por un pasaje que por una licuadora del catálogo. Por eso mucha gente pierde plata sin darse cuenta.',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Mirá el precio',
                text: 'Fijate cuánto te cuesta en plata aquello que canjeás.',
              },
              {
                title: 'Dividí',
                text: 'Dividí ese monto entre la cantidad de puntos que gastaste. Ese es el valor por punto.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no se da',
            text: 'Sin un buen valor por punto y un viaje en vista, terminás juntando puntos que canjeás mal o que se vencen.',
          },
        ],
      },
      {
        heading: 'A quién le conviene cada uno',
        body: 'Las millas suelen rendir más si viajás con cierta frecuencia y sabés canjear en pasajes; un buen programa de puntos puede convenir si gastás mucho y sos ordenado para canjear bien. El cashback conviene si querés simplicidad o no viajás tanto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cashback:** en esos casos, o si preferís no depender de catálogos y vencimientos, es lo más eficiente por esfuerzo.',
              '**Dos tarjetas:** muchos terminan con una de cashback para el gasto diario y otra de millas para grandes compras o viajes.',
              '**Cómo elegir:** lo anterior es una regla práctica. Guiate por tu patrón real de gasto, no por el marketing.',
            ],
          },
        ],
      },
      {
        heading: 'Los errores que hacen perder los beneficios',
        body: 'Los beneficios solo valen la pena si pagás el resumen completo cada mes. También los perdés si dejás vencer los puntos o canjeás mal.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Dejar vencer puntos o millas:** pasa por no usarlos a tiempo. Fijate siempre el vencimiento.',
              '**Canjear lo primero que aparece:** en el catálogo, suele ser el peor valor por punto.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El error más caro',
            text: 'Financiar el gasto en el saldo de la tarjeta para "acumular más". Los intereses son altísimos y se comen cualquier beneficio muchas veces: si arrastrás saldo, ningún cashback ni milla los compensa.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cómo elegir tarjeta por beneficios',
        to: '/guias/elegir-tarjeta-credito-beneficios-uruguay',
      },
      { label: 'Ranking de tarjetas de crédito', to: '/tarjetas-de-credito-uruguay' },
      { label: 'Salir de las deudas de tarjeta', to: '/guias/salir-de-deudas-de-tarjeta-uruguay' },
      { label: 'Tarjeta de débito vs crédito', to: '/guias/tarjeta-debito-vs-credito-uruguay' },
    ],
    faqs: [
      {
        q: '¿Qué conviene más: cashback, millas o puntos?',
        a:
          'Depende de tu perfil. Si no querés hacer cuentas, el cashback casi siempre es una elección segura.\n' +
          'Qué ofrece cada opción:\n' +
          '- Cashback: es simple y predecible, ideal si querés algo sin vueltas y no viajás tanto.\n' +
          '- Millas: suelen rendir más si viajás y sabés canjear en pasajes.\n' +
          '- Puntos genéricos: convienen si gastás mucho y canjeás con buen valor.\n' +
          'Un punto o una milla valen lo que valga el canje, así que calculá el valor por punto antes de decidir.',
      },
      {
        q: '¿Cómo calculo el valor real de un punto o una milla?',
        a: 'Dividí lo que te costaría en plata aquello que canjeás entre la cantidad de puntos o millas que gastás. Por ejemplo, si un pasaje que vale cierto monto lo sacás con una cantidad de millas, ese cociente es tu valor por punto. Compará ese valor contra lo que te devolvería el mismo gasto en cashback. Así sabés si el programa de puntos realmente te conviene o si estás canjeando mal.',
      },
      {
        q: '¿Vale la pena gastar más para acumular más beneficios?',
        a: 'No. Gastar de más o financiar en el saldo de la tarjeta para juntar puntos es el error más caro: los intereses del saldo son muy altos y se comen cualquier beneficio. Los cashback, millas y puntos solo rinden si pagás el resumen completo todos los meses. Si arrastrás saldo, ningún beneficio compensa el interés que pagás.',
      },
    ],
  },
  {
    slug: 'tarjeta-debito-vs-credito-uruguay',
    title: 'Débito gasta lo tuyo; crédito te presta',
    description:
      'El débito gasta lo tuyo y suma la rebaja de IVA en pagos electrónicos (Ley 19.210); el crédito da más protección ante un fraude: desconocés antes de pagar.',
    tag: 'TARJETAS',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'La diferencia de fondo: tu plata ahora vs plata prestada',
        body: 'Con débito gastás lo que tenés: se descuenta directo de tu cuenta, sin deuda ni intereses. Con crédito te prestan: comprás ahora y pagás en el resumen del mes siguiente. Si no pagás el total, te cobran intereses.',
        blocks: [
          {
            type: 'list',
            items: [
              '**El débito** te ata al presupuesto real: no podés gastar lo que no tenés.',
              '**El crédito** te da aire y beneficios, pero también podés endeudarte si lo usás mal.',
            ],
          },
          { type: 'text', text: 'Ninguna es "mejor" en abstracto: sirven para cosas distintas.' },
        ],
      },
      {
        heading: 'Lo bueno del crédito: financiación gratis y beneficios',
        body: 'El crédito te da financiación sin interés dentro del período y beneficios que el débito no suele dar en la misma medida. Sólo vale si pagás el resumen completo cada mes.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Financiación gratis:** entre la compra y el vencimiento del resumen pasan varias semanas en las que usás el dinero del banco sin costo, siempre que pagues el total.',
              '**Beneficios:** descuentos por día, cuotas sin recargo en algunos comercios, puntos, millas o cashback.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si arrastrás saldo',
            text: 'Los intereses borran cualquier beneficio.',
          },
        ],
      },
      {
        heading: 'Lo bueno del débito: presupuesto y la rebaja de IVA',
        body: 'El débito te obliga a gastar sólo lo que tenés, la mejor defensa contra endeudarte. Además tiene una rebaja de IVA, así que puede salir un poco más barato que pagar en efectivo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde sale la rebaja:** de la Ley 19.210 de inclusión financiera. Mucha gente la ignora.',
              '**Qué pagos abarca:** los hechos con tarjeta de débito y otros medios electrónicos.',
              '**Para quién sirve:** es una gran herramienta para el gasto cotidiano de quien quiere ordenarse.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Verificá el porcentaje vigente',
            text: 'El detalle del descuento fue cambiando con el tiempo, pero la lógica se mantiene.',
          },
        ],
      },
      {
        heading: 'Protección ante fraude: no son iguales',
        body: 'Si te clonan o usan la tarjeta sin autorización, el crédito suele dejarte mejor parado: la plata todavía no salió de tu cuenta. Con el débito ya se fue, y recuperarla puede ser más lento y trabajoso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Margen del crédito:** podés desconocer el consumo antes de pagar el resumen.',
              '**Compras online en sitios que no conocés:** mucha gente prefiere el crédito por ese margen, o usa una prepaga con poco saldo para acotar el riesgo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no reconocés un consumo',
            text: 'Con cualquiera de las dos, avisá de inmediato al emisor y dejá el reclamo por escrito.',
          },
        ],
      },
      {
        heading: 'La regla práctica para usar cada una',
        body: 'Usá débito para el gasto corriente y para respetar el presupuesto a rajatabla. Usá crédito para aprovechar descuentos, cuotas sin recargo y beneficios, siempre que puedas pagar el total del resumen.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cuándo evitar el crédito:** en gastos que no vas a poder cubrir el mes que viene. Ahí empieza a crecer el saldo.',
              '**Con cualquiera de las dos:** controlá los movimientos seguido. Detectar a tiempo un consumo raro es la mejor protección.',
            ],
          },
          {
            type: 'text',
            text: 'Esta es información general. Para tu caso, mirá las condiciones de tu banco y tu propia capacidad de pago.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Cómo elegir tarjeta por beneficios',
        to: '/guias/elegir-tarjeta-credito-beneficios-uruguay',
      },
      { label: 'Estafas y fraudes en Uruguay', to: '/estafas-uruguay' },
      { label: 'Salir de las deudas de tarjeta', to: '/guias/salir-de-deudas-de-tarjeta-uruguay' },
      { label: 'Salud financiera', to: '/salud-financiera' },
    ],
    faqs: [
      {
        q: '¿Conviene usar débito o crédito para las compras diarias?',
        a: 'Para el gasto cotidiano, el débito ayuda a respetar el presupuesto porque solo gastás lo que tenés, y suma la rebaja de IVA en pagos electrónicos (Ley 19.210). El crédito conviene para aprovechar descuentos, cuotas sin recargo y beneficios, pero solo si pagás el resumen completo cada mes. Muchos combinan: débito para lo corriente y crédito para las compras con beneficio, pagando siempre el total.',
      },
      {
        q: '¿Es cierto que pagar con débito sale más barato que en efectivo?',
        a: 'Sí, por la Ley 19.210 de inclusión financiera los pagos con débito y otros medios electrónicos tienen una rebaja de IVA frente al efectivo. El porcentaje exacto fue variando con el tiempo, así que conviene verificar el vigente, pero la ventaja se mantiene. Es un motivo más para usar débito en el gasto de todos los días.',
      },
      {
        q: '¿Con cuál estoy más protegido si me clonan la tarjeta?',
        a: 'En general, con la tarjeta de crédito, porque la plata todavía no salió de tu cuenta y tenés margen para desconocer el consumo antes de pagar el resumen. Con débito, el dinero ya se debitó y recuperarlo puede ser más lento. En ambos casos, avisá de inmediato al emisor y dejá el reclamo por escrito. Para compras online en sitios desconocidos, muchos usan crédito o una prepaga con poco saldo para acotar el riesgo.',
      },
    ],
  },
  {
    slug: 'reforma-jubilatoria-uruguay-que-cambia',
    title: 'Reforma jubilatoria: edad por generación',
    description:
      'La edad va a 65 por generación: antes de 1973 siguen 60 años y 30 de servicios, y 1973-1976 suben uno por año. Ley 20.130 y el Sistema Previsional Común.',
    tag: 'REFORMA',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Qué es la reforma y por qué se hizo',
        body: 'La reforma (Ley 20.130, aprobada en 2023) crea un Sistema Previsional Común: reglas parejas para calcular las jubilaciones de las distintas cajas. Se aplica por generaciones y con una transición larga, no de golpe ni a todos.',
        blocks: [
          {
            type: 'text',
            text: 'Se hizo porque la gente vive más años y el sistema anterior se volvía difícil de financiar. Por eso sube de a poco la edad de retiro y unifica la forma de calcular la prestación.',
          },
          { type: 'text', text: 'Hasta ahora, estas cajas funcionaban con criterios diferentes:' },
          {
            type: 'list',
            items: [
              'BPS',
              'Caja Bancaria',
              'Caja Notarial',
              'Caja de Jubilaciones de Profesionales Universitarios',
              'Retiros policial y militar',
            ],
          },
        ],
      },
      {
        heading: 'La edad de retiro sube, pero por generación',
        body: 'La edad mínima para jubilarse sube hacia los 65 años, según cuándo naciste: antes de 1973 mantenés el régimen anterior, entre 1973 y 1976 va de 61 a 64, y desde 1977 son 65. Hay excepciones que pueden permitir retirarse antes.',
        blocks: [
          {
            type: 'table',
            caption: 'Edad mínima según año de nacimiento',
            headers: [{ title: 'Naciste en' }, { title: 'Edad mínima' }],
            rows: [
              ['Antes de 1973', '60 años, con 30 de servicios'],
              ['1973', '61 años'],
              ['1974', '62 años'],
              ['1975', '63 años'],
              ['1976', '64 años'],
              ['1977 en adelante', '65 años'],
            ],
          },
          {
            type: 'text',
            text: 'Las excepciones son para carreras largas y para tareas de alto desgaste físico.',
          },
        ],
      },
      {
        heading: 'El régimen mixto: para quién pasó a ser obligatorio de verdad',
        body: 'El régimen mixto es obligatorio desde el primer peso sólo para quienes empiezan a trabajar por primera vez a partir del 1.º de diciembre de 2023. Para el resto no cambió nada, salvo que después entren por primera vez a una actividad de otra caja.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pilar de reparto o solidaridad:** es el BPS, donde los que trabajan financian a los jubilados de hoy.',
              '**Pilar de ahorro individual:** es una cuenta a tu nombre en una AFAP, que se invierte.',
              '**Tu jubilación final:** suma lo que te pague el BPS por reparto y, si tenés ahorro acumulado, la renta que ese ahorro financie.',
            ],
          },
          {
            type: 'table',
            caption: 'A dónde va tu aporte',
            headers: [
              { title: 'Quién sos' },
              { title: 'A solidaridad (BPS)' },
              { title: 'A la AFAP' },
            ],
            rows: [
              [
                'Tu primer trabajo fue a partir del 1.º de diciembre de 2023',
                '10 puntos, ganes lo que ganes',
                '5 puntos, ganes lo que ganes',
              ],
              [
                'Ya comprendido en el régimen del BPS antes del 1.º de diciembre de 2023, sin la opción del artículo 8',
                'Todo hasta el tope A ($ 96.279 según el BPS al 10 de agosto de 2026)',
                'Sólo lo que supere el tope A; si ganás menos, no le entra nada a una AFAP',
              ],
            ],
          },
          {
            type: 'text',
            text: 'El artículo 22 de la Ley 20.130 se limita a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º". Es el BPS el que ubica esa vigencia en la fecha indicada.',
          },
          {
            type: 'text',
            text: 'Su inciso final deja los artículos 7 y 8 de la Ley 16.713 "aplicables exclusivamente a los afiliados al Banco de Previsión Social" que ya estaban comprendidos en sus Títulos I a IV antes de esa fecha. Para ellos, la combinación sigue dependiendo del nivel de ingreso.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si entrás a otra caja',
            text: 'Si después del 1.º de diciembre de 2023 ingresás por primera vez a una actividad amparada por otra caja, en esa nueva actividad te rige el artículo 22, aunque ya estuvieras afiliado.',
          },
        ],
      },
      {
        heading: 'Cómo se calcula la jubilación ahora',
        body: 'Con la reforma, el sueldo básico jubilatorio pasa a ser el promedio de tus 20 años de mejores ingresos actualizados y la tasa de reemplazo suma alrededor de 1,5% por año aportado. El pasaje del régimen anterior al nuevo es gradual, con un período de transición.',
        blocks: [
          {
            type: 'text',
            text: 'En términos generales, quedás en la transición si configurás la causal jubilatoria entre 2033 y 2043. En ese caso, tu jubilación se calcula con una regla de proporcionalidad que combina las reglas anteriores con las nuevas.',
          },
          {
            type: 'text',
            text: 'Es un cálculo complejo y muy dependiente de tu historia laboral concreta.',
          },
        ],
      },
      {
        heading: 'Qué hacer con esta información',
        body: 'Para saber a qué edad podés jubilarte y con cuánto, lo más seguro es pedir tu historia laboral y una proyección en el BPS o en la caja que te corresponda.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tu AFAP:** revisá también el estado de tu cuenta.',
              '**Si tu caso es complejo:** un contador o un abogado laboralista puede ayudarte a ubicar tu mejor momento para retirarte.',
              '**Casos complejos:** cambios de caja, años trabajados en el exterior, tareas especiales.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Orientación general',
            text: 'Esto no es asesoramiento previsional. La reforma es larga y llena de excepciones, y tu situación depende de tu año de nacimiento, tu caja y tu historia de aportes.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Jubilación y AFAP: cómo funciona',
        to: '/guias/jubilacion-y-afap-como-funciona-uruguay',
      },
      { label: 'Elegir o cambiarte de AFAP', to: '/guias/elegir-o-cambiar-de-afap-uruguay' },
      { label: 'Planificar tu retiro', to: '/guias/planificar-tu-retiro-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
    ],
    faqs: [
      {
        q: '¿A qué edad me puedo jubilar con la reforma?',
        a: 'Depende de tu año de nacimiento. Quienes nacieron antes de 1973 mantienen 60 años (con 30 de servicios); los nacidos entre 1973 y 1976 suben un año por cada año de nacimiento (61 en 1973, 62 en 1974, 63 en 1975 y 64 en 1976); y desde los nacidos en 1977 rige la edad de 65 años. Hay excepciones por carreras largas o tareas de alto desgaste. Para tu caso exacto, consultá al BPS.',
      },
      {
        q: '¿La reforma me cambia algo si nací antes de 1973?',
        a: 'En lo esencial mantenés el régimen anterior: 60 años de edad y 30 de servicios. La creación del Sistema Previsional Común y su transición apuntan sobre todo a las generaciones siguientes. De todos modos, conviene confirmar tu situación puntual en el BPS, porque influyen los años aportados y la caja que te corresponda.',
      },
      {
        q: '¿Ahora es obligatorio aportar a una AFAP?',
        a:
          'Depende de cuándo empezaste a trabajar: sí, si tu primer ingreso al mercado de trabajo fue a partir del 1.º de diciembre de 2023; no, si ya estabas afiliado al BPS antes de esa fecha.\n' +
          '- Si ingresaste a partir de esa fecha: el artículo 22 de la Ley 20.130 manda 5 de los 15 puntos del aporte a una cuenta individual desde el primer peso, y lo único que elegís es qué AFAP la administra.\n' +
          '- Si ya estabas afiliado al BPS: el inciso final de ese artículo deja vigentes para vos los artículos 7 y 8 de la Ley 16.713.\n' +
          'Si ya estabas afiliado al BPS antes de esa fecha, el aporte va entero al BPS hasta el tope A y a la AFAP sólo el excedente, salvo que hayas hecho la opción del artículo 8. Ganando por debajo del tope A y sin esa opción, hoy no te entra nada a una AFAP.',
      },
    ],
    sources: [
      {
        label:
          'Ley 20.130 art. 22 — el reparto 10 + 5 alcanza a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º", y su inciso final deja los artículos 7 y 8 de la Ley 16.713 "aplicables exclusivamente" a los afiliados al BPS anteriores a esa fecha; el inciso siguiente somete al art. 22 a quien después ingrese por primera vez al ámbito de otra entidad previsional',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.130 art. 6 num. 4 — el Sistema Previsional Común entra en vigor el primer día del mes siguiente a los 180 días de la publicación de la ley',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/6',
        publisher: 'IMPO',
      },
      {
        label:
          'BPS — cómo se distribuyen los aportes del Régimen Mixto con y sin artículo 8: sin la opción, todo al BPS hasta el tope A y el resto todo a la AFAP',
        url: 'https://www.bps.gub.uy/22615/como-se-distribuyen-mis-aportes-con-y-sin-articulo-8.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS — topes de asignaciones computables (consultados el 10 de agosto de 2026: tope A $96.279, B $144.418, C $288.836)',
        url: 'https://www.bps.gub.uy/5478/',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'elegir-o-cambiar-de-afap-uruguay',
    title: 'Cambiar de AFAP: gratis, mirá la comisión',
    description:
      'A la AFAP entran 5 de los 15 puntos sólo si empezaste a trabajar desde el 1/12/2023; antes todo va al BPS hasta el tope A. Después comparás comisiones.',
    tag: 'AFAP',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Primero: fijate si te está entrando plata a una AFAP',
        body: 'Aportar a una AFAP no es obligatorio para todos. Si ganás por debajo del tope A, empezaste antes de diciembre de 2023 y nunca hiciste la opción del artículo 8 de la Ley 16.713, todo tu aporte va al BPS y comparar AFAP todavía no te cambia nada.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué parte de tu aporte va a la AFAP',
            headers: [{ title: 'Tu caso' }, { title: 'Qué va a la AFAP' }, { title: 'Norma' }],
            rows: [
              [
                'Primer ingreso al mercado de trabajo a partir del 1.º de diciembre de 2023',
                '5 de los 15 puntos, desde el primer peso',
                'Ley 20.130, art. 22',
              ],
              [
                'Afiliado al BPS antes de esa fecha, sin la opción del artículo 8',
                'Sólo lo que supere el tope A; hasta ahí, todo al BPS',
                'Ley 16.713, arts. 7 y 8',
              ],
              [
                'Afiliado al BPS antes de esa fecha, con la opción del artículo 8',
                'Hasta el tope A, mitad a la AFAP y mitad al BPS',
                'Ley 16.713, art. 8',
              ],
            ],
          },
          { type: 'text', text: '**Tope A:** $ 96.279. Según el BPS al 10 de agosto de 2026' },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si tenés cuenta individual, revisala',
            text: 'De la AFAP dependen la comisión y cómo se invierte tu plata durante décadas. Muchos nunca revisan la que les asignaron por defecto al empezar a trabajar. Pequeñas diferencias de comisión o rendimiento, en treinta o cuarenta años, pesan bastante en lo que vas a cobrar.',
          },
        ],
      },
      {
        heading: 'Qué AFAP hay y quién las controla',
        body: 'Hay varias: entre ellas República AFAP, vinculada al Estado, y otras privadas. A todas las regula y supervisa el Banco Central del Uruguay.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué significa AFAP:** Administradora de Fondos de Ahorro Previsional.',
              '**Qué tienen en común:** las reglas de inversión e información que fija el Banco Central.',
              '**En qué compiten:** comisión, atención y resultados. No todas rinden ni cobran igual, por eso conviene compararlas.',
            ],
          },
        ],
      },
      {
        heading: 'Las tres cosas que conviene comparar',
        body: 'Compará la comisión de administración, la rentabilidad histórica del fondo y el subfondo en el que estás.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Comisión:** es lo que te descuentan y reduce tu ahorro año a año. A igualdad de todo lo demás, menor comisión es mejor.',
              '**Rentabilidad histórica:** los rendimientos pasados no garantizan los futuros.',
              '**Subfondo:** de joven, tu dinero suele estar en uno algo más expuesto al riesgo. Cerca del retiro, el sistema suele pasarlo a uno más conservador para proteger lo acumulado.',
            ],
          },
          {
            type: 'text',
            text: 'En Uruguay, buena parte de lo que administran las AFAP está colocado en títulos del Estado, incluso en el subfondo más agresivo.',
          },
        ],
      },
      {
        heading: 'Cómo y cuándo cambiarte',
        body: 'Cambiarte de AFAP es un trámite gratuito que hacés vos, pero no se puede a cada rato: hay límites de frecuencia y, en algunos casos, una permanencia mínima antes de poder moverte de nuevo.',
        blocks: [
          {
            type: 'note',
            tone: 'info',
            title: 'Confirmá las reglas antes',
            text: 'Las condiciones exactas pueden variar. Consultá las vigentes en la AFAP a la que querés pasarte o en el BPS antes de iniciar el trámite.',
          },
          {
            type: 'text',
            text: 'No te cambies por impulso, por un regalo de bienvenida ni por una promoción puntual. Lo que de verdad mueve tu jubilación es la comisión y el rendimiento de mediano plazo.',
          },
        ],
      },
      {
        heading: 'Información general y próximos pasos',
        body: 'Si tenés aportes entrando, no dejes de revisar ese ahorro sólo porque no elegiste vos que se hiciera. La AFAP que te asignaron por defecto no es necesariamente la que más te conviene.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Revisá** tus estados de cuenta.',
              '**Compará** las comisiones y rentabilidades publicadas.',
              '**Consultá** en tu AFAP o con un asesor si dudás sobre qué subfondo te conviene según tu edad.',
            ],
          },
          { type: 'text', text: 'Esta es una guía informativa, no asesoramiento previsional.' },
        ],
      },
    ],
    related: [
      {
        label: 'Jubilación y AFAP: cómo funciona',
        to: '/guias/jubilacion-y-afap-como-funciona-uruguay',
      },
      {
        label: 'Reforma jubilatoria: qué cambia',
        to: '/guias/reforma-jubilatoria-uruguay-que-cambia',
      },
      { label: 'Planificar tu retiro', to: '/guias/planificar-tu-retiro-uruguay' },
      { label: 'Cómo empezar a invertir', to: '/guias/como-empezar-a-invertir-uruguay' },
    ],
    faqs: [
      {
        q: '¿Conviene cambiarse de AFAP?',
        a: 'Puede convenir si otra AFAP cobra menos comisión o rinde mejor de forma consistente, no por un incentivo puntual de bienvenida. Compará la comisión de administración y la rentabilidad histórica, y confirmá las reglas vigentes para cambiarte antes de hacer el trámite.',
      },
      {
        q: '¿Qué es un subfondo?',
        a: 'Es la cartera donde se invierte tu ahorro dentro de la AFAP. El sistema suele moverte de un subfondo más expuesto al riesgo cuando sos joven a uno más conservador cerca del retiro, para proteger lo que ya acumulaste.',
      },
      {
        q: '¿Puedo no tener AFAP?',
        a:
          'Depende de tu cohorte: si tu primer ingreso al mercado de trabajo fue a partir del 1.º de diciembre de 2023, lo único que elegís es cuál AFAP; si ya estabas afiliado al BPS antes, por debajo del tope A y sin la opción del artículo 8 no entra nada a una AFAP.\n' +
          '- Si ingresaste a partir de esa fecha: el artículo 22 de la Ley 20.130 manda parte de tu aporte a una cuenta individual desde el primer peso. Si nunca elegiste la AFAP que la administra, es probable que te hayan asignado una por defecto.\n' +
          '- Si ya estabas afiliado al BPS: te rigen los artículos 7 y 8 de la Ley 16.713. Sin la opción del artículo 8, el aporte jubilatorio va entero al BPS hasta el tope A.',
      },
    ],
    sources: [
      {
        label:
          'Ley 20.130 art. 22 — el reparto 10 + 5 alcanza a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º", y su inciso final deja los artículos 7 y 8 de la Ley 16.713 "aplicables exclusivamente" a los afiliados al BPS anteriores a esa fecha',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.713 art. 8 — la opción que manda el 50% del primer tramo al ahorro individual',
        url: 'https://www.impo.com.uy/bases/leyes/16713-1995/8',
        publisher: 'IMPO',
      },
      {
        label:
          'BPS — cómo se distribuyen los aportes del Régimen Mixto con y sin artículo 8: sin la opción, todo al BPS hasta el tope A y el resto todo a la AFAP',
        url: 'https://www.bps.gub.uy/22615/como-se-distribuyen-mis-aportes-con-y-sin-articulo-8.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS — topes de asignaciones computables (consultados el 10 de agosto de 2026: tope A $96.279, B $144.418, C $288.836)',
        url: 'https://www.bps.gub.uy/5478/',
        publisher: 'BPS',
      },
      {
        label:
          'República AFAP, Traspaso (cambio de AFAP) — "El trámite no tiene ningún costo y el saldo acumulado pasa íntegramente a su nueva AFAP"; a quien ingresó al mercado laboral antes del 1/12/2023 le pide "tener al menos seis meses de aportes registrados en la actual AFAP"',
        url: 'https://www.rafap.com.uy/mvdcms/Contenidos/Traspaso-cambio-de-AFAP--uc1022',
        publisher: 'República AFAP',
      },
    ],
  },
  {
    slug: 'comprar-criptomonedas-en-uruguay',
    title: 'Comprar criptomonedas: que sea PSAV del BCU',
    description:
      'Comprar cripto es legal, pero no son moneda de curso legal. Por la Ley 20.345 el BCU supervisa a los PSAV: mirá si tu plataforma está registrada ahí.',
    tag: 'CRIPTO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Antes de comprar: qué es legal y qué no',
        body: 'Comprar, tener y operar criptomonedas en Uruguay es legal. Antes de elegir dónde comprar, fijate si la plataforma está registrada como PSAV ante el Banco Central del Uruguay (BCU): es la señal de que opera dentro del marco local.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No son moneda de curso legal:** la única es el peso. Bitcoin, USDT y Ethereum son activos, no dinero, y nadie está obligado a aceptarlos como pago.',
              '**Quién supervisa:** desde la Ley 20.345 de activos virtuales, el BCU supervisa a los proveedores de servicios cripto (PSAV): exchanges, plataformas y custodios.',
            ],
          },
        ],
      },
      {
        heading: 'Las tres formas de comprar',
        body: 'Hay tres caminos habituales: un exchange local registrado como PSAV, un exchange internacional grande o el P2P (persona a persona) dentro de esas plataformas. Cambian la comodidad, el costo y el respaldo.',
        blocks: [
          {
            type: 'table',
            caption: 'Cómo funciona cada vía',
            headers: [{ title: 'Vía' }, { title: 'Cómo comprás' }, { title: 'Tené en cuenta' }],
            rows: [
              [
                'Exchange local',
                'Con transferencia, giro o efectivo en pesos',
                'Tenés soporte en el país',
              ],
              [
                'Exchange internacional',
                'Bajo sus términos internacionales',
                'Se elige por liquidez y variedad. Muchos uruguayos los usan aunque no estén registrados localmente',
              ],
              [
                'P2P',
                'Directamente a otro usuario',
                'El vendedor acepta transferencia bancaria o redes de cobranza en pesos',
              ],
            ],
          },
        ],
      },
      {
        heading: 'El paso a paso',
        body: 'En general te registrás, verificás tu identidad, cargás fondos y confirmás la compra. La cripto la recibís en tu cuenta.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Verificá tu identidad',
                text: 'Al registrarte hacés el KYC, que exige la normativa de prevención de lavado.',
              },
              {
                title: 'Cargá fondos',
                text: 'Usá el método que ofrezca la plataforma: transferencia, tarjeta, efectivo o P2P.',
              },
              { title: 'Comprá', text: 'Elegí la cripto y confirmá.' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Mirá el costo real',
            text: 'A la comisión visible se suma el spread entre el precio de compra y el de venta. Los cargos por pagar con tarjeta suelen ser más altos que por transferencia.',
          },
        ],
      },
      {
        heading: 'Dónde guardar lo que comprás',
        body: 'Podés dejarlas en la wallet del exchange, que alcanza para montos chicos, o pasarlas a una propia, que mucha gente prefiere para montos importantes. En la propia, si perdés tu frase de recuperación (seed phrase), no hay soporte que te devuelva los fondos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Wallet del exchange (custodia de terceros):** es cómodo, pero dependés de esa plataforma.',
              '**Wallet propia (autocustodia):** vos controlás las claves, con responsabilidad total.',
            ],
          },
          {
            type: 'text',
            text: 'En el ambiente se repite "not your keys, not your coins": si no tenés las claves, en el fondo confiás en un tercero.',
          },
        ],
      },
      {
        heading: 'Costos, riesgos y estafas',
        body: 'La cripto es volátil: su precio puede subir o bajar fuerte en poco tiempo. También hay muchas estafas. Usá plataformas con trayectoria y no pongas plata que no puedas perder.',
        blocks: [
          {
            type: 'text',
            text: 'Desconfiá de lo que suena demasiado bueno para ser verdad. Estas son señales de estafa:',
          },
          {
            type: 'list',
            items: [
              'Promesas de rendimiento fijo.',
              '"gurús del trading" que multiplican tu plata.',
              'Falsos soportes que te piden la frase de recuperación.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No des tu seed phrase',
            text: 'Ninguna plataforma seria te la pide.',
          },
        ],
      },
      {
        heading: 'Impuestos: todavía no está resuelto',
        body: 'El tratamiento impositivo de la cripto en Uruguay no está definido por una norma específica, así que desconfiá de cualquier tabla que te dé un porcentaje exacto. Si operás montos relevantes o de forma habitual, consultá a un contador y revisá nuestra guía de regulación e impuestos, donde explicamos qué dice —y qué no dice— la ley. Esta guía es informativa y no constituye asesoramiento financiero ni legal.',
      },
    ],
    related: [
      {
        label: 'Criptomonedas: regulación e impuestos',
        to: '/guias/criptomonedas-regulacion-impuestos-uruguay',
      },
      { label: 'Dólar cripto y USDT', to: '/guias/dolar-cripto-usdt-uruguay' },
      {
        label: 'Errores y estafas al invertir',
        to: '/guias/errores-y-estafas-al-invertir-uruguay',
      },
      { label: 'Glosario: USDT', to: '/glosario/usdt' },
      { label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' },
    ],
    faqs: [
      {
        q: '¿Es legal comprar criptomonedas en Uruguay?',
        a: 'Sí. Comprarlas, tenerlas y operarlas es legal. No son moneda de curso legal, y desde la Ley 20.345 los proveedores de servicios de activos virtuales (PSAV) están bajo la supervisión del Banco Central del Uruguay. Antes de elegir plataforma, verificá que esté registrada como PSAV ante el BCU.',
      },
      {
        q: '¿Dónde compro USDT o Bitcoin?',
        a: 'Hay tres vías: un exchange local registrado como PSAV, un exchange internacional grande o el P2P (comprarle a otro usuario). Compará costos —comisión y spread— y verificá el registro PSAV ante el BCU cuando se trate de un operador local.',
      },
      {
        q: '¿Binance funciona en Uruguay?',
        a: 'Es un exchange internacional que usan muchos uruguayos por su liquidez, pero no está registrado localmente como PSAV, así que operás bajo sus términos internacionales. Para cargar o retirar pesos se suele usar el mercado P2P. Sea cual sea la plataforma, cuidá la seguridad de tu cuenta y de tu wallet.',
      },
      {
        q: '¿Pago impuestos por mis criptomonedas?',
        a: 'No hay una norma tributaria específica que fije una tasa para la cripto en Uruguay, y el tema no está resuelto. Si operás montos importantes o de forma habitual, consultá a un contador; desconfiá de quien te asegure un porcentaje exacto.',
      },
    ],
  },
  {
    slug: 'salario-minimo-uruguay-cuanto-es',
    title: 'Salario mínimo 2027 en Uruguay: $ 26.300',
    description:
      'Es $ 26.300 por mes desde el 1.º de enero de 2027 y $ 27.150 desde julio. En 2026 es $ 25.383. Tu mínimo lo fija el laudo de tu categoría.',
    tag: 'SALARIO',
    updatedAt: '2026-12-25',
    sections: [
      {
        heading: 'Cuánto es el salario mínimo en 2027',
        body: `El Salario Mínimo Nacional (SMN) es ${smnPesos(smnEnero27.mensual)} por mes desde el 1.º de enero de 2027 y ${smnPesos(smnJulio27.mensual)} desde el 1.º de julio de 2027. Lo fija el Decreto 333/026.`,
        blocks: [
          {
            type: 'text',
            text: 'En la tabla general de valores del SMN, la última columna es lo que queda en mano, sin hijos ni cónyuge a cargo, con las tasas de aportes de 2026.',
          },
          {
            type: 'list',
            items: [
              '**Qué es:** el piso legal de un sueldo por la jornada completa en Uruguay.',
              '**Aumentos:** 3,6 % en enero y 3,2 % en julio.',
              `**Hasta el 31 de diciembre de 2026:** rige el valor anterior, ${smnPesos(smnJulio26.mensual)}.`,
              '**Norma que lo fija:** Decreto 333/026, publicado en el Diario Oficial el 23 de diciembre de 2026.',
            ],
          },
          {
            type: 'table',
            caption:
              'Si cobrás por día o por hora, desde enero de 2027: valores nominales, antes de descuentos',
            headers: [
              { title: 'Cobrás por' },
              { title: 'Cálculo del decreto' },
              { title: 'Mínimo nominal' },
            ],
            rows: [
              ['Jornal', 'Mensual entre 25', `${smnPesos(smnEnero27.jornal)}`],
              ['Hora', 'Mensual entre 200', `${smnPesos(smnEnero27.hora)}`],
            ],
          },
        ],
        table: { headers: [...SMN_TABLA.headers], rows: SMN_TABLA.rows.map(row => [...row]) },
        links: [
          {
            label: 'Quién más cobra aumento en enero de 2027',
            to: '/guias/aumento-salarial-uruguay',
          },
          {
            label: 'Línea de pobreza: cuánto hace falta según el hogar',
            to: '/guias/linea-de-pobreza-uruguay',
          },
        ],
      },
      {
        heading: 'Qué es y qué no es el SMN',
        body: 'Es un mínimo nacional y general, pero en la mayoría de los trabajos no es el sueldo mínimo que te corresponde. Si tu rubro tiene convenio, tu piso real es el de tu categoría.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Mínimo por categoría:** lo tienen casi todas las actividades, además del SMN. Se fija en los Consejos de Salarios.',
              '**Cuánto es:** suele ser bastante más alto que el SMN y depende del sector y de tu tarea.',
              '**Para qué sirve el SMN:** funciona más como referencia legal y base de algunos cálculos que como el sueldo típico de mercado.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo y cuándo se ajusta',
        body: 'El valor lo fija el Poder Ejecutivo por decreto, normalmente una vez al año a partir de enero, y a veces con un segundo ajuste a mitad de año, como en 2026 y en 2027. La idea del ajuste es acompañar la inflación y recuperar poder de compra. Como es un número que cambia, cualquier monto que veas conviene chequearlo contra la última actualización del MTSS antes de usarlo para una cuenta concreta.',
      },
      {
        heading: 'Qué te descuentan a nivel del mínimo',
        body: 'Al nivel del SMN igual te descuentan el aporte jubilatorio personal (15% sobre el nominal), el FONASA para la cobertura de salud y el pequeño aporte al Fondo de Reconversión Laboral. No pagás IRPF.',
        blocks: [
          {
            type: 'text',
            text: 'Dónde termina el aporte jubilatorio depende de cuándo empezaste a trabajar. La respuesta más difundida es la que le toca a menos gente.',
          },
          {
            type: 'list',
            items: [
              '**Ley 16.713:** si tu primer ingreso al mercado de trabajo fue antes del 1.º de diciembre de 2023 (casi todo el mundo) y seguís en el BPS, estás bajo esta ley.',
              '**Con esa ley y este sueldo:** estás muy por debajo del tope A. Va entero al BPS y nada a una AFAP, salvo que tengas hecha la opción del artículo 8, que manda la mitad a la cuenta individual.',
              '**Ley 20.130, art. 22 (Sistema Previsional Común):** sólo si tu primer ingreso al mercado de trabajo fue desde la vigencia del nuevo régimen, que el BPS ubica en diciembre de 2023.',
              '**Reparto del art. 22:** 10 puntos a la solidaridad intergeneracional y 5 al ahorro individual.',
              '**Excepción del mismo artículo:** si después de esa fecha ingresás por primera vez a una actividad de otra caja, en esa nueva actividad sí te rige el art. 22.',
            ],
          },
          {
            type: 'text',
            text: 'El IRPF no te toca porque tu ingreso queda por debajo del mínimo no imponible, que arranca en 7 BPC mensuales: unos $ 48.048, con la BPC de 2026 en $ 6.864. Para ver tu líquido según tu nominal, podés usar nuestra calculadora de sueldo líquido.',
          },
        ],
      },
      {
        heading: 'Dónde confirmar el valor vigente',
        body: 'Esta guía es informativa y el monto del salario mínimo se actualiza periódicamente, así que para un cálculo formal confirmá el valor vigente en el MTSS o en el recibo oficial. Y si te ofrecen un puesto "por el mínimo", fijate si tu actividad tiene un mínimo por categoría más alto en los Consejos de Salarios: muchas veces el piso real de tu trabajo está por encima del SMN.',
      },
    ],
    related: [
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Calculadora de sueldo líquido', to: '/herramientas/calculadora-sueldo-liquido' },
      { label: 'Cómo se calcula el aguinaldo', to: '/guias/como-se-calcula-el-aguinaldo-uruguay' },
      { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
    ],
    faqs: [
      {
        q: '¿Cuánto aumenta el salario mínimo en 2027?',
        a: `Un 7 % en el año, en dos tramos: 3,6 % desde el 1.º de enero, a ${smnPesos(smnEnero27.mensual)}, y 3,2 % desde el 1.º de julio, a ${smnPesos(smnJulio27.mensual)}. Lo fija el Decreto 333/026. El sueldo de enero, el primero con el aumento, se cobra en los primeros días de febrero.`,
      },
      {
        q: '¿Cuánto queda en la mano con el salario mínimo?',
        a: `Desde enero de 2027, unos ${smnPesos(smnEnero27.liquido)}, y desde julio, unos ${smnPesos(smnJulio27.liquido)}, para una persona sin hijos ni cónyuge a cargo. Se descuentan el aporte jubilatorio (15 %), el FONASA (4,5 %) y el Fondo de Reconversión Laboral (0,1 %); a este sueldo no hay IRPF. Con hijos o cónyuge a cargo el FONASA puede ser más alto. La cuenta usa las tasas y la BPC de 2026.`,
      },
      {
        q: '¿Cuánto es el salario mínimo en Uruguay en 2026?',
        a: 'Fue de $ 24.572 desde enero de 2026 y es de $ 25.383 desde julio, hasta el 31 de diciembre (un jornal de $ 1.015,32 y $ 126,92 la hora). Lo fijó el Decreto 319/025.',
      },
      {
        q: '¿El mínimo de mi categoría es el SMN?',
        a: 'No necesariamente. La mayoría de las actividades tiene un salario mínimo por categoría, fijado en los Consejos de Salarios, casi siempre más alto que el Salario Mínimo Nacional. Si tu rubro tiene convenio, tu piso real es el de tu categoría.',
      },
      {
        q: '¿Se paga IRPF sobre el salario mínimo?',
        a:
          'No: a ese nivel el ingreso está por debajo del mínimo no imponible de 7 BPC, así que no genera IRPF. Sí se aporta a la seguridad social y al FONASA.\n' +
          'Ojo con un detalle: a dónde va el aporte jubilatorio personal, de tasa 15%, depende de cuándo entraste a trabajar.\n' +
          '- Si tu primer ingreso al mercado de trabajo fue antes de diciembre de 2023 y seguís en el BPS: te rige la Ley 16.713 y a este nivel de sueldo, muy por debajo del tope A, el aporte va entero al BPS, salvo que tengas hecha la opción del artículo 8, que manda la mitad a la AFAP.\n' +
          '- Si te alcanza el Sistema Previsional Común de la Ley 20.130 (art. 22): el reparto es de 10 puntos a solidaridad intergeneracional y 5 a tu cuenta individual.\n' +
          'Ese sistema alcanza sólo a quienes entraron al mercado de trabajo por primera vez desde su vigencia, más a quienes, viniendo de antes, ingresen después por primera vez a una actividad de otra caja.',
      },
    ],
    sources: [
      {
        label: 'Decreto 333/026 — Salario Mínimo Nacional desde el 1/1/2027 y desde el 1/7/2027',
        url: 'https://www.impo.com.uy/bases/decretos/333-2026',
        publisher: 'IMPO',
      },
      {
        label: 'Decreto 319/025 — Salario Mínimo Nacional de 2026',
        url: 'https://www.impo.com.uy/bases/decretos/319-2025',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.130 art. 22 — el reparto 10 + 5 rige para "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º"',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.130 art. 6 num. 4 — el Sistema Previsional Común entra en vigor el primer día del mes siguiente a los 180 días de la publicación de la ley',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/6',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.713 art. 8 — la opción que manda el 50% del aporte del primer tramo al ahorro individual',
        url: 'https://www.impo.com.uy/bases/leyes/16713-1995/8',
        publisher: 'IMPO',
      },
      {
        label:
          'BPS — Régimen Mixto (Ley 16.713): sin la opción del artículo 8 el aporte va todo al BPS hasta el tope A y el resto todo a la AFAP',
        url: 'https://www.bps.gub.uy/22615/como-se-distribuyen-mis-aportes-con-y-sin-articulo-8.html',
        publisher: 'BPS',
      },
      {
        label:
          'BPS — topes de asignaciones computables: los niveles de la Ley 20.130 rigen con "vigencia desde 1/12/2023" (consultado el 10 de agosto de 2026)',
        url: 'https://www.bps.gub.uy/5478/',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'monotributo-uruguay-que-es-y-cuando-conviene',
    title: 'Monotributo: un pago mensual al BPS',
    description:
      'Unifica aportes e impuestos en una cuota fija y sin manejar IVA (Ley 18.083). Topes 2026: 183.000 UI al año el unipersonal y 305.000 la sociedad de hecho.',
    tag: 'MONOTRIBUTO',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es el monotributo',
        body: 'Es un régimen para emprendimientos de reducida dimensión que unifica, en un único pago mensual a BPS, los aportes a la seguridad social y los impuestos nacionales (Ley 18.083).',
        blocks: [
          {
            type: 'text',
            text: 'Pagás una cuota fija y quedás al día, en lugar de liquidar IVA e impuestos por separado. Es la forma más simple de empezar a formalizar un pequeño negocio que le vende sobre todo al consumidor final:',
          },
          {
            type: 'list',
            items: [
              'Una feria',
              'Una venta de comida',
              'Un oficio',
              'Un emprendimiento que recién arranca',
            ],
          },
        ],
      },
      {
        heading: 'Los topes 2026: hasta cuánto podés facturar',
        body: 'En 2026, un monotributista unipersonal puede facturar hasta 183.000 UI al año (unos $ 1.175.537), y una sociedad de hecho de dos socios hasta 305.000 UI (unos $ 1.959.229), con un tope de activos de 152.500 UI (unos $ 979.614).',
        blocks: [
          {
            type: 'text',
            text: 'Los topes se fijan en Unidades Indexadas, que se mantienen estables. Su equivalente en pesos se actualiza cada año.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si superás los límites',
            text: 'Ya no podés seguir en monotributo y tenés que pasar a otro régimen, típicamente una empresa unipersonal.',
          },
        ],
      },
      {
        heading: 'Cuánto se paga',
        body: 'Pagás una cuota mensual fija que publica el BPS e incluye tus aportes jubilatorios. Si recién arrancás, hay una escala gradual con reducción de aportes en los primeros años (Ley 19.942).',
        blocks: [
          {
            type: 'list',
            items: [
              '**Salud opcional:** podés sumar la cobertura de FONASA para vos y tu familia.',
              '**Ventaja:** sabés cuánto pagás por mes y no manejás IVA en tus ventas.',
              '**Desventaja:** como no discriminás IVA, no siempre servís para clientes que necesitan descontarlo.',
            ],
          },
        ],
      },
      {
        heading: 'El Monotributo Social MIDES',
        body: 'El Monotributo Social MIDES (Ley 18.874) es un régimen aparte del monotributo común, para personas u hogares en situación de vulnerabilidad que encaran un emprendimiento. Es más barato al arrancar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quiénes pueden:** hay que estar en situación de vulnerabilidad y contar con la autorización previa del MIDES.',
              '**Topes de ingresos:** son los mismos que los del monotributo común.',
              '**Aportes reducidos:** la escala es más larga que la del común.',
            ],
          },
          {
            type: 'table',
            caption: 'Aportes por año',
            headers: [{ title: 'Año' }, { title: 'Pagás' }],
            rows: [
              ['Primero', '25%'],
              ['Segundo', '50%'],
              ['Tercero', '75%'],
              ['A partir del cuarto', '100%'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Consultá antes de inscribirte',
            text: 'Si empezás desde una situación económica difícil, conviene preguntar en el BPS o el MIDES si calificás antes de inscribirte en el monotributo común.',
          },
        ],
      },
      {
        heading: 'Monotributo o unipersonal: cuándo conviene cada uno',
        body: 'A grandes rasgos, el monotributo conviene si facturás poco, le vendés sobre todo a consumidores finales y valorás la simplicidad y el costo bajo. La unipersonal, si superás los topes, tus clientes necesitan factura con IVA o tu actividad no encaja en el monotributo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Se puede cambiar:** muchos arrancan en monotributo y pasan a unipersonal cuando el negocio crece.',
              '**Tu caso con números:** para comparar, mirá nuestra página de qué empresa abrir.',
            ],
          },
          {
            type: 'text',
            text: 'Esta guía es informativa. Ante la duda, consultá con un contador o directamente en BPS y DGI.',
          },
        ],
      },
    ],
    related: [
      { label: 'Abrir una empresa unipersonal', to: '/guias/abrir-empresa-unipersonal-uruguay' },
      { label: 'Cómo facturar como freelancer', to: '/guias/facturar-como-freelancer-uruguay' },
      { label: 'Qué empresa abrir', to: '/que-empresa-abrir-uruguay' },
      { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
    ],
    faqs: [
      {
        q: '¿Cuánto se paga de monotributo?',
        a: 'Se paga una cuota mensual fija que publica el BPS, que incluye tus aportes jubilatorios y, opcionalmente, la cobertura de salud (FONASA). Para los primeros años hay una escala gradual con aportes reducidos. No liquidás IVA por venta: ya está incluido en la cuota.',
      },
      {
        q: '¿Cuál es el tope de facturación del monotributo en 2026?',
        a: 'En 2026, hasta 183.000 UI al año (unos $ 1.175.537) para el monotributista unipersonal y 305.000 UI (unos $ 1.959.229) para la sociedad de hecho de dos socios, con un tope de activos de 152.500 UI (unos $ 979.614). El tope en UI es estable y su equivalente en pesos se actualiza cada año.',
      },
      {
        q: '¿Puedo darle una factura con IVA a una empresa?',
        a: 'No: el monotributo no discrimina IVA, así que tu comprobante no le sirve al cliente que necesita descontarlo. Si trabajás sobre todo con empresas que piden IVA, probablemente te convenga una empresa unipersonal en vez del monotributo.',
      },
    ],
  },
  {
    slug: 'abrir-empresa-unipersonal-uruguay',
    title: 'Empresa unipersonal: se abre en DGI y BPS',
    description:
      'Se abre inscribiéndose en DGI y BPS. En el Literal E pagás un IVA mínimo fijo ($5.910 en 2026) y no separa tu patrimonio: respondés con tus bienes.',
    tag: 'UNIPERSONAL',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Qué es una empresa unipersonal',
        body: 'Es una persona física que realiza una actividad económica por cuenta propia. Es la forma más simple y barata de formalizarse para emprender o facturar como profesional, pero no separa tu patrimonio del de la empresa.',
        blocks: [
          {
            type: 'text',
            text: 'Por ser simple y barata, es muy común entre freelancers, oficios y pequeños comercios.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Su gran contra',
            text: 'Respondés por las deudas del negocio con tus bienes personales. Si tu actividad tiene riesgo o pensás crecer bastante, quizás convenga evaluar una SAS o una SRL, que sí limitan la responsabilidad.',
          },
        ],
      },
      {
        heading: 'El paso a paso para abrirla',
        body: 'Tenés que inscribirte en la Dirección General Impositiva (DGI) y en el BPS. El trámite es relativamente ágil.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Número de RUT:** lo obtenés con la inscripción.',
              '**Actividad y giro:** los definís al inscribirte.',
              '**Comprobantes:** quedás habilitado para emitirlos. Hoy la facturación es electrónica, así que vas a necesitar habilitarte como emisor de comprobantes fiscales electrónicos (e-ticket y e-factura).',
            ],
          },
          {
            type: 'text',
            text: 'Muchos lo hacen con la ayuda de un contador, que además te orienta sobre el régimen impositivo que más te conviene.',
          },
        ],
      },
      {
        heading: 'Los impuestos: el régimen de pequeña empresa (Literal E)',
        body: 'Si tus ingresos anuales no superan 305.000 UI (unos $ 1.959.229 en 2026), entrás en el régimen de pequeña empresa, o Literal E: quedás exonerado de IRAE y pagás un IVA mínimo mensual fijo. Si prestás servicios personales puros, conviene confirmarlo con un contador.',
        blocks: [
          {
            type: 'table',
            caption: 'IVA mínimo mensual en 2026',
            headers: [{ title: 'Etapa' }, { title: 'Cuota por mes' }],
            rows: [
              ['Primer año', '$ 1.478'],
              ['Segundo año', '$ 2.955'],
              ['Después', '$ 5.910'],
            ],
          },
          {
            type: 'text',
            text: 'Si documentás todo por e-factura, el IVA mínimo pasa a ser el menor entre la cuota fija y el 3,3% de lo que facturás.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Servicios personales puros',
            text: 'En ese caso, el encuadre en Literal E está en tensión con la norma.',
          },
        ],
      },
      {
        heading: 'Qué pasa si crecés',
        body: 'Si superás el tope del Literal E, dejás de pagar el IVA mínimo y pasás al régimen general, con IRAE e IVA común.',
        blocks: [
          {
            type: 'list',
            items: [
              '**IRAE:** 25%, sobre la renta ficta o real.',
              '**IVA común:** se aplica sobre tus ventas.',
              '**Más obligaciones contables:** ahí un contador deja de ser opcional.',
            ],
          },
          {
            type: 'text',
            text: 'El cambio no es malo en sí mismo: significa que estás facturando más. Conviene tenerlo en cuenta desde el arranque para no llevarte una sorpresa el año en que el negocio crece.',
          },
        ],
      },
      {
        heading: 'Unipersonal, monotributo o sociedad: cómo decidir',
        body: 'Como regla práctica: monotributo si facturás poco y le vendés a consumidores; unipersonal si necesitás dar IVA o superaste el monotributo; sociedad si querés proteger tu patrimonio o tener socios.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Monotributo:** es más simple y barato que la unipersonal, pero con topes más bajos y sin IVA.',
              '**Sociedades como la SAS o la SRL:** son más caras de mantener que la unipersonal, pero con responsabilidad limitada.',
            ],
          },
          {
            type: 'text',
            text: 'Para ver los números de cada opción según tu ingreso, usá nuestra página de qué empresa abrir. Esta guía es informativa y no reemplaza el asesoramiento de un contador.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Monotributo: qué es y cuándo conviene',
        to: '/guias/monotributo-uruguay-que-es-y-cuando-conviene',
      },
      { label: 'Cómo facturar como freelancer', to: '/guias/facturar-como-freelancer-uruguay' },
      { label: 'Qué empresa abrir', to: '/que-empresa-abrir-uruguay' },
      { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
    ],
    faqs: [
      {
        q: '¿Qué diferencia hay entre unipersonal y monotributo?',
        a: 'El monotributo es más simple y barato, pero con topes de facturación bajos y sin manejar IVA; la empresa unipersonal permite facturar más y dar IVA, con más obligaciones. Muchos arrancan en monotributo y pasan a unipersonal cuando el negocio crece o cuando sus clientes necesitan IVA.',
      },
      {
        q: '¿Tengo que cobrar IVA en una unipersonal?',
        a: 'En el régimen de pequeña empresa (Literal E) pagás un IVA mínimo mensual fijo en lugar de IVA sobre cada venta, y quedás exento de IRAE mientras no superes el tope. Si lo superás, pasás al IVA en régimen general y al IRAE.',
      },
      {
        q: '¿Respondo con mis bienes personales?',
        a: 'Sí: la empresa unipersonal no separa tu patrimonio del de la empresa, así que respondés por las deudas del negocio con tus bienes personales. Si querés limitar esa responsabilidad, evaluá una SAS o una SRL.',
      },
    ],
  },
  {
    slug: 'facturar-como-freelancer-uruguay',
    title: 'Cómo facturar como freelancer en Uruguay',
    description:
      'Para facturar hay que estar inscripto: monotributo o unipersonal. El monotributista está exceptuado de la factura electrónica; el de IVA emite CFE.',
    tag: 'FACTURACIÓN',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Para facturar hay que estar formalizado',
        body: 'Para emitir una factura válida en Uruguay tenés que estar inscripto en un régimen: no podés facturar "a título personal" sin más. Si sos freelancer, las dos puertas de entrada son el monotributo o la empresa unipersonal.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Monotributo:** más simple y barato para montos chicos.',
              '**Unipersonal:** permite facturar más y manejar IVA.',
            ],
          },
          {
            type: 'text',
            text: 'Elegir bien el régimen es el primer paso: de eso dependen cuánto pagás y a qué clientes les podés facturar.',
          },
        ],
      },
      {
        heading: 'Cómo se emite una factura hoy',
        body: 'Depende de tu régimen: si sos contribuyente de IVA (por ejemplo, una empresa unipersonal), tenés que emitir comprobantes fiscales electrónicos (CFE). Si sos monotributista, estás exceptuado y podés seguir con papel.',
        blocks: [
          {
            type: 'table',
            caption: 'Cómo facturás según tu régimen',
            headers: [
              { title: 'Qué cambia' },
              { title: 'Contribuyente de IVA' },
              { title: 'Monotributista' },
            ],
            rows: [
              [
                'Qué emitís',
                'e-tickets a consumidor final y e-facturas a otras empresas',
                'Boletas o facturas en papel',
              ],
              ['Certificado electrónico', 'Sí', 'No'],
              [
                'Herramienta de emisión',
                'Software de facturación o servicio tercerizado',
                'No necesitás una de facturación electrónica',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá siempre tus comprobantes',
            text: 'En cualquier caso, son tu respaldo ante la DGI y lo que te van a pedir tus clientes empresa.',
          },
        ],
      },
      {
        heading: 'Facturarle a un cliente del exterior',
        body: 'La exportación de servicios habitualmente no lleva IVA uruguayo, a diferencia de una venta local. Las condiciones dependen del tipo de servicio y de dónde se aprovecha.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Confirmá tu caso',
            text: 'Como el IVA depende de esas condiciones, conviene consultarlo con un contador.',
          },
          {
            type: 'list',
            items: [
              '**Cobro:** vas a cobrar en dólares y después convertir o mantener, según te convenga.',
              '**Detalle impositivo:** tenemos una guía específica sobre trabajar para clientes del exterior.',
            ],
          },
          {
            type: 'text',
            text: 'Cobrar de afuera es una de las grandes ventajas del trabajo freelance, y también genera dudas.',
          },
        ],
      },
      {
        heading: 'Qué impuestos pagás según el régimen',
        body: 'En monotributo pagás una cuota mensual única que cubre aportes e impuestos nacionales. En unipersonal, lo que pagás depende de si superás el tope de pequeña empresa (Literal E).',
        blocks: [
          {
            type: 'table',
            caption: 'IVA e IRAE según el régimen',
            headers: [{ title: 'Régimen' }, { title: 'Qué pagás' }],
            rows: [
              ['Monotributo', 'Cuota previsible, sin liquidar IVA por venta'],
              ['Unipersonal, Literal E, sin superar el tope', 'IVA mínimo mensual, exento de IRAE'],
              ['Unipersonal, por encima del tope', 'IVA general e IRAE'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Aportes a BPS:** en ambos regímenes aportás como titular.',
              '**Para qué saberlo:** evitás sustos con la DGI y ponés bien el precio de tu trabajo.',
            ],
          },
        ],
      },
      {
        heading: 'Errores comunes al empezar a facturar',
        body: 'Los errores típicos son trabajar sin factura, mezclar la plata, no guardar comprobantes y olvidar los impuestos en el precio. Formalizarte desde el arranque, aunque sea en monotributo, te evita casi todos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Sin factura:** un cliente te la puede terminar exigiendo.',
              '**Plata mezclada:** juntar la del negocio con la personal complica llevar la cuenta.',
              '**Precio sin impuestos:** después descubrís que el margen era menor de lo que parecía.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Consultá con un contador',
            text: 'Esta guía es informativa. Consultalo para armar bien tu esquema, sobre todo si facturás al exterior o crecés rápido.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'Monotributo: qué es y cuándo conviene',
        to: '/guias/monotributo-uruguay-que-es-y-cuando-conviene',
      },
      { label: 'Abrir una empresa unipersonal', to: '/guias/abrir-empresa-unipersonal-uruguay' },
      {
        label: 'Trabajar para el exterior desde Uruguay',
        to: '/guias/trabajar-para-el-exterior-desde-uruguay',
      },
      { label: 'Qué empresa abrir', to: '/que-empresa-abrir-uruguay' },
    ],
    faqs: [
      {
        q: '¿Puedo facturar sin tener empresa?',
        a: 'No: para emitir una factura válida hay que estar formalizado, y para un freelancer eso significa inscribirse en monotributo o en una empresa unipersonal. Recién ahí podés emitir comprobantes válidos por tu trabajo.',
      },
      {
        q: '¿Cómo le facturo a un cliente de EE.UU. o Europa?',
        a: 'Con tu régimen inscripto emitís la e-factura correspondiente a la exportación de servicios, que habitualmente no lleva IVA uruguayo. El tratamiento exacto depende del servicio y del caso, así que conviene confirmarlo con un contador. Vas a cobrar en dólares.',
      },
      {
        q: '¿Necesito sí o sí e-factura?',
        a: 'Depende de tu régimen. Si sos contribuyente de IVA (por ejemplo, una empresa unipersonal), sí: tenés que emitir comprobantes fiscales electrónicos (e-tickets y e-facturas) con un certificado electrónico. Los monotributistas están exceptuados de la facturación electrónica y pueden emitir boletas en papel.',
      },
    ],
  },
  {
    slug: 'horas-extra-en-uruguay',
    title: 'Horas extra: el doble, y 150 % en feriado',
    description:
      'La hora extra vale 100 % más en día hábil y 150 % en descanso o feriado (Ley 15.996). Es irrenunciable y se genera pasadas las 8 diarias o 44/48 semanales.',
    tag: 'HORAS EXTRA',
    updatedAt: '2026-07-19',
    sections: [
      {
        heading: 'Cuándo una hora es «extra»: el doble tope de la jornada',
        body: 'Es extra toda hora que trabajás por encima de tu límite horario. En Uruguay ese límite es doble: 8 horas por día en todas las actividades y, por semana, 48 en la industria o 44 en el comercio. Superar cualquiera de los dos ya genera horas extra.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pasarte en el día:** si un día trabajás 10 horas, esas 2 son extra aunque en la semana no llegues a las 44 o 48.',
              '**Pasarte en la semana:** podés generar extra por superar el tope semanal aun cumpliendo 8 horas diarias.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Mirá primero tu convenio',
            text: 'Casi nadie lo mira: si el convenio del Consejo de Salarios de tu rama fija una jornada menor, por ejemplo 6 horas, la hora extra se cuenta desde ese tope y no desde las 8.',
          },
          {
            type: 'list',
            items: [
              '**Tope de 8 horas:** nace de la Ley 5.350 de 1915, la histórica «ley de las ocho horas».',
              '**44 horas del comercio:** las fija el Decreto-Ley 14.320 de 1974, una norma con fuerza de ley, no un simple decreto.',
            ],
          },
        ],
      },
      {
        heading: 'Cuánto se paga: 100% en días hábiles, 150% en descanso o feriado',
        body: 'En día hábil, la hora extra se paga con 100% de recargo sobre la hora simple: vale el doble. En descanso semanal o feriado, el recargo es del 150%: vale dos veces y media.',
        blocks: [
          {
            type: 'list',
            items: [
              '**No se acumulan:** el 150% no se suma al 100%, lo reemplaza.',
              '**Son mínimos legales:** el convenio colectivo de tu sector puede fijar recargos más altos, nunca más bajos.',
              '**En feriado trabajado:** el recargo de la hora extra es un rubro distinto del jornal del feriado, así que pueden convivir varias partidas.',
              '**De dónde sale:** Ley 15.996 de 1988, reglamentada por el Decreto 550/989.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá tu recibo',
            text: 'Es donde más se equivocan empleadores y trabajadores. Si las horas extra aparecen pagadas «al valor normal» o sin recargo, algo está mal.',
          },
        ],
      },
      {
        heading: 'Cómo se calcula el valor de tu hora extra',
        body: 'En la práctica, si sos mensual, se divide el sueldo nominal entre 30 y el resultado entre las horas de tu jornada: esa es tu hora simple. Sobre ella va el recargo del 100% o del 150%. Si sos jornalero, partís de tu valor hora. El convenio de tu rama puede fijar otro divisor.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Jornal diario', text: 'Sueldo nominal dividido entre 30.' },
              {
                title: 'Hora simple',
                text: 'Jornal dividido entre las horas de la jornada: 8, o las que corresponda.',
              },
              { title: 'Hora extra', text: 'Hora simple más el recargo.' },
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El «entre 30» no es ley',
            text: 'Es un criterio de práctica y doctrina muy extendido (lo usa hasta el PIT-CNT como principio general), pero la ley no lo impone con esas palabras. En la norma sí están el recargo y la jornada de referencia.',
          },
          {
            type: 'text',
            text: 'Las horas extra también aumentan tu licencia y tu salario vacacional. El Decreto 550/989 (arts. 12 a 14) manda promediar las del año y computarlas en el jornal de licencia.',
          },
        ],
      },
      {
        heading: 'Es un derecho irrenunciable: no se puede «arreglar» no cobrarlas',
        body: 'Si trabajaste las horas, el empleador está obligado a pagarlas y vos no podés renunciar válidamente a cobrarlas. Vale incluso sin autorización formal previa: alcanza con que las haya pedido, consentido o tolerado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Pactos sin valor:** «sueldo global que ya incluye todo» o «acá no se cobran horas extra» no sirven para tapar el recargo.',
              '**Por qué:** la irrenunciabilidad de los derechos laborales es un principio de orden público, respaldado por la protección constitucional del trabajo (Constitución, art. 54).',
              '**Lo que la ley sí admite:** una transacción al terminar el vínculo, sobre créditos dudosos y con requisitos. Renunciar de antemano a cobrar horas que realmente hiciste, no.',
            ],
          },
          {
            type: 'text',
            text: 'Si supervisás: que un empleado reclame sus horas extra no es una «complicación» ni un capricho, es ejercer un derecho. Lo correcto, y más barato, es verificar los registros y pagar lo que se deba.',
          },
        ],
      },
      {
        heading: 'Quiénes quedan afuera y los descansos que hay que respetar',
        body: 'Algunas categorías, como el personal de dirección, no tienen límite de jornada y por eso no cobran extras. Para el resto hay topes que protegen la salud, y los descansos se respetan siempre: las horas extra no pueden borrarlos.',
        blocks: [
          { type: 'text', text: 'El Decreto 611/980 deja afuera, entre otros, a:' },
          {
            type: 'list',
            items: [
              'Personal superior o de dirección.',
              'Profesionales de alta especialización.',
              'Viajantes, vendedores de plaza y cobradores que trabajan fuera del establecimiento.',
            ],
          },
          {
            type: 'table',
            caption: 'Límites y descansos para el resto',
            headers: [{ title: 'Qué' }, { title: 'Cuánto' }],
            rows: [
              ['Descanso intermedio en la jornada', 'Como mínimo media hora'],
              ['Descanso semanal, industria (Ley 7.318)', '24 horas seguidas'],
              ['Descanso semanal, comercio (Ley 7.318)', '36 horas seguidas'],
              [
                'Horas extra con consentimiento del trabajador',
                'Del orden de 8 semanales como máximo',
              ],
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'El máximo de 8 es criterio',
            text: 'Es una referencia administrativa que el Ministerio de Trabajo maneja en la práctica, no un número literal de la ley. Por encima habría que pedir autorización.',
          },
        ],
      },
      {
        heading: 'Cómo se prueba y qué pasa si no te las pagan',
        body: 'En juicio, primero acreditás que hiciste horas extra; después, el empleador debe probar cuántas. Si no te pagan, podés denunciar ante la IGTSS, que puede multarlo (la multa va al Estado, no a vos), o reclamar el pago en juicio, previa audiencia de conciliación en el MTSS.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué debe llevar el empleador:** Planilla de Trabajo Unificada, que hoy se registra ante el BPS (Decreto 278/017), registro de horario y recibos con detalle.',
              '**Quién fiscaliza:** el MTSS y la Inspección General del Trabajo (IGTSS).',
              '**Por qué le toca probar cuántas:** es quien debe tener los registros.',
              '**Si los tiene y no los muestra:** los tribunales tienden a estarse, dentro de lo razonable, al número que denuncia el trabajador. Lo reafirmó la Suprema Corte en la Sentencia 117/2026.',
            ],
          },
          {
            type: 'table',
            caption: 'Las dos vías para reclamar',
            headers: [{ title: 'Vía' }, { title: 'Qué prevé' }, { title: 'Norma' }],
            rows: [
              [
                'Administrativa (IGTSS)',
                'Multa de 1 a 150 jornales por trabajador afectado',
                'Ley 15.903 art. 289',
              ],
              ['Judicial', 'Conciliación previa obligatoria', 'Ley 18.572'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La multa no es tu pago',
            text: 'La multa de la IGTSS no reemplaza el cobro de lo que te deben: son cosas distintas.',
          },
        ],
      },
      {
        heading: 'Hasta cuándo podés reclamar, y una aclaración',
        body: 'Tenés un año para reclamar, contado desde el día siguiente al cese de la relación laboral. Hacia atrás, solo podés reclamar los rubros generados en los últimos 5 años. Lo fija la Ley 18.091.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Si se te acaba el plazo',
            text: 'La sola presentación ante el MTSS pidiendo audiencia de conciliación interrumpe la prescripción.',
          },
          {
            type: 'list',
            items: [
              '**Referencia oficial:** el Ministerio de Trabajo.',
              '**Si el monto es importante:** conviene un abogado laboralista.',
              '**Asesoría gratuita:** Consultorio Jurídico de la Facultad de Derecho de la UdelaR y sindicatos del PIT-CNT.',
            ],
          },
          {
            type: 'text',
            text: 'Esto es información general y no reemplaza el asesoramiento para tu caso. Los recargos son pisos que tu convenio puede mejorar, y los detalles dependen de tu sector, tu categoría y tu documentación.',
          },
        ],
      },
    ],
    related: [
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      {
        label: 'Llegar tarde, tolerancia y sanciones',
        to: '/guias/llegar-tarde-tolerancia-y-sanciones-uruguay',
      },
      { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      { label: 'Calculadora de sueldo líquido', to: '/herramientas/calculadora-sueldo-liquido' },
    ],
    steps: [
      {
        name: 'Juntá la prueba de las horas',
        text: 'Reuní todo lo que muestre que trabajaste de más: marcaciones, planillas, correos, mensajes, fotos con hora, testigos. Cuanto mejor documentado, más fácil es el reclamo.',
      },
      {
        name: 'Calculá lo que te deben',
        text: 'Estimá tu valor hora (sueldo ÷ 30 ÷ horas de la jornada) y aplicá el recargo: 100% en días hábiles, 150% en descanso o feriado. Sumá las horas por período, sin olvidar la incidencia en licencia y aguinaldo.',
      },
      {
        name: 'Planteálo primero en la empresa',
        text: 'Muchas veces se resuelve mostrando los números a la empresa o a Recursos Humanos. Dejá constancia escrita de tu reclamo: eso también sirve como prueba después.',
      },
      {
        name: 'Pedí conciliación en el MTSS',
        text: 'Si no se soluciona, presentá una solicitud de audiencia de conciliación en el Ministerio de Trabajo. Es obligatoria antes de un juicio y, además, interrumpe la prescripción de tu crédito.',
      },
      {
        name: 'Denunciá ante la IGTSS y asesorate',
        text: 'Podés denunciar el incumplimiento ante la Inspección General del Trabajo (IGTSS). Y para el reclamo formal, buscá un abogado laboralista o la asesoría gratuita del Consultorio Jurídico de la UdelaR o de tu sindicato.',
      },
    ],
    faqs: [
      {
        q: '¿Me tienen que pagar las horas extra aunque nadie me las «autorizó» por escrito?',
        a: 'Sí. La obligación de pagar nace por el solo hecho de haber trabajado por encima del límite de la jornada. Si el empleador te pidió quedarte, lo consintió o simplemente lo toleró, esas horas se pagan con su recargo, exista o no una autorización formal. La falta de un papel no borra el trabajo hecho; lo que importa es que puedas probar que las horas se realizaron.',
      },
      {
        q: '¿Cuánto es exactamente el recargo por hora extra?',
        a: 'En día hábil, 100% de recargo: la hora extra vale el doble de la hora común. En día de descanso semanal o feriado, 150%: vale dos veces y media la hora normal (y ese 150% reemplaza al 100%, no se suman). Son los mínimos que fija la Ley 15.996; el convenio colectivo de tu rama puede establecer recargos superiores, pero nunca inferiores.',
      },
      {
        q: 'Firmé un contrato que dice que mi sueldo «ya incluye las horas extra». ¿Puedo reclamar igual?',
        a:
          'En principio sí. El pago de las horas extra es un derecho irrenunciable, y renunciar de antemano a un derecho cierto no es válido.\n' +
          'Los pactos de «sueldo global» que pretenden absorber el recargo son rechazados por la doctrina y la jurisprudencia: no eximen de pagar las horas realmente trabajadas con su recargo.\n' +
          'Distinto es una transacción sobre créditos dudosos al terminar el vínculo, que la ley admite con requisitos.',
      },
      {
        q: '¿Me pueden obligar a hacer horas extra?',
        a: 'Como regla, las horas extra son voluntarias y requieren tu consentimiento, salvo situaciones de urgencia o fuerza mayor, o lo que específicamente pacten tu contrato o el convenio de tu sector. El Ministerio de Trabajo maneja como referencia un tope del orden de 8 horas extra semanales. Pero cuidado: que sean voluntarias no cambia la otra cara de la moneda: si las hacés, te las tienen que pagar con recargo.',
      },
      {
        q: '¿Hasta cuándo puedo reclamar horas extra que no me pagaron?',
        a: 'Según la Ley 18.091, la acción prescribe al año desde el día siguiente al cese de la relación laboral, y solo podés reclamar hacia atrás los rubros de los últimos 5 años. Presentar una solicitud de audiencia de conciliación en el MTSS interrumpe la prescripción, así que si el plazo se te viene encima, ese trámite lo frena mientras gestionás el reclamo.',
      },
      {
        q: 'Soy supervisor y un empleado me reclama horas extra. ¿Qué hago?',
        a:
          'Tomarlo como lo que es: un derecho, no una complicación. La salida correcta y más económica es pagar lo que se debe.\n' +
          'Verificá los registros de horario y, si efectivamente hizo horas por encima de su jornada, pagalas con el recargo que corresponda.\n' +
          'Lo que no podés hacer es tomar represalias por el reclamo (descontarle, sancionarlo o endurecer su trato): eso puede configurar un despido abusivo con indemnización agravada.',
      },
    ],
  },
  {
    slug: 'llegar-tarde-tolerancia-y-sanciones-uruguay',
    title: 'Llegar tarde: tolerancia y sanciones',
    description:
      'Ninguna ley obliga a dar tolerancia en el privado: la fija tu convenio. Dentro de ella no hay falta, y el descuento es proporcional, nunca una multa.',
    tag: 'PUNTUALIDAD',
    updatedAt: '2026-07-19',
    sections: [
      {
        heading: '¿Hay una ley de «minutos de tolerancia»? No: depende de tu empresa o convenio',
        body: 'No. En el sector privado uruguayo ninguna ley general obliga al empleador a dar «minutos de tolerancia». Si tenés y de cuánto, lo dicen tu convenio y el reglamento de tu lugar.',
        blocks: [
          {
            type: 'text',
            text: 'La legislación laboral es dispersa y no está codificada. La tolerancia solo existe si la establece alguna de estas tres fuentes:',
          },
          {
            type: 'list',
            items: [
              '**Empresa:** el reglamento interno o la política.',
              '**Contrato:** tu contrato individual.',
              '**Convenio colectivo:** el de tu rama (Consejo de Salarios).',
            ],
          },
          {
            type: 'text',
            text: 'El sector público sí tiene una tolerancia reglada: 60 minutos mensuales (Decreto 319/010). Rige para funcionarios públicos y no se traslada al privado. Muestra que la tolerancia es siempre reglamentaria o sectorial, nunca un piso legal universal.',
          },
        ],
      },
      {
        heading: 'Dentro de la tolerancia no hay falta, aunque llegues siempre al límite',
        body: 'Si llegás dentro de la tolerancia que da la empresa, se considera que llegaste puntual. No hay falta ni nada que sancionar, aunque uses siempre hasta el último minuto.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué no corresponde:** ni una observación, ni un descuento, ni una «marca» en el legajo.',
              '**Llegar siempre al límite:** no es infracción ni viveza, es usar un beneficio que la empresa otorgó.',
              '**Cuándo hay falta:** recién cuando se supera la tolerancia.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si sos quien supervisa',
            text: 'Sancionar a alguien dentro del margen es una sanción sin falta, contraria a la razonabilidad, la igualdad de trato y la buena fe (Código Civil, art. 1291). Además, expone a la empresa a un reclamo.',
          },
          {
            type: 'text',
            text: 'Este punto se malinterpreta mucho, sobre todo entre supervisores. Si molesta que alguien «raspe» la tolerancia, el problema es la política, no el empleado: se cambia por la vía correcta, sin castigar a una persona.',
          },
        ],
      },
      {
        heading: 'El descuento por llegar tarde: proporcional, nunca una multa',
        body: 'Si superás la tolerancia, te pueden descontar el tiempo que no trabajaste, pero no más que eso. Descontar de más «de castigo» es una multa y está prohibido.',
        blocks: [
          {
            type: 'table',
            caption: 'Ejemplo: 20 minutos tarde, fuera de tolerancia',
            headers: [{ title: 'Qué te descuentan' }, { title: 'Qué es' }, { title: '¿Se puede?' }],
            rows: [
              ['Esos 20 minutos', 'Descuento proporcional', 'Sí, es legítimo y no es un castigo'],
              ['Una hora o un día', 'Multa pecuniaria', 'No'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Por qué vale el proporcional:** a trabajo no prestado no corresponde salario.',
              '**Por qué no vale la multa:** viola la intangibilidad del salario, protegida por el Convenio 95 de la OIT (ratificado por la Ley 12.030). La jurisprudencia también la rechaza.',
              '**Institución Nacional de Derechos Humanos:** calificó ese tipo de descuentos punitivos como una violación flagrante.',
            ],
          },
        ],
      },
      {
        heading: 'El poder disciplinario del empleador y sus límites',
        body: 'El empleador puede sancionar faltas reales, pero con límites. En Uruguay, en el sector privado, ese poder no está reglamentado por ley: los límites los construyeron la doctrina y la jurisprudencia.',
        blocks: [
          {
            type: 'text',
            text: 'El poder disciplinario es la contracara de la subordinación. Para que una sanción sea válida, la falta y la medida tienen que cumplir esto:',
          },
          {
            type: 'list',
            items: [
              '**Falta real:** laboral y vinculada al trabajo.',
              '**Proporcional:** acorde a la gravedad.',
              '**Gradual:** empieza por lo leve y escala ante la reiteración.',
            ],
          },
          { type: 'text', text: 'También cuenta el momento en que se aplica:' },
          {
            type: 'list',
            items: [
              '**Contemporánea:** cerca del hecho. Dejar pasar mucho tiempo se lee como perdón tácito.',
              '**No retroactiva:** no se aplica hacia atrás.',
            ],
          },
          { type: 'text', text: 'Y el trato al trabajador:' },
          {
            type: 'list',
            items: [
              '**Una sola vez:** no se castiga dos veces la misma falta (non bis in idem).',
              '**Igualdad de trato:** sin elegir a dedo.',
              '**Dignidad:** respeta la del trabajador.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no cumple los límites',
            text: 'La sanción es ilegítima y se puede impugnar. Si es grave, puede habilitar al trabajador a considerarse despedido (despido indirecto) y cobrar la indemnización. La carga de probar la falta recae en el empleador.',
          },
        ],
      },
      {
        heading: 'La escala de sanciones: de la observación al despido',
        body: 'Las sanciones van de menor a mayor: observación verbal, amonestación escrita, suspensión sin sueldo y despido. Respetar esa gradualidad es un requisito.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Observación', text: 'O llamado de atención verbal, para faltas leves.' },
              {
                title: 'Apercibimiento',
                text: 'O amonestación escrita. Queda como constancia en el legajo.',
              },
              {
                title: 'Suspensión disciplinaria',
                text: 'Sin goce de sueldo. La jurisprudencia la acota: suele empezar en un día y escalar con la reiteración, con un tope del orden de 15 días.',
              },
              { title: 'Despido', text: 'Es el extremo de la escala.' },
            ],
          },
          {
            type: 'list',
            items: [
              '**Suspensión disciplinaria, sí:** es por una falta ya probada. Es la única sanción económica admitida: no viola la intangibilidad salarial porque en ese tiempo no hay trabajo prestado.',
              '**Suspensión preventiva sin sueldo, no:** es mientras se investiga. Descontar el salario antes de acreditar la falta sería un castigo anticipado.',
              '**Nunca son válidas:** la multa, el descuento punitivo del salario ni empeorar las condiciones de trabajo como represalia.',
            ],
          },
        ],
      },
      {
        heading: '¿Pueden cambiar la tolerancia o el horario? El ius variandi',
        body: 'Sí, dentro de ciertos límites. La empresa puede endurecer o eliminar una tolerancia que daba, pero debe comunicarlo antes, por escrito y para todo el personal por igual.',
        blocks: [
          {
            type: 'text',
            text: 'Esa facultad se llama ius variandi: adecuar las condiciones no esenciales del trabajo a una necesidad real de la empresa. No está codificada en Uruguay. La doctrina y la jurisprudencia exigen que el cambio cumpla esto:',
          },
          {
            type: 'list',
            items: [
              '**Necesidad concreta:** no puede ser un capricho.',
              '**Razonable.**',
              '**Hacia el futuro:** con un preaviso razonable, nunca retroactivo.',
              '**Sin perjuicio:** ni material ni moral para el trabajador.',
            ],
          },
          {
            type: 'text',
            text: 'Llevado a la puntualidad, la empresa no puede sancionar hacia atrás tardanzas que en su momento estaban amparadas por la tolerancia vigente. Tampoco puede usar el cambio de regla como castigo dirigido a una persona.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuándo el cambio es abusivo',
            text: 'Si recae sobre algo esencial o causa un perjuicio, es abusivo y habilita el despido indirecto indemnizado.',
          },
        ],
      },
      {
        heading: 'Cuándo la impuntualidad puede costar el trabajo, y una aclaración',
        body: 'En el extremo, llegadas tarde y faltas reiteradas e injustificadas pueden habilitar el despido sin indemnización. El estándar es exigente: el empleador debe probarlo y la jurisprudencia pide sanciones graduales previas. En la duda, el despido se paga.',
        blocks: [
          {
            type: 'text',
            text: 'La figura es la notoria mala conducta (Ley 12.597, art. 10) y rara vez se llega ahí de un día para el otro. La carga de la prueba la fija la ley. En la duda se aplica el régimen indemnizatorio común. La jurisprudencia exige:',
          },
          {
            type: 'list',
            items: [
              '**Conducta:** reiterada y persistente.',
              '**Sanciones previas:** observaciones, apercibimientos escritos y suspensiones, y que el trabajador igual haya persistido.',
              '**Constancia:** todo documentado y notificado.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Tolerancia y horas extra no se mezclan',
            text: 'No se puede castigar al puntual por «rasparla», ni negar o descontar horas extra a quien las reclama. Cruzar ambos temas o tomar represalias por un reclamo puede ser despido abusivo, con indemnización agravada (Código Civil, arts. 1319 y 1321; Suprema Corte, Sentencia 1402/2019).',
          },
          {
            type: 'text',
            text: 'Esto es información general, no asesoramiento. Mirá siempre tu convenio y tu reglamento. Ante un conflicto, consultá en el MTSS o con asesoría jurídica (gratuita en el Consultorio de la UdelaR o en tu sindicato).',
          },
        ],
      },
    ],
    related: [
      { label: 'Horas extra en Uruguay', to: '/guias/horas-extra-en-uruguay' },
      { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Cuánto es el salario mínimo', to: '/guias/salario-minimo-uruguay-cuanto-es' },
    ],
    steps: [
      {
        name: 'Pedí la sanción por escrito',
        text: 'Si te sancionan, pedí que te lo comuniquen por escrito, con el hecho concreto y la fecha. Una sanción sin falta clara, tardía o desproporcionada es impugnable, y el papel te sirve de prueba.',
      },
      {
        name: 'Revisá tu convenio y el reglamento interno',
        text: 'Fijate qué tolerancia y qué régimen de sanciones aplican realmente a tu caso: pueden estar en el convenio de tu rama o en el reglamento de la empresa. La ley general no fija tolerancia; tu convenio puede ser más favorable.',
      },
      {
        name: 'Presentá tus descargos',
        text: 'Si la sanción es injusta o el hecho estaba dentro de la tolerancia, dejá tu versión por escrito. Mostrá que no hubo falta (llegaste dentro del margen) o que el descuento excede el tiempo no trabajado.',
      },
      {
        name: 'Llevalo al MTSS si no se resuelve',
        text: 'Ante un conflicto que no se destraba —una multa, una suspensión abusiva o un descuento punitivo—, podés pedir una audiencia de conciliación en el Ministerio de Trabajo, paso previo y obligatorio a cualquier juicio laboral.',
      },
      {
        name: 'Buscá asesoría gratuita',
        text: 'Para evaluar si una sanción o un despido son legítimos, consultá con un abogado laboralista o con la asesoría gratuita del Consultorio Jurídico de la Facultad de Derecho de la UdelaR o de tu sindicato del PIT-CNT.',
      },
    ],
    faqs: [
      {
        q: 'Llego siempre justo al límite de la tolerancia. ¿Me pueden sancionar por eso?',
        a: 'No. Llegar dentro de la tolerancia vigente —incluso en el último minuto— se considera puntual a todos los efectos. No hay falta, y sin falta no hay sanción ni descuento posible. Usar toda la tolerancia que la empresa concede no es una infracción. Si la empresa quiere cambiar esa política, puede hacerlo hacia el futuro y para todos por igual, pero no sancionarte por aprovechar el margen que hoy está vigente.',
      },
      {
        q: '¿Me pueden descontar más tiempo del que llegué tarde, como castigo?',
        a:
          'No. Te pueden descontar el tiempo que efectivamente no trabajaste, pero no más «de castigo». El descuento debe ser proporcional, nunca punitivo.\n' +
          '- Lo que sí pueden: si llegaste 15 minutos tarde fuera de tolerancia, descontarte esos 15 minutos, porque a trabajo no prestado no corresponde salario.\n' +
          '- Lo que no pueden: descontar una hora o un día por una tardanza chica. Es una multa pecuniaria prohibida: viola la intangibilidad del salario (Convenio OIT 95, ratificado por la Ley 12.030).',
      },
      {
        q: '¿La empresa está obligada por ley a darme minutos de tolerancia?',
        a: 'No en el sector privado. Ninguna ley general obliga a conceder tolerancia; existe solo si la fija el reglamento interno, tu contrato o el convenio colectivo de tu rama. Por eso, para saber si tenés tolerancia y de cuánto, hay que mirar tu convenio y el reglamento de tu lugar, no la ley. (En el sector público sí hay una tolerancia reglada, pero no se aplica al ámbito privado.)',
      },
      {
        q: '¿Pueden suspenderme sin sueldo por llegar tarde?',
        a:
          'Puede ser una sanción válida, pero con condiciones.\n' +
          'La suspensión disciplinaria sin goce de sueldo se admite para faltas reales, siempre que sea:\n' +
          '- Proporcional.\n' +
          '- Gradual: normalmente después de observaciones y apercibimientos previos.\n' +
          '- Contemporánea al hecho.\n' +
          'No se admite la suspensión preventiva sin sueldo antes de probar la falta, ni suspender por algo que estaba dentro de la tolerancia.\n' +
          'La jurisprudencia además acota la duración (suele topearse en el orden de los 15 días).',
      },
      {
        q: '¿Pueden echarme sin indemnización por llegadas tarde?',
        a:
          'Solo en casos extremos. Rara vez una o dos tardanzas justifican perder la indemnización.\n' +
          'La impuntualidad reiterada e injustificada puede llegar a configurar notoria mala conducta, que priva de la indemnización (Ley 12.597, art. 10), pero el estándar es muy exigente:\n' +
          '- La conducta debe ser persistente.\n' +
          '- Debe haber sido sancionada gradualmente antes.\n' +
          '- Debe estar documentada.\n' +
          '- La carga de probarlo la tiene el empleador.\n' +
          'En la duda, el despido se paga igual con la indemnización común.',
      },
      {
        q: 'Reclamé horas extra y ahora me aprietan con la puntualidad. ¿Es legal?',
        a:
          'No, y es un terreno peligroso para la empresa. Los dos temas son independientes: reclamar horas extra impagas es ejercer un derecho.\n' +
          '- Si te aprietan por el reclamo: responder con sanciones, descuentos o un endurecimiento selectivo de la disciplina puede configurar una represalia.\n' +
          '- Si te despiden por el reclamo: es un despido abusivo, con indemnización agravada por encima de la común (Código Civil, arts. 1319 y 1321; Suprema Corte, Sentencia 1402/2019).\n' +
          'Si te pasa, documentá la secuencia (reclamo primero, «apriete» después) y asesorate.',
      },
    ],
  },
  {
    slug: 'me-certifique-subsidio-por-enfermedad-uruguay',
    title: 'Me certifiqué: cuánto cobro y desde qué día',
    description:
      'El BPS paga el 70 % desde el cuarto día certificado —el primero si hay internación—, tope de $ 67.754 (01/2026). Despedirte certificado cuesta el doble.',
    tag: 'ENFERMEDAD',
    updatedAt: '2026-08-10',
    sections: [
      {
        heading: 'Quién paga: no es tu empresa, es el BPS (y el trámite lo hace tu mutualista)',
        body: 'En la actividad privada te paga el BPS, no la empresa, si cumplís un mínimo de cotización. La solicitud se genera cuando tu prestador de salud carga la certificación: vos avisás a tu empleador y no vas al BPS.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Jornalero o destajista, según el BPS:** «75 jornales efectivos, trabajados en el año anterior a la fecha del último día trabajado». El año no se cuenta desde la enfermedad.',
              '**Mensual, según el BPS:** «3 meses de actividad efectiva en el año inmediato anterior a la enfermedad, en una o más empresas, ya sea consecutivos o interrumpidamente».',
              '**Sumar empresas o períodos cortados:** el BPS lo escribe para el mensual, no para el jornalero.',
              '**Embarazadas:** tienen derecho aunque no lleguen a ese mínimo de jornales.',
              '**Más de un empleo:** el BPS exige que estés certificado en todos al mismo tiempo.',
              '**Licencia anual:** si te enfermás durante ella, hay que suspenderla para poder ampararte al subsidio.',
            ],
          },
          {
            type: 'text',
            text: 'El decreto-ley fija el mínimo así: «setenta y cinco jornales o tres meses en su caso como mínimo dentro de los doce meses inmediatos anteriores a la fecha de la denuncia de la enfermedad» (art. 9).',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Avisá a tu empresa',
                text: 'Dice el BPS: «Es deber del trabajador beneficiario del subsidio informar a la empresa que se ha certificado por enfermedad. No deberá presentarse en BPS».',
              },
              {
                title: 'El prestador carga los datos',
                text: 'Los ingresa por sistema dentro de las 48 horas siguientes a la consulta médica. Eso genera automáticamente la solicitud.',
              },
              {
                title: 'La empresa informa al BPS',
                text: 'Tiene que comunicar tu último día trabajado, un dato que el BPS pide «para la liquidación del subsidio».',
              },
              {
                title: 'Si el dinero no aparece',
                text: 'Avisá a tu prestador de salud para confirmar que la certificación se cargó.',
              },
            ],
          },
          {
            type: 'text',
            text: 'El subsidio nació con el Decreto-Ley 14.407, del 22 de julio de 1975. Su «ASSE» es la «Administración de los Seguros Sociales por Enfermedad» (art. 1), no la actual Administración de los Servicios de Salud del Estado, creada por la Ley 18.161 de 2007.',
          },
        ],
      },
      {
        heading: 'Cuánto cobrás: el 70 %, sobre qué base, y el tope que no conviene calcular',
        body: 'Cobrás el 70 % del promedio de tus ingresos gravados, sin aguinaldo, de los 180 días anteriores al último día del mes previo al de la enfermedad o accidente. No es sobre tu último sueldo. El tope que publica el BPS es de $ 67.754, con vigencia 01/2026.',
        blocks: [
          { type: 'text', text: 'Así se arma la base del cálculo:' },
          {
            type: 'list',
            items: [
              '**Qué ingresos cuentan, según el BPS:** «el equivalente al 70 % de todos sus ingresos que constituyan materia gravada».',
              '**Qué período, según el BPS:** «en base al promedio del total de lo percibido en los 180 días anteriores al último día del mes anterior al de la enfermedad o accidente».',
              '**Meses atípicos:** un mes flojo o cargado de horas extra te cambia el número.',
              '**Aguinaldo:** se cobra aparte, como cuota parte. Lo reconoce el Decreto-Ley 14.407 (art. 28) y su reglamento manda pagar «la doceava parte» junto con el subsidio (Decreto 7/976, art. 12).',
            ],
          },
          { type: 'text', text: 'Hay tres casos con reglas propias:' },
          {
            type: 'list',
            items: [
              '**Patrones con derecho:** el BPS liquida sobre el ficto patronal o la categoría por la que aportan, con el mismo tope de $ 67.754.',
              '**Patrones rurales, según el BPS:** «El tope mensual de los patrones rurales a partir del 01/2026 asciende al 70 % del ficto patronal ($ 40.655)».',
              '**Accidente de trabajo:** el Banco de Seguros del Estado cubre 2/3 del jornal habitual (66,67 %) y el BPS abona el 3,33 % restante para completar el 70 %.',
            ],
          },
          {
            type: 'text',
            text: 'El decreto-ley de 1975 usaba el 70 % «de su sueldo o jornal básico o habitual», sin locomoción, viáticos, habilitación, quebrantos de caja, horas extras ni retribuciones especiales (art. 13, numeral 2). No sirve para calcular tu base: la sustituyó la Ley 18.725 (art. 2).',
          },
          {
            type: 'text',
            text: 'Esa ley dice: «A partir del 1º de enero de 2011, serán remuneraciones computables para el cálculo del subsidio por enfermedad previsto por el Decreto-Ley Nº 14.407 […] todas las que constituyan materia gravada a los efectos de las contribuciones especiales de seguridad social».',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El tope ya está publicado',
            text: 'El tope no lo calcules: multiplicar el salario mínimo por tres te da otro número. Se paga el que el BPS publica cada enero.',
          },
          {
            type: 'list',
            items: [
              '**Tope original (Decreto-Ley 14.407, art. 27):** «el triple del monto del salario mínimo nacional en su valor nominal». Esa unidad dejó de usarse en 2011.',
              '**Ley 18.725, art. 1:** «fija el monto máximo del subsidio por enfermedad a que refiere el artículo 27 del Decreto-Ley Nº 14.407» en Bases de Prestaciones y Contribuciones (BPC).',
              '**Escala de esa ley:** 4 BPC el 1º de enero de 2011, y una más por año hasta las 8 BPC del 1º de enero de 2015.',
              '**Ley 19.003, art. 2, literal A:** ajusta «los montos máximos del subsidio por enfermedad previsto por el Decreto-Ley Nº 14.407, de 22 de julio de 1975, con las modificaciones de la Ley Nº 18.725».',
              '**Ley 19.003, art. 1:** pasa a BPC los topes vigentes al 31 de diciembre de 2020. La redacción vigente es la del art. 739 de la Ley 19.924.',
              '**Desde el 1º de enero de 2021:** por ese art. 1, el tope sube o baja según la variación de la Base de Prestaciones y Contribuciones.',
            ],
          },
        ],
      },
      {
        heading: 'Desde qué día se paga: el cuarto, salvo internación',
        body: 'Se paga desde el cuarto día: los tres primeros no los cubre el subsidio. La única excepción es la internación, que se paga desde el primer día.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Regla general, art. 14:** «a partir del cuarto día de ausencia provocada por enfermedad o accidente».',
              '**Regla general, BPS:** «El subsidio se abonará a partir del cuarto día de certificación».',
              '**Internación, art. 14:** «En los casos que el beneficiario haya sido hospitalizado no habrá período de pérdida del subsidio, a partir de la internación».',
              '**Internación, BPS:** «En caso de internación, en la mutualista o en el domicilio, se abonará a partir del primer día».',
            ],
          },
          {
            type: 'text',
            text: 'Ni el decreto-ley ni su reglamentación, el Decreto 7/976, ponen los tres primeros días a cargo del empleador. Si tu empresa los paga, sale del convenio colectivo de tu rama o de una política interna. Preguntá de dónde salen antes de darlo por hecho.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cirugía ambulatoria: preguntá antes',
            text: 'Si la cirugía te deja internado, entra en la excepción. Pero ninguna de las tres fuentes (el art. 14, el Decreto 7/976 y la página del BPS) nombra la cirugía como causal aparte. Si es ambulatoria, sin internación, no aparece amparada en ninguna de las tres: no cuentes con ese pago sin preguntar antes en el BPS.',
          },
        ],
      },
      {
        heading: 'Cuánto puede durar: un año, la prórroga, y el día en que se termina',
        body: 'Un año, que el Directorio puede extender hasta un año más. En tramos por la misma dolencia, hasta dos años dentro de cuatro. Si el plazo se agota y no podés volver a trabajar, cesan los beneficios y la empresa puede darte de baja sin indemnización, sin perjuicio de la cobertura que te corresponda por invalidez o desocupación forzosa (art. 16).',
        blocks: [
          {
            type: 'list',
            items: [
              '**Prórroga (art. 14):** el plazo máximo es de un año, «que podrá ser extendido hasta en un año más por votación unánime y fundada de los integrantes del Directorio».',
              '**Tramos (art. 15):** si caen dentro de un lapso de cuatro años y responden a «una unidad de dolencia», se acumulan «a los efectos de computar los plazos máximos» y no reinician el plazo.',
              '**Más de tres meses de licencia médica:** cada noventa días debe verte un Tribunal Médico del Servicio de Certificaciones Médicas (art. 14).',
              '**Imposibilidad física o intelectual:** si una junta médica la declara para tu empleo, el subsidio sigue hasta ciento ochenta días con carácter prejubilatorio (art. 17 y BPS).',
              '**Ese adelanto:** se paga mientras se define tu jubilación por incapacidad y después se descuenta de la primera liquidación jubilatoria.',
            ],
          },
          {
            type: 'text',
            text: 'En «Derecho a percibir», el BPS dice: «hasta un año, con un año más de prórroga si la certificación es consecutiva o hasta 4 años interrumpidos por la misma dolencia». El máximo a cobrar son dos años: los cuatro son la ventana en la que se acumulan los tramos.',
          },
          {
            type: 'text',
            text: 'Lo aclara el párrafo de apertura de la misma página: «El BPS puede cubrir al trabajador hasta un año por motivo de enfermedad, con otro año de prórroga como máximo, o 2 años alternados dentro de los últimos 4 años, por la misma dolencia».',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Plazo agotado (art. 16)',
            text: 'Si la enfermedad no te permite volver a tus actividades laborales, cesan tus beneficios del organismo, «pudiendo ser dado de baja por la empresa, sin indemnización», sin perjuicio de la cobertura que te corresponda por invalidez o desocupación forzosa.',
          },
        ],
      },
      {
        heading: '¿Me pueden despedir estando certificado? El artículo 23',
        body: 'No, si cumplís los requisitos: lo prohíbe el artículo 23 del Decreto-Ley 14.407 mientras estás certificado y hasta treinta días después de reincorporarte. Si te despiden igual, la indemnización es el doble, salvo dos excepciones.',
        blocks: [
          {
            type: 'text',
            text: '«Las empresas no podrán despedir ni suspender al trabajador que esté ausente por razones de enfermedad si ha cumplido los requisitos que establece esta ley y su reglamentación, quedando obligadas a reincorporarlo a sus tareas habituales toda vez que haya sido dado de alta por ASSE»',
          },
          {
            type: 'list',
            items: [
              '**Qué es ese «ASSE»:** el organismo de 1975, el del seguro, no tu prestador de hoy.',
              '**Después del alta:** «El trabajador dado de alta no podrá ser despedido antes de que transcurran treinta días de su reincorporación a la empresa».',
              '**Plazo para presentarte:** tenés que ir a la empresa dentro de las veinticuatro horas hábiles siguientes al otorgamiento del alta (Decreto 7/976, art. 10).',
              '**Desde cuándo corren los treinta días:** desde que te presentás, «momento en que comenzará a regir el término de treinta días» (mismo artículo del decreto).',
            ],
          },
          {
            type: 'text',
            text: '«La violación de esta obligación traerá aparejado que el pago de la indemnización por despido sea el doble de la normal». La norma no dice que el despido sea nulo ni que te tengan que reinstalar.',
          },
          {
            type: 'list',
            items: [
              '**Primera excepción al doble:** que el empleador demuestre la notoria mala conducta del trabajador.',
              '**Segunda excepción al doble:** que demuestre que el despido «no esté directa o indirectamente vinculado con la enfermedad o accidente de trabajo».',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Documentá las fechas',
            text: 'Si te despiden certificado o dentro de esos treinta días, guardá prueba del certificado, el alta, el día que te presentaste y el día del despido. Así probás que corresponde el doble y no la indemnización común.',
          },
          {
            type: 'list',
            items: [
              '**Tu suplente (también art. 23):** si lo despiden justamente por tu reingreso, la empresa no le debe indemnización, siempre que cumpla las dos condiciones que siguen.',
              '**Aviso al suplente:** haberle notificado esas condiciones de admisión.',
              '**Aviso al Estado:** haber comunicado la admisión temporaria «a la Inspección General del Trabajo y la Seguridad Social y al Servicio Nacional de Empleo (SENADEMP)».',
            ],
          },
        ],
      },
      {
        heading: 'Lo que la certificación no te congela (y con qué no se acumula)',
        body: 'Tu antigüedad sigue corriendo, pero generás menos días de licencia y menos salario vacacional. Tampoco podés cobrar a la vez el subsidio por enfermedad y el seguro de paro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Antigüedad (art. 21):** el tiempo certificado «será computado como si realmente hubiera trabajado para la aplicación de las normas del derecho del trabajo de que sea titular».',
              '**Licencia y salario vacacional (art. 21):** «se obtendrán y percibirán, respectivamente, en forma proporcional al período trabajado».',
              '**Aportes:** seguís aportando. El aporte del trabajador se descuenta del propio subsidio en el momento del pago (arts. 10 y 22).',
              '**Embargos:** el subsidio es inembargable, con las mismas excepciones que rigen para los sueldos (art. 24).',
              '**Renuncia estando amparado:** si es a partir del 27/08/2019, el BPS avisa que cobrás «hasta la fecha de baja inclusive».',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Con qué no se acumula',
            text: 'El subsidio por enfermedad común «no es acumulable a la percepción del subsidio por desempleo, ni a retribuciones de actividad, ni al adelanto prejubilatorio, ni a las indemnizaciones temporarias por accidente de trabajo» (art. 25, redacción de la Ley 17.786).',
          },
        ],
      },
      {
        heading: 'Si trabajás para el Estado, este no es tu régimen (y cambió en 2026)',
        body: 'En la Administración Central y ciertos organismos del Estado paga tu organismo, no el BPS. Doce días de falta al año se cubren con licencia por enfermedad; desde el decimotercero cobrás el 75 %. La internación y los casos del art. 18 pagan el 100 % desde el primer día.',
        blocks: [
          {
            type: 'list',
            items: [
              '**A quién alcanza:** funcionarios presupuestados o contratados de la Administración Central y los organismos de los artículos 220 y 221 de la Constitución, salvo los Entes Autónomos.',
              '**Normas:** Ley 20.075, arts. 13 a 29. Los números actuales son de la Ley 20.446, vigente desde el 1º de enero de 2026 (art. 3).',
              '**Licencia de doce días:** no es acumulable y cubre inasistencias por enfermedad o accidente debidamente justificadas.',
              '**Cómo se cuentan:** cobrás el 75 % «a partir del decimotercer día de inasistencia en el año, de forma alternada o consecutiva».',
              '**Base del 75 %:** tu salario por todo concepto, sin beneficios sociales, antigüedad ni partidas por locomoción, viáticos y horas extras.',
              '**Mínimo (art. 15):** setenta y cinco jornales o tres meses registrados desde el ingreso, en el mismo u otro organismo público. Si no llegás, cobrás en proporción al tiempo trabajado.',
            ],
          },
          {
            type: 'text',
            text: 'La internación paga el 100 % mientras dure. Si fue hospitalaria, puede prolongarse hasta siete días de convalecencia en domicilio por indicación del médico tratante. El régimen privado no tiene ese agregado.',
          },
          {
            type: 'text',
            text: 'Casos del art. 18 que cobran el 100 % desde el primer día («desde el primer día el subsidio correspondiente al 100 %» de la remuneración):',
          },
          {
            type: 'list',
            items: [
              '**Por el trabajo:** accidentes laborales y enfermedades profesionales.',
              '**Alertas sanitarias:** enfermedades enmarcadas en las del Ministerio de Salud Pública.',
              '**Embarazo:** enfermedades padecidas durante el embarazo o que pongan en riesgo a la madre o al feto.',
              '**Salud mental:** enfermedades de salud mental.',
              '**Enfermedades invalidantes:** las que conlleven tratamientos prolongados.',
            ],
          },
          {
            type: 'text',
            text: 'El artículo 20, «Responsable de la cobertura del subsidio por enfermedad», dice: «El monto a abonar al funcionario por concepto de subsidio por enfermedad regulado en la presente ley, estará a cargo del organismo al que pertenece el funcionario».',
          },
          {
            type: 'list',
            items: [
              '**Financiamiento:** sale del mismo organismo, con cargo a las economías del grupo 0 «Servicios Personales».',
              '**Supervisión:** la Oficina Nacional del Servicio Civil, ONSC (art. 21).',
              '**Controles:** el BPS o tu organismo pueden disponer inspección domiciliaria y auditoría médica (art. 22).',
              '**Quién puede sumarse:** los Gobiernos Departamentales y los Entes Autónomos, comunicándoselo a la ONSC y al BPS (art. 14).',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Verificá tu vínculo',
            text: 'El BPS ampara con el subsidio del privado a ciertos vínculos del sector público. Los enumera uno por uno en su página: buscá el tuyo antes de asumir en qué régimen estás.',
          },
        ],
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'Verificá los importes en el BPS, que los actualiza. Si el subsidio no aparece, confirmá que el prestador cargó la certificación y que la empresa informó tu último día trabajado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si te liquidaron por debajo:** pedí el detalle por escrito antes de discutir.',
              '**Si te despidieron:** si fue estando certificado o dentro de los treinta días del reintegro, armá la línea de tiempo con fechas y consultá.',
              '**Antes de un juicio laboral:** la audiencia de conciliación en el Ministerio de Trabajo es paso previo obligado.',
              '**Para reclamar el doble:** abogados laboralistas, el Consultorio Jurídico gratuito de la Facultad de Derecho de la UdelaR y tu sindicato.',
            ],
          },
          {
            type: 'text',
            text: 'Ley 18.091, art. 3: «La sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación prevista en el artículo 10 del decreto-ley Nº 14.188 […] interrumpe la prescripción».',
          },
          {
            type: 'table',
            caption: 'De dónde salen los datos de esta guía',
            headers: [{ title: 'Dato' }, { title: 'Fuente' }],
            rows: [
              ['Tope de $ 67.754', 'BPS, vigencia 01/2026'],
              ['Tope de $ 40.655, patrones rurales', 'BPS, vigencia 01/2026'],
              [
                'Porcentajes, plazos y artículo 23',
                'Decreto-Ley 14.407 vigente y su reglamentación',
              ],
              ['Sector público', 'Ley 20.075, con la redacción de la Ley 20.446'],
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Información general',
            text: 'Esta guía no es asesoramiento para tu caso.',
          },
        ],
      },
    ],
    related: [
      {
        label: 'El aguinaldo si estuviste certificado',
        to: '/guias/aguinaldo-casos-especiales-uruguay',
      },
      { label: 'Seguro de paro en Uruguay', to: '/seguro-de-paro-uruguay' },
      { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      {
        label: 'Licencia y salario vacacional',
        to: '/guias/licencia-y-salario-vacacional-uruguay',
      },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
    ],
    steps: [
      {
        name: 'Avisale a tu empleador el mismo día',
        text: 'Es lo único que tenés que hacer al certificarte: el BPS dice que el trabajador debe informar a la empresa que se certificó y que no debe presentarse en el BPS. Dejá constancia escrita del aviso. La otra obligación formal viene después, al alta (paso 4).',
      },
      {
        name: 'Confirmá que tu prestador cargó la certificación',
        text: 'Las certificaciones las ingresan únicamente los prestadores de salud, dentro de las 48 horas siguientes a la consulta. Si no la cargaron, no se genera la solicitud y el subsidio no sale.',
      },
      {
        name: 'Chequeá que la empresa informó tu último día trabajado',
        text: 'Sin ese dato el BPS no liquida. Es una gestión de la empresa, no tuya, pero es el motivo más común de un subsidio que se demora sin explicación.',
      },
      {
        name: 'Al alta, presentate dentro de las 24 horas hábiles',
        text: 'El Decreto 7/976 art. 10 lo exige y ahí arranca el plazo de treinta días en que no te pueden despedir. Presentarte tarde te deja sin ese punto de partida documentado.',
      },
      {
        name: 'Si te despidieron, armá la línea de tiempo',
        text: 'Certificado, alta, día en que te presentaste y día del despido. Con esas fechas se sostiene el reclamo por el doble de la indemnización del artículo 23; sin ellas, se discute sobre recuerdos.',
      },
    ],
    faqs: [
      {
        q: '¿Cuánto se cobra de subsidio por enfermedad y desde qué día?',
        a:
          'El BPS paga el 70 % de todos tus ingresos que constituyan materia gravada, con un tope, a partir del cuarto día de certificación, salvo internación, en cuyo caso se paga desde el primer día.\n' +
          '- Aguinaldo: no se cuenta en ese 70 %, porque se cobra aparte como cuota parte.\n' +
          '- Cómo se calcula: sobre el promedio de los 180 días anteriores al último día del mes anterior a la enfermedad.\n' +
          '- Tope: $ 67.754 con vigencia 01/2026.\n' +
          'El tope lo actualiza el BPS, así que verificá el vigente antes de hacer cuentas.',
      },
      {
        q: '¿Quién me paga los tres primeros días de la certificación?',
        a: 'El subsidio no los cubre: se abona desde el cuarto día. Y hay que decirlo derecho: ni el Decreto-Ley 14.407 ni su reglamentación, el Decreto 7/976, ponen esos tres días a cargo del empleador. Si tu empresa te los paga, eso viene del convenio colectivo de tu rama o de una política interna, no de esta ley. Antes de contar con esa plata, preguntá cuál de las dos cosas es.',
      },
      {
        q: 'Me operan. ¿Cobro desde el primer día?',
        a:
          'Depende de si hay internación, no de si hay cirugía. La excepción que adelanta el pago al primer día está escrita sobre la hospitalización.\n' +
          '- Si fuiste hospitalizado: el artículo 14 dice que no hay período de pérdida del subsidio a partir de la internación.\n' +
          '- Si la internación es domiciliaria: el BPS extiende la excepción a ese caso.\n' +
          '- Si es por la cirugía en sí: la intervención quirúrgica no figura como causal aparte en el artículo 14, ni en el Decreto 7/976, ni en la página del BPS.\n' +
          'Si tu cirugía es ambulatoria y no hay internación, no des por hecho el primer día: consultalo en el BPS.',
      },
      {
        q: '¿Me pueden despedir estando certificado?',
        a:
          'No pueden, y si igual lo hacen la ley le pone precio: la indemnización por despido es el doble de la normal, salvo dos excepciones que tiene que probar el empleador.\n' +
          'El artículo 23 del Decreto-Ley 14.407 protege al trabajador ausente por enfermedad que cumplió los requisitos:\n' +
          '- Prohíbe despedirlo o suspenderlo.\n' +
          '- Obliga a reincorporarlo cuando se le da el alta.\n' +
          '- Extiende la protección treinta días más desde el reintegro.\n' +
          'No corresponde el doble si el empleador prueba notoria mala conducta o que el despido no está directa ni indirectamente vinculado con la enfermedad.\n' +
          'Lo que la norma no dice es que el despido sea nulo: no manda reinstalarte, manda pagar el doble.',
      },
      {
        q: 'Estar certificado, ¿me hace perder antigüedad, licencia o salario vacacional?',
        a:
          'Antigüedad no; licencia y salario vacacional sí. Una certificación larga no te toca la antigüedad, pero te recorta los días de licencia y el complemento que va con ellos.\n' +
          '- Antigüedad: el artículo 21 computa el tiempo de enfermedad «como si realmente hubiera trabajado» para las normas laborales de las que seas titular.\n' +
          '- Licencia y salario vacacional: son la excepción expresa, en el mismo artículo, y se obtienen y se cobran en forma proporcional al período efectivamente trabajado.',
      },
      {
        q: '¿Puedo estar en seguro de paro y certificado a la vez?',
        a:
          'No. Se cobra uno u otro, no los dos.\n' +
          'El artículo 25, en la redacción que le dio la Ley 17.786, dice que el subsidio por enfermedad común no es acumulable con:\n' +
          '- el subsidio por desempleo\n' +
          '- retribuciones de actividad\n' +
          '- el adelanto prejubilatorio\n' +
          '- las indemnizaciones temporarias por accidente de trabajo\n' +
          'Si estás en seguro de paro y te enfermás, consultá en el BPS cuál corresponde en tu situación antes de asumir cualquiera de los dos.',
      },
      {
        q: 'Soy funcionario público. ¿Me rige lo mismo?',
        a:
          'Probablemente no. Igual verificá tu vínculo: el BPS ampara con el régimen privado a varios vínculos del sector público y los enumera en su página.\n' +
          'Los funcionarios presupuestados o contratados de la Administración Central y de los organismos de los artículos 220 y 221 de la Constitución, salvo los Entes Autónomos, tienen un régimen propio.\n' +
          'Se rigen por los artículos 13 a 29 de la Ley 20.075, con la redacción de la Ley 20.446 vigente desde el 1º de enero de 2026, que prevén:\n' +
          '- Licencia por enfermedad: doce días al año no acumulables.\n' +
          '- Subsidio del 75 %: recién a partir del decimotercer día de inasistencia en el año.\n' +
          '- Subsidio del 100 %: desde el primer día en caso de internación y en las excepciones del artículo 18 (accidente laboral, enfermedad profesional, alertas sanitarias del MSP, embarazo, salud mental, enfermedades invalidantes).\n' +
          'Y una diferencia que no es de detalle: ese subsidio no lo paga el BPS, lo paga tu propio organismo, porque el artículo 20 lo pone «a cargo del organismo al que pertenece el funcionario».',
      },
    ],
    sources: [
      {
        label:
          'BPS — Subsidio por enfermedad: 70 % de la materia gravada sin aguinaldo, promedio de los 180 días anteriores, tope $ 67.754 (01/2026) y $ 40.655 para patrones rurales, «El subsidio se abonará a partir del cuarto día de certificación», «En caso de internación, en la mutualista o en el domicilio, se abonará a partir del primer día», «hasta un año […] con un año más de prórroga si la certificación es consecutiva o hasta 4 años interrumpidos por la misma dolencia» acotado por el párrafo de apertura de la misma página («hasta un año […] con otro año de prórroga como máximo, o 2 años alternados dentro de los últimos 4 años, por la misma dolencia»), requisitos separados de «75 jornales efectivos, trabajados en el año anterior a la fecha del último día trabajado» (jornaleros y destajistas) y «3 meses de actividad efectiva en el año inmediato anterior a la enfermedad, en una o más empresas, ya sea consecutivos o interrumpidamente» (mensuales), certificaciones cargadas por el prestador dentro de las 48 horas, complemento del BSE y renuncias desde el 27/08/2019',
        url: 'https://www.bps.gub.uy/4774/subsidio-por-enfermedad.html',
        publisher: 'BPS',
      },
      {
        label:
          'MTSS — Seguro por enfermedad: la prestación se rige por el Decreto-Ley 14.407 y las leyes 17.786, 18.725 y 19.003; 70 % de los ingresos que constituyan materia gravada y pago a partir del cuarto día de certificación, salvo internación',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/derecho-reglamentacion-laboral/derecho-laboral-uruguayo/seguro-enfermedad',
        publisher: 'MTSS',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 9 (texto vigente) — para cobrar el subsidio hay que haber cotizado «setenta y cinco jornales o tres meses en su caso como mínimo dentro de los doce meses inmediatos anteriores a la fecha de la denuncia de la enfermedad»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/9',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 13, numeral 2 (texto vigente) — subsidio «equivalente al 70% (setenta por ciento) de su sueldo o jornal básico o habitual», excluidas locomoción, viáticos, habilitación, quebrantos de caja, horas extras y retribuciones especiales. Es la base ORIGINAL de 1975: las remuneraciones computables las sustituyó la Ley 18.725 art. 2 desde el 1/1/2011',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/13',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 14 (texto vigente) — «a partir del cuarto día de ausencia provocada por enfermedad o accidente», plazo máximo de un año extensible «hasta en un año más por votación unánime y fundada» del Directorio, «En los casos que el beneficiario haya sido hospitalizado no habrá período de pérdida del subsidio, a partir de la internación», y Tribunal Médico cada noventa días pasados los tres meses',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/14',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 15 (texto vigente) — los períodos dentro de un lapso de cuatro años, «como consecuencia de una unidad de dolencia», se acumulan para computar los plazos máximos del subsidio',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/15',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 16 (texto vigente) — agotados los plazos, si la enfermedad no permite volver a trabajar cesan los derechos y el trabajador puede «ser dado de baja por la empresa, sin indemnización»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/16',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 17 (texto vigente) — declarada la imposibilidad para el desempeño del empleo, el subsidio se sirve «por un término de hasta ciento ochenta días» con carácter prejubilatorio y se descuenta de la primera liquidación jubilatoria',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/17',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 10 (texto vigente) — durante el subsidio el asegurado «continuará obligado al pago del aporte al seguro como si estuviera trabajando, el que será descontado […] en el momento del pago»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/10',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 21 (texto vigente) — el tiempo de enfermedad «será computado como si realmente hubiera trabajado», salvo el derecho de licencia y las sumas para su mejor goce, que se obtienen y perciben «en forma proporcional al período trabajado»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/21',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 22 (texto vigente) — los aportes patronales del período de enfermedad son de cargo del organismo y «El aporte del trabajador le será descontado del subsidio en el momento del pago»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 24 (texto vigente) — los subsidios «serán inembargables, aplicándose como excepciones las mismas normas referentes a la inembargabilidad de los sueldos»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/24',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 23 (texto vigente) — «Las empresas no podrán despedir ni suspender al trabajador que esté ausente por razones de enfermedad», obligación de reincorporarlo «toda vez que haya sido dado de alta por ASSE», treinta días de protección posteriores al reintegro e indemnización «el doble de la normal» si se viola, salvo notoria mala conducta o despido no vinculado a la enfermedad; al suplente no se le debe indemnización si se le notificaron las condiciones de admisión y la admisión temporaria se comunicó «a la Inspección General del Trabajo y la Seguridad Social y al Servicio Nacional de Empleo (SENADEMP)»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/23',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 25 (texto vigente, redacción de la Ley 17.786) — el subsidio por enfermedad común «no es acumulable a la percepción del subsidio por desempleo, ni a retribuciones de actividad, ni al adelanto prejubilatorio, ni a las indemnizaciones temporarias por accidente de trabajo»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/25',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 27 (texto vigente) — el máximo escrito como «el triple del monto del salario mínimo nacional en su valor nominal», con la nota de IMPO que remite a la Ley 19.003 para la conversión de los montos mínimos y máximos de las prestaciones',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/27',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 28 (texto vigente) — el beneficiario percibe «una parte proporcional del aguinaldo por el tiempo que esté cobrando subsidio»',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/28',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 7/976 art. 10 (reglamentario del Decreto-Ley 14.407) — el trabajador dado de alta «deberá presentarse a la empresa a que pertenece dentro de las veinticuatro horas hábiles siguientes a su otorgamiento, momento en que comenzará a regir el término de treinta días a que se refiere el artículo 23º»',
        url: 'https://www.impo.com.uy/bases/decretos/7-1976/10',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 7/976 art. 12 — «Conjuntamente con el pago del subsidio el trabajador percibirá la doceava parte del mismo en concepto de aguinaldo»',
        url: 'https://www.impo.com.uy/bases/decretos/7-1976/12',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.725 art. 1 (texto vigente) — «Fíjase el monto máximo del subsidio por enfermedad a que refiere el artículo 27 del Decreto-Ley Nº 14.407» en BPC: 4 BPC desde el 1º de enero de 2011 y una BPC más por año hasta 8 BPC desde el 1º de enero de 2015. Es el eslabón que reemplazó la unidad del art. 27, antes de que la Ley 19.003 la indexara',
        url: 'https://www.impo.com.uy/bases/leyes/18725-2010/1',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.725 art. 2 (texto vigente) — «A partir del 1º de enero de 2011, serán remuneraciones computables para el cálculo del subsidio por enfermedad previsto por el Decreto-Ley Nº 14.407 […] todas las que constituyan materia gravada a los efectos de las contribuciones especiales de seguridad social». Es la norma que sustituyó la base angosta del art. 13, numeral 2, así que el BPS no liquida distinto de la ley: liquida la ley vigente',
        url: 'https://www.impo.com.uy/bases/leyes/18725-2010/2',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.003 art. 1 (texto vigente, redacción del art. 739 de la Ley 19.924) — los montos mínimos y máximos de las prestaciones de seguridad social «se ajustarán a partir del 1º de enero de 2021 por la variación en la Base de Prestaciones y Contribuciones», convirtiendo a BPC los topes vigentes al 31 de diciembre de 2020',
        url: 'https://www.impo.com.uy/bases/leyes/19003-2012/1',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.003 art. 2, literal A — la indexación alcanza expresamente a «los montos máximos del subsidio por enfermedad previsto por el Decreto-Ley Nº 14.407, de 22 de julio de 1975, con las modificaciones de la Ley Nº 18.725»',
        url: 'https://www.impo.com.uy/bases/leyes/19003-2012/2',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 13 (texto vigente, redacción del art. 16 de la Ley 20.446) — los funcionarios de la Administración Central y de los organismos de los arts. 220 y 221, salvo los Entes Autónomos, disponen desde el 1º de enero de 2026 de «doce días de licencia al año no acumulables» por enfermedad o accidente',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/13',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 14 (texto vigente, redacción del art. 17 de la Ley 20.446) — el subsidio del sector público corre «a partir del decimotercer día de inasistencia en el año» y equivale al «75 % (setenta y cinco por ciento) de su salario por todo concepto», excluidos beneficios sociales, antigüedad, locomoción, viáticos y horas extras; los Gobiernos Departamentales y Entes Autónomos pueden adoptarlo comunicándolo a la ONSC y al BPS',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/14',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 15 (texto vigente) — requisitos del subsidio del sector público: «setenta y cinco jornales o tres meses registrados como mínimo, computados desde la fecha de su ingreso, en el mismo u otro organismo público», y cobro proporcional para quien no los alcance',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/15',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 18 (texto vigente) — excepciones que se pagan «desde el primer día el subsidio correspondiente al 100 %» de la remuneración, y la internación hospitalaria o domiciliaria al 100 % desde el primer día, prolongable «hasta siete días de convalecencia en domicilio»',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/18',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 20 (texto vigente), «Responsable de la cobertura del subsidio por enfermedad» — «El monto a abonar al funcionario por concepto de subsidio por enfermedad regulado en la presente ley, estará a cargo del organismo al que pertenece el funcionario», financiado en el mismo organismo con cargo a las economías del grupo 0 «Servicios Personales»: en el sector público el subsidio no lo paga el BPS',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/20',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 21 (texto vigente), «Supervisión y control» — «La supervisión y el control del presente régimen de subsidio por enfermedad, será competencia de la Oficina Nacional del Servicio Civil (ONSC)», en coordinación con los organismos y con el BPS',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/21',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.075 art. 22 (texto vigente), «Potestades de control del organismo empleador» — los organismos a los que pertenecen los funcionarios «así como el Banco de Previsión Social (BPS), podrán disponer los controles que estimen pertinentes respecto a las certificaciones realizadas por el prestador del Sistema Nacional Integrado de Salud»',
        url: 'https://www.impo.com.uy/bases/leyes/20075-2022/22',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.446 art. 3 — «Esta ley regirá a partir del 1º de enero de 2026, excepto en aquellas disposiciones para las cuales, en forma expresa, se establezca otra fecha de vigencia»',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025/3',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.161 art. 1 — la ASSE de hoy es la «Administración de los Servicios de Salud del Estado», creada en 2007; no es la ASSE del art. 1 del Decreto-Ley 14.407, que era la «Administración de los Seguros Sociales por Enfermedad»',
        url: 'https://www.impo.com.uy/bases/leyes/18161-2007/1',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.091 art. 3 — «La sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación prevista en el artículo 10 del decreto-ley Nº 14.188, de 5 de abril de 1974, interrumpe la prescripción». Ojo con la remisión al Decreto-Ley 14.188: la conciliación previa laboral hoy se tramita por el art. 3 de la Ley 18.572, vigente («Antes de iniciarse juicio en materia laboral, deberá tentarse la conciliación previa ante el Centro de Negociación de Conflictos Individuales de Trabajo […] o ante la Oficina de Trabajo»)',
        url: 'https://www.impo.com.uy/bases/leyes/18091-2007/3',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'me-deben-el-sueldo-uruguay',
    title: 'Me deben el sueldo: reclamar con 10 % más',
    description:
      'Si cobrás por mes, pasado el día 10 corrido ya es incumplimiento (Ley 10.449) y corre solo un recargo del 10 % (Ley 18.572). Un año para reclamar.',
    tag: 'RECLAMO',
    updatedAt: '2026-08-11',
    sections: [
      {
        heading: 'Desde qué día el atraso deja de ser "demora"',
        body: 'Si cobrás por mes, el día 11 corrido del mes siguiente ya no es una demora: es un incumplimiento. El plazo no lo fija la costumbre de la empresa, sino el artículo 31 de la Ley 10.449.',
        blocks: [
          {
            type: 'table',
            caption: 'Plazo legal según cómo cobrás',
            headers: [{ title: 'Pago' }, { title: 'Tope' }],
            rows: [
              [
                'Mensual',
                '"dentro de los cinco primeros días hábiles y nunca después de los diez primeros días corridos del mes siguiente" al que corresponde',
              ],
              ['Quincenal', 'Cinco días hábiles siguientes al vencimiento de la quincena'],
              ['Semanal', 'Al finalizar la semana'],
            ],
          },
          {
            type: 'text',
            text: 'En el caso mensual hay dos topes y alcanza con pasar el segundo. Señalá la fecha con precisión: casi todo lo que sigue (el recargo, la constancia, la conciliación) arranca cuando el crédito se volvió exigible.',
          },
        ],
      },
      {
        heading: 'El 10 % que empieza a correr solo',
        body: 'Si no te pagan un crédito laboral, la deuda suma sola un recargo del 10 % desde que es exigible. No hay que pedirlo ni intimar, y no depende de que un juez lo conceda.',
        blocks: [
          {
            type: 'text',
            text: 'Lo dice el artículo 29 de la Ley 18.572, que casi nadie nombra: "La omisión de pago de los créditos laborales generará automáticamente, desde su exigibilidad, un recargo del 10 % (diez por ciento) sobre el monto del crédito adeudado".',
          },
          {
            type: 'list',
            items: [
              '**A qué se aplica:** a créditos laborales en general: sueldo, aguinaldo, licencia, salario vacacional, indemnización.',
              '**En una liquidación final impaga:** la diferencia no es simbólica.',
              '**Cuando negocies:** poné sobre la mesa lo que figura en el recibo más el recargo.',
            ],
          },
        ],
      },
      {
        heading:
          'Si todavía trabajás ahí: la Inspección, y la constancia que vale como título ejecutivo',
        body: 'Con el vínculo vigente, podés denunciar ante la Inspección General del Trabajo y de la Seguridad Social (IGTSS). Si comprueba la mora, expide una constancia que vale como título ejecutivo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué denuncias recibe:** incumplimientos de la normativa laboral (recibos, licencias, salario vacacional, aguinaldos) y condiciones ambientales.',
              '**Denuncia anónima:** lo es en condiciones generales y ambientales.',
              '**Si ya te fuiste:** ese no es tu canal. El servicio de denuncias del MTSS está pensado para personas en actividad y te van a derivar al centro de asesoramiento.',
            ],
          },
          {
            type: 'text',
            text: 'Casi nadie usa la constancia. Según el artículo 31 de la Ley 10.449, vencidos los plazos y comprobada la mora, la Inspección "expedirá la constancia respectiva, que tendrá valor de título ejecutivo en beneficio del trabajador".',
          },
          {
            type: 'text',
            text: 'Un título ejecutivo no es una carta: con ese papel entrás directamente a la vía ejecutiva, sin discutir primero si la deuda existe.',
          },
        ],
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
      {
        heading: 'Si ya no trabajás ahí: la conciliación previa es la puerta obligatoria',
        body: 'Antes de iniciar un juicio laboral tenés que tentar la conciliación previa. Es obligatoria por el artículo 3 de la Ley 18.572: no podés saltearla para "ir directo al juzgado".',
        blocks: [
          {
            type: 'list',
            items: [
              '**En Montevideo:** ante el Centro de Negociación de Conflictos Individuales de Trabajo.',
              '**En el interior:** ante la Oficina de Trabajo.',
              '**Audiencia:** gratuita y presencial. Se pide con cédula y con la solicitud firmada.',
              '**Qué dice la solicitud:** los hechos y el detalle y monto de cada rubro reclamado. Conviene llegar con la cuenta hecha, no con una idea aproximada.',
            ],
          },
          {
            type: 'table',
            caption: 'Abogado según el monto del reclamo',
            headers: [{ title: 'Reclamo' }, { title: 'Abogado' }],
            rows: [
              ['Supera las 20 UR', 'Obligatorio'],
              [
                'Por debajo de ese monto',
                'Optativo; se acompaña una planilla de cálculo firmada por un profesional del propio Ministerio',
              ],
            ],
          },
        ],
      },
      {
        heading: 'El reloj: un año para la acción, cinco para los créditos',
        body: 'Una vez que te fuiste, tenés un año para mover el reclamo, y podés reclamar créditos de hasta cinco años hacia atrás. Son dos plazos distintos de la Ley 18.091 y confundirlos es el error más caro.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Acciones laborales (artículo 1):** el año se cuenta desde el día siguiente al cese de la relación de trabajo.',
              '**Créditos laborales (artículo 2):** los cinco años se cuentan desde que pudieron ser exigibles.',
            ],
          },
          {
            type: 'text',
            text: 'El artículo 3 dice: "La sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación […] interrumpe la prescripción".',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pedir la audiencia frena el reloj',
            text: 'No es solo el paso previo al juicio: corta la prescripción mientras negociás.',
          },
        ],
      },
      {
        heading: 'Qué llevar, y por qué el recibo no es el único papel',
        body: 'Llevá todo lo que fije fechas y montos. No hace falta tener todo: si perdiste los recibos igual podés reclamar, pero cada papel que aportás es un tramo menos que discutir.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Recibos de sueldo** firmados.',
              '**Pagos parciales:** transferencias o comprobantes.',
              '**Contrato**, si existe.',
              '**Mensajes** donde la empresa reconozca la deuda o prometa una fecha.',
              '**Tu propia planilla** mes por mes, con lo cobrado y lo adeudado.',
            ],
          },
          {
            type: 'text',
            text: 'Si sospechás que además no te declararon, mirá tu historia laboral en el BPS antes de la audiencia. Los períodos que faltan son un dato duro y se denuncian por un carril distinto.',
          },
        ],
        links: [
          { label: 'Trabajo en negro: cómo comprobarlo', to: '/guias/trabajo-en-negro-uruguay' },
        ],
      },
      {
        heading: 'Lo que este camino no hace',
        body: 'Ninguna oficina llama a tu empleador y te hace cobrar el mismo día. La denuncia y la conciliación sirven, pero ninguna te asegura el pago.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Denuncia en la Inspección:** persigue la infracción y puede terminar en sanción a la empresa, pero la sanción no es plata para vos.',
              '**Conciliación:** abre la negociación y frena la prescripción. Si la empresa no comparece o no acuerda, lo que sigue es un juicio.',
              '**Lo que sí es fijo**, y conviene saber antes de sentarse: el plazo legal de pago, el recargo automático, el valor de la constancia y el reloj de la prescripción.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Lo que no te damos acá',
            text: 'El monto de las multas, porque cambia por norma, ni una estimación de cuánto demora, porque depende de la oficina y del caso.',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Fijá la fecha del incumplimiento',
        text: 'Con el artículo 31 de la Ley 10.449 en la mano, marcá el día en que el pago venció según seas mensual, quincenal o semanal.',
      },
      {
        name: 'Reclamá por escrito a la empresa',
        text: 'Un mensaje o nota fechada donde pedís el pago deja rastro de la intimación y de la fecha, y muchas veces destraba el caso sin más.',
      },
      {
        name: 'Elegí el canal según tu situación',
        text: 'Si seguís trabajando ahí, denuncia ante la Inspección General del Trabajo; si ya cesaste, solicitud de audiencia de conciliación ante el MTSS.',
      },
      {
        name: 'Pedí la audiencia antes del año',
        text: 'La sola presentación ante el MTSS interrumpe la prescripción del artículo 1 de la Ley 18.091, que corre desde el día siguiente al cese.',
      },
      {
        name: 'Llevá la cuenta hecha, con el recargo incluido',
        text: 'Detallá cada rubro y su monto, y sumá el recargo automático del 10 % del artículo 29 de la Ley 18.572 desde que cada crédito fue exigible.',
      },
    ],
    faqs: [
      {
        q: '¿Desde qué día puedo decir que me deben el sueldo?',
        a: 'Si cobrás por mes, desde que pasaron los cinco primeros días hábiles y, como tope infranqueable, los diez primeros días corridos del mes siguiente (art. 31 de la Ley 10.449). Si cobrás por quincena, a los cinco días hábiles de vencida; si es semanal, al finalizar la semana.',
      },
      {
        q: '¿Tengo que pedir el recargo del 10 %?',
        a: 'No. El artículo 29 de la Ley 18.572 dice que la omisión de pago de créditos laborales lo genera "automáticamente, desde su exigibilidad". Lo que sí tenés que hacer es incluirlo en el monto que reclamás, porque nadie lo va a agregar por vos.',
      },
      {
        q: 'Ya no trabajo más ahí, ¿puedo denunciar en la Inspección?',
        a: 'El servicio de denuncias del MTSS está previsto para personas trabajadoras en actividad. Si el vínculo ya terminó, el camino es la solicitud de audiencia de conciliación previa, que además interrumpe la prescripción.',
      },
      {
        q: '¿Necesito abogado para la conciliación?',
        a: 'Es obligatorio cuando el reclamo supera las 20 UR. Por debajo de ese monto la asistencia letrada es optativa y se presenta una planilla de cálculo firmada por un profesional del Ministerio. Si necesitás abogado y no podés pagarlo, hay defensorías y consultorios gratuitos.',
      },
      {
        q: '¿Cuánto tiempo tengo para reclamar?',
        a: 'Un año desde el día siguiente al cese para la acción (art. 1 de la Ley 18.091) y cinco años hacia atrás para los créditos desde que pudieron exigirse (art. 2). Pedir audiencia de conciliación ante el MTSS interrumpe ese plazo (art. 3).',
      },
    ],
    related: [
      { label: 'Abogado gratis en Uruguay', to: '/guias/abogado-gratis-uruguay' },
      { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 10.449 art. 31 — el pago mensual va "dentro de los cinco primeros días hábiles y nunca después de los diez primeros días corridos del mes siguiente", y comprobada la mora la Inspección "expedirá la constancia respectiva, que tendrá valor de título ejecutivo en beneficio del trabajador"',
        url: 'https://www.impo.com.uy/bases/leyes/10449-1943',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.572 art. 29 — "La omisión de pago de los créditos laborales generará automáticamente, desde su exigibilidad, un recargo del 10 % (diez por ciento) sobre el monto del crédito adeudado"',
        url: 'https://www.impo.com.uy/bases/leyes/18572-2009/29',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.572 art. 3 — antes de iniciar juicio laboral "deberá tentarse la conciliación previa"; la solicitud escrita con asistencia letrada se exige salvo que el reclamo sea inferior a 20 UR',
        url: 'https://www.impo.com.uy/bases/leyes/18572-2009/3',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.091 arts. 1 a 3 — un año desde el día siguiente al cese para la acción, cinco años para los créditos desde que pudieron exigirse, y la sola presentación ante el MTSS pidiendo conciliación interrumpe la prescripción',
        url: 'https://www.impo.com.uy/bases/leyes/18091-2007/1',
        publisher: 'IMPO',
      },
      {
        label:
          'Audiencias de conciliación — trámite gratuito y presencial, con los requisitos de representación y la regla de las 20 UR',
        url: 'https://www.gub.uy/tramites/audiencias-conciliacion',
        publisher: 'MTSS / gub.uy',
      },
      {
        label:
          'Denuncias y asesoramiento en la Inspección General del Trabajo — el servicio es para personas trabajadoras en actividad y las denuncias por condiciones generales y ambientales son anónimas',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/denuncias-laborales',
        publisher: 'MTSS',
      },
    ],
  },
  {
    slug: 'abogado-gratis-uruguay',
    title: 'Abogado gratis: cada problema, su puerta',
    description:
      'El Consultorio Jurídico atiende gratis en Montevideo hasta $ 55.000 nominales (2026); lo laboral lo asesora el MTSS y el juicio, la Defensoría Pública.',
    tag: 'ACCESO',
    updatedAt: '2026-08-11',
    sections: [
      {
        heading:
          'No existe "el abogado gratis": existen puertas distintas para problemas distintos',
        body: 'No hay un único servicio gratis para todo. Hay servicios públicos y universitarios, cada uno con su materia, su requisito de ingresos y su límite territorial.',
        blocks: [
          {
            type: 'table',
            caption: 'A dónde ir según tu problema',
            headers: [{ title: 'Tu situación' }, { title: 'Dónde ir' }],
            rows: [
              ['Problema laboral, todavía sin juicio', 'MTSS: te asesora gratis'],
              ['Problema de consumo', 'Defensa del Consumidor'],
              [
                'Necesitás que te representen en un juicio y no podés pagarlo',
                'Defensoría Pública',
              ],
              [
                'Consulta jurídica general y vivís en Montevideo',
                'Consultorio Jurídico de la Facultad de Derecho',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Si buscás "abogado gratis Montevideo", lo típico es que aparezcan estudios privados con primera consulta bonificada, que no es lo mismo.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Elegir mal cuesta semanas',
            text: 'Te atienden, te escuchan y te derivan.',
          },
        ],
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
      {
        heading: 'Defensoría Pública: cuando hace falta representación en un juicio',
        body: 'La Defensoría Pública, que depende del Poder Judicial, actúa en juicio por quien cumple los requisitos socioeconómicos.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cómo se organiza:** hay defensorías especializadas por materia (civil, familia, laboral, penal) y por departamento.',
              '**Antes de ir:** ubicá en el directorio oficial la de tu materia y tu departamento, y consultá allí requisitos y horarios de atención.',
              '**Por internet no:** los juzgados no responden consultas jurídicas por esa vía.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No publicamos un tope de ingresos',
            text: 'La admisión la resuelve la oficina mirando tu situación concreta. Una cifra copiada de un blog te haría desistir de un servicio al que quizás sí entrás.',
          },
        ],
      },
      {
        heading:
          'Consultorio Jurídico de la Facultad de Derecho: la puerta más ancha, pero solo en Montevideo',
        body: 'El Consultorio Jurídico de la Facultad de Derecho de la Udelar atiende gratis a quien viva en Montevideo y no supere el tope de ingresos. No toma casos penales ni de violencia doméstica, y los amparos por medicación o cirugía de alto costo van por una vía propia.',
        blocks: [
          {
            type: 'text',
            text: '**Ingreso máximo mensual para 2026:** $ 55.000. Nominales, según la resolución que lo rige',
          },
          {
            type: 'list',
            items: [
              '**Cómo se acredita:** con cédula y comprobantes.',
              '**Cómo atiende:** de forma presencial y con agenda previa.',
              '**Dónde:** edificio Anexo, Colonia 1801 esquina Tristán Narvaja, y consultorios barriales repartidos por la ciudad.',
              '**Fuera de Montevideo:** hay servicios equivalentes en las sedes del interior de la Udelar, con su propia cobertura.',
            ],
          },
        ],
      },
      {
        heading: 'MTSS: la consulta laboral y salarial es gratuita y no hace falta abogado',
        body: 'El Ministerio de Trabajo ofrece una consulta laboral y salarial gratuita sobre una situación concreta. Es para trabajadores y empleadores de la actividad privada.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cómo se hace:** en línea o presencial.',
              '**Liquidación:** la incluye en los casos previstos, adjuntando los recibos de sueldo.',
              '**Cuándo conviene:** es el mejor primer paso si la pregunta es "¿cuánto me corresponde?" y todavía no hay conflicto abierto.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El resultado no es vinculante',
            text: 'Si hay juicio, plazo procesal o hace falta que alguien te represente, esta consulta no reemplaza a un abogado ni a la Defensoría del Trabajo.',
          },
        ],
        links: [
          { label: 'Me deben el sueldo: cómo reclamar', to: '/guias/me-deben-el-sueldo-uruguay' },
        ],
      },
      {
        heading: 'Consumo y servicios regulados: el reclamo no necesita abogado',
        body: 'Por un producto o servicio, reclamás gratis y sin abogado ante Defensa del Consumidor, que convoca a una audiencia para intentar un acuerdo. Si es un servicio regulado (banco, financiera, aseguradora, luz, agua, telefonía, internet o correo), vas a su propio organismo.',
        blocks: [
          {
            type: 'table',
            caption: 'Servicios regulados: ventanilla propia',
            headers: [{ title: 'Servicio' }, { title: 'Organismo' }],
            rows: [
              ['Banco, financiera o aseguradora', 'Banco Central'],
              ['Luz y agua', 'URSEA'],
              ['Telefonía, internet y correo', 'URSEC'],
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Verificá el organismo antes',
            text: 'Si presentás el caso en el lugar equivocado, no se redirige solo y perdés el trámite entero.',
          },
        ],
        links: [
          {
            label: 'Defensa del Consumidor: qué puede y qué no',
            to: '/defensa-al-consumidor-uruguay',
          },
        ],
      },
      {
        heading: 'Cuándo la ley te exige abogado igual',
        body: 'En la conciliación previa laboral, la solicitud escrita va con asistencia de abogado, salvo que el reclamo sea inferior a 20 UR. Lo pide el artículo 3 de la Ley 18.572.',
        blocks: [
          {
            type: 'text',
            text: 'Si reclamás menos de 20 UR, se presenta una planilla de cálculo firmada por un profesional del propio Ministerio.',
          },
          {
            type: 'text',
            text: 'Si el reclamo es grande y no tenés con qué pagar, el orden razonable es al revés de lo que suele hacerse:',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Conseguí la defensa',
                text: 'En la Defensoría Pública o el Consultorio Jurídico.',
              },
              { title: 'Pedí la audiencia', text: 'Recién cuando ya tengas quien te defienda.' },
            ],
          },
        ],
      },
      {
        heading: 'Qué no hace ninguna de estas puertas',
        body: 'Ninguna te consigue plata en el acto ni ordena a nadie devolvértela: asesoran, patrocinan o median. Tampoco hay una que cubra todas las materias.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Correo electrónico:** ninguna atiende consultas jurídicas por esa vía como si fuera un chat.',
              '**Agenda y presencia:** casi todas piden agenda previa y que vayas en persona.',
              '**Penal y violencia doméstica:** tienen circuitos propios, con la Defensoría Pública como referencia.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Qué llevar',
            text: 'El problema escrito en tres líneas, las fechas y los papeles. La mitad del valor de una consulta gratuita se pierde reconstruyendo la historia en el mostrador.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿El Consultorio Jurídico atiende a alguien del interior?',
        a: 'El de Montevideo atiende a personas que viven en Montevideo. En el interior funcionan los servicios de las sedes de la Udelar, con su propia cobertura y horarios; conviene consultarlos directamente antes de viajar.',
      },
      {
        q: '¿Cuál es el tope de ingresos para el Consultorio Jurídico?',
        a: 'Para 2026 el máximo publicado es de $ 55.000 nominales mensuales, y se acredita con cédula y comprobantes de ingreso. Es un valor que se actualiza, así que conviene confirmarlo en la propia oficina antes de agendar.',
      },
      {
        q: '¿La Defensoría Pública tiene un límite de ingresos?',
        a: 'La admisión depende de requisitos socioeconómicos que evalúa la propia defensoría. No publicamos una cifra porque la resuelve la oficina con tu situación concreta: el paso correcto es ubicar en el directorio oficial la defensoría de tu materia y departamento y preguntar allí.',
      },
      {
        q: 'Tengo un problema laboral, ¿por dónde empiezo si no tengo plata?',
        a: 'Por la consulta laboral y salarial gratuita del MTSS, que analiza tu caso concreto y no requiere abogado. Si el reclamo supera las 20 UR y hay que ir a conciliación, buscá antes la Defensoría del Trabajo o el Consultorio Jurídico, porque ahí la asistencia letrada es obligatoria.',
      },
    ],
    related: [
      { label: 'Me deben el sueldo', to: '/guias/me-deben-el-sueldo-uruguay' },
      { label: 'Preguntas verificadas de economía personal', to: '/preguntas-economia-personal' },
    ],
    sources: [
      {
        label: 'Asesoramiento jurídico y acceso a defensor público',
        url: 'https://www.poderjudicial.gub.uy/node/999991663',
        publisher: 'Poder Judicial',
      },
      {
        label: 'Directorio nacional de Defensorías Públicas, por materia y departamento',
        url: 'https://www.poderjudicial.gub.uy/institucional/defensorias-publicas',
        publisher: 'Poder Judicial',
      },
      {
        label:
          'Consultorio Jurídico — consultante: atiende a toda persona que viva en Montevideo, tope de $ 55.000 nominales para 2026, sede en Colonia 1801 esq. Tristán Narvaja, y no toma penal ni violencia doméstica',
        url: 'https://www.fder.edu.uy/consultorio-juridico/consultante',
        publisher: 'Facultad de Derecho, Udelar',
      },
      {
        label:
          'Consulta laboral y salarial gratuita, en línea o presencial, para la actividad privada',
        url: 'https://www.gub.uy/tramites/consulta-laboral-salarial?min=true',
        publisher: 'MTSS',
      },
      {
        label:
          'Ley 18.572 art. 3 — la solicitud de conciliación previa va con asistencia letrada salvo que el reclamo sea inferior a 20 UR',
        url: 'https://www.impo.com.uy/bases/leyes/18572-2009/3',
        publisher: 'IMPO',
      },
      {
        label: 'Consulta, reclamo y/o denuncia en materia de defensa del consumidor',
        url: 'https://www.gub.uy/tramites/consulta-reclamo-yo-denuncia-materia-defensa-consumidor',
        publisher: 'MEF / gub.uy',
      },
    ],
  },
  {
    slug: 'estudio-de-cobranza-uruguay',
    title: 'Cobranza: el estudio no retiene tu sueldo',
    description:
      'Un cobrador no puede retenerte el sueldo: la Ley 17.829 tasa las retenciones y deja un piso del 35 %. En el Clearing el registro dura hasta 10 años.',
    tag: 'COBRANZA',
    updatedAt: '2026-08-11',
    sections: [
      {
        heading: 'Primero: quién te está llamando en realidad',
        body: 'Puede ser un gestor que cobra en nombre del acreedor original o una empresa que compró tu deuda. Antes de cualquier otra cosa, preguntá si gestionan o compraron el crédito, y quién es hoy el acreedor.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Gestión de cobranza:** el acreedor original le encarga la cobranza a otra empresa, que gestiona en su nombre.',
              '**Cartera cedida:** el acreedor original le vende la deuda a otro acreedor.',
            ],
          },
          {
            type: 'text',
            text: 'Así lo explica la Unidad Defensa del Consumidor. La diferencia define a quién le pagás, quién puede firmarte un finiquito válido y ante quién reclamás si algo sale mal.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pedí la respuesta por escrito',
            text: 'Un gestor que no puede responder eso por escrito tampoco puede cerrarte la deuda.',
          },
        ],
      },
      {
        heading: 'Pedí el detalle por escrito antes de acordar nada',
        body: 'Antes de aceptar un monto, pedí por escrito cómo se compone la deuda y el importe exacto de cancelación. No pagues contra una cifra dicha por teléfono.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Origen** de la deuda.',
              '**Capital, intereses y cargos.**',
              '**Fechas.**',
              '**Pagos que ya hiciste** y cómo se imputaron.',
            ],
          },
          {
            type: 'text',
            text: 'Si el crédito nació en una institución supervisada por el Banco Central, el reclamo formal va primero a esa institución. En esos créditos, el BCU reconoce el derecho a comprobantes, estados de cuenta y carta de pago al cancelar.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá cada recibo',
            text: 'Sin detalle no hay forma de saber si el número incluye conceptos que ya pagaste o intereses calculados sobre intereses.',
          },
        ],
        links: [{ label: 'Saldar deudas: cómo negociar', to: '/saldar-deudas-uruguay' }],
      },
      {
        heading: 'Por qué no pueden retenerte el sueldo',
        body: 'Una empresa de cobranza que te llama no está entre las habilitadas para retenerte el sueldo: para llegar a él hay que pasar por un juicio. Es la amenaza más repetida y la que menos se sostiene.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Quién puede ordenarlas:** solo las entidades habilitadas expresamente por ley. Fuera de las retenciones judiciales, media el consentimiento escrito del trabajador.',
              '**Qué se admite:** el artículo 1 de la Ley 17.829 enumera las retenciones sobre sueldos y pasividades.',
              '**Deudas y cuotas de esa lista:** pensiones alimenticias dispuestas judicialmente, garantías de alquiler, cuotas sindicales, créditos sociales, hipotecarios y de nómina.',
              '**Otras de esa lista:** seguros de vida, afiliaciones a servicios de salud y operaciones cooperativas, entre otras.',
              '**Piso que tenés que cobrar:** lo fija el artículo 3, como porcentaje de tu retribución nominal una vez deducidos impuestos y aportes.',
            ],
          },
          {
            type: 'table',
            caption: 'Mínimo que te tiene que quedar',
            headers: [{ title: 'Caso' }, { title: 'Mínimo' }],
            rows: [
              ['Regla general', '35 %'],
              ['Garantía de alquiler y operaciones cooperativas', '30 %'],
            ],
          },
        ],
      },
      {
        heading: 'El Clearing: diez años de tope y saldos que no se actualizan solos',
        body: 'Un registro permanece en el Clearing diez años como máximo. El saldo figura por el importe con el que fue ingresado, así que puede no ser el que debés hoy.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué es:** el Clearing de Informes es una base de datos privada regulada por la Ley 18.331, no un registro del Banco Central.',
              '**Saldos sin actualizar:** la base no actualiza la información. Este dato y el plazo máximo los publica la Unidad Defensa del Consumidor.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pagar no borra solo el dato',
            text: 'Si vas a cancelar, exigí la constancia y verificá después cómo quedó informado.',
          },
        ],
        links: [{ label: 'Cómo salir del Clearing', to: '/salir-del-clearing' }],
      },
      {
        heading: 'Los intereses que crecen sobre sí mismos',
        body: 'Los intereses moratorios son capitalizables: el interés genera interés. Por eso una deuda chica se vuelve impagable y el primer pedido siempre es el detalle.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Aviso del atraso:** el acreedor no está obligado a avisarte.',
              '**Excepción, con garante o fiador:** a ellos hay que avisarles antes de aplicar la mora.',
            ],
          },
          {
            type: 'text',
            text: 'Las dos aclaraciones, la de los intereses y la del aviso, son de la Unidad Defensa del Consumidor.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Mirá cómo se compone el saldo',
            text: 'Sin verlo no hay manera de discutirlo, ni de detectar si la tasa se fue por encima de los topes de usura.',
          },
        ],
      },
      {
        heading: 'La norma antiacoso que buscamos y no encontramos',
        body: 'Buscamos en la normativa uruguaya una norma específica contra el acoso de los cobradores y no la encontramos. Lo que sí existe es un marco general.',
        blocks: [
          {
            type: 'note',
            tone: 'info',
            title: 'Qué buscamos sin encontrar',
            text: 'Una norma que regule la frecuencia de los llamados de cobranza, prohíba contactar a familiares o al empleador o tipifique el hostigamiento del cobrador. Publicamos la ausencia en vez de inventarla.',
          },
          {
            type: 'list',
            items: [
              '**Relación de consumo:** el trato y la información quedan bajo la Ley 17.250 y su organismo de aplicación.',
              '**Crédito de institución supervisada:** el Banco Central recibe la denuncia.',
              '**Amenazas o difusión de datos personales:** se juzgan por normas propias, penales o de protección de datos.',
            ],
          },
          {
            type: 'text',
            text: 'En internet abundan listas de "lo que un cobrador tiene prohibido" que en realidad son argentinas. No encontramos en la normativa uruguaya una regla de "no más de X llamadas", y eso no significa que cualquier cosa esté permitida.',
          },
        ],
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
      {
        heading: 'Qué hacer, en orden',
        body: 'Identificá al acreedor actual, pedí todo por escrito y no pagues sin el detalle. Si arreglás, acordá el finiquito y la constancia antes de transferir.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Pedí la propuesta',
                text: 'El pedido por escrito incluye la propuesta de acuerdo.',
              },
              {
                title: 'Leé antes de firmar',
                text: 'No firmes reconocimientos de deuda sin leerlos.',
              },
              {
                title: 'Dejá rastro',
                text: 'Si el trato se pasa de la raya, guardá mensajes y anotá fechas y horas. Una carpeta ordenada vale más que una discusión telefónica.',
              },
              {
                title: 'Reclamá',
                text: 'Llevá eso a la ventanilla que corresponda según quién sea el acreedor.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidado con las deudas prescriptas',
            text: 'Reconocer una deuda prescripta puede reabrir lo que el tiempo ya había cerrado.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Un estudio de cobranza puede embargarme el sueldo?',
        a: 'Por sí mismo, no. Las retenciones sobre el sueldo están tasadas por la Ley 17.829 y solo las pueden ordenar entidades habilitadas por ley, además de las dispuestas judicialmente. Y hay un piso: no se puede dejar a la persona con menos del 35 % de su retribución nominal luego de impuestos y aportes.',
      },
      {
        q: '¿Cuánto tiempo queda registrada una deuda en el Clearing?',
        a: 'La Unidad Defensa del Consumidor publica que diez años es el plazo máximo que un registro permanece en el Clearing de Informes, que es una base privada regulada por la Ley 18.331. Además, esa base no actualiza los saldos: figuran por el importe con el que se ingresaron.',
      },
      {
        q: 'Me llaman por una deuda que no reconozco, ¿qué pido?',
        a: 'El origen del crédito, el capital, los intereses, los cargos, las fechas, la imputación de tus pagos y el monto de cancelación, todo por escrito, junto con la identificación del acreedor actual. Si el crédito venía de una institución supervisada, reclamá formalmente allí.',
      },
      {
        q: '¿Existe una ley uruguaya que limite los llamados de cobranza?',
        a: 'No encontramos una norma específica que fije un máximo de llamados ni que prohíba expresamente contactar a terceros. Las listas que circulan suelen ser de la legislación argentina. Lo aplicable en Uruguay es el marco general de consumo, el del Banco Central si el acreedor es supervisado y las normas penales o de protección de datos si hay amenazas o difusión indebida.',
      },
    ],
    related: [
      { label: 'Saldar deudas en Uruguay', to: '/saldar-deudas-uruguay' },
      { label: 'Salir del Clearing', to: '/salir-del-clearing' },
      { label: 'Defensa del Consumidor', to: '/defensa-al-consumidor-uruguay' },
    ],
    sources: [
      {
        label:
          'Preguntas frecuentes de la Unidad Defensa del Consumidor — gestión de cobranza y cartera cedida, "10 años es el plazo máximo que un registro permanece en el Clearing de Informes", la base "no actualiza la información" y los intereses moratorios capitalizables',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/politicas-y-gestion/preguntas-frecuentes-unidad-defensa-del-consumidor',
        publisher: 'Unidad Defensa del Consumidor / MEF',
      },
      {
        label:
          'Ley 17.829 arts. 1 y 3 — nómina de retenciones admitidas sobre sueldos y pasividades y el piso del 35 % (30 % en garantía de alquiler y operaciones cooperativas)',
        url: 'https://www.impo.com.uy/bases/leyes/17829-2004',
        publisher: 'IMPO',
      },
      {
        label:
          'Derechos y obligaciones de quien toma un crédito: comprobantes, estados de cuenta y carta de pago',
        url: 'https://usuariofinanciero.bcu.gub.uy/creditos-y-prestamos/derechos-y-obligaciones/',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label: 'Reclamo ante la institución y denuncia ante el BCU',
        url: 'https://usuariofinanciero.bcu.gub.uy/reclamos-y-denuncias/',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label: 'Ley 18.331, art. 22 — datos de carácter comercial y crediticio',
        url: 'https://www.impo.com.uy/bases/leyes/18331-2008/22',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'feriados-en-uruguay-como-se-pagan',
    title: 'Feriados no laborables: los 5 que son pagos',
    description:
      '1º de enero, 1º de mayo, 18 de julio, 25 de agosto y 25 de diciembre: se cobran sin trabajar y, si trabajás, doble. El resto es laborable, salvo convenio.',
    tag: 'FERIADOS',
    updatedAt: '2026-12-28',
    sections: [
      {
        heading: 'Feriados no laborables y laborables en 2027',
        body: 'Se les dice «no laborables» a los cinco feriados pagos del artículo 18 de la Ley 12.590. Los demás son feriados comunes o laborables: se trabaja y se cobra como cualquier día.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué día se observa cada feriado de 2027',
            headers: [{ title: 'Feriado' }, { title: 'Día en 2027' }, { title: 'Tipo' }],
            rows: [
              ['1º de enero', 'Viernes 1', 'No laborable (pago)'],
              ['Día de los Niños (Reyes)', 'Miércoles 6 de enero', 'Laborable'],
              ['Carnaval', 'Lunes 8 y martes 9 de febrero', 'Laborable'],
              ['Semana de Turismo', 'Jueves 25 y viernes 26 de marzo', 'Laborable'],
              ['Desembarco de los 33 Orientales', 'Lunes 19 de abril', 'Laborable'],
              ['Día de los Trabajadores', 'Sábado 1º de mayo', 'No laborable (pago)'],
              ['Batalla de Las Piedras', 'Lunes 17 de mayo (se corre)', 'Laborable'],
              ['Natalicio de Artigas', 'Sábado 19 de junio', 'Laborable'],
              ['Jura de la Constitución', 'Domingo 18 de julio', 'No laborable (pago)'],
              ['Declaratoria de la Independencia', 'Miércoles 25 de agosto', 'No laborable (pago)'],
              ['12 de octubre', 'Lunes 11 de octubre (se corre)', 'Laborable'],
              ['Día de los Difuntos', 'Martes 2 de noviembre', 'Laborable'],
              ['25 de diciembre', 'Sábado 25', 'No laborable (pago)'],
            ],
          },
          {
            type: 'text',
            text: 'Los cinco no laborables de 2026 fueron las mismas fechas: no cambian de un año a otro, sólo el día de la semana en que caen.',
          },
        ],
        links: [
          { label: 'Cuáles se corren al lunes y por qué', to: '/feriados-que-se-corren-uruguay' },
        ],
      },
      {
        heading: 'Primero, distinguí el régimen general de tu convenio',
        body: 'En la actividad privada, el pago de un feriado depende de su clasificación y del convenio que te corresponde.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Feriados pagos, régimen general:** se cobran aunque no se trabajen. Trabajar ese día se remunera doble.',
              '**Feriados comunes, régimen general:** no hay un adicional por el solo hecho de ser feriado.',
              '**Si el comercio cierra:** ese dato no alcanza para decidir cómo se liquida el día.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá tu convenio colectivo',
            text: 'Puede reconocer otros feriados pagos para una rama de actividad. Miralo antes de concluir que sólo te corresponden las cinco fechas generales.',
          },
        ],
      },
      {
        heading: 'Los cinco feriados pagos del régimen general',
        body: 'Son 1º de enero, 1º de mayo, 18 de julio, 25 de agosto y 25 de diciembre. Se cobran como si se trabajara y, si se trabaja, corresponde doble paga.',
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde sale la lista:** del artículo 18 de la Ley 12.590.',
              '**Carnaval y Semana de Turismo:** son feriados comunes en el régimen general. Un convenio puede mejorar ese piso.',
              '**Otros asuetos o días especiales:** esa lista no permite clasificarlos a todos. Hay que leer la disposición que establece cada uno y a quién alcanza.',
            ],
          },
        ],
      },
      {
        heading: 'Si sos mensual',
        body: 'Si trabajás un feriado pago, cobrás tu sueldo habitual más un día adicional. En un feriado común no hay adicional, trabajes o no.',
        blocks: [
          {
            type: 'table',
            caption: 'Qué cobra un mensual',
            headers: [{ title: 'Feriado' }, { title: 'Si no trabajás' }, { title: 'Si trabajás' }],
            rows: [
              [
                'Pago',
                'Sueldo normal: ya está incluido, sin descuento ni agregado',
                'Sueldo habitual + sueldo mensual entre 30',
              ],
              ['Común', 'Tu sueldo, si la empresa cierra', 'Tu sueldo, sin adicional'],
            ],
          },
          {
            type: 'text',
            text: 'Esa asimetría sorprende a mucha gente cuando compara el recibo de julio con el de Semana de Turismo.',
          },
        ],
        links: [
          {
            label: 'Calculadora de sueldo líquido',
            to: '/herramientas/calculadora-sueldo-liquido',
          },
        ],
      },
      {
        heading: 'Si sos jornalero',
        body: 'En el régimen general, el jornalero cobra el jornal del feriado pago aunque no trabaje ese día; si lo trabaja, cobra doble jornal. En un feriado común que no trabaja no cobra el jornal, y si lo trabaja cobra su jornal simple. Antes de liquidarlo, comprobá si el convenio de tu actividad establece una condición más favorable.',
      },
      {
        heading: 'Si las horas del sábado se reparten de lunes a viernes',
        body: 'Si el sábado coincide con uno de los cinco feriados pagos y sus horas se trabajaron distribuidas de lunes a viernes, el MTSS indica que esas horas redistribuidas se pagan dobles. La condición es haber sustituido el trabajo del sábado por más horas en los otros días: no basta con que el feriado caiga sábado. Revisá tu distribución horaria y el recibo para identificar esas horas.',
      },
      {
        heading: 'Destajistas y remuneraciones variables',
        body: 'Si tu remuneración es variable, el MTSS indica tomar el promedio de lo ganado en los doce últimos días anteriores al feriado.',
        blocks: [
          {
            type: 'note',
            tone: 'info',
            title: 'Lo que el MTSS no aclara',
            text: 'Su explicación no define esos días como las últimas doce jornadas efectivamente trabajadas ni detalla cómo combinar componentes fijos y variables.',
          },
          {
            type: 'list',
            items: [
              '**Si tu recibo mezcla fijo y variable:** pedí el desglose de la liquidación y contrastalo con el régimen aplicable.',
              '**Trabajadores rurales:** la fuente también remite al Decreto 216/012.',
            ],
          },
        ],
      },
      {
        heading: 'Por qué algunos feriados se corren al lunes y otros no',
        body: 'La Ley 16.805 traslada al lunes los feriados que caen de martes a viernes, salvo una lista de excepciones que se observan siempre en su fecha. Los cinco feriados pagos están en esa lista: nunca se mueven.',
        blocks: [
          {
            type: 'table',
            caption: 'Feriados que se trasladan',
            headers: [{ title: 'Si cae' }, { title: 'Pasa a' }],
            rows: [
              ['Martes o miércoles', 'Lunes anterior'],
              ['Jueves o viernes', 'Lunes siguiente'],
              ['Sábado, domingo o lunes', 'Se mantiene'],
            ],
          },
          {
            type: 'list',
            items: [
              '**No se trasladan:** Carnaval, Semana de Turismo, 1º y 6 de enero, 1º de mayo, 19 de junio, 18 de julio, 25 de agosto, 2 de noviembre y 25 de diciembre. Esta lista ya incluye la ampliación de la Ley 17.414.',
              '**Descanso semanal:** la ley aclara que el traslado no afecta el derecho del trabajador a tenerlo.',
            ],
          },
        ],
      },
      {
        heading: 'Carnaval y Semana de Turismo: revisá el convenio',
        body: 'Carnaval y Semana de Turismo son feriados comunes en el régimen general: si trabajás, cobrás sin adicional. Si el convenio aplicable reconoce una condición más favorable, corresponde considerar esa regla.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Mensual que trabaja:** cobra su sueldo, por el régimen general.',
              '**Jornalero que trabaja:** cobra el jornal simple, por el régimen general.',
              '**Base legal:** no son fechas pagas del artículo 18 de la Ley 12.590.',
            ],
          },
          {
            type: 'text',
            text: 'No se decide sólo mirando el calendario: necesitás saber cómo cobrás y qué convenio rige tu actividad.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Qué diferencia hay entre un feriado laborable y uno no laborable?',
        a: 'El no laborable es pago: se cobra aunque no se trabaje y, si se trabaja, corresponde doble paga. Son cinco. En el laborable, o feriado común, se trabaja y se cobra como un día cualquiera, salvo que tu convenio diga algo mejor.',
      },
      {
        q: '¿Cuáles son los feriados pagos en Uruguay?',
        a: 'El régimen general del artículo 18 de la Ley 12.590 establece cinco: 1º de enero, 1º de mayo, 18 de julio, 25 de agosto y 25 de diciembre. Se cobran aunque no se trabajen y, si se trabajan, se pagan doble. Un convenio colectivo puede reconocer otros feriados pagos para una actividad.',
      },
      {
        q: 'Soy mensual y trabajé un feriado pago, ¿cuánto me corresponde?',
        a: 'Tu sueldo habitual más un día adicional, calculado dividiendo el sueldo mensual entre 30. Si no lo trabajás, cobrás tu sueldo normal sin descuento.',
      },
      {
        q: '¿Semana de Turismo se paga doble?',
        a: 'En el régimen general es feriado común: el mensual cobra su sueldo sin adicional y el jornalero cobra jornal simple si trabaja. Un convenio colectivo puede mejorar ese piso; comprobá el que corresponde a tu actividad antes de liquidar el día.',
      },
      {
        q: '¿Por qué algunos feriados se pasan al lunes?',
        a: 'Por la Ley 16.805: los que caen martes o miércoles se trasladan al lunes anterior y los que caen jueves o viernes al lunes siguiente. Pero hay excepciones que se observan siempre en su fecha, y entre ellas están los cinco feriados pagos.',
      },
    ],
    related: [
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Horas extra en Uruguay', to: '/guias/horas-extra-en-uruguay' },
      {
        label: 'Licencia y salario vacacional',
        to: '/guias/licencia-y-salario-vacacional-uruguay',
      },
    ],
    sources: [
      {
        label:
          'Ley 12.590 art. 18 — el 1º de enero, 1º de mayo, 18 de julio, 25 de agosto y 25 de diciembre todo trabajador percibe remuneración como si trabajara y, si trabaja, doble paga',
        url: 'https://www.impo.com.uy/bases/leyes/12590-1958/18',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 16.805 — régimen de traslado de feriados al lunes y lista de fechas expresamente excluidas del traslado',
        url: 'https://www.impo.com.uy/bases/leyes/16805-1996',
        publisher: 'IMPO',
      },
      {
        label:
          'Feriados — pago de mensuales, jornaleros y remuneraciones variables; convenios sectoriales y horas del sábado redistribuidas. Consultado el 4/11/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/feriados',
        publisher: 'MTSS',
      },
    ],
  },
  {
    slug: 'trabajo-en-negro-uruguay',
    title: 'Trabajo en negro: lo dice tu historia BPS',
    description:
      'Tu historia laboral del BPS dice mes a mes quién te declaró y con qué sueldo. Podés denunciar diferencias desde 1996, y los créditos se reclaman igual.',
    tag: 'INFORMALIDAD',
    updatedAt: '2026-08-11',
    sections: [
      {
        heading: 'Antes de discutir, comprobá',
        body: 'Mirá tu historia laboral nominada en el BPS: es el único modo de saber si estás declarado. Se consulta en los servicios en línea para trabajadores, con usuario personal.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Mes a mes ves** qué empresa te declaró, con qué salario y con cuántos días o jornales.',
              '**También podés** consultar los aportes y su distribución, y obtener la constancia de historia laboral.',
            ],
          },
          {
            type: 'text',
            text: 'La duda casi siempre empieza con una sospecha: "me paga por fuera", "nunca vi un recibo". Pero cobrar en efectivo no es lo mismo que no estar declarado: hay empleadores que pagan en mano y declaran igual.',
          },
        ],
      },
      {
        heading: 'Qué se puede denunciar en el BPS y con qué respaldo',
        body: 'Si sos trabajador dependiente, podés denunciar en el BPS las diferencias en tu historia laboral nominada, con documentación que respalde el reclamo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Actividades** no declaradas.',
              '**Remuneraciones** declaradas por un importe menor al que cobraste.',
              '**Diferencias en jornales**, días trabajados o fechas de inicio y fin del vínculo.',
            ],
          },
          { type: 'text', text: 'Cómo se denuncia:' },
          {
            type: 'list',
            items: [
              '**Dónde:** en línea, en "Denunciar diferencias de salarios y actividades no declaradas", o presencialmente en las oficinas.',
              '**Desde cuándo:** actividades desde el 1º de abril de 1996, cuando empieza a correr la historia laboral nominada.',
              '**Respaldo:** recibos de sueldo, sentencias o documentos públicos o privados que acrediten el incumplimiento.',
            ],
          },
        ],
      },
      {
        heading: 'La Inspección del Trabajo atiende, pero solo si seguís trabajando ahí',
        body: 'La Inspección General del Trabajo recibe denuncias por incumplimientos de la normativa laboral, pero el servicio está previsto para quienes tienen el vínculo vigente.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si seguís trabajando ahí:** podés denunciar en la Inspección. En condiciones generales y ambientales, la denuncia es anónima.',
              '**Si ya te fuiste:** el camino es reclamar los créditos. Antes de un juicio, la conciliación previa del Ministerio es obligatoria.',
            ],
          },
          {
            type: 'text',
            text: 'Inspección, BPS y conciliación resuelven cosas distintas y no se reemplazan entre sí. El detalle de cada una, con la escala de sanciones y los requisitos, está en nuestra página dedicada.',
          },
        ],
        links: [
          {
            label: 'Denunciar trabajo en negro: las tres puertas',
            to: '/denunciar-trabajo-en-negro-uruguay',
          },
          { label: 'Me deben el sueldo: cómo reclamar', to: '/guias/me-deben-el-sueldo-uruguay' },
        ],
      },
      {
        heading: 'Qué perdés mientras no figurás',
        body: 'No perdés solo la jubilación futura: sin registro no hay período computado ni sueldo de referencia para calcular las prestaciones.',
        blocks: [
          {
            type: 'text',
            text: 'La historia laboral es la que acredita los períodos y los sueldos con los que se hace ese cálculo. Sobre esa misma base se tramitan los amparos que dependen de estar en actividad declarada:',
          },
          {
            type: 'list',
            items: ['Seguro de desempleo.', 'Subsidio por enfermedad.', 'Asignaciones.'],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cobrar más en mano',
            text: 'A largo plazo, ese "arreglo" rara vez le conviene al trabajador: lo que se ahorra en aportes se paga después, en prestaciones que no se pueden pedir.',
          },
        ],
      },
      {
        heading: 'Que no te declaren no borra lo que te deben',
        body: 'Aunque no tengas recibos, podés reclamar lo que te deben por el mismo camino y con los mismos plazos que cualquier otro trabajador. Sin registro cambia la prueba, no el derecho.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué se reclama:** sueldo, aguinaldo, licencia, salario vacacional e indemnización cuando corresponde.',
              '**Qué juntar desde ya:** mensajes, planillas, testigos, transferencias y cualquier constancia que ubique fechas y montos.',
            ],
          },
          {
            type: 'stats',
            stats: [
              {
                value: 'un año',
                label: 'Plazo para la acción',
                note: 'Desde el día siguiente al cese',
              },
              { value: 'cinco años', label: 'Créditos que podés reclamar', note: 'Hacia atrás' },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidado con la prescripción',
            text: 'Los plazos son los de la Ley 18.091. La solicitud de audiencia de conciliación ante el MTSS interrumpe la prescripción. Creer que sin recibos no hay reclamo es la confusión más frecuente y la más costosa.',
          },
        ],
      },
      {
        heading: 'Lo que no vas a encontrar acá',
        body: 'No prometemos en cuánto tiempo se resuelve un expediente: depende del caso y de la oficina, y cualquier número sería inventado. Sí vas a encontrar lo verificable y útil.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Historia laboral:** podés ver la tuya.',
              '**Diferencias:** podés denunciarlas con documentación desde 1996.',
              '**Inspección:** te atiende mientras estés en actividad.',
              '**Créditos:** se reclaman con los plazos de la Ley 18.091, te hayan declarado o no.',
            ],
          },
          {
            type: 'text',
            text: 'Tampoco repetimos que el trabajador "no tiene ninguna responsabilidad": es una frase de titular que no ayuda a decidir nada.',
          },
          {
            type: 'text',
            text: 'La escala de sanciones al empleador y el detalle de cada trámite están en la página de denuncia, con la norma citada.',
          },
        ],
        links: [
          {
            label: 'Denunciar trabajo en negro',
            to: '/denunciar-trabajo-en-negro-uruguay',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Mirá tu historia laboral',
        text: 'Entrá con tu usuario personal a los servicios en línea del BPS y consultá tus aportes y la constancia de historia laboral nominada.',
      },
      {
        name: 'Identificá la diferencia exacta',
        text: 'Anotá qué meses faltan, qué salario se declaró de menos o qué fechas de inicio y fin no coinciden con la realidad.',
      },
      {
        name: 'Juntá el respaldo',
        text: 'Recibos, transferencias, mensajes, planillas o cualquier documento que acredite la actividad o el monto realmente percibido.',
      },
      {
        name: 'Presentá la denuncia en el BPS',
        text: 'Usá el servicio en línea "Denunciar diferencias de salarios y actividades no declaradas" o presentate en una oficina.',
      },
      {
        name: 'Separá el reclamo de los créditos',
        text: 'La denuncia de aportes no cobra lo que te deben: para eso va el reclamo laboral, con la conciliación previa y dentro del plazo del año desde el cese.',
      },
    ],
    faqs: [
      {
        q: '¿Cómo sé si mi empleador me está declarando?',
        a: 'Consultando tu historia laboral nominada en los servicios en línea del BPS con usuario personal. Ahí figura qué empresa te declaró, con qué remuneración y con cuántos días o jornales, mes a mes.',
      },
      {
        q: '¿Desde cuándo puedo denunciar diferencias?',
        a: 'La historia laboral nominada cubre actividades desde el 1º de abril de 1996, y ese es el alcance del servicio de denuncia de diferencias de salarios y actividades no declaradas.',
      },
      {
        q: 'Trabajé en negro y me fui, ¿puedo reclamar igual?',
        a: 'Sí. Los créditos laborales no dependen de que te hayan registrado; lo que cambia es la prueba. Rigen los mismos plazos de la Ley 18.091: un año desde el día siguiente al cese para la acción y cinco años hacia atrás para los créditos.',
      },
      {
        q: '¿La denuncia en el BPS me hace cobrar lo que me deben?',
        a: 'No. Esa denuncia apunta a regularizar aportes e historia laboral. Cobrar sueldos o rubros impagos es otro camino: reclamo a la empresa, conciliación previa ante el MTSS y, si no hay acuerdo, juicio laboral.',
      },
    ],
    related: [
      {
        label: 'El aguinaldo si trabajás en negro',
        to: '/guias/aguinaldo-casos-especiales-uruguay',
      },
      { label: 'Me deben el sueldo', to: '/guias/me-deben-el-sueldo-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Jubilación y AFAP', to: '/guias/jubilacion-y-afap-como-funciona-uruguay' },
    ],
    sources: [
      {
        label:
          'Denuncias de trabajadores — qué se puede denunciar, el alcance desde el 1º de abril de 1996 y la documentación de respaldo',
        url: 'https://www.bps.gub.uy/11439/denuncias-de-trabajadores.html',
        publisher: 'BPS',
      },
      {
        label:
          'Servicios en línea para trabajadores — consultar mis aportes e historia laboral nominada',
        url: 'https://www.bps.gub.uy/10397/servicios-en-linea-para-trabajadores.html',
        publisher: 'BPS',
      },
      {
        label: 'Constancia de historia laboral nominada',
        url: 'https://www.bps.gub.uy/11438/constancia-de-historia-laboral-nominada.html',
        publisher: 'BPS',
      },
      {
        label:
          'Denuncias y asesoramiento en la Inspección General del Trabajo — servicio para personas trabajadoras en actividad, con anonimato en condiciones generales y ambientales',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/denuncias-laborales',
        publisher: 'MTSS',
      },
      {
        label:
          'Ley 18.091 arts. 1 a 3 — prescripción de las acciones al año del cese, de los créditos a los cinco años, e interrupción por la solicitud de conciliación',
        url: 'https://www.impo.com.uy/bases/leyes/18091-2007/1',
        publisher: 'IMPO',
      },
    ],
  },
]
